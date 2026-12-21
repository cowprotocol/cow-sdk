import { PublicKey } from '@solana/web3.js'
import { OrderKind } from '@cowprotocol/sdk-order-book'

/**
 * TS port of `cow-settlement-interface`'s order intent (interface/src/data/intent.rs, v0.5).
 * The fields are the flat ones the encoding is made of; the Rust side groups each side into a
 * `TokenAsset`/`Asset`, but only in Rust — the bytes on the wire did not move. Keep them in sync if
 * that ever changes.
 */
export interface SolanaOrderIntent {
  owner: PublicKey
  // Token account the sell-side funds are pulled from. Implicitly
  // encodes the spender. The settlement state PDA must hold the SPL
  // `delegate` on this account for the order to be settleable.
  // This token account must be owned by the intent owner. An intent
  // that doesn't satisfy this property will be rejected.
  sellTokenAccount: PublicKey
  sellMint: PublicKey
  // Token account that receives the buy-side proceeds. Implicitly
  // encodes the recipient.
  buyTokenAccount: PublicKey
  buyMint: PublicKey
  /** Must be greater than zero: the settlement program rejects orders that sell nothing. */
  sellAmount: bigint
  /** Must be greater than zero: the settlement program rejects orders that buy nothing. */
  buyAmount: bigint
  /** Unix timestamp seconds. */
  validTo: number
  kind: OrderKind
  partiallyFillable: boolean
  /** Exactly 32 bytes, opaque to the settlement program. */
  appData: Uint8Array
}

/** Canonical byte size of an encoded `OrderIntent`, per `EncodedOrderIntent::SIZE` in the Rust source. */
export const ENCODED_ORDER_INTENT_SIZE = 213

// Bit 0 is reserved for off-chain orders and must stay clear: the program rejects a flags byte
// carrying any reserved bit, since one order would otherwise have several encodings and uids.
const FLAG_KIND_BUY = 1 << 1
const FLAG_PARTIALLY_FILLABLE = 1 << 2

/**
 * Encodes a `SolanaOrderIntent` into the 213-byte layout the settlement program reads, byte-for-byte
 * matching `EncodedOrderIntent::from(&OrderIntent)` in `cow-settlement-interface`.
 */
/** Inclusive upper bound of a u32, matching the wire width of `validTo` in `EncodedOrderIntent`. */
const MAX_VALID_TO = 0xffffffff
/** Inclusive upper bound of a u64, the wire width of both amounts; `setBigUint64` wraps anything above it. */
const MAX_AMOUNT = 0xffffffffffffffffn

export function encodeOrderIntent(intent: SolanaOrderIntent): Uint8Array {
  if (intent.appData.length !== 32) {
    throw new Error('appData must be exactly 32 bytes')
  }
  if (!Number.isInteger(intent.validTo) || intent.validTo < 0 || intent.validTo > MAX_VALID_TO) {
    throw new Error(`validTo must be an integer between 0 and ${MAX_VALID_TO}`)
  }
  if (intent.sellAmount <= 0n || intent.buyAmount <= 0n) {
    throw new Error('sellAmount and buyAmount must both be greater than zero')
  }
  if (intent.sellAmount > MAX_AMOUNT || intent.buyAmount > MAX_AMOUNT) {
    throw new Error(`sellAmount and buyAmount must not exceed ${MAX_AMOUNT}`)
  }

  const bytes = new Uint8Array(ENCODED_ORDER_INTENT_SIZE)
  const view = new DataView(bytes.buffer)
  let offset = 0

  const writePubkey = (pubkey: PublicKey): void => {
    bytes.set(pubkey.toBytes(), offset)
    offset += 32
  }
  const writeU64LE = (value: bigint): void => {
    view.setBigUint64(offset, value, true)
    offset += 8
  }

  writePubkey(intent.owner)
  writePubkey(intent.sellTokenAccount)
  writePubkey(intent.sellMint)
  writePubkey(intent.buyTokenAccount)
  writePubkey(intent.buyMint)
  writeU64LE(intent.sellAmount)
  writeU64LE(intent.buyAmount)

  view.setUint32(offset, intent.validTo, true)
  offset += 4

  let flags = 0
  if (intent.kind === OrderKind.BUY) flags |= FLAG_KIND_BUY
  if (intent.partiallyFillable) flags |= FLAG_PARTIALLY_FILLABLE
  bytes[offset] = flags
  offset += 1

  bytes.set(intent.appData, offset)

  return bytes
}

/**
 * SHA-256 of the encoded intent bytes — doubles as the order UID and the middle seed of the order PDA
 * (`OrderIntent::uid()` in the Rust source). Uses the Web Crypto API (available in both Node 20+ and
 * browsers) rather than a new hashing dependency.
 */
export async function hashOrderIntent(encoded: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return new Uint8Array(digest)
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Formats a uid as an order id in the same "0x"-prefixed form the order-book API returns in
 * `EnrichedOrder.uid` (matching EVM order uids). Code that looks an order up by the API's uid
 * (reducer batch actions, notifications, etc.) needs this to match whatever id was stored locally.
 */
export function toOrderId(uid: Uint8Array): string {
  return `0x${toHex(uid)}`
}
