import { Order, OrderByUidResult, OrderParameters, OrderQuoteResponse } from './generated'

/**
 * An order with the total fee added.
 */
export interface EnrichedOrder extends Order {
  totalFee: string
}

/**
 * One item of the `getOrdersByUids` result: an {@link OrderByUidResult} whose order is enriched like `getOrder`'s.
 */
export type EnrichedOrderByUidResult = { order: EnrichedOrder } | Extract<OrderByUidResult, { error: unknown }>

/**
 * The costs a Solana quote has already netted out of its amounts, in atoms of `token`.
 *
 * Every field is an integer amount, rounded up, converted at the native price the quote netted with.
 */
export interface SolanaQuoteCosts {
  /** The buy token of a sell order, the sell token of a buy order. */
  token: string
  networkFees: string
  /** The one-off deposit that opening the receiver's buy token account costs. `'0'` when it exists. */
  buyTokenAtaCosts: string
  /** Always `'0'` until Solana charges a protocol fee. */
  protocolFee: string
  /**
   * The sum of the fields above, as the quote applied it: a sell order's buy amount before costs is
   * `buyAmount + total`, a buy order's sell amount before costs is `sellAmount - total`.
   */
  total: string
}

/**
 * The quoted parameters of a Solana order. Same shape as the EVM ones plus the costs netted out of
 * them, which the generated models cannot carry: they are produced from the EVM order book's openapi.
 */
export interface SolanaOrderParameters extends OrderParameters {
  /** Absent on a deployment that does not report costs yet. */
  costs?: SolanaQuoteCosts
}

/**
 * The Solana quote response. Same shape as the EVM one plus the deployment's funder, which the
 * generated models cannot carry: they are produced from the EVM order book's openapi.
 */
export interface SolanaQuoteResponse extends OrderQuoteResponse {
  quote: SolanaOrderParameters
  /** Pays for sponsored orders. Absent when the deployment has no sponsoring configured. */
  funder?: string
}

/**
 * A sponsored Solana order. The owner signs the creation transaction but does not pay for it: the
 * protocol's funder is its fee payer, countersigns it, and submits it.
 */
export interface SolanaOrderCreation {
  /** The owner-signed, funder-unsigned creation transaction, base64. */
  partiallySignedTx: string
  /**
   * The wallet the intent's `buyTokenAccount` belongs to, base58, when that is not the owner: the
   * wallet the account is the associated token account of, or the wallet itself for a native SOL buy.
   * Naming it lets the settlement create a missing account there, as it does for the owner's own.
   * Any other wallet is refused with `InvalidBuyTokenAccount`, so it cannot redirect the payout.
   */
  receiver?: string
  /** The id the quote endpoint answered for this order. Kept only when the quote matches the order. */
  quoteId?: number
}

export interface Amounts<T> {
  sellAmount: T
  buyAmount: T
}

export interface Costs<T> {
  networkFee: {
    amountInSellCurrency: T
    amountInBuyCurrency: T
  }
  partnerFee: {
    amount: T
    bps: number
  }
  protocolFee: {
    amount: T
    bps: number
  }
}

/**
 * Details about costs and amounts, costs and fees of a quote.
 *
 * CoW Protocol quote has amounts (sell/buy), network fee, and protocol fee.
 * On the client side (after /quote response) we add partner fee and slippage.
 * CoW Protocol supports both sell and buy orders and the fees and costs are calculated differently.
 *
 * The order of adding fees and costs is as follows:
 * 1. Protocol fee is already baked into the quoted amounts:
 *    - for SELL orders it has been deducted from the buy amount
 *    - for BUY orders it has been added on top of the sell amount
 * 2. Network fee:
 *    - for SELL orders it has been deducted from the sell amount
 *    - for BUY orders it's not added to any amount, and provided separately as `feeAmount`
 * 3. Partner fee is added to the surplus amount (sell amount for sell-orders, buy amount for buy-orders)
 * 4. Slippage is added to the surplus amount (sell amount for sell-orders, buy amount for buy-orders)
 *
 * For sell-orders the partner fee and slippage are subtracted from the buy amount after network costs.
 * For buy-orders the partner fee and slippage are added on top of the sell amount after network costs.
 */
export interface QuoteAmountsAndCosts<T = bigint> {
  /**
   * Whether the quote is a sell or buy order.
   */
  isSell: boolean

  /**
   * Estimated costs of settling the order.
   *
   * Costs are only payed if the order is executed. They cover the concept of gas costs to pay the solver for settling
   * your order onchain for you.
   *
   * They are payed in the sell token although for convenience, the costs data includes also the buy token
   * so UIs can decide how to show it to the user.
   */
  costs: Costs<T>

  /**
   * Before all the fees and costs. Spot price amounts
   */
  beforeAllFees: Amounts<T>

  /**
   * Amounts before network costs. This amount could be shown to the user to reflect how much they are expected to get
   * before applying any costs or fees (if costs and fees are displayed separately).
   */
  beforeNetworkCosts: Amounts<T>

  /**
   * 1. Same with beforeNetworkCosts.
   * `beforeNetworkCosts` was here even before protocol fee existed, and we keep it for backward compatibility
   */
  afterProtocolFees: Amounts<T>

  /**
   * 2. Amounts after including network costs.
   */
  afterNetworkCosts: Amounts<T>

  /**
   * 3. Amounts after including partner fees (if any).
   *
   * This amount could be shown to the user, as the expected to receive amount already including any fees or costs.
   */
  afterPartnerFees: Amounts<T>

  /**
   * 4. Amounts after including the slippage tolerance.
   *
   * This is the minimum that the user will receive and the amount they will sign.
   *
   * It already accounts for all costs, fees and some slippage tolerance so they can execute the order even in the
   * event of the buy token appreciating.
   */
  afterSlippage: Amounts<T>

  /**
   * Amounts that supposed to be signed as part of order
   */
  amountsToSign: Amounts<T>
}
