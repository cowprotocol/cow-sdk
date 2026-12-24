import { EnrichedOrder } from '@cowprotocol/sdk-order-book'
import { SupportedChainId, TokenInfo } from '@cowprotocol/sdk-config'
import { setGlobalAdapter, TTLCache } from '@cowprotocol/sdk-common'
import { TradingSdk } from '@cowprotocol/sdk-trading'

import { BridgeQuoteErrors } from '../../errors'
import { BridgeStatus } from '../../types'
import { findBridgeProviderFromHook } from '../../BridgingSdk/findBridgeProviderFromHook'
import { getQuoteWithBridge } from '../../BridgingSdk/getQuoteWithBridge'
import { getCacheKey } from '../../BridgingSdk/helpers'
import { quoteBridgeRequest } from '../../BridgingSdk/mock/bridgeRequestMocks'
import { createAdapters } from '../../../tests/setup'
import { BUNGEE_HOOK_DAPP_ID, BungeeBridgeProvider } from './BungeeBridgeProvider'
import { BungeeBridgeName, BungeeEvent, BungeeEventStatus } from './types'

const mockFetch = jest.fn()
global.fetch = mockFetch

const ORDER_UID =
  '0xb04924109fd43cb7d9b1f2d2db51bffba1f08149c21914e59514af29808979a25b0abe214ab7875562adee331deff0fe1912fe4269bad469'
const order = { uid: ORDER_UID } as EnrichedOrder

const event: BungeeEvent = {
  identifier: '123',
  srcTransactionHash: '0xdeposit',
  bridgeName: BungeeBridgeName.ACROSS,
  fromChainId: 1,
  gasUsed: '100000',
  isCowswapTrade: true,
  isSocketTx: true,
  metadata: '',
  orderId: ORDER_UID,
  recipient: '0x789',
  sender: '0x123',
  socketContractVersion: '1.0.0',
  srcAmount: '1000000000000000000',
  srcBlockHash: '0x123',
  srcBlockNumber: 12345678,
  srcBlockTimeStamp: 1234567890,
  srcTokenAddress: '0xsrc',
  srcTokenDecimals: 18,
  srcTokenLogoURI: '',
  srcTokenName: 'Token 1',
  srcTokenSymbol: 'TOKEN1',
  to: '0x123',
  toChainId: 137,
  destTransactionHash: '0xfill',
  destAmount: '1000000',
  destBlockHash: '0x456',
  destBlockNumber: 12345678,
  destBlockTimeStamp: 1234567890,
  destTokenAddress: '0xdest',
  destTokenDecimals: 6,
  destTokenLogoURI: '',
  destTokenName: 'Token 2',
  destTokenSymbol: 'TOKEN2',
  srcTxStatus: BungeeEventStatus.COMPLETED,
  destTxStatus: BungeeEventStatus.COMPLETED,
}

function mockJsonResponse(json: unknown, status = 200): void {
  mockFetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => json,
    text: async () => JSON.stringify(json),
  })
}

