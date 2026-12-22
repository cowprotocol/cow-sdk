import { PublicKey } from '@solana/web3.js'
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token'
import {
  OrderKind,
  OrderBookApi,
  OrderQuoteRequest,
  PriceQuality,
  SolanaQuoteResponse,
} from '@cowprotocol/sdk-order-book'
import {
  SOL_NATIVE_CURRENCY_ADDRESS,
  SOLANA_SETTLEMENT_PROGRAM_ID,
  SOLANA_SETTLEMENT_PROGRAM_ID_STAGING,
  SupportedChainId,
  WRAPPED_NATIVE_CURRENCIES,
} from '@cowprotocol/sdk-config'

import { keccak_256 } from '@noble/hashes/sha3'
import type { SwapAdvancedSettings } from '@cowprotocol/sdk-trading'

import { getSolanaQuote } from './getSolanaQuote'
import { toHex } from './orderIntent'
import { findOrderPda } from './orderPda'
import type { SolanaQuoteParameters } from './types'

describe('getSolanaQuote', () => {
  const owner = new PublicKey(new Uint8Array(32).fill(9))
  const receiver = new PublicKey(new Uint8Array(32).fill(10))
  const sellMint = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')
  const buyMint = new PublicKey('So11111111111111111111111111111111111111112')
  const sellTokenDecimals = 6
  const buyTokenDecimals = 9

  const APP_CODE = 'test-app'
  const SOLANA_CONTEXT = { chainId: SupportedChainId.SOLANA }

  const getSolanaQuoteMock = jest.fn<Promise<SolanaQuoteResponse>, [OrderQuoteRequest, unknown]>()
  const orderBookApiMock = { getSolanaQuote: getSolanaQuoteMock } as unknown as OrderBookApi

  beforeEach(() => {
    getSolanaQuoteMock.mockReset()
  })

  function quoteResponseFixture(
    overrides: Partial<SolanaQuoteResponse['quote']> = {},
    funder?: string,
  ): SolanaQuoteResponse {
    return {
      quote: {
        sellToken: sellMint.toBase58(),
        buyToken: buyMint.toBase58(),
        receiver: receiver.toBase58(),
        sellAmount: '1000000000',
        buyAmount: '9707507795',
        validTo: 1_700_001_800,
        appData: '{}',
        feeAmount: '0',
        kind: OrderKind.SELL,
        partiallyFillable: false,
        ...overrides,
      },
      from: owner.toBase58(),
      expiration: '2024-01-01T00:30:00.000Z',
      verified: false,
      ...(funder ? { funder } : undefined),
    } as SolanaQuoteResponse
  }

  function mockQuoteResponse(overrides: Partial<SolanaQuoteResponse['quote']> = {}): void {
    getSolanaQuoteMock.mockResolvedValueOnce(quoteResponseFixture(overrides))
  }

  it('builds a quote from a CoW Protocol quote response', async () => {
    mockQuoteResponse()

    const { solanaQuote, quoteResults } = await getSolanaQuote(
      {
        ownerAddress: owner,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { orderBookApi: orderBookApiMock },
    )

    // intent.sellAmount/buyAmount are amountsToSign from getQuoteAmountsAndCosts: sellAmount is
    // unaffected (no network/partner/protocol fees here), buyAmount is reduced by the default 50 bps
    // slippage tolerance (9707507795 - 9707507795 * 50 / 10000 = 9658970257).
    expect(solanaQuote.intent.sellAmount).toBe(1_000_000_000n)
    expect(solanaQuote.intent.buyAmount).toBe(9_658_970_257n)
    expect(solanaQuote.intent.kind).toBe(OrderKind.SELL)
    expect(solanaQuote.intent.owner.toBase58()).toBe(owner.toBase58())
    expect(solanaQuote.uid.length).toBe(32)

    const programId = new PublicKey(SOLANA_SETTLEMENT_PROGRAM_ID)
    const [expectedPda] = findOrderPda(programId, solanaQuote.uid)
    expect(solanaQuote.orderPda.toBase58()).toBe(expectedPda.toBase58())
    expect(solanaQuote.programId.toBase58()).toBe(programId.toBase58())

    expect(quoteResults.tradeParameters).toMatchObject({
      kind: OrderKind.SELL,
      owner: owner.toBase58(),
      sellToken: sellMint.toBase58(),
      sellTokenDecimals,
      buyToken: buyMint.toBase58(),
      buyTokenDecimals,
      amount: '1000000000',
      receiver: receiver.toBase58(),
      partiallyFillable: false,
    })
    expect(quoteResults.quoteResponse.quote).toMatchObject({
      sellToken: sellMint.toBase58(),
      buyToken: buyMint.toBase58(),
      receiver: receiver.toBase58(),
      sellAmount: '1000000000',
      buyAmount: '9707507795',
      kind: OrderKind.SELL,
    })
    expect(quoteResults.suggestedSlippageBps).toBe(50)
    expect(quoteResults.amountsAndCosts).toBeDefined()
  })

  describe('quote request', () => {
    it('requests a sell quote with sellAmountBeforeFee', async () => {
      mockQuoteResponse()

      await getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )

      expect(getSolanaQuoteMock).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'sell',
          sellAmountBeforeFee: '1000000000',
          from: owner.toBase58(),
          sellToken: sellMint.toBase58(),
          buyToken: buyMint.toBase58(),
          receiver: receiver.toBase58(),
        }),
        SOLANA_CONTEXT,
      )
    })

    it('requests a buy quote with buyAmountAfterFee', async () => {
      mockQuoteResponse({ kind: OrderKind.BUY, sellAmount: '9707507795', buyAmount: '1000000000' })

      await getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 9_707_507_795n,
          kind: OrderKind.BUY,
        },
        { orderBookApi: orderBookApiMock },
      )

      expect(getSolanaQuoteMock).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'buy',
          buyAmountAfterFee: '9707507795',
        }),
        SOLANA_CONTEXT,
      )
    })

    describe('priceQuality', () => {
      function quoteWithPriceQuality(
        priceQuality?: PriceQuality,
        advancedSettings?: { quoteRequest: { priceQuality: PriceQuality } },
      ): ReturnType<typeof getSolanaQuote> {
        return getSolanaQuote(
          {
            ownerAddress: owner,
            sellTokenProgramId: TOKEN_PROGRAM_ID,
            buyTokenProgramId: TOKEN_PROGRAM_ID,
            receiverAddress: receiver,
            sellTokenAddress: sellMint,
            sellTokenDecimals,
            buyTokenAddress: buyMint,
            buyTokenDecimals,
            appCode: APP_CODE,
            amount: 1_000_000_000n,
            kind: OrderKind.SELL,
            ...(priceQuality === undefined ? undefined : { priceQuality }),
          },
          { orderBookApi: orderBookApiMock, advancedSettings },
        )
      }

      it('defaults to VERIFIED when neither the caller nor advancedSettings set one', async () => {
        mockQuoteResponse()

        await quoteWithPriceQuality()

        expect(getSolanaQuoteMock).toHaveBeenCalledWith(
          expect.objectContaining({ priceQuality: PriceQuality.VERIFIED }),
          SOLANA_CONTEXT,
        )
      })

      it('falls back to advancedSettings.quoteRequest.priceQuality when the caller sets none', async () => {
        mockQuoteResponse()

        await quoteWithPriceQuality(undefined, { quoteRequest: { priceQuality: PriceQuality.FAST } })

        expect(getSolanaQuoteMock).toHaveBeenCalledWith(
          expect.objectContaining({ priceQuality: PriceQuality.FAST }),
          SOLANA_CONTEXT,
        )
      })

      it('prefers the caller-supplied priceQuality over advancedSettings.quoteRequest.priceQuality', async () => {
        mockQuoteResponse()

        await quoteWithPriceQuality(PriceQuality.OPTIMAL, { quoteRequest: { priceQuality: PriceQuality.FAST } })

        expect(getSolanaQuoteMock).toHaveBeenCalledWith(
          expect.objectContaining({ priceQuality: PriceQuality.OPTIMAL }),
          SOLANA_CONTEXT,
        )
      })
    })
  })

  describe('appData', () => {
    function quoteWithAppData(
      overrides: { slippageBps?: number; appCode?: string } = {},
      advancedSettings?: SwapAdvancedSettings,
    ): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
          ...overrides,
        },
        { orderBookApi: orderBookApiMock, advancedSettings },
      )
    }

    function requestedAppData(): { appData: string; appDataHash?: string } {
      const request = getSolanaQuoteMock.mock.calls[0]?.[0]

      return { appData: request?.appData as string, appDataHash: request?.appDataHash }
    }

    it('sends the full app-data doc and its keccak256 hash on the quote request, without a signing scheme', async () => {
      mockQuoteResponse()

      await quoteWithAppData()

      const { appData, appDataHash } = requestedAppData()
      expect(appDataHash).toBe(`0x${toHex(keccak_256(new TextEncoder().encode(appData)))}`)
      expect(JSON.parse(appData)).toMatchObject({
        appCode: APP_CODE,
        metadata: { orderClass: { orderClass: 'market' }, utm: { utmSource: 'cowmunity' } },
      })
      expect(getSolanaQuoteMock.mock.calls[0]?.[0]).not.toHaveProperty('signingScheme')
    })

    it('commits the intent to the digest of the returned app-data doc', async () => {
      mockQuoteResponse()

      const { solanaQuote, quoteResults } = await quoteWithAppData()

      const { fullAppData, appDataKeccak256 } = quoteResults.appDataInfo
      expect(appDataKeccak256).toBe(`0x${toHex(keccak_256(new TextEncoder().encode(fullAppData)))}`)
      expect(`0x${toHex(solanaQuote.intent.appData)}`).toBe(appDataKeccak256)
    })

    it('records the suggested slippage in the doc when the caller sets none', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithAppData()

      // The quote is requested before the suggestion is known, so only the final doc carries it.
      expect(JSON.parse(requestedAppData().appData).metadata.quote).toBeUndefined()
      expect(quoteResults.appDataInfo.doc.metadata.quote).toEqual({ slippageBips: 50 })
    })

    it('uses the same doc for the request and the order when the caller sets the slippage', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithAppData({ slippageBps: 120 })

      expect(quoteResults.appDataInfo.doc.metadata.quote).toEqual({ slippageBips: 120 })
      expect(requestedAppData().appDataHash).toBe(quoteResults.appDataInfo.appDataKeccak256)
    })

    it('lets advancedSettings.appData override appCode and replace the default UTM', async () => {
      mockQuoteResponse()
      const utm = { utmSource: 'partner' }

      const { quoteResults } = await quoteWithAppData({}, { appData: { appCode: 'override-app', metadata: { utm } } })

      expect(quoteResults.appDataInfo.doc.appCode).toBe('override-app')
      expect(quoteResults.appDataInfo.doc.metadata.utm).toEqual(utm)
    })
  })

  describe('partnerFee', () => {
    const recipient = new PublicKey(new Uint8Array(32).fill(11)).toBase58()
    const volumeFee = { volumeBps: 50, recipient }

    function quoteWithPartnerFee(
      overrides: Pick<SolanaQuoteParameters, 'partnerFee'> & { kind?: OrderKind } = {},
      advancedSettings?: SwapAdvancedSettings,
    ): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
          slippageBps: 50,
          ...overrides,
        },
        { orderBookApi: orderBookApiMock, advancedSettings },
      )
    }

    // fee = 9707507795 * 50 / 10000 = 48537538, then 50 bps slippage on 9658970257 = 48294851
    it('deducts a volume fee from the buy amount a sell order signs', async () => {
      mockQuoteResponse()

      const { solanaQuote, quoteResults } = await quoteWithPartnerFee({ partnerFee: volumeFee })

      expect(solanaQuote.intent.sellAmount).toBe(1_000_000_000n)
      expect(solanaQuote.intent.buyAmount).toBe(9_610_675_406n)
      expect(quoteResults.amountsAndCosts.costs.partnerFee).toEqual({ amount: 48_537_538n, bps: 50 })
    })

    // fee = 1000000000 * 50 / 10000 = 5000000, then 50 bps slippage on 1005000000 = 5025000
    it('adds a volume fee to the sell amount a buy order signs', async () => {
      mockQuoteResponse({ kind: OrderKind.BUY })

      const { solanaQuote } = await quoteWithPartnerFee({ partnerFee: volumeFee, kind: OrderKind.BUY })

      expect(solanaQuote.intent.sellAmount).toBe(1_010_025_000n)
      expect(solanaQuote.intent.buyAmount).toBe(9_707_507_795n)
    })

    it('signs the quoted amounts less slippage when there is no fee', async () => {
      mockQuoteResponse()

      const { solanaQuote, quoteResults } = await quoteWithPartnerFee()

      expect(solanaQuote.intent.buyAmount).toBe(9_658_970_257n)
      expect(quoteResults.amountsAndCosts.costs.partnerFee.amount).toBe(0n)
    })

    it('records the fee in the doc the quote is requested with and the intent commits to', async () => {
      mockQuoteResponse()

      const { solanaQuote, quoteResults } = await quoteWithPartnerFee({ partnerFee: volumeFee })

      const requested = getSolanaQuoteMock.mock.calls[0]?.[0]
      expect(JSON.parse(requested?.appData as string).metadata.partnerFee).toEqual(volumeFee)
      expect(quoteResults.appDataInfo.doc.metadata.partnerFee).toEqual(volumeFee)
      expect(`0x${toHex(solanaQuote.intent.appData)}`).toBe(quoteResults.appDataInfo.appDataKeccak256)
    })

    it('takes the fee from advancedSettings.appData over the parameter, for both the doc and the amounts', async () => {
      mockQuoteResponse()
      const override = { volumeBps: 100, recipient }

      const { quoteResults } = await quoteWithPartnerFee(
        { partnerFee: volumeFee },
        { appData: { metadata: { partnerFee: override } } },
      )

      expect(quoteResults.appDataInfo.doc.metadata.partnerFee).toEqual(override)
      expect(quoteResults.amountsAndCosts.costs.partnerFee.bps).toBe(100)
    })

    // Only a volume fee is known at quote time; a surplus fee settles against the fill.
    it('leaves the signed amounts untouched for a fee with no volume part', async () => {
      mockQuoteResponse()
      const surplusFee = { surplusBps: 50, maxVolumeBps: 100, recipient }

      const { solanaQuote, quoteResults } = await quoteWithPartnerFee({ partnerFee: surplusFee })

      expect(solanaQuote.intent.buyAmount).toBe(9_658_970_257n)
      expect(quoteResults.appDataInfo.doc.metadata.partnerFee).toEqual(surplusFee)
    })

    it('reports the fee in tradeParameters, so a change to it forces a requote', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithPartnerFee({ partnerFee: volumeFee })

      expect(quoteResults.tradeParameters.partnerFee).toEqual(volumeFee)
    })
  })

  describe('slippageBps', () => {
    function quoteWithSlippage(slippageBps?: number): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
          ...(slippageBps === undefined ? undefined : { slippageBps }),
        },
        { orderBookApi: orderBookApiMock },
      )
    }

    it('signs the caller tolerance instead of the default', async () => {
      mockQuoteResponse()

      const { solanaQuote } = await quoteWithSlippage(50)

      // 9707507795 - 9707507795 * 50 / 10000 = 9658970257
      expect(solanaQuote.intent.buyAmount).toBe(9_658_970_257n)
    })

    // Consumers read `suggestedSlippageBps` as a recommendation and turn it into "smart" slippage, so
    // handing the caller their own input back would make the app advise whatever it just chose.
    it('never reports the caller tolerance as the provider suggestion', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithSlippage(500)

      expect(quoteResults.suggestedSlippageBps).toBe(50)
    })

    it('reports the caller tolerance in tradeParameters, so a change to it forces a requote', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithSlippage(50)

      expect(quoteResults.tradeParameters.slippageBps).toBe(50)
    })

    it('falls back to the default slippage bps when the caller sets none', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithSlippage()

      expect(quoteResults.suggestedSlippageBps).toBe(50)
      // Not a user override, so it must not drive requoting.
      expect(quoteResults.tradeParameters.slippageBps).toBeUndefined()
    })

    it('rejects a negative tolerance without requesting a quote', async () => {
      await expect(quoteWithSlippage(-1)).rejects.toThrow(
        'slippageBps must be a finite number greater than or equal to zero',
      )

      expect(getSolanaQuoteMock).not.toHaveBeenCalled()
    })
  })

  describe('advancedSettings.getSlippageSuggestion', () => {
    function quoteWithAdvancedSettings(
      getSlippageSuggestion?: jest.Mock,
      priceQuality?: PriceQuality,
    ): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
          ...(priceQuality === undefined ? undefined : { priceQuality }),
        },
        {
          orderBookApi: orderBookApiMock,
          ...(getSlippageSuggestion === undefined ? undefined : { advancedSettings: { getSlippageSuggestion } }),
        },
      )
    }

    it('uses the callback result to re-derive the suggested slippage, instead of the flat default', async () => {
      mockQuoteResponse()
      const getSlippageSuggestion = jest.fn().mockResolvedValue({ slippageBps: 200 })

      const { quoteResults } = await quoteWithAdvancedSettings(getSlippageSuggestion)

      expect(getSlippageSuggestion).toHaveBeenCalledWith({
        chainId: SupportedChainId.SOLANA,
        sellToken: sellMint.toBase58(),
        buyToken: buyMint.toBase58(),
        sellAmount: 1_000_000_000n,
        buyAmount: 9_707_507_795n,
      })
      // With a zero fee, the fee+volume heuristic scales linearly with the requested multiplier, so a
      // 200 bps suggestion from the callback comes back out as exactly 200 bps.
      expect(quoteResults.suggestedSlippageBps).toBe(200)
    })

    it('falls back to the default when the callback resolves no slippage', async () => {
      mockQuoteResponse()
      const getSlippageSuggestion = jest.fn().mockResolvedValue({ slippageBps: null })

      const { quoteResults } = await quoteWithAdvancedSettings(getSlippageSuggestion)

      expect(quoteResults.suggestedSlippageBps).toBe(50)
    })

    it('falls back to the default when the callback rejects', async () => {
      mockQuoteResponse()
      const getSlippageSuggestion = jest.fn().mockRejectedValue(new Error('boom'))

      const { quoteResults } = await quoteWithAdvancedSettings(getSlippageSuggestion)

      expect(quoteResults.suggestedSlippageBps).toBe(50)
    })

    it('skips the callback for a FAST quote, so it never waits on a full quote-derived suggestion', async () => {
      mockQuoteResponse()
      const getSlippageSuggestion = jest.fn().mockResolvedValue({ slippageBps: 200 })

      const { quoteResults } = await quoteWithAdvancedSettings(getSlippageSuggestion, PriceQuality.FAST)

      expect(getSlippageSuggestion).not.toHaveBeenCalled()
      expect(quoteResults.suggestedSlippageBps).toBe(50)
    })

    it('skips the callback entirely when none is given', async () => {
      mockQuoteResponse()

      const { quoteResults } = await quoteWithAdvancedSettings()

      expect(quoteResults.suggestedSlippageBps).toBe(50)
    })
  })

  it('defaults to the prod settlement program id when no env is given', async () => {
    mockQuoteResponse()

    const { solanaQuote } = await getSolanaQuote(
      {
        ownerAddress: owner,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { orderBookApi: orderBookApiMock },
    )

    expect(solanaQuote.programId.toBase58()).toBe(new PublicKey(SOLANA_SETTLEMENT_PROGRAM_ID).toBase58())
  })

  it('uses the staging settlement program id when env is "staging"', async () => {
    mockQuoteResponse()

    const { solanaQuote } = await getSolanaQuote(
      {
        ownerAddress: owner,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { env: 'staging', orderBookApi: orderBookApiMock },
    )

    expect(solanaQuote.programId.toBase58()).toBe(new PublicKey(SOLANA_SETTLEMENT_PROGRAM_ID_STAGING).toBase58())
    // Carried so that re-deriving the order PDA after an override cannot fall back to another env's seed.
    expect(solanaQuote.env).toBe('staging')
  })

  it('rejects a non-positive validForSeconds without requesting a quote', async () => {
    await expect(
      getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
          validForSeconds: -1,
        },
        { orderBookApi: orderBookApiMock },
      ),
    ).rejects.toThrow('validForSeconds must be a finite number greater than zero')

    expect(getSolanaQuoteMock).not.toHaveBeenCalled()
  })

  describe('selling native SOL', () => {
    const wsolMint = new PublicKey(WRAPPED_NATIVE_CURRENCIES[SupportedChainId.SOLANA].address)
    const usdcMint = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')

    function quoteNativeSell(): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: SOL_NATIVE_CURRENCY_ADDRESS,
          sellTokenDecimals: 9,
          buyTokenAddress: usdcMint,
          buyTokenDecimals: 6,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )
    }

    function mockNativeSellQuoteResponse(): void {
      getSolanaQuoteMock.mockResolvedValueOnce({
        quote: {
          sellToken: wsolMint.toBase58(),
          buyToken: usdcMint.toBase58(),
          receiver: receiver.toBase58(),
          sellAmount: '1000000000',
          buyAmount: '150000000',
          validTo: 1_700_001_800,
          appData: '{}',
          feeAmount: '0',
          kind: OrderKind.SELL,
          partiallyFillable: false,
        },
        from: owner.toBase58(),
        expiration: '2024-01-01T00:30:00.000Z',
        verified: false,
      } as SolanaQuoteResponse)
    }

    it('quotes against the WSOL mint, since the native sentinel is not a token mint', async () => {
      mockNativeSellQuoteResponse()

      await quoteNativeSell()

      expect(getSolanaQuoteMock).toHaveBeenCalledWith(
        expect.objectContaining({ sellToken: wsolMint.toBase58() }),
        SOLANA_CONTEXT,
      )
      expect(getSolanaQuoteMock.mock.calls[0]?.[0].sellToken).not.toBe(SOL_NATIVE_CURRENCY_ADDRESS)
    })

    it('builds the intent against the WSOL account the wrap step funds, not the System Program', async () => {
      mockNativeSellQuoteResponse()

      const { solanaQuote } = await quoteNativeSell()

      expect(solanaQuote.intent.sellMint.toBase58()).toBe(wsolMint.toBase58())
      expect(solanaQuote.intent.sellTokenAccount.toBase58()).toBe(
        getAssociatedTokenAddressSync(wsolMint, owner, false, undefined).toBase58(),
      )
      expect(solanaQuote.intent.sellTokenAccount.toBase58()).not.toBe(
        getAssociatedTokenAddressSync(new PublicKey(SOL_NATIVE_CURRENCY_ADDRESS), owner, false, undefined).toBase58(),
      )
    })

    it('reports the requested sell token back, so callers do not see it as a changed parameter', async () => {
      mockNativeSellQuoteResponse()

      const { quoteResults } = await quoteNativeSell()

      expect(quoteResults.tradeParameters.sellToken).toBe(SOL_NATIVE_CURRENCY_ADDRESS)
    })

    it('places the order against WSOL, which is what actually gets settled', async () => {
      mockNativeSellQuoteResponse()

      const { quoteResults } = await quoteNativeSell()

      expect(quoteResults.quoteResponse.quote.sellToken).toBe(wsolMint.toBase58())
    })

    it('leaves an SPL sell mint untouched', async () => {
      getSolanaQuoteMock.mockResolvedValueOnce({
        quote: {
          sellToken: usdcMint.toBase58(),
          buyToken: wsolMint.toBase58(),
          receiver: receiver.toBase58(),
          sellAmount: '150000000',
          buyAmount: '1000000000',
          validTo: 1_700_001_800,
          appData: '{}',
          feeAmount: '0',
          kind: OrderKind.SELL,
          partiallyFillable: false,
        },
        from: owner.toBase58(),
        expiration: '2024-01-01T00:30:00.000Z',
        verified: false,
      } as SolanaQuoteResponse)

      const { solanaQuote, quoteResults } = await getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: usdcMint,
          sellTokenDecimals: 6,
          buyTokenAddress: wsolMint,
          buyTokenDecimals: 9,
          appCode: APP_CODE,
          amount: 150_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )

      expect(getSolanaQuoteMock).toHaveBeenCalledWith(
        expect.objectContaining({ sellToken: usdcMint.toBase58() }),
        SOLANA_CONTEXT,
      )
      expect(solanaQuote.intent.sellMint.toBase58()).toBe(usdcMint.toBase58())
      expect(quoteResults.tradeParameters.sellToken).toBe(usdcMint.toBase58())
    })
  })

  describe('buying native SOL', () => {
    const wsolMint = new PublicKey(WRAPPED_NATIVE_CURRENCIES[SupportedChainId.SOLANA].address)
    const usdcMint = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')

    function quoteNativeBuy(): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: usdcMint,
          sellTokenDecimals: 6,
          buyTokenAddress: SOL_NATIVE_CURRENCY_ADDRESS,
          buyTokenDecimals: 9,
          appCode: APP_CODE,
          amount: 150_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )
    }

    function mockNativeBuyQuoteResponse(): void {
      getSolanaQuoteMock.mockResolvedValueOnce({
        quote: {
          sellToken: usdcMint.toBase58(),
          buyToken: wsolMint.toBase58(),
          receiver: receiver.toBase58(),
          sellAmount: '150000000',
          buyAmount: '1000000000',
          validTo: 1_700_001_800,
          appData: '{}',
          feeAmount: '0',
          kind: OrderKind.SELL,
          partiallyFillable: false,
        },
        from: owner.toBase58(),
        expiration: '2024-01-01T00:30:00.000Z',
        verified: false,
      } as SolanaQuoteResponse)
    }

    it('quotes against the sentinel, which is what the order is placed with', async () => {
      mockNativeBuyQuoteResponse()

      await quoteNativeBuy()

      // Asking about WSOL charges the rent of an account the payout never opens, and stores the
      // quote under a buy token the order does not match.
      expect(getSolanaQuoteMock).toHaveBeenCalledWith(
        expect.objectContaining({ buyToken: SOL_NATIVE_CURRENCY_ADDRESS }),
        SOLANA_CONTEXT,
      )
      expect(getSolanaQuoteMock.mock.calls[0]?.[0].buyToken).not.toBe(wsolMint.toBase58())
    })

    it('keeps the sentinel in the intent, which is what makes the program pay lamports', async () => {
      mockNativeBuyQuoteResponse()

      const { solanaQuote } = await quoteNativeBuy()

      expect(solanaQuote.intent.buyMint.toBase58()).toBe(SOL_NATIVE_CURRENCY_ADDRESS)
      expect(solanaQuote.intent.buyMint.toBase58()).not.toBe(wsolMint.toBase58())
    })

    it('names the receiver account itself, not an associated token account', async () => {
      mockNativeBuyQuoteResponse()

      const { solanaQuote } = await quoteNativeBuy()

      expect(solanaQuote.intent.buyTokenAccount.toBase58()).toBe(receiver.toBase58())
      expect(solanaQuote.intent.buyTokenAccount.toBase58()).not.toBe(
        getAssociatedTokenAddressSync(wsolMint, receiver, false, undefined).toBase58(),
      )
    })

    it('reports the requested buy token back, so callers do not see it as a changed parameter', async () => {
      mockNativeBuyQuoteResponse()

      const { quoteResults } = await quoteNativeBuy()

      expect(quoteResults.tradeParameters.buyToken).toBe(SOL_NATIVE_CURRENCY_ADDRESS)
    })

    it('leaves an explicit WSOL buy as a token trade, associated token account and all', async () => {
      mockNativeBuyQuoteResponse()

      const { solanaQuote, quoteResults } = await getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: usdcMint,
          sellTokenDecimals: 6,
          buyTokenAddress: wsolMint,
          buyTokenDecimals: 9,
          appCode: APP_CODE,
          amount: 150_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )

      expect(solanaQuote.intent.buyMint.toBase58()).toBe(wsolMint.toBase58())
      expect(solanaQuote.intent.buyTokenAccount.toBase58()).toBe(
        getAssociatedTokenAddressSync(wsolMint, receiver, false, undefined).toBase58(),
      )
      expect(quoteResults.tradeParameters.buyToken).toBe(wsolMint.toBase58())
    })
  })

  it('derives buyTokenAccount for the receiver and sellTokenAccount for the owner', async () => {
    mockQuoteResponse()

    const { solanaQuote } = await getSolanaQuote(
      {
        ownerAddress: owner,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { orderBookApi: orderBookApiMock },
    )

    expect(solanaQuote.intent.buyTokenAccount.toBase58()).toBe(
      getAssociatedTokenAddressSync(buyMint, receiver, false).toBase58(),
    )
    expect(solanaQuote.intent.sellTokenAccount.toBase58()).toBe(
      getAssociatedTokenAddressSync(sellMint, owner, false).toBase58(),
    )
  })

  it('quotes for an off-curve owner and receiver, as a multisig vault is', async () => {
    const [vault] = PublicKey.findProgramAddressSync(
      [Buffer.from('vault')],
      new PublicKey(SOLANA_SETTLEMENT_PROGRAM_ID),
    )
    expect(PublicKey.isOnCurve(vault.toBytes())).toBe(false)

    mockQuoteResponse({ receiver: vault.toBase58() })

    const { solanaQuote } = await getSolanaQuote(
      {
        ownerAddress: vault,
        receiverAddress: vault,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { orderBookApi: orderBookApiMock },
    )

    expect(solanaQuote.intent.sellTokenAccount.toBase58()).toBe(
      getAssociatedTokenAddressSync(sellMint, vault, true).toBase58(),
    )
    expect(solanaQuote.intent.buyTokenAccount.toBase58()).toBe(
      getAssociatedTokenAddressSync(buyMint, vault, true).toBase58(),
    )
  })

  it('derives different token accounts for Token-2022 mints than for classic SPL Token mints', async () => {
    mockQuoteResponse()
    const { solanaQuote: classicQuote } = await getSolanaQuote(
      {
        ownerAddress: owner,
        sellTokenProgramId: TOKEN_PROGRAM_ID,
        buyTokenProgramId: TOKEN_PROGRAM_ID,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
      },
      { orderBookApi: orderBookApiMock },
    )

    mockQuoteResponse()
    const { solanaQuote: token2022Quote } = await getSolanaQuote(
      {
        ownerAddress: owner,
        receiverAddress: receiver,
        sellTokenAddress: sellMint,
        sellTokenDecimals,
        buyTokenAddress: buyMint,
        buyTokenDecimals,
        appCode: APP_CODE,
        amount: 1_000_000_000n,
        kind: OrderKind.SELL,
        sellTokenProgramId: TOKEN_2022_PROGRAM_ID,
        buyTokenProgramId: TOKEN_2022_PROGRAM_ID,
      },
      { orderBookApi: orderBookApiMock },
    )

    expect(token2022Quote.intent.sellTokenAccount.toBase58()).not.toBe(classicQuote.intent.sellTokenAccount.toBase58())
    expect(token2022Quote.intent.buyTokenAccount.toBase58()).not.toBe(classicQuote.intent.buyTokenAccount.toBase58())
  })

  // The funder rotates on the back end's schedule, so it is read from the quote rather than pinned in
  // the SDK: a stale address is rejected as `WrongFeePayer`.
  describe('funder', () => {
    function quote(): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )
    }

    it('exposes the funder the deployment reported', async () => {
      const funder = '6vFq2dRADQkpDAJK64Vm4JpEBygByRpjicwf4US9f9QW'
      getSolanaQuoteMock.mockResolvedValueOnce(quoteResponseFixture({}, funder))

      const { solanaQuote } = await quote()

      expect(solanaQuote.funder?.toBase58()).toBe(funder)
    })

    it('leaves it unset when the deployment has no sponsoring', async () => {
      mockQuoteResponse()

      const { solanaQuote } = await quote()

      expect(solanaQuote.funder).toBeUndefined()
    })
  })

  describe('costs', () => {
    const costs = {
      token: buyMint.toBase58(),
      networkFees: '11732551',
      buyTokenAtaCosts: '919115681',
      protocolFee: '0',
      total: '930848232',
    }

    function quote(): ReturnType<typeof getSolanaQuote> {
      return getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
        },
        { orderBookApi: orderBookApiMock },
      )
    }

    it('exposes the costs the quote reported', async () => {
      mockQuoteResponse({ costs })

      const { solanaQuote } = await quote()

      expect(solanaQuote.costs).toEqual(costs)
    })

    it('leaves them unset when the deployment does not report them', async () => {
      mockQuoteResponse()

      const { solanaQuote } = await quote()

      expect(solanaQuote.costs).toBeUndefined()
    })

    it('signs the quoted amounts, which the costs are already netted out of', async () => {
      mockQuoteResponse({ costs })

      const { solanaQuote, quoteResults } = await quote()

      expect(solanaQuote.intent.buyAmount).toBe(quoteResults.amountsAndCosts.afterSlippage.buyAmount)
      expect(solanaQuote.intent.sellAmount).toBe(1_000_000_000n)
    })

    it('reports them in the amounts and costs instead of a zero network fee', async () => {
      mockQuoteResponse({ costs })

      const { quoteResults } = await quote()

      expect(quoteResults.amountsAndCosts.costs.networkFee.amountInBuyCurrency).toBe(930_848_232n)
      expect(quoteResults.amountsAndCosts.beforeNetworkCosts.buyAmount).toBe(9_707_507_795n + 930_848_232n)
      expect(quoteResults.amountsAndCosts.afterNetworkCosts.buyAmount).toBe(9_707_507_795n)
    })
  })

  describe('default order book client', () => {
    function quoteWithDefaultClient(env?: 'prod' | 'staging'): {
      quote: ReturnType<typeof getSolanaQuote>
      context: () => OrderBookApi['context'] | undefined
      restore: () => void
    } {
      let seen: OrderBookApi['context'] | undefined
      const spy = jest.spyOn(OrderBookApi.prototype, 'getSolanaQuote').mockImplementation(function (
        this: OrderBookApi,
      ) {
        seen = this.context

        return Promise.resolve(quoteResponseFixture())
      })

      const quote = getSolanaQuote(
        {
          ownerAddress: owner,
          sellTokenProgramId: TOKEN_PROGRAM_ID,
          buyTokenProgramId: TOKEN_PROGRAM_ID,
          receiverAddress: receiver,
          sellTokenAddress: sellMint,
          sellTokenDecimals,
          buyTokenAddress: buyMint,
          buyTokenDecimals,
          appCode: APP_CODE,
          amount: 1_000_000_000n,
          kind: OrderKind.SELL,
        },
        env ? { env } : {},
      )

      return { quote, context: () => seen, restore: () => spy.mockRestore() }
    }

    it('builds it for Solana', async () => {
      const { quote, context, restore } = quoteWithDefaultClient('staging')

      try {
        await quote

        expect(context()?.chainId).toBe(SupportedChainId.SOLANA)
        expect(context()?.env).toBe('staging')
      } finally {
        restore()
      }
    })

    // An explicit `env: undefined` would land on staging: the client resolves anything but `prod` to
    // the staging base urls, so the default must survive rather than be overwritten.
    it('stays on prod when no env is given', async () => {
      const { quote, context, restore } = quoteWithDefaultClient()

      try {
        await quote

        expect(context()?.env).toBe('prod')
      } finally {
        restore()
      }
    })
  })
})
