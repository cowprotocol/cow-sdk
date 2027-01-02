import { ETH_FLOW_DEFAULT_SLIPPAGE_BPS } from './consts'
import { getQuoteRaw, getQuoteWithSigner, getQuoteWithoutSigner } from './getQuote'
import { getOrderToSubmit } from './getOrderToSubmit'
import { swapParamsToLimitOrderParams } from './utils/misc'
import { QuoterParameters, SwapParameters } from './types'
import { ETH_ADDRESS, WRAPPED_NATIVE_CURRENCIES, SupportedChainId } from '@cowprotocol/sdk-config'
import { OrderBookApi, OrderKind, OrderQuoteResponse, PriceQuality } from '@cowprotocol/sdk-order-book'
import { AdaptersTestSetup, createAdapters } from '../tests/setup'
import { AccountAddress, setGlobalAdapter } from '@cowprotocol/sdk-common'

jest.mock('./suggestTradingSlippageBps', () => ({
  suggestTradingSlippageBps: jest.fn(),
}))

jest.mock('./resolveSlippageSuggestion', () => ({
  resolveSlippageSuggestion: jest.fn(),
}))

const { resolveSlippageSuggestion } = jest.requireMock('./resolveSlippageSuggestion')

const quoteResponseMock = {
  quote: {
    sellToken: '0xfff9976782d46cc05630d1f6ebab18b2324d6b14',
    buyToken: '0x0625afb445c3b6b7b929342a04a22599fd5dbb59',
    receiver: '0xfb3c7eb936caa12b5a884d612393969a557d4307',
    sellAmount: '98115217044683860',
    buyAmount: '984440000000',
    validTo: 1731059375,
    appData:
      '{"appCode":"CoW Swap","environment":"production","metadata":{"orderClass":{"orderClass":"market"},"quote":{"slippageBips":50,"smartSlippage":false}},"version":"1.3.0"}',
    appDataHash: '0x05fb36aed7ba01f92544e72888fb354cdeab68b6bbb0b9ea5e64edc364093b42',
    feeAmount: '1884782955316140',
    kind: 'sell',
    partiallyFillable: false,
    sellTokenBalance: 'erc20',
    buyTokenBalance: 'erc20',
    signingScheme: 'eip712',
  },
  from: '0xfb3c7eb936caa12b5a884d612393969a557d4307',
  expiration: '2024-11-08T09:21:35.442772888Z',
  id: 486289,
  verified: true,
} as OrderQuoteResponse

const defaultOrderParams: SwapParameters = {
  chainId: SupportedChainId.GNOSIS_CHAIN,
  signer: '1bb337bafb276f779c3035874b8914e4b851bb989dbb34e776397076576f3804',
  appCode: '0x007',
  sellToken: '0xfff9976782d46cc05630d1f6ebab18b2324d6b14',
  sellTokenDecimals: 18,
  buyToken: '0x0625afb445c3b6b7b929342a04a22599fd5dbb59',
  buyTokenDecimals: 18,
  amount: '100000000000000000',
  kind: OrderKind.SELL,
  slippageBps: 50,
}

const getQuoteMock = jest.fn()

const orderBookApiMock = {
  getQuote: getQuoteMock,
} as unknown as OrderBookApi

