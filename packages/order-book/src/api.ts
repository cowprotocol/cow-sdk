import 'cross-fetch/polyfill'
import { RateLimiter } from 'limiter'
import {
  ApiBaseUrls,
  ApiContext,
  DEFAULT_COW_API_CONTEXT,
  ENVS_LIST,
  PartialApiContext,
  SupportedChainId,
} from '@cowprotocol/sdk-config'
import { CowError, jsonWithBigintReplacer, log } from '@cowprotocol/sdk-common'
import {
  Address,
  AppDataHash,
  AppDataObject,
  CanonicalBatchSchedule,
  CompetitionOrderStatus,
  NativePriceResponse,
  Order,
  OrderCreation,
  OrderQuoteRequest,
  OrderQuoteResponse,
  SolverCompetitionResponse,
  TotalSurplus,
  Trade,
  TransactionHash,
  UID,
} from './generated'
import { DEFAULT_BACKOFF_OPTIONS, DEFAULT_LIMITER_OPTIONS, FetchParams, OrderBookApiError, request } from './request'
import { transformOrder } from './transformOrder'
import { EnrichedOrder, OrderByUidResult, SolanaOrderCreation, SolanaQuoteResponse } from './types'
import { OrderCancellations } from './signingSchemes'

/** The most UIDs the order book accepts in one `POST /api/v1/orders/by_uids` request. */
const MAX_UIDS_PER_REQUEST = 128

const PROD_BASE_URL = 'https://api.cow.fi'
const STAGING_BASE_URL = 'https://barn.api.cow.fi'
const PARTNER_PROD_BASE_URL = 'https://partners.cow.fi'
const PARTNER_STAGING_BASE_URL = 'https://partners.barn.cow.fi'

/**
 * An object containing *production* environment base URLs for each supported `chainId`.
 * @see {@link https://api.cow.fi/docs/#/}
 */
export const ORDER_BOOK_PROD_CONFIG: ApiBaseUrls = {
  [SupportedChainId.MAINNET]: `${PROD_BASE_URL}/mainnet`,
  [SupportedChainId.GNOSIS_CHAIN]: `${PROD_BASE_URL}/xdai`,
  [SupportedChainId.ARBITRUM_ONE]: `${PROD_BASE_URL}/arbitrum_one`,
  [SupportedChainId.BASE]: `${PROD_BASE_URL}/base`,
  [SupportedChainId.SEPOLIA]: `${PROD_BASE_URL}/sepolia`,
  [SupportedChainId.POLYGON]: `${PROD_BASE_URL}/polygon`,
  [SupportedChainId.AVALANCHE]: `${PROD_BASE_URL}/avalanche`,
  [SupportedChainId.BNB]: `${PROD_BASE_URL}/bnb`,
  [SupportedChainId.PLASMA]: `${PROD_BASE_URL}/plasma`,
  [SupportedChainId.INK]: `${PROD_BASE_URL}/ink`,
  [SupportedChainId.ROBINHOOD]: `${PROD_BASE_URL}/robinhood`,
  [SupportedChainId.SOLANA]: `${PROD_BASE_URL}/solana`,
}

/**
 * An object containing *staging* environment base URLs for each supported `chainId`.
 */
export const ORDER_BOOK_STAGING_CONFIG: ApiBaseUrls = {
  [SupportedChainId.MAINNET]: `${STAGING_BASE_URL}/mainnet`,
  [SupportedChainId.GNOSIS_CHAIN]: `${STAGING_BASE_URL}/xdai`,
  [SupportedChainId.ARBITRUM_ONE]: `${STAGING_BASE_URL}/arbitrum_one`,
  [SupportedChainId.BASE]: `${STAGING_BASE_URL}/base`,
  [SupportedChainId.SEPOLIA]: `${STAGING_BASE_URL}/sepolia`,
  [SupportedChainId.POLYGON]: `${STAGING_BASE_URL}/polygon`,
  [SupportedChainId.AVALANCHE]: `${STAGING_BASE_URL}/avalanche`,
  [SupportedChainId.BNB]: `${STAGING_BASE_URL}/bnb`,
  [SupportedChainId.PLASMA]: `${STAGING_BASE_URL}/plasma`,
  [SupportedChainId.INK]: `${STAGING_BASE_URL}/ink`,
  [SupportedChainId.ROBINHOOD]: `${STAGING_BASE_URL}/robinhood`,
  [SupportedChainId.SOLANA]: `${STAGING_BASE_URL}/solana`,
}