describe('BungeeBridgeProvider (read-only)', () => {
  let provider: BungeeBridgeProvider

  beforeEach(() => {
    mockFetch.mockReset()
    provider = new BungeeBridgeProvider()
  })

  it('never offers a route', async () => {
    expect(await provider.getNetworks()).toEqual([])
    expect(await provider.getBuyTokens()).toEqual({ tokens: [], isRouteAvailable: false })
    expect(await provider.getIntermediateTokens()).toEqual([])
    await expect(provider.getQuote()).rejects.toThrow(BridgeQuoteErrors.NO_ROUTES)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('rejects quotes with NO_ROUTES when intermediate tokens were cached before Bungee went read-only', async () => {
    setGlobalAdapter(createAdapters().viemAdapter)

    const intermediateTokensCache = new TTLCache<TokenInfo[]>('test', false)
    const cacheKey = getCacheKey({
      id: BUNGEE_HOOK_DAPP_ID,
      buyChainId: quoteBridgeRequest.buyTokenChainId.toString(),
      sellChainId: quoteBridgeRequest.sellTokenChainId.toString(),
      tokenAddress: quoteBridgeRequest.buyTokenAddress,
    })
    intermediateTokensCache.set(cacheKey, [
      { address: '0x123', name: 'Token1', symbol: 'TK1', decimals: 18, chainId: quoteBridgeRequest.sellTokenChainId },
    ])

    // An empty TradingSdk: any swap quote attempt fails with a TypeError instead of NO_ROUTES
    await expect(
      getQuoteWithBridge(provider, {
        swapAndBridgeRequest: quoteBridgeRequest,
        tradingSdk: {} as TradingSdk,
        intermediateTokensCache,
      }),
    ).rejects.toThrow(BridgeQuoteErrors.NO_ROUTES)
  })

  it('is found from the bridging hook of a past Bungee order', () => {
    const fullAppData = JSON.stringify({
      version: '1.4.0',
      metadata: { hooks: { post: [{ target: '0x1', callData: '0x', gasLimit: '1', dappId: BUNGEE_HOOK_DAPP_ID }] } },
    })

    expect(findBridgeProviderFromHook(fullAppData, [provider])).toBe(provider)
  })

  describe('getBridgingParams', () => {
    it('maps the Bungee event of the order to bridging params and status', async () => {
      mockJsonResponse({ success: true, result: [event] })

      const result = await provider.getBridgingParams(SupportedChainId.MAINNET, order, '0xsettlement')

      expect(mockFetch).toHaveBeenCalledWith(
        `https://microservices.socket.tech/loki/order?orderId=${ORDER_UID}`,
        expect.anything(),
      )
      expect(result).toEqual({
        params: {
          inputTokenAddress: '0xsrc',
          outputTokenAddress: '0xdest',
          inputAmount: BigInt('1000000000000000000'),
          outputAmount: BigInt('1000000'),
          owner: '0x123',
          quoteTimestamp: null,
          fillDeadline: null,
          recipient: '0x789',
          sourceChainId: 1,
          destinationChainId: 137,
          bridgingId: ORDER_UID,
        },
        status: { status: BridgeStatus.EXECUTED, depositTxHash: '0xdeposit', fillTxHash: '0xfill' },
      })
    })

    it('returns null when Bungee has no event for the order', async () => {
      mockJsonResponse({ success: true, result: [] })

      expect(await provider.getBridgingParams(SupportedChainId.MAINNET, order, '0xsettlement')).toBeNull()
    })

    it('uses a custom events API base URL', async () => {
      mockJsonResponse({ success: true, result: [] })

      await new BungeeBridgeProvider({ apiOptions: { eventsApiBaseUrl: 'https://proxy.test/loki' } }).getBridgingParams(
        SupportedChainId.MAINNET,
        order,
        '0xsettlement',
      )

      expect(mockFetch).toHaveBeenCalledWith(`https://proxy.test/loki/order?orderId=${ORDER_UID}`, expect.anything())
    })
  })

  describe('getStatus', () => {
    it('returns UNKNOWN when there are no events', async () => {
      mockJsonResponse({ success: true, result: [] })

      expect(await provider.getStatus(ORDER_UID)).toEqual({ status: BridgeStatus.UNKNOWN })
    })

    it('asks Across whether a pending Across fill expired', async () => {
      mockJsonResponse({ success: true, result: [{ ...event, destTxStatus: BungeeEventStatus.PENDING }] })
      mockJsonResponse({ status: 'expired', originChainId: '1', depositId: '1' })

      expect(await provider.getStatus(ORDER_UID)).toEqual({ status: BridgeStatus.EXPIRED, depositTxHash: '0xdeposit' })
      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://app.across.to/api/deposit/status?depositTxHash=0xdeposit',
        expect.anything(),
      )
    })

    it('throws API_ERROR on a failed request', async () => {
      mockJsonResponse({ error: 'down' }, 500)

      await expect(provider.getStatus(ORDER_UID)).rejects.toThrow(BridgeQuoteErrors.API_ERROR)
    })

    it('throws INVALID_API_JSON_RESPONSE on an unexpected payload', async () => {
      mockJsonResponse({ success: true, result: [{ foo: 'bar' }] })

      await expect(provider.getStatus(ORDER_UID)).rejects.toThrow(BridgeQuoteErrors.INVALID_API_JSON_RESPONSE)
    })
  })
})