describe('getQuote', () => {
  let adapters: AdaptersTestSetup

  beforeAll(() => {
    adapters = createAdapters()
  })

  beforeEach(() => {
    getQuoteMock.mockReset()
    getQuoteMock.mockResolvedValue(quoteResponseMock)
    resolveSlippageSuggestion.mockReset()
    resolveSlippageSuggestion.mockResolvedValue({ slippageBps: null })
  })

  describe('App data', () => {
    it('Should add slippageBps and appCode from parameters', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, slippageBps: 76 },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        const appData = JSON.parse(result.appDataInfo.fullAppData)

        expect(appData.metadata.quote.slippageBips).toBe(76)
        expect(appData.appCode).toBe(defaultOrderParams.appCode)
      })
    })

    it('Should add advanced appData parameters', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {
            appData: {
              environment: 'barn',
            },
          },
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        const appData = JSON.parse(result.appDataInfo.fullAppData)
        expect(appData.environment).toBe('barn')
      })
    })

    it('Should set enableFastPath in appData but not on the request', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const { result } = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, enableFastPath: true },
          {},
          orderBookApiMock,
        )

        expect(getQuoteMock.mock.calls.at(-1)![0]).not.toHaveProperty('fastPath')
        expect(JSON.parse(result.appDataInfo.fullAppData).metadata.enableFastPath).toBe(true)
      }
    })

    it('Should set validFrom in appData but not on the request', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const { result } = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, validFrom: 1893456000 },
          {},
          orderBookApiMock,
        )

        expect(JSON.parse(result.appDataInfo.fullAppData).metadata.validFrom).toBe(1893456000)
        expect(getQuoteMock.mock.calls.at(-1)![0]).not.toHaveProperty('validFrom')
      }
    })

    it('Should reject when both enableFastPath and validFrom are set', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await expect(
          getQuoteWithSigner(
            { ...defaultOrderParams, signer: adapters[adapterName].signer, enableFastPath: true, validFrom: 1893456000 },
            {},
            orderBookApiMock,
          ),
        ).rejects.toThrow('mutually exclusive')
        // guard fires before any quote request is made
        expect(getQuoteMock).not.toHaveBeenCalled()
      }
    })
  })

  describe('Quote request', () => {
    describe('When sell ETH', () => {
      it('Then should override sell token with wrapped one', async () => {
        const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

        for (const adapterName of adapterNames) {
          setGlobalAdapter(adapters[adapterName])
          await getQuoteWithSigner(
            {
              ...defaultOrderParams,
              signer: adapters[adapterName].signer,
              sellToken: ETH_ADDRESS,
              slippageBps: undefined,
            },
            {},
            orderBookApiMock,
          )

          const call = getQuoteMock.mock.calls[0][0]
          expect(call.sellToken).toBe(WRAPPED_NATIVE_CURRENCIES[defaultOrderParams.chainId].address)
        }
      })

      it('Default slippage should be 2%', async () => {
        const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

        for (const adapterName of adapterNames) {
          setGlobalAdapter(adapters[adapterName])
          await getQuoteWithSigner(
            {
              ...defaultOrderParams,
              signer: adapters[adapterName].signer,
              sellToken: ETH_ADDRESS,
              slippageBps: undefined,
            },
            {},
            orderBookApiMock,
          )

          const call = getQuoteMock.mock.calls[0][0]
          const appData = JSON.parse(call.appData)
          expect(appData.metadata.quote.slippageBips).toBe(ETH_FLOW_DEFAULT_SLIPPAGE_BPS[defaultOrderParams.chainId])
        }
      })
    })

    it('Should add appData to the request', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner({ ...defaultOrderParams, signer: adapters[adapterName].signer }, {}, orderBookApiMock)

        const call = getQuoteMock.mock.calls[0][0]
        const appData = JSON.parse(call.appData)

        expect(appData.appCode).toBe(defaultOrderParams.appCode)
        expect(appData.metadata.quote.slippageBips).toBe(defaultOrderParams.slippageBps)
      }
    })

    it('priceQuality defaults to VERIFIED', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner({ ...defaultOrderParams, signer: adapters[adapterName].signer }, {}, orderBookApiMock)

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.priceQuality).toBe('verified')
      }
    })

    it('priceQuality can be overridden, for example with OPTIMAL', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          { quoteRequest: { priceQuality: PriceQuality.OPTIMAL } },
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.priceQuality).toBe('optimal')
      }
    })

    it('When is sell order, then should set sellAmountBeforeFee', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, kind: OrderKind.SELL },
          {},
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.sellAmountBeforeFee).toBe(defaultOrderParams.amount)
      }
    })

    it('When is buy order, then should set buyAmountAfterFee', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, kind: OrderKind.BUY },
          {},
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.buyAmountAfterFee).toBe(defaultOrderParams.amount)
      }
    })

    it('Should add advanced quote parameters', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          { quoteRequest: { onchainOrder: { foo: 'bar' } } },
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.onchainOrder).toEqual({ foo: 'bar' })
      }
    })

    it('Should use validFor by default when validTo is not provided', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner({ ...defaultOrderParams, signer: adapters[adapterName].signer }, {}, orderBookApiMock)

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.validFor).toBeDefined()
        expect(call.validTo).toBeUndefined()
      }
    })

    it('Should use DEFAULT_QUOTE_VALIDITY when neither validFor nor validTo are provided', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const orderParamsWithoutValidity = { ...defaultOrderParams, signer: adapters[adapterName].signer }
        // Explicitly ensure neither validFor nor validTo are provided
        delete (orderParamsWithoutValidity as any).validFor
        delete (orderParamsWithoutValidity as any).validTo

        await getQuoteWithSigner(orderParamsWithoutValidity, {}, orderBookApiMock)

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.validFor).toBe(1800) // DEFAULT_QUOTE_VALIDITY = 60 * 30 = 1800 seconds
        expect(call.validTo).toBeUndefined()
      }
    })

    it('Should use exact validTo when provided', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const exactValidTo = 2524608000 // January 1, 2050 00:00:00 UTC

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, validTo: exactValidTo },
          {},
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[0][0]
        expect(call.validTo).toBe(exactValidTo)
        expect(call.validFor).toBeUndefined()
      }
    })

    it('Should send only validTo when quoteRequest overrides validity on default validFor path', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const exactValidTo = 2524608000
      const owner = '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const params = { ...defaultOrderParams, signer: adapters[adapterName].signer, owner, validFor: 600 }
        const { result } = await getQuoteWithSigner(params, { quoteRequest: { validTo: exactValidTo } }, orderBookApiMock)

        const call = getQuoteMock.mock.calls[getQuoteMock.mock.calls.length - 1][0]
        const limitParams = swapParamsToLimitOrderParams(result.tradeParameters, quoteResponseMock)
        const orderToSubmit = getOrderToSubmit(result)
        expect(call.validTo).toBe(exactValidTo)
        expect(call.validFor).toBeUndefined()
        expect(result.tradeParameters.validTo).toBe(exactValidTo)
        expect('validFor' in result.tradeParameters).toBe(false)
        expect(limitParams.validTo).toBe(exactValidTo)
        expect('validFor' in limitParams).toBe(false)
        expect(result.orderToSign.validTo).toBe(exactValidTo)
        expect(orderToSubmit.validTo).toBe(exactValidTo)
        expect(params.validFor).toBe(600)
        expect(params.validTo).toBeUndefined()
      }
    })

    it('Should propagate quoteRequest validTo override on suggested slippage branch', async () => {
      resolveSlippageSuggestion.mockResolvedValue({ slippageBps: 200 })
      const exactValidTo = 2524608000
      const owner = '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress
      setGlobalAdapter(adapters.ethersV5Adapter)

      const params = {
        ...defaultOrderParams,
        signer: adapters.ethersV5Adapter.signer,
        owner,
        slippageBps: undefined,
        validFor: 600,
      }
      const { result } = await getQuoteWithSigner(params, { quoteRequest: { validTo: exactValidTo } }, orderBookApiMock)

      const call = getQuoteMock.mock.calls[getQuoteMock.mock.calls.length - 1][0]
      const limitParams = swapParamsToLimitOrderParams(result.tradeParameters, quoteResponseMock)
      const orderToSubmit = getOrderToSubmit(result)
      expect(call.validTo).toBe(exactValidTo)
      expect(call.validFor).toBeUndefined()
      expect(result.tradeParameters.validTo).toBe(exactValidTo)
      expect(result.tradeParameters.slippageBps).toBe(200)
      expect('validFor' in result.tradeParameters).toBe(false)
      expect(limitParams.validTo).toBe(exactValidTo)
      expect('validFor' in limitParams).toBe(false)
      expect(result.orderToSign.validTo).toBe(exactValidTo)
      expect(orderToSubmit.validTo).toBe(exactValidTo)
      expect(params.validFor).toBe(600)
    })

    it('Should propagate quoteRequest validFor override on default return branch', async () => {
      const exactValidTo = 2524608000
      const overrideValidFor = 900
      const owner = '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress
      const nowSeconds = Math.floor(Date.now() / 1000)
      const dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(nowSeconds * 1000)
      try {
        setGlobalAdapter(adapters.ethersV5Adapter)

        const params = {
          ...defaultOrderParams,
          signer: adapters.ethersV5Adapter.signer,
          owner,
          validTo: exactValidTo,
        }
        const { result } = await getQuoteWithSigner(
          params,
          { quoteRequest: { validFor: overrideValidFor } },
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[getQuoteMock.mock.calls.length - 1][0]
        const limitParams = swapParamsToLimitOrderParams(result.tradeParameters, quoteResponseMock)
        const orderToSubmit = getOrderToSubmit(result)
        expect(call.validFor).toBe(overrideValidFor)
        expect(call.validTo).toBeUndefined()
        expect(result.tradeParameters.validFor).toBe(overrideValidFor)
        expect('validTo' in result.tradeParameters).toBe(false)
        expect(limitParams.validFor).toBe(overrideValidFor)
        expect('validTo' in limitParams).toBe(false)
        expect(result.orderToSign.validTo).toBe(nowSeconds + overrideValidFor)
        expect(orderToSubmit.validTo).toBe(nowSeconds + overrideValidFor)
        expect(params.validTo).toBe(exactValidTo)
      } finally {
        dateNowSpy.mockRestore()
      }
    })

    it('Should propagate quoteRequest validFor override on suggested slippage branch', async () => {
      resolveSlippageSuggestion.mockResolvedValue({ slippageBps: 200 })
      const exactValidTo = 2524608000
      const overrideValidFor = 900
      const owner = '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress
      const nowSeconds = Math.floor(Date.now() / 1000)
      const dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(nowSeconds * 1000)
      try {
        setGlobalAdapter(adapters.ethersV5Adapter)

        const params = {
          ...defaultOrderParams,
          signer: adapters.ethersV5Adapter.signer,
          owner,
          slippageBps: undefined,
          validTo: exactValidTo,
        }
        const { result } = await getQuoteWithSigner(
          params,
          { quoteRequest: { validFor: overrideValidFor } },
          orderBookApiMock,
        )

        const call = getQuoteMock.mock.calls[getQuoteMock.mock.calls.length - 1][0]
        const limitParams = swapParamsToLimitOrderParams(result.tradeParameters, quoteResponseMock)
        const orderToSubmit = getOrderToSubmit(result)
        expect(call.validFor).toBe(overrideValidFor)
        expect(call.validTo).toBeUndefined()
        expect(result.tradeParameters.validFor).toBe(overrideValidFor)
        expect(result.tradeParameters.slippageBps).toBe(200)
        expect('validTo' in result.tradeParameters).toBe(false)
        expect(limitParams.validFor).toBe(overrideValidFor)
        expect('validTo' in limitParams).toBe(false)
        expect(result.orderToSign.validTo).toBe(nowSeconds + overrideValidFor)
        expect(orderToSubmit.validTo).toBe(nowSeconds + overrideValidFor)
        expect(params.validTo).toBe(exactValidTo)
      } finally {
        dateNowSpy.mockRestore()
      }
    })

    it('Should preserve tradeParameters reference in getQuoteRaw when no validity override exists', async () => {
      setGlobalAdapter(adapters.ethersV5Adapter)
      const params = { ...defaultOrderParams }
      const raw = await getQuoteRaw(
        params,
        {
          chainId: defaultOrderParams.chainId,
          appCode: defaultOrderParams.appCode,
          account: '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress,
        },
        {},
        orderBookApiMock,
      )

      expect(raw.tradeParameters).toBe(params)
    })

    it('Should throw error when both validFor and validTo are provided', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const exactValidTo = 2524608000 // January 1, 2050 00:00:00 UTC

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await expect(
          getQuoteWithSigner(
            { ...defaultOrderParams, signer: adapters[adapterName].signer, validTo: exactValidTo, validFor: 600 },
            {},
            orderBookApiMock,
          ),
        ).rejects.toThrow(
          'Cannot specify both validFor and validTo. Use validFor for relative time or validTo for absolute time.',
        )
      }
    })
  })

  describe('Amounts and costs', () => {
    it('Should take slippage value into account', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer, slippageBps: 20 },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      const buyAmount = +quoteResponseMock.quote.buyAmount
      results.forEach(({ result }) => {
        expect(+result.amountsAndCosts.afterSlippage.buyAmount.toString()).toBe(
          buyAmount - (buyAmount * 20) / (100 * 100),
        )
      })
    })

    it('Should calculate network costs based on quote API response', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        expect(result.amountsAndCosts.costs.networkFee.amountInSellCurrency.toString()).toBe(
          quoteResponseMock.quote.feeAmount,
        )
      })
    })

    it('Should handle decimal protocolFeeBps from quote response', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const quoteWithProtocolFee = {
        ...quoteResponseMock,
        protocolFeeBps: '0.3',
      } as OrderQuoteResponse
      getQuoteMock.mockResolvedValue(quoteWithProtocolFee)

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const { result } = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {},
          orderBookApiMock,
        )

        const buyAfter = BigInt(quoteResponseMock.quote.buyAmount)
        const protocolFeeBpsBig = BigInt(Math.round(0.3 * 100_000))
        const denominator = 10_000n * 100_000n - protocolFeeBpsBig
        const expectedProtocolFeeAmount = (buyAfter * protocolFeeBpsBig) / denominator

        expect(result.amountsAndCosts.costs.protocolFee.amount.toString()).toBe(expectedProtocolFeeAmount.toString())
        expect(result.amountsAndCosts.costs.protocolFee.bps).toBe(0.3)
      }
    })

    it('Should handle decimal protocolFeeBps from quote response', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const quoteWithProtocolFee = {
        ...quoteResponseMock,
        protocolFeeBps: '0.3',
      } as OrderQuoteResponse
      getQuoteMock.mockResolvedValue(quoteWithProtocolFee)

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const { result } = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {},
          orderBookApiMock,
        )

        const buyAfter = BigInt(quoteResponseMock.quote.buyAmount)
        const protocolFeeBpsBig = BigInt(Math.round(0.3 * 100_000))
        const denominator = 10_000n * 100_000n - protocolFeeBpsBig
        const expectedProtocolFeeAmount = (buyAfter * protocolFeeBpsBig) / denominator

        expect(result.amountsAndCosts.costs.protocolFee.amount.toString()).toBe(expectedProtocolFeeAmount.toString())
        expect(result.amountsAndCosts.costs.protocolFee.bps).toBe(0.3)
      }
    })
  })

  describe('Order to sign', () => {
    it('feeAmount should always be zero', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        expect(result.orderToSign.feeAmount).toBe('0')
      })
    })

    it('Should add appDataKeccak256 to the order', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        expect(result.orderToSign.appData.length).toBe(2 + 64)
      })
    })
  })

  describe('Slippage suggestion integration', () => {
    it('Should use suggested slippage when AUTO slippage is used and suggestion is provided', async () => {
      resolveSlippageSuggestion.mockResolvedValue({ slippageBps: 200 })
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          {
            ...defaultOrderParams,
            signer: adapters[adapterName].signer,
            slippageBps: undefined, // AUTO slippage
          },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        expect(result.suggestedSlippageBps).toBe(200)
        const appData = JSON.parse(result.appDataInfo.fullAppData)
        expect(appData.metadata.quote.slippageBips).toBe(200)
      })
    })

    it('Should use default slippage when suggested slippage is null', async () => {
      resolveSlippageSuggestion.mockResolvedValue({ slippageBps: null })
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>
      const results: any[] = []

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        const result = await getQuoteWithSigner(
          {
            ...defaultOrderParams,
            signer: adapters[adapterName].signer,
            slippageBps: undefined, // AUTO slippage
          },
          {},
          orderBookApiMock,
        )
        results.push(result)
      }

      results.forEach(({ result }) => {
        expect(result.suggestedSlippageBps).toBe(50) // Default slippage for non-EthFlow
      })
    })

    it('Should pass getSlippageSuggestion callback from advanced settings', async () => {
      const mockCallback = jest.fn().mockResolvedValue({ slippageBps: 300 })
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          { ...defaultOrderParams, signer: adapters[adapterName].signer },
          { getSlippageSuggestion: mockCallback },
          orderBookApiMock,
        )

        expect(resolveSlippageSuggestion).toHaveBeenCalledWith(
          defaultOrderParams.chainId,
          expect.any(Object),
          expect.any(Object),
          quoteResponseMock,
          false,
          expect.objectContaining({ getSlippageSuggestion: mockCallback }),
        )
      }
    })

    it('Should handle EthFlow orders correctly', async () => {
      const adapterNames = Object.keys(adapters) as Array<keyof typeof adapters>

      for (const adapterName of adapterNames) {
        setGlobalAdapter(adapters[adapterName])
        await getQuoteWithSigner(
          {
            ...defaultOrderParams,
            signer: adapters[adapterName].signer,
            sellToken: ETH_ADDRESS,
          },
          {},
          orderBookApiMock,
        )

        expect(resolveSlippageSuggestion).toHaveBeenCalledWith(
          defaultOrderParams.chainId,
          expect.any(Object),
          expect.any(Object),
          quoteResponseMock,
          true, // isEthFlow should be true
          expect.any(Object),
        )
      }
    })
  })

  describe('settlementContractOverride', () => {
    it('should use custom settlement address in orderTypedData domain when settlementContractOverride is set', async () => {
      const customAddress = '0x1111111111111111111111111111111111111111'
      setGlobalAdapter(adapters.ethersV5Adapter)

      const { result } = await getQuoteWithSigner(
        {
          ...defaultOrderParams,
          signer: adapters.ethersV5Adapter.signer,
          settlementContractOverride: { [defaultOrderParams.chainId]: customAddress },
        },
        {},
        orderBookApiMock,
      )

      expect(result.orderTypedData.domain.verifyingContract).toBe(customAddress)
    })
  })
})

