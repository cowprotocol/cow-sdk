import { getGlobalAdapter, log, AccountAddress, AbstractSigner, resolveSigner } from '@cowprotocol/sdk-common'
import { DEFAULT_QUOTE_VALIDITY } from './consts'
import {
  TradingAppDataInfo,
  BuildAppDataParams,
  QuoteResults,
  QuoterParameters,
  SwapAdvancedSettings,
  SwapParameters,
  TradeParameters,
} from './types'

import {
  getQuoteAmountsAndCosts,
  OrderBookApi,
  OrderQuoteRequest,
  OrderQuoteResponse,
  OrderQuoteSideKindBuy,
  OrderQuoteSideKindSell,
  PriceQuality,
  SigningScheme,
} from '@cowprotocol/sdk-order-book'
import { buildAppData } from './appDataUtils'
import { getOrderToSign } from './getOrderToSign'
import { getOrderTypedData } from './getOrderTypedData'
import { getPartnerFeeBps } from './utils/getPartnerFeeBps'
import { adjustEthFlowOrderParams, getIsEthFlowOrder, swapParamsToLimitOrderParams } from './utils/misc'
import { getDefaultSlippageBps } from './utils/slippage'
import { resolveSlippageSuggestion } from './resolveSlippageSuggestion'

// ETH-FLOW orders require different quote params
// check the isEthFlow flag and set in quote req obj
const ETH_FLOW_AUX_QUOTE_PARAMS = {
  signingScheme: SigningScheme.EIP1271,
  onchainOrder: true,
  // Ethflow orders are subsidized in the backend.
  // This means we can assume the verification gas costs are zero for the quote/fee estimation
  verificationGasLimit: 0,
}

const PROTOCOL_FEE_BPS_MIN = 0.0001

export type QuoteResultsWithSigner = {
  result: QuoteResults & { signer: AbstractSigner<unknown> }
  orderBookApi: OrderBookApi
}

interface GetQuoteRawResult {
  isEthFlow: boolean
  quote: OrderQuoteResponse
  appDataInfo: TradingAppDataInfo
  orderBookApi: OrderBookApi
  tradeParameters: TradeParameters
  slippageBps: number
  suggestedSlippageBps: number
}