/**
 * An object containing *partner production* environment base URLs for each supported `chainId`.
 * Used when apiKey is set; requests include X-API-Key header.
 * @see {@link https://partners.cow.fi}
 */
export const ORDER_BOOK_PARTNER_PROD_CONFIG: ApiBaseUrls = {
  [SupportedChainId.MAINNET]: `${PARTNER_PROD_BASE_URL}/mainnet`,
  [SupportedChainId.GNOSIS_CHAIN]: `${PARTNER_PROD_BASE_URL}/xdai`,
  [SupportedChainId.ARBITRUM_ONE]: `${PARTNER_PROD_BASE_URL}/arbitrum_one`,
  [SupportedChainId.BASE]: `${PARTNER_PROD_BASE_URL}/base`,
  [SupportedChainId.SEPOLIA]: `${PARTNER_PROD_BASE_URL}/sepolia`,
  [SupportedChainId.POLYGON]: `${PARTNER_PROD_BASE_URL}/polygon`,
  [SupportedChainId.AVALANCHE]: `${PARTNER_PROD_BASE_URL}/avalanche`,
  [SupportedChainId.BNB]: `${PARTNER_PROD_BASE_URL}/bnb`,
  [SupportedChainId.PLASMA]: `${PARTNER_PROD_BASE_URL}/plasma`,
  [SupportedChainId.INK]: `${PARTNER_PROD_BASE_URL}/ink`,
  [SupportedChainId.ROBINHOOD]: `${PARTNER_PROD_BASE_URL}/robinhood`,
  [SupportedChainId.SOLANA]: `${PARTNER_PROD_BASE_URL}/solana`,
}

/**
 * An object containing *partner staging* environment base URLs for each supported `chainId`.
 * Used when apiKey is set and env is staging; requests include X-API-Key header.
 * @see {@link https://partners.barn.cow.fi}
 */
export const ORDER_BOOK_PARTNER_STAGING_CONFIG: ApiBaseUrls = {
  [SupportedChainId.MAINNET]: `${PARTNER_STAGING_BASE_URL}/mainnet`,
  [SupportedChainId.GNOSIS_CHAIN]: `${PARTNER_STAGING_BASE_URL}/xdai`,
  [SupportedChainId.ARBITRUM_ONE]: `${PARTNER_STAGING_BASE_URL}/arbitrum_one`,
  [SupportedChainId.BASE]: `${PARTNER_STAGING_BASE_URL}/base`,
  [SupportedChainId.SEPOLIA]: `${PARTNER_STAGING_BASE_URL}/sepolia`,
  [SupportedChainId.POLYGON]: `${PARTNER_STAGING_BASE_URL}/polygon`,
  [SupportedChainId.AVALANCHE]: `${PARTNER_STAGING_BASE_URL}/avalanche`,
  [SupportedChainId.BNB]: `${PARTNER_STAGING_BASE_URL}/bnb`,
  [SupportedChainId.PLASMA]: `${PARTNER_STAGING_BASE_URL}/plasma`,
  [SupportedChainId.INK]: `${PARTNER_STAGING_BASE_URL}/ink`,
  [SupportedChainId.ROBINHOOD]: `${PARTNER_STAGING_BASE_URL}/robinhood`,
  [SupportedChainId.SOLANA]: `${PARTNER_STAGING_BASE_URL}/solana`,
}

function cleanObjectFromUndefinedValues(obj: Record<string, string>): typeof obj {
  return Object.keys(obj).reduce(
    (acc, key) => {
      const val = obj[key]
      if (typeof val !== 'undefined') acc[key] = val
      return acc
    },
    {} as typeof obj,
  )
}