describe('getQuoteWithoutSigner', () => {
  const ownerAddress = '0xfb3c7eb936caa12b5a884d612393969a557d4307' as AccountAddress

  const quoterParams: QuoterParameters = {
    chainId: SupportedChainId.GNOSIS_CHAIN,
    appCode: '0x007',
    account: ownerAddress,
  }

  const tradeParams = {
    sellToken: '0xfff9976782d46cc05630d1f6ebab18b2324d6b14',
    sellTokenDecimals: 18,
    buyToken: '0x0625afb445c3b6b7b929342a04a22599fd5dbb59',
    buyTokenDecimals: 18,
    amount: '100000000000000000',
    kind: OrderKind.SELL as const,
    slippageBps: 50,
  }

  beforeEach(() => {
    getQuoteMock.mockReset()
    getQuoteMock.mockResolvedValue(quoteResponseMock)
    resolveSlippageSuggestion.mockReset()
    resolveSlippageSuggestion.mockResolvedValue({ slippageBps: null })
  })

  it('should return quote results without requiring a signer', async () => {
    const { result, orderBookApi } = await getQuoteWithoutSigner(tradeParams, quoterParams, {}, orderBookApiMock)

    expect(result).toBeDefined()
    expect(result.quoteResponse).toEqual(quoteResponseMock)
    expect(result.amountsAndCosts).toBeDefined()
    expect(result.orderToSign).toBeDefined()
    expect(result.orderTypedData).toBeDefined()
    expect(orderBookApi).toBe(orderBookApiMock)
  })

  it('should use the account address as the quote "from" field', async () => {
    await getQuoteWithoutSigner(tradeParams, quoterParams, {}, orderBookApiMock)

    expect(getQuoteMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: ownerAddress,
      }),
    )
  })

  it('should include slippage and appCode in app data', async () => {
    const { result } = await getQuoteWithoutSigner(tradeParams, quoterParams, {}, orderBookApiMock)

    const appData = JSON.parse(result.appDataInfo.fullAppData)
    expect(appData.metadata.quote.slippageBips).toBe(50)
    expect(appData.appCode).toBe(quoterParams.appCode)
  })
})
