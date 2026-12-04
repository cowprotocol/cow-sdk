import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js'

/**
 * Priority fee the order book refuses a sponsored creation above, in lamports. A deployment may
 * configure its own; this is the code default, and only a fee strictly above it is refused.
 */
export const SPONSORED_PRIORITY_FEE_CEILING_LAMPORTS = 100_000

/** Micro-lamports per compute unit a resolved price never falls below, whatever recent blocks report. */
export const DEFAULT_COMPUTE_UNIT_PRICE_MICRO_LAMPORTS = 50_000

/** Lamports a resolved budget keeps its priority fee under. */
export const DEFAULT_MAX_PRIORITY_FEE_LAMPORTS = 5_000

/**
 * Compute units budgeted when the bundle cannot be simulated. Covers the heaviest of 200 sampled
 * creations (26,248 units) together with the wallet guard instructions appended to it (15,234).
 *
 * Sized for one order creation, so it is the wrong default for a bundle of unbounded length — see
 * {@link ResolveSolanaComputeBudgetParams.fallbackUnitLimit}.
 */
export const FALLBACK_COMPUTE_UNIT_LIMIT = 60_000

const MAX_COMPUTE_UNIT_LIMIT = 1_400_000

// What the runtime grants a non-builtin instruction in a transaction that sets no limit of its own.
// A builtin one is granted 3,000, so counting every instruction at this rate only ever over-budgets.
const RUNTIME_DEFAULT_UNITS_PER_INSTRUCTION = 200_000

/**
 * An upper bound on the compute units the runtime would grant `instructionCount` instructions on its
 * own, had the transaction set no limit at all. Every instruction is counted at the non-builtin
 * allowance, which an instruction count alone cannot tell apart from a builtin one.
 *
 * Budgeting this as the fallback leaves a bundle no worse off than it was before anyone set a limit
 * for it, which is what a caller bundling a batch it cannot size wants: pinning a limit replaces the
 * runtime's per-instruction allowance with one flat number, and a batch capped below what it
 * consumes fails on-chain after the user has signed and paid for it.
 *
 * It is not free. {@link resolveSolanaComputeBudget} holds the priority fee under its ceiling by
 * lowering the unit price, so a limit this large raises the fee *to* that ceiling and drops the
 * price per unit along with it — at `maxPriorityFeeLamports` of 5,000 a 60,000-unit budget pays
 * 3,000 lamports at 50,000 µL/unit, and a 1,400,000-unit one pays the full 5,000 at 3,571. Since
 * validators rank by price per unit, such a transaction pays the most it is allowed to and is still
 * ranked low. That is the trade for not failing outright, and it is worth making only where the
 * bundle genuinely cannot be sized.
 */
export function getRuntimeDefaultComputeUnitLimit(instructionCount: number): number {
  return clampUnitLimit(Math.max(1, Math.floor(instructionCount)) * RUNTIME_DEFAULT_UNITS_PER_INSTRUCTION)
}

// Above the cap the runtime grants the maximum but `resolveSolanaComputeBudget` still divides the fee
// ceiling by the raw number, so the transaction would underpay the ceiling it is held to; at zero that
// division has no result at all, and a zero limit is rejected on-chain regardless.
function clampUnitLimit(units: number): number {
  return Math.min(Math.max(1, units), MAX_COMPUTE_UNIT_LIMIT)
}

const DEFAULT_RPC_TIMEOUT_MS = 3_000

// Simulation measures our own bundle. Phantom and Solflare append Lighthouse guard instructions to the
// transaction the user signs, and those execute under this same limit; the costliest of those seen
// across 200 sampled creations took 15,234 units.
const SIMULATED_UNITS_MARGIN = 1.5
const WALLET_GUARD_UNITS = 25_000

// `getRecentPrioritizationFees` reports one fee per recent slot, most of them zero on an idle network.
const PRIORITIZATION_FEE_PERCENTILE = 0.75
const MAX_LOCKED_WRITABLE_ACCOUNTS = 128

export interface SolanaComputeBudget {
  /** Compute units the transaction may consume, as `SetComputeUnitLimit` sets them. */
  unitLimit: number
  /** Micro-lamports charged per compute unit, as `SetComputeUnitPrice` sets them. */
  unitPriceMicroLamports: number
}

export interface ResolveSolanaComputeBudgetParams {
  /** The bundle the budget is for, without its compute budget instructions. */
  instructions: TransactionInstruction[]
  /** Fee payer of the transaction carrying `instructions`: the sponsor on a sponsored order. */
  feePayer: PublicKey
  /** Skips the network's recent-fee lookup and prices the units at this instead. */
  unitPriceMicroLamports?: number
  /** Defaults to {@link DEFAULT_MAX_PRIORITY_FEE_LAMPORTS}. The price is lowered to respect it. */
  maxPriorityFeeLamports?: number
  /** How long each lookup may take before its fallback is used, in ms. Defaults to 3,000. */
  rpcTimeoutMs?: number
  /**
   * Units budgeted when the simulation below cannot size the bundle. Defaults to
   * {@link FALLBACK_COMPUTE_UNIT_LIMIT} and capped at the runtime maximum of 1,400,000. The default
   * fits one order creation — a caller bundling more than that should pass
   * {@link getRuntimeDefaultComputeUnitLimit} of its instruction count instead, or an unsimulated
   * bundle is capped below what it consumes.
   */
  fallbackUnitLimit?: number
}