/**
 * The parameters for the `getOrders` request.
 */
export type GetOrdersRequest = {
  owner: Address
  offset?: number
  limit?: number
}

/**
 * The parameters for the `getTrades` request.
 */
export type GetTradesRequest = {
  owner?: Address
  orderUid?: UID
  offset?: number
  limit?: number
}
// TODO: Review and update the documentation
/**
 * The CoW Protocol OrderBook API client.
 *
 * This is the main entry point for interacting with the CoW Protocol OrderBook API. The main advantage of using
 * this client is the batteries-included approach to interacting with the API. It handles:
 *
 * - Environment configuration (mainnet, staging, etc.)
 * - Rate limiting
 * - Retries
 * - Backoff
 * - Error handling
 * - Request signing
 * - Request validation
 *
 * @example
 *
 * ```typescript
 * import { OrderBookApi, OrderSigningUtils, SupportedChainId } from '@cowprotocol/cow-sdk'
 * import { Web3Provider } from '@ethersproject/providers'
 *
 * const account = 'YOUR_WALLET_ADDRESS'
 * const chainId = 100 // Gnosis chain
 * const provider = new Web3Provider(window.ethereum)
 * const signer = provider.getSigner()
 *
 * const quoteRequest = {
 *   sellToken: '0x6a023ccd1ff6f2045c3309768ead9e68f978f6e1', // WETH gnosis chain
 *   buyToken: '0x9c58bacc331c9aa871afd802db6379a98e80cedb', // GNO gnosis chain
 *   from: account,
 *   receiver: account,
 *   sellAmountBeforeFee: (0.4 * 10 ** 18).toString(), // 0.4 WETH
 *   kind: OrderQuoteSide.kind.SELL,
 * }
 *
 * const orderBookApi = new OrderBookApi({ chainId: SupportedChainId.GNOSIS_CHAIN })
 *
 * async function main() {
 *     const { quote } = await orderBookApi.getQuote(quoteRequest)
 *
 *     const orderSigningResult = await OrderSigningUtils.signOrder(quote, chainId, signer)
 *
 *     const orderId = await orderBookApi.sendOrder({ ...quote, ...orderSigningResult })
 *
 *     const order = await orderBookApi.getOrder(orderId)
 *
 *     const trades = await orderBookApi.getTrades({ orderId })
 *
 *     const orderCancellationSigningResult = await OrderSigningUtils.signOrderCancellations([orderId], chainId, signer)
 *
 *     const cancellationResult = await orderBookApi.sendSignedOrderCancellations({...orderCancellationSigningResult, orderUids: [orderId] })
 *
 *     console.log('Results: ', { orderId, order, trades, orderCancellationSigningResult, cancellationResult })
 * }
 * ```
 *
 * @see {@link Swagger documentation https://api.cow.fi/docs/#/}
 * @see {@link OrderBook API https://github.com/cowprotocol/services}
 */
export class OrderBookApi {
  public context: ApiContext

  private rateLimiter: RateLimiter

  /**
   * Creates a new instance of the CoW Protocol OrderBook API client.
   * @param context - The API context to use. If not provided, the default context will be used.
   */
  constructor(context: PartialApiContext = {}) {
    this.context = { ...DEFAULT_COW_API_CONTEXT, ...context }
    this.rateLimiter = new RateLimiter(context.limiterOpts || DEFAULT_LIMITER_OPTIONS)
  }

  /**
   * Get the version of the API.
   * @param contextOverride Optional context override for this request.
   * @returns The version of the API.
   * @see {@link https://api.cow.fi/docs/#/default/get_api_v1_version}
   */
  getVersion(contextOverride: PartialApiContext = {}): Promise<string> {
    return this.fetch({ path: '/api/v1/version', method: 'GET' }, contextOverride)
  }

