import { EnrichedOrder } from '@cowprotocol/sdk-order-book'
import { ChainId, ChainInfo, EvmCall, TokenInfo } from '@cowprotocol/sdk-config'

import {
  BridgeDeposit,
  BridgeHook,
  BridgeProviderInfo,
  BridgeQuoteResult,
  BridgeStatusResult,
  BridgingDepositParams,
  GetProviderBuyTokens,
  HookBridgeProvider,
} from '../../types'
import { HOOK_DAPP_BRIDGE_PROVIDER_PREFIX, RAW_PROVIDERS_FILES_PATH } from '../../const'
import { BridgeProviderError, BridgeProviderQuoteError, BridgeQuoteErrors } from '../../errors'
import { getBridgingStatusFromEvents } from './getBridgingStatusFromEvents'
import { AcrossStatus, AcrossStatusAPIResponse, BungeeEvent, BungeeEventsAPIResponse } from './types'

export const BUNGEE_HOOK_DAPP_ID = `${HOOK_DAPP_BRIDGE_PROVIDER_PREFIX}/bungee`

const BUNGEE_EVENTS_API_URL = 'https://microservices.socket.tech/loki'
const ACROSS_API_URL = 'https://app.across.to/api'

export interface BungeeBridgeProviderOptions {
  apiOptions?: {
    eventsApiBaseUrl?: string
    acrossApiBaseUrl?: string
  }
}

const providerType = 'HookBridgeProvider' as const

/**
 * Read-only provider for orders that were already bridged through Bungee.
 *
 * Bungee no longer serves quotes for CoW, so this provider never offers a route: it returns no networks, tokens or
 * intermediate tokens, and every quote and hook method throws `NO_ROUTES`. It only resolves the bridging params and
 * status of past orders, from Bungee's events API (and Across's status API for Across routes).
 *
 * Bungee's events API only keeps about 6 months of history: older orders come back with no events, so
 * `getBridgingParams` returns null and `getStatus` returns UNKNOWN for them.
 *
 * TODO(2027-06): the last Bungee orders were placed on 2026-12-14, so this provider can be removed completely
 * once they age out of that window (mid-June 2027).
 */
export class BungeeBridgeProvider implements HookBridgeProvider<BridgeQuoteResult> {
  type = providerType

  info: BridgeProviderInfo = {
    name: 'Bungee',
    logoUrl: `${RAW_PROVIDERS_FILES_PATH}/bungee/bungee-logo.png`,
    dappId: BUNGEE_HOOK_DAPP_ID,
    website: 'https://www.bungee.exchange',
    type: providerType,
  }

  constructor(private readonly options: BungeeBridgeProviderOptions = {}) {}

  async getNetworks(): Promise<ChainInfo[]> {
    return []
  }

  async getBuyTokens(): Promise<GetProviderBuyTokens> {
    return { tokens: [], isRouteAvailable: false }
  }

  async getIntermediateTokens(): Promise<TokenInfo[]> {
    return []
  }

  async getQuote(): Promise<BridgeQuoteResult> {
    throw noRoutesError()
  }

  // The quote flow still reaches the hook methods when intermediate tokens were cached before Bungee went read-only
  async getGasLimitEstimationForHook(): Promise<number> {
    throw noRoutesError()
  }

  async getUnsignedBridgeCall(): Promise<EvmCall> {
    throw noRoutesError()
  }

  async getSignedHook(): Promise<BridgeHook> {
    throw noRoutesError()
  }

  async decodeBridgeHook(): Promise<BridgeDeposit> {
    throw new Error('Not implemented')
  }

  async getBridgingParams(
    _chainId: ChainId,
    order: EnrichedOrder,
    _txHash: string,
  ): Promise<{ params: BridgingDepositParams; status: BridgeStatusResult } | null> {
    const orderId = order.uid
    const events = await this.getEvents(orderId)
    const event = events[0]

    if (!event) return null

    const status = await getBridgingStatusFromEvents(events, (depositTxHash) => this.getAcrossStatus(depositTxHash))

    const params: BridgingDepositParams = {
      inputTokenAddress: event.srcTokenAddress,
      outputTokenAddress: event.destTokenAddress,
      inputAmount: BigInt(event.srcAmount),
      outputAmount: event.destAmount ? BigInt(event.destAmount) : null,
      owner: event.sender,
      quoteTimestamp: null,
      fillDeadline: null,
      recipient: event.recipient,
      sourceChainId: event.fromChainId,
      destinationChainId: event.toChainId,
      bridgingId: orderId,
    }

    return { params, status }
  }

  getExplorerUrl(bridgingId: string): string {
    return `https://socketscan.io/tx/${bridgingId}`
  }

  async getStatus(bridgingId: string): Promise<BridgeStatusResult> {
    const events = await this.getEvents(bridgingId)

    return getBridgingStatusFromEvents(events, (depositTxHash) => this.getAcrossStatus(depositTxHash))
  }

  async getCancelBridgingTx(_bridgingId: string): Promise<EvmCall> {
    throw new Error('Not implemented')
  }

  async getRefundBridgingTx(_bridgingId: string): Promise<EvmCall> {
    throw new Error('Not implemented')
  }

  private async getEvents(orderId: string): Promise<BungeeEvent[]> {
    const baseUrl = this.options.apiOptions?.eventsApiBaseUrl ?? BUNGEE_EVENTS_API_URL
    const response = await fetchJson(`${baseUrl}/order?${new URLSearchParams({ orderId })}`, isValidEventsResponse)

    if (!response.success) {
      throw new BridgeProviderError('Bungee Events Api Error', response)
    }

    return response.result
  }

  private async getAcrossStatus(depositTxHash: string): Promise<AcrossStatus> {
    const baseUrl = this.options.apiOptions?.acrossApiBaseUrl ?? ACROSS_API_URL
    const response = await fetchJson(
      `${baseUrl}/deposit/status?${new URLSearchParams({ depositTxHash })}`,
      isValidAcrossStatusResponse,
    )

    return response.status
  }
}

function noRoutesError(): BridgeProviderQuoteError {
  return new BridgeProviderQuoteError(BridgeQuoteErrors.NO_ROUTES, { provider: BUNGEE_HOOK_DAPP_ID })
}

async function fetchJson<T>(url: string, isValid: (json: unknown) => json is T): Promise<T> {
  const response = await fetch(url, { method: 'GET' })

  if (!response.ok) {
    throw new BridgeProviderQuoteError(BridgeQuoteErrors.API_ERROR, {
      url,
      status: response.status,
      errorBody: await response.text(),
    })
  }

  const json: unknown = await response.json()

  if (!isValid(json)) {
    throw new BridgeProviderQuoteError(BridgeQuoteErrors.INVALID_API_JSON_RESPONSE, { url, json })
  }

  return json
}

function isValidEventsResponse(json: unknown): json is BungeeEventsAPIResponse {
  if (typeof json !== 'object' || json === null) return false

  const { success, result } = json as Record<string, unknown>

  return (
    typeof success === 'boolean' &&
    Array.isArray(result) &&
    result.every(
      (event) =>
        typeof event === 'object' &&
        event !== null &&
        ['identifier', 'bridgeName', 'fromChainId', 'isCowswapTrade', 'orderId', 'srcTxStatus', 'destTxStatus'].every(
          (key) => key in event,
        ),
    )
  )
}

function isValidAcrossStatusResponse(json: unknown): json is AcrossStatusAPIResponse {
  return typeof json === 'object' && json !== null && 'status' in json
}
