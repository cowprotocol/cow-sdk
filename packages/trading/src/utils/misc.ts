import { LimitTradeParametersFromQuote, TradeParameters } from '../types'
import { OrderQuoteResponse, QuoteAmountsAndCosts } from '@cowprotocol/sdk-order-book'
import { ETH_ADDRESS, isStateGasChain, WRAPPED_NATIVE_CURRENCIES } from '@cowprotocol/sdk-config'
import { SupportedChainId } from '@cowprotocol/sdk-config'
import { areAddressesEqual } from '@cowprotocol/sdk-common'
import { GAS_LIMIT_DEFAULT, STATE_GAS_LIMIT_DEFAULT } from '../consts'

export function swapParamsToLimitOrderParams(
  params: TradeParameters,
  quoteResponse: OrderQuoteResponse,
): LimitTradeParametersFromQuote {
  return {
    ...params,
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    quoteId: quoteResponse.id!,
    sellAmount: quoteResponse.quote.sellAmount,
    buyAmount: quoteResponse.quote.buyAmount,
  }
}

export function getIsEthFlowOrder(params: { sellToken: string }): boolean {
  return areAddressesEqual(params.sellToken, ETH_ADDRESS)
}

/**
 * Returns the gas limit to use when the gas estimation of a transaction fails
 */
export function getFallbackGasLimit(chainId: SupportedChainId): bigint {
  return isStateGasChain(chainId) ? STATE_GAS_LIMIT_DEFAULT : GAS_LIMIT_DEFAULT
}

/**
 * Returns the gas value plus a margin for unexpected or variable gas costs (20%)
 * @param value the gas value to pad
 */
export function calculateGasMargin(value: bigint): bigint {
  return value + (value * BigInt(20)) / BigInt(100)
}

export function mapQuoteAmountsAndCosts<T, R>(
  value: QuoteAmountsAndCosts<T>,
  mapper: (value: T) => R,
): QuoteAmountsAndCosts<R> {
  const {
    costs: { networkFee, partnerFee, protocolFee },
  } = value

  function serializeAmounts(value: { sellAmount: T; buyAmount: T }): { sellAmount: R; buyAmount: R } {
    return {
      sellAmount: mapper(value.sellAmount),
      buyAmount: mapper(value.buyAmount),
    }
  }

  const beforeNetworkCosts = serializeAmounts(value.beforeNetworkCosts)

  return {
    ...value,
    costs: {
      ...value.costs,
      networkFee: {
        ...networkFee,
        amountInSellCurrency: mapper(networkFee.amountInSellCurrency),
        amountInBuyCurrency: mapper(networkFee.amountInBuyCurrency),
      },
      partnerFee: {
        ...partnerFee,
        amount: mapper(partnerFee.amount),
      },
      protocolFee: {
        ...protocolFee,
        amount: mapper(protocolFee.amount),
      },
    },
    beforeAllFees: serializeAmounts(value.beforeAllFees),
    beforeNetworkCosts,
    afterProtocolFees: beforeNetworkCosts,
    afterNetworkCosts: serializeAmounts(value.afterNetworkCosts),
    afterPartnerFees: serializeAmounts(value.afterPartnerFees),
    afterSlippage: serializeAmounts(value.afterSlippage),
    amountsToSign: serializeAmounts(value.amountsToSign),
  }
}

/**
 * Set sell token to the initial one
 * Because for ETH-flow orders we do quote requests with wrapped token
 */
export function getTradeParametersAfterQuote({
  quoteParameters,
  sellToken,
}: {
  quoteParameters: TradeParameters
  sellToken: string
}): TradeParameters {
  return { ...quoteParameters, sellToken }
}

/**
 * ETH-flow orders are special and need to be adjusted
 * 1. Sell token should be the wrapped native currency
 */
export function adjustEthFlowOrderParams(chainId: SupportedChainId, params: TradeParameters): TradeParameters

export function adjustEthFlowOrderParams(
  chainId: SupportedChainId,
  params: LimitTradeParametersFromQuote,
): LimitTradeParametersFromQuote

export function adjustEthFlowOrderParams(
  chainId: SupportedChainId,
  params: TradeParameters | LimitTradeParametersFromQuote,
): typeof params {
  return {
    ...params,
    sellToken: WRAPPED_NATIVE_CURRENCIES[chainId].address,
  }
}