  /**
   * Get all the trades for either an `owner` **OR** `orderUid`.
   *
   * Given that an order *may* be partially fillable, it is possible that a discrete order (`orderUid`)
   * may have *multiple* trades. Therefore, this method returns a list of trades, either for *all* the orders
   * of a given `owner`, or for a discrete order (`orderUid`).
   * @param request Either an `owner` or an `orderUid` **MUST** be specified.
   * @param contextOverride Optional context override for this request.
   * @returns A list of trades matching the request.
   */
  getTrades(request: GetTradesRequest, contextOverride: PartialApiContext = {}): Promise<Array<Trade>> {
    if (request.owner && request.orderUid) {
      return Promise.reject(new CowError('Cannot specify both owner and orderId'))
    } else if (!request.owner && !request.orderUid) {
      return Promise.reject(new CowError('Must specify either owner or orderId'))
    }

    const { offset = 0, limit = 10, ...rest } = request

    const params: Record<string, string> = { ...rest, offset: offset.toString(), limit: limit.toString() }

    const query = new URLSearchParams(cleanObjectFromUndefinedValues(params))

    return this.fetch({ path: '/api/v2/trades', method: 'GET', query }, contextOverride)
  }

  /**
   * Get a list of orders for a given `owner`.
   * @param request The request parameters with `request.offset = 0` and `request.limit = 1000` by default.
   * @param contextOverride Optional context override for this request.
   * @returns A list of orders matching the request.
   * @see {@link GetOrdersRequest}
   * @see {@link EnrichedOrder}
   */
  getOrders(
    { owner, offset = 0, limit = 1000 }: GetOrdersRequest,
    contextOverride: PartialApiContext = {},
  ): Promise<Array<EnrichedOrder>> {
    const query = new URLSearchParams(
      cleanObjectFromUndefinedValues({ offset: offset.toString(), limit: limit.toString() }),
    )

    return this.fetch<Array<EnrichedOrder>>(
      { path: `/api/v1/account/${owner}/orders`, method: 'GET', query },
      contextOverride,
    ).then((orders) => {
      return orders.map(transformOrder)
    })
  }

  /**
   * Get a list of orders from a given settlement transaction hash.
   * @param txHash The transaction hash.
   * @param contextOverride Optional context override for this request.
   * @returns A list of orders matching the request.
   * @see {@link EnrichedOrder}
   */
  getTxOrders(txHash: TransactionHash, contextOverride: PartialApiContext = {}): Promise<Array<EnrichedOrder>> {
    return this.fetch<Array<EnrichedOrder>>(
      { path: `/api/v1/transactions/${txHash}/orders`, method: 'GET' },
      contextOverride,
    ).then((orders) => {
      return orders.map(transformOrder)
    })
  }

  /**
   * Get an order by its unique identifier, `orderUid`.
   * @param orderUid The unique identifier of the order.
   * @param contextOverride Optional context override for this request.
   * @returns The order matching the request.
   */
  getOrder(orderUid: UID, contextOverride: PartialApiContext = {}): Promise<EnrichedOrder> {
    return this.fetch<Order>({ path: `/api/v1/orders/${orderUid}`, method: 'GET' }, contextOverride).then((order) => {
      return transformOrder(order)
    })
  }

  /**
   * Get several orders by their unique identifiers in as few requests as possible.
   *
   * The UIDs are sent in batches of 128, the order book's limit per request.
   *
   * **NOTE**: Orders the order book does not know are missing from the result, and the result
   * is not in the order of `orderUids`.
   * @param orderUids The unique identifiers of the orders.
   * @param contextOverride Optional context override for this request.
   * @returns For each order found, either `{ order }` or `{ error: { uid, description } }`.
   */
  getOrdersByUids(orderUids: UID[], contextOverride: PartialApiContext = {}): Promise<Array<OrderByUidResult>> {
    const batches: UID[][] = []
    for (let i = 0; i < orderUids.length; i += MAX_UIDS_PER_REQUEST) {
      batches.push(orderUids.slice(i, i + MAX_UIDS_PER_REQUEST))
    }
    // One limiter for all batches: with `limiterOpts` in the override, each fetch would otherwise get its own
    const rateLimiter = this.getRateLimiter(contextOverride)

    return Promise.all(
      batches.map((batch) =>
        this.fetch<Array<OrderByUidResult>>(
          { path: '/api/v1/orders/by_uids', method: 'POST', body: batch },
          contextOverride,
          rateLimiter,
        ),
      ),
    ).then((responses) =>
      responses.flat().map((item) => ('order' in item ? { order: transformOrder(item.order) } : item)),
    )
  }