export async function getQuoteRaw(
  _tradeParameters: TradeParameters,
  trader: QuoterParameters,
  advancedSettings?: SwapAdvancedSettings,
  _orderBookApi?: OrderBookApi,
): Promise<GetQuoteRawResult> {
  const { appCode, chainId, account: from } = trader
  const isEthFlow = getIsEthFlowOrder(_tradeParameters)

  const tradeParameters = isEthFlow ? adjustEthFlowOrderParams(chainId, _tradeParameters) : _tradeParameters

  const {
    sellToken,
    buyToken,
    amount,
    kind,
    partnerFee,
    validFor,
    validTo,
    slippageBps,
    env = 'prod',
  } = tradeParameters

  // Validate that both validFor and validTo are not provided at the same time
  if (validTo !== undefined && validFor !== undefined) {
    throw new Error(
      'Cannot specify both validFor and validTo. Use validFor for relative time or validTo for absolute time.',
    )
  }

  // Apply default value for validFor after validation
  const effectiveValidFor = validFor ?? DEFAULT_QUOTE_VALIDITY

  log(
    `getQuote for: Swap ${amount} ${sellToken} for ${buyToken} on chain ${chainId} with ${
      slippageBps !== undefined ? `${slippageBps} BPS` : 'AUTO'
    } slippage`,
  )

  const orderBookApi = _orderBookApi || new OrderBookApi({ chainId, env })

  const receiver = tradeParameters.receiver || from
  const isSell = kind === 'sell'

  log('Building app data...')

  // If slippageBps is undefined, we use the default slippage
  const defaultSlippageBps = getDefaultSlippageBps(chainId, isEthFlow)
  const slippageBpsOrDefault = slippageBps ?? defaultSlippageBps

  const buildAppDataParams: BuildAppDataParams = {
    slippageBps: slippageBpsOrDefault,
    orderClass: 'market',
    appCode,
    partnerFee,
    enableFastPath: tradeParameters.enableFastPath,
    validFrom: tradeParameters.validFrom,
  }
  const appDataInfo = await buildAppData(buildAppDataParams, advancedSettings?.appData)

  const { appDataKeccak256, fullAppData } = appDataInfo
  log(`App data: appDataKeccak256=${appDataKeccak256} fullAppData=${fullAppData}`)

  const quoteRequest: OrderQuoteRequest = {
    from,
    sellToken,
    buyToken,
    receiver,
    ...(typeof validTo === 'number' ? { validTo } : { validFor: effectiveValidFor }),
    appData: fullAppData,
    appDataHash: appDataKeccak256,
    // Simulated quote: preferred over a higher unverified one for order placement.
    // Override via `advancedSettings.quoteRequest.priceQuality` (spread below).
    priceQuality: PriceQuality.VERIFIED,
    signingScheme: SigningScheme.EIP712,
    ...(isEthFlow ? ETH_FLOW_AUX_QUOTE_PARAMS : {}),
    ...(isSell
      ? { kind: OrderQuoteSideKindSell.SELL, sellAmountBeforeFee: amount }
      : { kind: OrderQuoteSideKindBuy.BUY, buyAmountAfterFee: amount }),
    ...advancedSettings?.quoteRequest,
  }

  const quoteRequestOverride = advancedSettings?.quoteRequest as
    | { validTo?: number; validFor?: number }
    | undefined
  const overrideValidTo = quoteRequestOverride?.validTo
  const overrideValidFor = quoteRequestOverride?.validFor
  if (overrideValidTo !== undefined && overrideValidFor !== undefined) {
    throw new Error(
      'Cannot specify both validFor and validTo. Use validFor for relative time or validTo for absolute time.',
    )
  }
  const quoteRequestWithValidity = quoteRequest as OrderQuoteRequest & {
    validTo?: number
    validFor?: number
  }
  if (quoteRequestWithValidity.validTo !== undefined && quoteRequestWithValidity.validFor !== undefined) {
    if (overrideValidTo !== undefined) {
      delete quoteRequestWithValidity.validFor
    } else if (overrideValidFor !== undefined) {
      delete quoteRequestWithValidity.validTo
    }
  }

  const hasValidityOverride = overrideValidTo !== undefined || overrideValidFor !== undefined
  const returnedTradeParameters: TradeParameters = hasValidityOverride ? { ..._tradeParameters } : _tradeParameters
  if (overrideValidTo !== undefined) {
    returnedTradeParameters.validTo = overrideValidTo
    delete returnedTradeParameters.validFor
  } else if (overrideValidFor !== undefined) {
    returnedTradeParameters.validFor = overrideValidFor
    delete returnedTradeParameters.validTo
  }

  log('Getting quote...')

  const quote = await orderBookApi.getQuote(quoteRequest)

  if (quote.protocolFeeBps) {
    const protocolFeeBps = Number(quote.protocolFeeBps)
    /**
     * Do not allow invalid protocolFeeBps or when it's less than PROTOCOL_FEE_BPS_MIN
     */
    if (Number.isNaN(protocolFeeBps) || protocolFeeBps < PROTOCOL_FEE_BPS_MIN) {
      quote.protocolFeeBps = '0'
    }
  }

  // Get the suggested slippage based on the quote
  const { slippageBps: suggestedSlippageBps } = await resolveSlippageSuggestion(
    chainId,
    tradeParameters,
    trader,
    quote,
    isEthFlow,
    advancedSettings,
  )

  const commonResult = {
    isEthFlow,
    quote,
    orderBookApi,
    suggestedSlippageBps: suggestedSlippageBps || defaultSlippageBps,
  }

  // If no slippage is specified. AUTO slippage is used
  if (slippageBps === undefined) {
    if (suggestedSlippageBps) {
      // Recursive call, this time using the suggested slippage
      log(
        `Suggested slippage is greater than ${defaultSlippageBps} BPS (default), using the suggested slippage (${suggestedSlippageBps} BPS)`,
      )

      const newAppDataInfo = await buildAppData(
        {
          ...buildAppDataParams,
          slippageBps: suggestedSlippageBps,
        },
        advancedSettings?.appData,
      )
      log(
        `App data with new suggested slippage: appDataKeccak256=${newAppDataInfo.appDataKeccak256} fullAppData=${newAppDataInfo.fullAppData}`,
      )

      return {
        ...commonResult,
        appDataInfo: newAppDataInfo,
        tradeParameters: { ...returnedTradeParameters, slippageBps: suggestedSlippageBps },
        slippageBps: suggestedSlippageBps,
      }
    } else {
      log(`No suggested slippage. Using the default slippage (${defaultSlippageBps} BPS)`)
    }
  }

  return {
    ...commonResult,
    appDataInfo,
    // Return the original tradeParameters to not expose all intermediate changes
    tradeParameters: returnedTradeParameters,
    slippageBps: slippageBpsOrDefault,
  }
}

