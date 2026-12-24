import { PublicKey } from '@solana/web3.js'
import { CowEnv } from '@cowprotocol/sdk-config'
import {
  OrderBookApi,
  OrderKind,
  OrderQuoteRequest,
  OrderQuoteSideKindBuy,
  OrderQuoteSideKindSell,
  PriceQuality,
} from '@cowprotocol/sdk-order-book'

import { solanaApiContext } from './apiContext'
import { buildSolanaAppData } from './appData'
import { deriveAta } from './associatedTokenAccount'
import { encodeOrderIntent, hashOrderIntent, SolanaOrderIntent } from './orderIntent'
import { findOrderPda } from './orderPda'
import { getSolanaQuoteAmountsAndCosts } from './getSolanaQuoteAmountsAndCosts'
import { resolveSolanaSlippageSuggestion } from './resolveSlippageSuggestion'
import { isNativeSolMint, toSplMint } from './splMint'
import { getSolanaSettlementProgramId } from './statePda'
import { SolanaQuote, SolanaQuoteParameters } from './types'
import { getPartnerFeeBps } from '@cowprotocol/sdk-trading'
import type { QuoteResults, SwapAdvancedSettings, TradeParameters } from '@cowprotocol/sdk-trading'

const DEFAULT_VALID_FOR_SECONDS = 30 * 60