  /**
   * Get the order status while open
   */
  getOrderCompetitionStatus(orderUid: UID, contextOverride: PartialApiContext = {}): Promise<CompetitionOrderStatus> {
    return this.fetch({ path: `/api/v1/orders/${orderUid}/status`, method: 'GET' }, contextOverride)
  }

  /**
   * Attempt to get an order by its unique identifier, `orderUid`, from multiple environments.
   *
   * **NOTE**: The environment refers to either `prod` or `staging`. This allows a conveience method to
   * attempt to get an order from both environments, in the event that the order is not found in the
   * environment specified in the context.
   * @param orderUid The unique identifier of the order.
   * @param contextOverride Optional context override for this request.
   * @returns The order matching the request.
   * @throws {OrderBookApiError} If the order is not found in any of the environments.
   */
  getOrderMultiEnv(orderUid: UID, contextOverride: PartialApiContext = {}): Promise<EnrichedOrder> {
    const { env } = this.getContextWithOverride(contextOverride)
    const otherEnvs = ENVS_LIST.filter((i) => i !== env)

    let attemptsCount = 0

    const fallback = (error: Error | OrderBookApiError): Promise<EnrichedOrder> => {
      const nextEnv = otherEnvs[attemptsCount]

      if (error instanceof OrderBookApiError && error.response.status === 404 && nextEnv) {
        attemptsCount++

        return this.getOrder(orderUid, { ...contextOverride, env: nextEnv }).catch(fallback)
      }

      return Promise.reject(error)
    }

    return this.getOrder(orderUid, { ...contextOverride, env }).catch(fallback)
  }

  /**
   * Get a quote for an order.
   * This allows for the calculation of the total cost of an order, including fees, before signing and submitting.
   * @param requestBody The parameters for the order quote request.
   * @param contextOverride Optional context override for this request.
   * @returns A hydrated order matching the request ready to be signed.
   */
  getQuote(requestBody: OrderQuoteRequest, contextOverride: PartialApiContext = {}): Promise<OrderQuoteResponse> {
    return this.fetch({ path: '/api/v1/quote', method: 'POST', body: requestBody }, contextOverride)
  }

  /**
   * Cancel one or more orders.
   *
   * **NOTE**: Cancellation is on a best-effort basis. Orders that are already in the process of being settled
   * (ie. transaction has been submitted to chain by the solver) cannot not be cancelled.
   * **CAUTION**: This method can only be used to cancel orders that were signed using `EIP-712` or `eth_sign (EIP-191)`.
   * @param requestBody Orders to be cancelled and signed instructions to cancel them.
   * @param contextOverride Optional context override for this request.
   * @returns A list of order unique identifiers that were successfully cancelled.
   */
  sendSignedOrderCancellations(
    requestBody: OrderCancellations,
    contextOverride: PartialApiContext = {},
  ): Promise<void> {
    return this.fetch({ path: '/api/v1/orders', method: 'DELETE', body: requestBody }, contextOverride)
  }

  /**
   * Submit an order to the order book.
   * @param requestBody The signed order to be submitted.
   * @param contextOverride Optional context override for this request.
   * @returns The unique identifier of the order.
   */
  sendOrder(requestBody: OrderCreation, contextOverride: PartialApiContext = {}): Promise<UID> {
    return this.fetch({ path: '/api/v1/orders', method: 'POST', body: requestBody }, contextOverride)
  }