export async function getQuote(
  _tradeParameters: TradeParameters,
  trader: QuoterParameters,
  advancedSettings?: SwapAdvancedSettings,
  _orderBookApi?: OrderBookApi,
): Promise<{ result: QuoteResults; orderBookApi: OrderBookApi }> {
  const { quote, orderBookApi, tradeParameters, slippageBps, suggestedSlippageBps, appDataInfo, isEthFlow } =
    await getQuoteRaw(_tradeParameters, trader, advancedSettings, _orderBookApi)

  const { partnerFee } = tradeParameters
  const { chainId, account: from } = trader
  const env = _tradeParameters.env ?? trader.env
  const settlementContractOverride = _tradeParameters.settlementContractOverride ?? trader.settlementContractOverride

  const amountsAndCosts = getQuoteAmountsAndCosts({
    orderParams: quote.quote,
    slippagePercentBps: slippageBps,
    partnerFeeBps: getPartnerFeeBps(partnerFee),
    protocolFeeBps: quote.protocolFeeBps ? Number(quote.protocolFeeBps) : undefined,
  })

  const orderToSign = getOrderToSign(
    {
      chainId,
      from,
      networkCostsAmount: quote.quote.feeAmount,
      isEthFlow,
      protocolFeeBps: quote.protocolFeeBps ? Number(quote.protocolFeeBps) : undefined,
    },
    swapParamsToLimitOrderParams(tradeParameters, quote),
    appDataInfo.appDataKeccak256,
  )

  const orderTypedData = await getOrderTypedData(chainId, orderToSign, { env, settlementContractOverride })

  return {
    result: {
      tradeParameters,
      suggestedSlippageBps,
      amountsAndCosts,
      orderToSign,
      quoteResponse: quote,
      appDataInfo,
      orderTypedData,
    },
    orderBookApi,
  }
}

export async function getTrader(swapParameters: SwapParameters): Promise<QuoterParameters> {
  const signer = getGlobalAdapter().signerOrNull()
  const account = swapParameters.owner || ((await signer?.getAddress()) as AccountAddress)

  return {
    chainId: swapParameters.chainId,
    appCode: swapParameters.appCode,
    account,
    settlementContractOverride: swapParameters.settlementContractOverride,
  }
}

/**
 * Gets a quote without requiring a signer.
 * Alias for {@link getQuote} — provided for discoverability alongside `getQuoteWithSigner`.
 */
export { getQuote as getQuoteWithoutSigner }

export async function getQuoteWithSigner(
  swapParameters: SwapParameters,
  advancedSettings?: SwapAdvancedSettings,
  orderBookApi?: OrderBookApi,
): Promise<QuoteResultsWithSigner> {
  const signer = resolveSigner(swapParameters.signer)

  const trader = await getTrader(swapParameters)
  const result = await getQuote(swapParameters, trader, advancedSettings, orderBookApi)

  return {
    result: {
      ...result.result,
      signer,
    },
    orderBookApi: result.orderBookApi,
  }
}