export async function getSolanaQuote(
  params: SolanaQuoteParameters,
  options: { env?: CowEnv; orderBookApi?: OrderBookApi; advancedSettings?: SwapAdvancedSettings } = {},
): Promise<{ quoteResults: QuoteResults; solanaQuote: SolanaQuote }> {
  const {
    slippageBps: slippageBpsOverride,
    ownerAddress,
    receiverAddress = ownerAddress,
    priceQuality = options.advancedSettings?.quoteRequest?.priceQuality ?? PriceQuality.VERIFIED,
    sellTokenDecimals,
    buyTokenDecimals,
    amount,
    kind,
    partiallyFillable = false,
    validForSeconds = DEFAULT_VALID_FOR_SECONDS,
    sellTokenProgramId,
    buyTokenProgramId,
    appCode,
  } = params

  if (!Number.isFinite(validForSeconds) || validForSeconds <= 0) {
    throw new Error('validForSeconds must be a finite number greater than zero')
  }

  if (slippageBpsOverride !== undefined && (!Number.isFinite(slippageBpsOverride) || slippageBpsOverride < 0)) {
    throw new Error('slippageBps must be a finite number greater than or equal to zero')
  }

  const owner = new PublicKey(ownerAddress)
  const receiver = new PublicKey(receiverAddress)
  const requestedSellMint = new PublicKey(params.sellTokenAddress)
  const sellMint = toSplMint(requestedSellMint)
  const requestedBuyMint = new PublicKey(params.buyTokenAddress)
  // Only for the slippage suggestion, which needs a real mint to price. The quote itself asks for
  // native SOL, so it prices the lamport payout and the order can link to the quote it used.
  const buyMint = toSplMint(requestedBuyMint)
  const sellTokenProgram = new PublicKey(sellTokenProgramId)
  const buyTokenProgram = new PublicKey(buyTokenProgramId)

  const sellTokenAddress = sellMint.toBase58()
  const buyTokenAddress = buyMint.toBase58()

  const apiContext = solanaApiContext(options.env)
  const orderBookApi = options.orderBookApi ?? new OrderBookApi(apiContext)

  const advancedAppData = options.advancedSettings?.appData
  const partnerFee = advancedAppData?.metadata?.partnerFee ?? params.partnerFee
  // Quoted before the slippage is resolved, so the doc can only carry the caller's own tolerance here. The
  // order book checks the document against its hash but does not tie it to the order placed later.
  const quoteAppDataInfo = await buildSolanaAppData(
    { appCode, orderClass: 'market', slippageBps: slippageBpsOverride, partnerFee },
    advancedAppData,
  )

  // No `signingScheme`: a Solana order is created on-chain, and the endpoint ignores the field.
  const quoteRequest: OrderQuoteRequest = {
    from: owner.toBase58(),
    sellToken: sellTokenAddress,
    buyToken: requestedBuyMint.toBase58(),
    receiver: receiver.toBase58(),
    validFor: validForSeconds,
    appData: quoteAppDataInfo.fullAppData,
    appDataHash: quoteAppDataInfo.appDataKeccak256,
    priceQuality,
    ...(kind === OrderKind.SELL
      ? { kind: OrderQuoteSideKindSell.SELL, sellAmountBeforeFee: amount.toString() }
      : { kind: OrderQuoteSideKindBuy.BUY, buyAmountAfterFee: amount.toString() }),
  }

  const quoteResponse = await orderBookApi.getSolanaQuote(quoteRequest, apiContext)
  const orderParams = quoteResponse.quote
  const validTo = orderParams.validTo

  const suggestedSlippageBps = await resolveSolanaSlippageSuggestion({
    sellToken: sellTokenAddress,
    buyToken: buyTokenAddress,
    priceQuality,
    quoteResponse,
    advancedSettings: options.advancedSettings,
  })
  const signedSlippageBps = slippageBpsOverride ?? suggestedSlippageBps
  const appDataInfo =
    slippageBpsOverride !== undefined
      ? quoteAppDataInfo
      : await buildSolanaAppData(
          { appCode, orderClass: 'market', slippageBps: signedSlippageBps, partnerFee },
          advancedAppData,
        )

  const amountsAndCosts = getSolanaQuoteAmountsAndCosts({
    quoteResponse,
    slippagePercentBps: signedSlippageBps,
    partnerFeeBps: getPartnerFeeBps(partnerFee) ?? 0,
  })

  const intent: SolanaOrderIntent = {
    owner,
    // A native-SOL buy is credited as lamports on the receiver's own account, so it names that account
    // directly; every other buy names the associated token account of the mint.
    buyTokenAccount: isNativeSolMint(requestedBuyMint) ? receiver : deriveAta(buyMint, receiver, buyTokenProgram),
    buyMint: requestedBuyMint,
    sellTokenAccount: deriveAta(sellMint, owner, sellTokenProgram),
    sellMint,
    sellAmount: amountsAndCosts.amountsToSign.sellAmount,
    buyAmount: amountsAndCosts.amountsToSign.buyAmount,
    validTo,
    kind,
    partiallyFillable,
    appData: appDataInfo.appDataBytes,
  }

  const intentBytes = encodeOrderIntent(intent)
  const uid = await hashOrderIntent(intentBytes)
  const programId = getSolanaSettlementProgramId(options.env)
  const [orderPda] = findOrderPda(programId, uid, options.env)

  const solanaQuote: SolanaQuote = {
    intent,
    intentBytes,
    uid,
    orderPda,
    programId,
    env: options.env,
    buyTokenProgramId: buyTokenProgram,
    ...(quoteResponse.funder ? { funder: new PublicKey(quoteResponse.funder) } : undefined),
    ...(orderParams.costs ? { costs: orderParams.costs } : undefined),
  }

  // Reported only when the caller set the tolerance, so `quoteUsingSameParameters`'s `compareSlippage`
  // requotes when they change it. Left unset otherwise: the quote's own suggestion is not a user override,
  // and echoing it would force a requote every time it drifts between polls.
  const tradeParameters: TradeParameters = {
    ...(slippageBpsOverride !== undefined ? { slippageBps: slippageBpsOverride } : undefined),
    kind,
    owner: owner.toBase58(),
    // The mints the caller asked for, not the substituted ones: callers compare the returned parameters
    // against the ones they passed to decide whether a quote is still current, and reporting WSOL for a
    // native-SOL request would read as a changed token and requote forever.
    sellToken: requestedSellMint.toBase58(),
    sellTokenDecimals,
    buyToken: requestedBuyMint.toBase58(),
    buyTokenDecimals,
    amount: amount.toString(),
    receiver: receiver.toBase58(),
    validFor: validForSeconds,
    // The caller's own request, not the API's echoed value: `partiallyFillable` isn't part of the quote
    // request, so the response says nothing about what the caller actually intends to sign.
    partiallyFillable,
    ...(partnerFee ? { partnerFee } : undefined),
  }

  const quoteResults: QuoteResults = {
    quoteResponse,
    amountsAndCosts,
    // What the quote provider suggested, never the caller's own `slippageBps`: consumers read this as a
    // recommendation and would otherwise be handed their own input back as advice.
    suggestedSlippageBps,
    tradeParameters,
    orderToSign: {} as QuoteResults['orderToSign'],
    appDataInfo: {
      doc: appDataInfo.doc,
      fullAppData: appDataInfo.fullAppData,
      appDataKeccak256: appDataInfo.appDataKeccak256,
    },
    orderTypedData: {} as QuoteResults['orderTypedData'],
  }

  return { quoteResults, solanaQuote }
}
