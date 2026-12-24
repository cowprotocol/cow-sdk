import { PublicKey, PublicKeyInitData, TransactionInstruction } from '@solana/web3.js'
import type { cowAppDataLatestScheme as latest } from '@cowprotocol/sdk-app-data'
import type { CowEnv } from '@cowprotocol/sdk-config'
import type { OrderKind, PriceQuality, SolanaQuoteCosts } from '@cowprotocol/sdk-order-book'

import { SolanaOrderIntent } from './orderIntent'

export interface SolanaQuoteParameters {
  ownerAddress: PublicKeyInitData
  sellTokenAddress: PublicKeyInitData
  sellTokenDecimals: number
  buyTokenAddress: PublicKeyInitData
  buyTokenDecimals: number
  /** Sell-side amount for a SELL order, buy-side amount for a BUY order. */
  amount: bigint
  kind: OrderKind
  priceQuality?: PriceQuality
  receiverAddress?: PublicKeyInitData
  partiallyFillable?: boolean
  /** Order lifetime from now, in seconds. Defaults to 30 minutes. */
  validForSeconds?: number
  /** Slippage tolerance to sign, in basis points. Defaults to the one the quote reports. */
  slippageBps?: number
  /** Recipients are base58 Solana addresses. Only a `volumeBps` fee is deducted from the signed amounts.
   * Overridden by `advancedSettings.appData.metadata.partnerFee`. */
  partnerFee?: latest.PartnerFee
  /** Identifies the integrator in the order's app-data doc. Overridden by `advancedSettings.appData.appCode`. */
  appCode: string
  /** Token program owning `sellMint`'s accounts (classic SPL Token vs Token-2022). Required: the
   * associated token account address is a PDA of `(owner, tokenProgram, mint)`, so the wrong program
   * names an account that cannot exist for the mint. */
  sellTokenProgramId: PublicKeyInitData
  /** Same as `sellTokenProgramId`, for `buyMint`. */
  buyTokenProgramId: PublicKeyInitData
}

export interface SolanaQuote {
  intent: SolanaOrderIntent
  intentBytes: Uint8Array
  /** SHA-256 of `intentBytes`; also the order's uid and the order PDA's seed. */
  uid: Uint8Array
  orderPda: PublicKey
  programId: PublicKey
  /** Deployment `programId` belongs to. Re-deriving `orderPda` needs it: the seed carries the program
   * version, so pairing one env's id with another's seed yields a PDA that program never signs as. */
  env?: CowEnv
  /** Token program owning `intent.buyMint`'s accounts, as resolved at quote time — needed to re-derive
   * `buyTokenAccount`'s associated token address if `receiver` is overridden when posting. */
  buyTokenProgramId: PublicKey
  /** Pays for a sponsored order on this deployment — pass it as `sponsor` to `buildSolanaSwapOrder`
   * and name it as the transaction's fee payer. Absent when the deployment has no sponsoring. */
  funder?: PublicKey
  /** The costs the quote netted out of `intent`'s amounts, as the API reported them. Absent on a
   * deployment that does not report them. */
  costs?: SolanaQuoteCosts
}

/** Signs and submits an order creation as one transaction, carrying `instructions` in the order given;
 * supplied by the caller since this SDK has no bound Solana wallet/signer (unlike the EVM adapter). */
export type SolanaSignAndSend = (instructions: TransactionInstruction[]) => Promise<{ signature: string }>