  /**
   * Get a quote for a Solana order.
   *
   * Same endpoint and body as {@link getQuote}; the response additionally carries the deployment's
   * sponsored-order funder, which the EVM-generated response type has no field for.
   * @param requestBody The parameters for the order quote request.
   * @param contextOverride Optional context override for this request.
   * @returns A hydrated order matching the request.
   */
  getSolanaQuote(requestBody: OrderQuoteRequest, contextOverride: PartialApiContext = {}): Promise<SolanaQuoteResponse> {
    return this.fetch({ path: '/api/v1/quote', method: 'POST', body: requestBody }, contextOverride)
  }

  /**
   * Submit a sponsored Solana order to the order book.
   *
   * Same endpoint as {@link sendOrder}, different body: a Solana order is created on-chain, so what is
   * posted is the creation transaction itself rather than a signed order struct.
   * @param requestBody The owner-signed creation transaction, base64.
   * @param contextOverride Optional context override for this request.
   * @returns The unique identifier of the order.
   */
  sendSolanaOrder(requestBody: SolanaOrderCreation, contextOverride: PartialApiContext = {}): Promise<UID> {
    return this.fetch({ path: '/api/v1/orders', method: 'POST', body: requestBody }, contextOverride)
  }

  /**
   * Get the native price of a token.
   *
   * **NOTE**: The native price is the price of the token in the native currency of the chain. For example, on Ethereum
   * this would be the price of the token in ETH.
   * @param tokenAddress The address of the ERC-20 token.
   * @param contextOverride Optional context override for this request.
   * @returns The native price of the token.
   */
  getNativePrice(tokenAddress: Address, contextOverride: PartialApiContext = {}): Promise<NativePriceResponse> {
    return this.fetch({ path: `/api/v1/token/${tokenAddress}/native_price`, method: 'GET' }, contextOverride)
  }

  /**
   * Get when the next canonical batch starts.
   *
   * **UNSTABLE**: this operation exists for the CoW Swap frontend. Its path, response, and semantics can change
   * without notice.
   *
   * Orders with `enableWaitForCow` in their app data stay out of auctions until the next canonical batch. A 404
   * means canonical batches are not enabled on this deployment.
   *
   * @param contextOverride Optional context override for this request.
   * @returns The canonical batch schedule: interval, next batch time, seconds until it, and the smallest `validTo`.
   */
  getCanonicalBatchSchedule(contextOverride: PartialApiContext = {}): Promise<CanonicalBatchSchedule> {
    return this.fetch({ path: '/api/v1/canonical_batch_schedule', method: 'GET' }, contextOverride)
  }

  /**
   * Given a user's address, get the total surplus that they have earned.
   * @param address The user's address
   * @param contextOverride Optional context override for this request.
   * @returns Calculated user's surplus
   */
  getTotalSurplus(address: Address, contextOverride: PartialApiContext = {}): Promise<TotalSurplus> {
    return this.fetch({ path: `/api/v1/users/${address}/total_surplus`, method: 'GET' }, contextOverride)
  }

  /**
   * Retrieve the full app data for a given app data hash.
   * @param appDataHash `bytes32` hash of the app data
   * @param contextOverride Optional context override for this request.
   * @returns Full app data that was uploaded
   */
  getAppData(appDataHash: AppDataHash, contextOverride: PartialApiContext = {}): Promise<AppDataObject> {
    return this.fetch({ path: `/api/v1/app_data/${appDataHash}`, method: 'GET' }, contextOverride)
  }

  /**
   * Upload the full app data that corresponds to a given app data hash.
   * @param appDataHash `bytes32` hash of the app data
   * @param fullAppData Full app data to be uploaded
   * @param contextOverride Optional context override for this request.
   * @returns The string encoding of the full app data that was uploaded.
   */
  uploadAppData(
    appDataHash: AppDataHash,
    fullAppData: string,
    contextOverride: PartialApiContext = {},
  ): Promise<AppDataObject> {
    return this.fetch(
      { path: `/api/v1/app_data/${appDataHash}`, method: 'PUT', body: { fullAppData } },
      contextOverride,
    )
  }

