import { ADDITIONAL_TARGET_CHAINS_MAP, ALL_SUPPORTED_CHAINS_MAP } from './const'
import {
  AdditionalTargetChainId,
  ChainId,
  ChainInfo,
  EvmChainInfo,
  EvmChains,
  NonEvmChainInfo,
  NonEvmChains,
  SupportedChainId,
  TargetChainId,
} from './types'

/**
 * Type guard to check if a chain ID represents an EVM chain.
 *
 * @param chainId - The chain ID to check
 * @returns True if the chain ID is in the EvmChains enum, false otherwise
 */
export function isEvmChain(chainId: ChainId): chainId is EvmChains {
  return chainId in EvmChains;
}

/**
 * Whether a new storage slot costs about 110k gas (EIP-8037) instead of 22k on this chain, now or from a scheduled fork.
 *
 * Gas limits signed into orders must be higher on these chains, because an order signed before the fork can fill after it.
 *
 * @param chainId - The chain ID to check
 * @returns True if the chain has, or is scheduled to have, the EIP-8037 storage pricing
 */
export function isStateGasChain(chainId: ChainId): boolean {
  return chainId === SupportedChainId.MAINNET || chainId === SupportedChainId.SEPOLIA
}

/**
 * Type guard to check if a chain ID represents an Non EVM chain
 *
 * @param chainId - The chain ID to check
 * @returns True if the chain ID is chainId is Non EVM chain (EVM chain), false otherwise
 */
export function isNonEvmChain(chainId: ChainId): chainId is NonEvmChains {
  return chainId in NonEvmChains
}

/**
 * Type guard to check if a chain ID represents BTC chain
 *
 * @param chainId - The chain ID to check
 * @returns True if the chain ID is BTC, false otherwise
 */
export function isBtcChain(chainId: ChainId): chainId is NonEvmChains.BITCOIN {
  return chainId === NonEvmChains.BITCOIN;
}

/**
 * Type guard to check if a chain ID represents Solana chain
 *
 * @param chainId - The chain ID to check
 * @returns True if the chain ID is Solana, false otherwise
 */
export function isSolanaChain(chainId: ChainId): chainId is SupportedChainId.SOLANA {
  return chainId === SupportedChainId.SOLANA;
}

/**
 * Type guard to check if a ChainInfo object represents an EVM chain.
 *
 * @param chainInfo - The chain info to check
 * @returns True if the chain info is for an EVM chain, false otherwise
 */
export function isEvmChainInfo(chainInfo: ChainInfo): chainInfo is EvmChainInfo {
  return isEvmChain(chainInfo.id)
}

/**
 * Type guard to check if a ChainInfo object represents a non-EVM chain.
 *
 * @param chainInfo - The chain info to check
 * @returns True if the chain info is for a non-EVM chain, false otherwise
 */
export function isNonEvmChainInfo(chainInfo: ChainInfo): chainInfo is NonEvmChainInfo {
  return isNonEvmChain(chainInfo.id)
}

/**
 * Return the chain info for a given chain id or undefined if the chain is not known (not supported by CoW Protocol or the bridge providers).
 * @param chainId
 */
export function getChainInfo(chainId: ChainId): ChainInfo | undefined {
  if (isSupportedChain(chainId)) {
    return ALL_SUPPORTED_CHAINS_MAP[chainId]
  }

  if (isAdditionalTargetChain(chainId)) {
    return ADDITIONAL_TARGET_CHAINS_MAP[chainId]
  }

  // Unknown chain
  return undefined
}

/**
 * Return the internal CoW Protocol identifier for a chain.
 *
 * This is used by internal services, metrics labels, and database names.
 */
export function getInternalChainId(chainId: ChainId): string | undefined {
  return getChainInfo(chainId)?.internalId
}

/**
 * @deprecated use `getInternalChainId` instead.
 */
export function getInternalId(chainId: ChainId): string | undefined {
  return getChainInfo(chainId)?.internalId
}

/**
 * Check if the chain is supported by CoW Protocol.
 */
export function isSupportedChain(chainId: ChainId): chainId is SupportedChainId {
  return chainId in SupportedChainId
}

/**
 * Check if the chain is supported by the bridge providers.
 */
export function isAdditionalTargetChain(chainId: ChainId): chainId is AdditionalTargetChainId {
  return chainId in AdditionalTargetChainId
}

/**
 * Check if the chain is supported by CoW Swap or the bridge providers.
 */
export function isTargetChainId(chainId: ChainId): chainId is TargetChainId {
  return isSupportedChain(chainId) || isAdditionalTargetChain(chainId)
}

export function isZkSyncChain(chainId: ChainId): boolean {
  if (!isEvmChain(chainId)) return false
  return Boolean((getChainInfo(chainId) as EvmChainInfo | undefined)?.isZkSync)
}

/**
 * Check if the chain is under development.
 * @param chainId
 */
export function isChainUnderDevelopment(chainId: ChainId): boolean {
  return Boolean(getChainInfo(chainId)?.isUnderDevelopment)
}

/**
 * Check if the chain is deprecated (no new trading; chain remains for history/Explorer).
 * @param chainId
 */
export function isChainDeprecated(chainId: ChainId): boolean {
  return Boolean(getChainInfo(chainId)?.isDeprecated)
}