/** Lamports the priority fee of a transaction carrying `budget` costs its fee payer. */
export function getPriorityFeeLamports({ unitLimit, unitPriceMicroLamports }: SolanaComputeBudget): number {
  return Math.ceil((unitLimit * unitPriceMicroLamports) / 1_000_000)
}

/**
 * The `SetComputeUnitLimit` and `SetComputeUnitPrice` instructions for `budget`, to prepend to a
 * transaction's own instructions.
 *
 * Both, never one: a wallet asked to sign a transaction that carries no compute budget adds its own,
 * and on a sponsored order that spends the funder's lamports rather than the signer's — enough of
 * them to be refused by the ceiling above. Phantom leaves the fee alone once both are present, and
 * the MetaMask Solana snap re-estimates the limit when only one is.
 */
export function buildComputeBudgetInstructions({
  unitLimit,
  unitPriceMicroLamports,
}: SolanaComputeBudget): TransactionInstruction[] {
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units: unitLimit }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: unitPriceMicroLamports }),
  ]
}

/**
 * Prices `instructions` for the network they are about to be sent to: the limit from simulating them,
 * the price from what recent blocks actually paid, and the two together held under
 * `maxPriorityFeeLamports` so the order book accepts the placement.
 *
 * Falls back to `fallbackUnitLimit` and to {@link DEFAULT_COMPUTE_UNIT_PRICE_MICRO_LAMPORTS} when a
 * lookup fails or outlasts `rpcTimeoutMs` — an unpriced budget is still worth setting, since it is
 * what stops the wallet from setting one, and a hung RPC must not hold up the signature it runs
 * ahead of.
 *
 * Costs two concurrent RPC calls, so resolve a budget before taking the blockhash the user's signing
 * window is counted from.
 */
export async function resolveSolanaComputeBudget(
  connection: Connection,
  {
    instructions,
    feePayer,
    unitPriceMicroLamports,
    maxPriorityFeeLamports,
    rpcTimeoutMs,
    fallbackUnitLimit,
  }: ResolveSolanaComputeBudgetParams,
): Promise<SolanaComputeBudget> {
  const maxPriorityFee = maxPriorityFeeLamports ?? DEFAULT_MAX_PRIORITY_FEE_LAMPORTS
  const timeoutMs = rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS
  const fallbackLimit = clampUnitLimit(fallbackUnitLimit ?? FALLBACK_COMPUTE_UNIT_LIMIT)

  const [unitLimit, price] = await Promise.all([
    withTimeout(simulateUnitLimit(connection, instructions, feePayer, fallbackLimit), timeoutMs, fallbackLimit),
    unitPriceMicroLamports ??
      withTimeout(
        fetchUnitPrice(connection, instructions, feePayer),
        timeoutMs,
        DEFAULT_COMPUTE_UNIT_PRICE_MICRO_LAMPORTS,
      ),
  ])

  const affordablePrice = Math.floor((maxPriorityFee * 1_000_000) / unitLimit)

  return { unitLimit, unitPriceMicroLamports: Math.floor(Math.max(0, Math.min(price, affordablePrice))) }
}

async function simulateUnitLimit(
  connection: Connection,
  instructions: TransactionInstruction[],
  feePayer: PublicKey,
  fallbackUnitLimit: number,
): Promise<number> {
  try {
    // Without a limit of its own the simulation is capped at the runtime default and reports that cap
    // rather than what the bundle costs, and the blockhash the node substitutes needs a placeholder.
    const message = new TransactionMessage({
      payerKey: feePayer,
      recentBlockhash: PublicKey.default.toBase58(),
      instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: MAX_COMPUTE_UNIT_LIMIT }), ...instructions],
    }).compileToV0Message()

    const { value } = await connection.simulateTransaction(new VersionedTransaction(message), {
      sigVerify: false,
      replaceRecentBlockhash: true,
    })

    if (value.err || !value.unitsConsumed) return fallbackUnitLimit

    return clampUnitLimit(Math.ceil(value.unitsConsumed * SIMULATED_UNITS_MARGIN) + WALLET_GUARD_UNITS)
  } catch {
    return fallbackUnitLimit
  }
}

async function fetchUnitPrice(
  connection: Connection,
  instructions: TransactionInstruction[],
  feePayer: PublicKey,
): Promise<number> {
  try {
    const fees = await connection.getRecentPrioritizationFees({
      lockedWritableAccounts: getWritableAccounts(instructions, feePayer),
    })
    const recent = fees.map(({ prioritizationFee }) => prioritizationFee)

    return Math.max(DEFAULT_COMPUTE_UNIT_PRICE_MICRO_LAMPORTS, percentile(recent, PRIORITIZATION_FEE_PERCENTILE))
  } catch {
    return DEFAULT_COMPUTE_UNIT_PRICE_MICRO_LAMPORTS
  }
}

// The fee payer is write-locked by every transaction, and on a sponsored order it is the funder — the one
// account every other placement contends for, so leaving it out prices away the contention that matters.
function getWritableAccounts(instructions: TransactionInstruction[], feePayer: PublicKey): PublicKey[] {
  const writable = new Map<string, PublicKey>([[feePayer.toBase58(), feePayer]])

  for (const { keys } of instructions) {
    for (const { pubkey, isWritable } of keys) {
      if (isWritable) writable.set(pubkey.toBase58(), pubkey)
    }
  }

  return [...writable.values()].slice(0, MAX_LOCKED_WRITABLE_ACCOUNTS)
}

// A rejected lookup is already handled where it is made; this covers one that never settles at all,
// which `catch` cannot, and which would otherwise hold the wallet prompt open indefinitely.
async function withTimeout<T>(work: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      work,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b)

  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0
}