  getSolverCompetition(auctionId: number, contextOverride?: PartialApiContext): Promise<SolverCompetitionResponse>

  getSolverCompetition(txHash: string, contextOverride?: PartialApiContext): Promise<SolverCompetitionResponse>

  /**
   * Given an auction id or tx hash, get the details of the solver competition for that auction.
   * @param auctionIdorTx auction id or tx hash corresponding to the auction
   * @param contextOverride Optional context override for this request.
   * @returns An object containing the solver competition details
   */
  getSolverCompetition(
    auctionIdorTx: number | string,
    contextOverride: PartialApiContext = {},
  ): Promise<SolverCompetitionResponse> {
    return this.fetch(
      {
        path: `/api/v2/solver_competition${typeof auctionIdorTx === 'string' ? '/by_tx_hash' : ''}/${auctionIdorTx}`,
        method: 'GET',
      },
      contextOverride,
    )
  }

  /**
   * Generate an API endpoint for an order by its unique identifier, `orderUid`.
   * @param orderUid The unique identifier of the order.
   * @param contextOverride Optional context override for this request.
   * @returns The API endpoint to get the order.
   */
  getOrderLink(orderUid: UID, contextOverride?: PartialApiContext): string {
    const context = this.getContextWithOverride(contextOverride ?? {})
    return this.getApiBaseUrls(context)[context.chainId] + `/api/v1/orders/${orderUid}`
  }

  /**
   * Apply an override to the context for a request.
   * @param contextOverride Optional context override for this request.
   * @returns New context with the override applied.
   */
  private getContextWithOverride(contextOverride: PartialApiContext = {}): ApiContext {
    return { ...this.context, ...contextOverride }
  }

  /**
   * Get the base URLs for the API endpoints given the context.
   * Uses partner URLs when apiKey is set (and no custom baseUrls override).
   * @param context The merged API context for the request.
   * @returns The base URLs for the API endpoints.
   */
  private getApiBaseUrls(context: ApiContext): ApiBaseUrls {
    if (context.baseUrls) return context.baseUrls
    if (context.apiKey) {
      return context.env === 'prod' ? ORDER_BOOK_PARTNER_PROD_CONFIG : ORDER_BOOK_PARTNER_STAGING_CONFIG
    }
    return context.env === 'prod' ? ORDER_BOOK_PROD_CONFIG : ORDER_BOOK_STAGING_CONFIG
  }

  /**
   * Get the rate limiter for a request: a new one when the override sets `limiterOpts`, else the instance's.
   * @param contextOverride Optional context override for this request.
   * @returns The rate limiter to use.
   */
  private getRateLimiter(contextOverride: PartialApiContext): RateLimiter {
    return contextOverride.limiterOpts ? new RateLimiter(contextOverride.limiterOpts) : this.rateLimiter
  }

  /**
   * Make a request to the API.
   * @param params The parameters for the request.
   * @param contextOverride Optional context override for this request.
   * @param rateLimiter The rate limiter to use, for requests that must share one.
   * @returns The response from the API.
   */
  private fetch<T>(
    params: FetchParams,
    contextOverride: PartialApiContext = {},
    rateLimiter = this.getRateLimiter(contextOverride),
  ): Promise<T> {
    const context = this.getContextWithOverride(contextOverride)
    const { chainId, backoffOpts: _backoffOpts, apiKey, bearerToken } = context
    const baseUrl = this.getApiBaseUrls(context)[chainId]
    const backoffOpts = _backoffOpts || DEFAULT_BACKOFF_OPTIONS
    const additionalHeaders = {
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined),
      ...(apiKey ? { 'X-API-Key': apiKey } : undefined),
    }

    log(`Fetching OrderBook API: ${baseUrl}${params.path}. Params: ${JSON.stringify(params, jsonWithBigintReplacer)}`)

    return request(baseUrl, params, rateLimiter, backoffOpts, additionalHeaders)
  }
}
