import type { SupportedChainId } from '@cowprotocol/sdk-config'
import type { OrderStatus } from '@cowprotocol/sdk-order-book'

import type { ProgrammaticOrderStatus } from './types'

export type TwapVariant = 'twap' | 'dca'

/** Input for querying TWAP orders. */
export interface GetTwapOrdersParams {
  /** EOA or Safe that created the TWAP order. Do not pass a CoWShed proxy address. */
  resolvedOwner: string
  /** Chain containing the TWAP orders. */
  chainId: SupportedChainId
  /** Return only orders updated at or after this indexer block. */
  updatedAtBlockGte?: bigint
  /** Filter by variant before pagination. Omit to include both variants. */
  twapVariant?: TwapVariant
}

/** Input for querying one TWAP order. */
export interface GetTwapOrderParams {
  /** Parent event ID. Unique within a chain. */
  eventId: string
  /** Chain containing the TWAP order. */
  chainId: SupportedChainId
}

/** Input for querying one page of TWAP part orders. */
export interface GetTwapPartOrdersParams {
  /** Parent event ID returned by `getTwapOrders`. */
  eventId: string
  /** Chain containing the part orders. */
  chainId: SupportedChainId
}

/**
 * Indexer status of a TWAP part order, including unconfirmed candidates.
 *
 * Unlike `OrderStatus` from `@cowprotocol/sdk-order-book`, this API reports
 * `unfilled` when an order leaves the orderbook without settling, and does not
 * report `presignaturePending`.
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/schema/tables.ts#L36-L42
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/src/api/gql-docs/discrete-order.ts
 */
export type TwapPartOrderStatus =
  | OrderStatus.OPEN
  | OrderStatus.FULFILLED
  | OrderStatus.EXPIRED
  | OrderStatus.CANCELLED
  | 'unfilled'
  | 'unconfirmed'

/**
 * Schedule for a TWAP order. Unlike {@link TwapStruct}, `effectiveStartTime`
 * uses the creation block timestamp when the on-chain `t0` value is zero.
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/docs/supported-order-types.md#twap-time-weighted-average-price
 * @see https://github.com/cowprotocol/composable-cow/blob/main/src/types/twap/libraries/TWAPOrder.sol#L31-L42
 */
export interface TwapSchedule {
  sellToken: string
  buyToken: string
  receiver: string
  partSellAmount: bigint
  minPartLimit: bigint
  /** Effective Unix start time in seconds. */
  effectiveStartTime: number
  numberOfParts: number
  /** Seconds between consecutive parts. */
  timeBetweenParts: number
  /** Part validity in seconds; zero means the full interval. */
  durationOfPart: number
  appData: string
}

/**
 * Part order generated for one scheduled part.
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/src/api/gql-docs/discrete-order.ts
 */
export interface TwapPartOrder {
  orderUid: string
  status: TwapPartOrderStatus
  sellAmount: bigint
  buyAmount: bigint
  feeAmount: bigint
  /** Unix expiry time in seconds. */
  validTo: number | null
  /** Unix creation time in seconds. */
  createdAt: number
  executedSellAmount: bigint | null
  executedBuyAmount: bigint | null
  /** @deprecated Always zero: use `executedFee` for actual execution fees. */
  executedFeeAmount: bigint
  executedFee: bigint | null
}

export interface TwapExecutedAmounts {
  /** Execution totals for all part orders. */
  executedSellAmount: bigint
  executedBuyAmount: bigint
  /** @deprecated Always zero: use `executedFee` for actual execution fees. */
  executedFeeAmount: bigint
  executedFee: bigint
}

/**
 * TWAP order with its schedule and execution totals.
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/src/api/gql-docs/conditional-order-generator.ts
 * @see https://github.com/cowprotocol/cow-programmatic-orders-api/blob/main/src/api/gql-docs/owner-mapping.ts
 */
export interface TwapOrder {
  /** Creation event ID. Unique within a chain. */
  eventId: string
  /** ComposableCoW order hash. More than one creation event can have the same hash. */
  hash: string
  chainId: SupportedChainId
  /** Address that owns the generated CoW orders: a CoWShed proxy or Safe. */
  owner: string
  /** EOA behind a known CoWShed proxy, or `owner` for a Safe. */
  resolvedOwner: string
  /** TWAP status derived from its lifecycle, schedule, and executed amounts. */
  status: TwapStatus
  /** Indexer lifecycle: Active, Cancelled, or Completed. Completed means no more parts can be produced. */
  lifecycleStatus: ProgrammaticOrderStatus
  /** Variant derived from the indexed parent salt, when available. */
  twapVariant?: TwapVariant
  /** Unix creation time in seconds. */
  createdAt: number
  /** Hash of the transaction that created the TWAP order. */
  txHash: string
  /** Block in which the indexer last updated this TWAP or one of its part orders. */
  updatedAtBlock: bigint
  /** Number of known parts, including unconfirmed candidates, without duplicates. */
  partOrdersCount: number
  schedule: TwapSchedule
  executedAmounts: TwapExecutedAmounts
}

/** User-facing execution state derived from the parent and its aggregate fills. */
export type TwapStatus = 'open' | 'filled' | 'partiallyFilled' | 'expired' | 'cancelled'

/** Parent fields required to derive execution status from the indexer lifecycle. */
export interface DeriveTwapStatusParams {
  lifecycleStatus: TwapOrder['lifecycleStatus']
  executedAmounts: Pick<TwapExecutedAmounts, 'executedSellAmount'>
  schedule: Pick<TwapSchedule, 'partSellAmount' | 'numberOfParts' | 'effectiveStartTime' | 'timeBetweenParts'>
}
