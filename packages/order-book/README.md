<p align="center">
  <img width="400" src="https://github.com/cowprotocol/cow-sdk/raw/main/docs/images/CoW.png" />
</p>

# SDK Order Book

## Test coverage

| Statements                  | Branches                | Functions                 | Lines             |
| --------------------------- | ----------------------- | ------------------------- | ----------------- |
| ![Statements](https://img.shields.io/badge/statements-85.51%25-yellow.svg?style=flat) | ![Branches](https://img.shields.io/badge/branches-75.92%25-red.svg?style=flat) | ![Functions](https://img.shields.io/badge/functions-82.6%25-yellow.svg?style=flat) | ![Lines](https://img.shields.io/badge/lines-86.05%25-yellow.svg?style=flat) |

This package provides a comprehensive API client for interacting with the CoW Protocol Order Book. It handles order submission, retrieval, cancellation, and trading data with built-in rate limiting, retries, and error handling.

## Installation

```bash
npm install @cowprotocol/sdk-order-book
or
pnpm add @cowprotocol/sdk-order-book
or
yarn add @cowprotocol/sdk-order-book
```

## Usage

```typescript
import { OrderBookApi, SupportedChainId, OrderQuoteRequest, OrderCreation } from '@cowprotocol/sdk-order-book'
import { setGlobalAdapter } from '@cowprotocol/sdk-common'
import { EthersV6Adapter } from '@cowprotocol/sdk-ethers-v6-adapter'
import { JsonRpcProvider, Wallet } from 'ethers'

// Configure the adapter
const provider = new JsonRpcProvider('YOUR_RPC_URL')
const wallet = new Wallet('YOUR_PRIVATE_KEY', provider)
const adapter = new EthersV6Adapter({ provider, signer: wallet })
setGlobalAdapter(adapter)

// Initialize Order Book API
const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  env: 'prod', // or 'staging'
})

// Get a quote
const quoteRequest: OrderQuoteRequest = {
  sellToken: '0xA0b86a33E6417b528874E10EB3a95beb4F25A0E3', // GNO
  buyToken: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', // WETH
  from: await wallet.getAddress(),
  receiver: await wallet.getAddress(),
  sellAmountBeforeFee: '1000000000000000000', // 1 GNO
  kind: 'sell',
}

const { quote } = await orderBookApi.getQuote(quoteRequest)

// Submit an order (after signing)
const signedOrder: OrderCreation = {
  ...quote,
  signature: 'SIGNED_SIGNATURE',
  signingScheme: 'eip712',
  from: await wallet.getAddress(),
}

const orderId = await orderBookApi.sendOrder(signedOrder)

// Get order details
const order = await orderBookApi.getOrder(orderId)

// Get user's orders
const orders = await orderBookApi.getOrders({
  owner: await wallet.getAddress(),
  limit: 10,
  offset: 0,
})

// Get trades
const trades = await orderBookApi.getTrades({
  owner: await wallet.getAddress(),
})
```

### Usage with CoW SDK

```typescript
import { CowSdk, SupportedChainId, OrderQuoteRequest } from '@cowprotocol/cow-sdk'
import { EthersV6Adapter } from '@cowprotocol/sdk-ethers-v6-adapter'
import { JsonRpcProvider, Wallet } from 'ethers'

// Configure the adapter
const provider = new JsonRpcProvider('YOUR_RPC_URL')
const wallet = new Wallet('YOUR_PRIVATE_KEY', provider)
const adapter = new EthersV6Adapter({ provider, signer: wallet })

// Initialize the unified SDK
const sdk = new CowSdk({
  chainId: SupportedChainId.MAINNET,
  adapter,
})

const { quote } = await sdk.orderBook.getQuote(quoteRequest)
const orderId = await sdk.orderBook.sendOrder(signedOrder)
const order = await sdk.orderBook.getOrder(orderId)
const orders = await sdk.orderBook.getOrders({ owner: address })
```

## Configuration Options

### Environment Configuration

```typescript
const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  env: 'staging', // Use staging environment
})
```

### Custom API Endpoints

Set `baseUrls` for the chains you want to override. Other chains use the default endpoint for the selected environment. If an API key is configured, the default is the partner endpoint.

```typescript
const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  baseUrls: {
    [SupportedChainId.MAINNET]: 'https://your-custom-endpoint.com',
  },
})
```

### Partner API (Authenticated Access)

Partners can use the Partner API for authenticated, rate-limited access with higher request quotas. Provide your API key and the SDK will automatically route requests through the partner gateway and attach the `X-API-Key` header.

| Environment | Partner API Base URL |
|-------------|---------------------|
| Production  | `https://partners.cow.fi` |
| Staging     | `https://partners.barn.cow.fi` |

```typescript
const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  apiKey: 'your-partner-api-key',
})
```

To use the Partner API with the Trading SDK, pass a configured `OrderBookApi` instance:

```typescript
import { TradingSdk } from '@cowprotocol/sdk-trading'

const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  apiKey: 'your-partner-api-key',
})

const sdk = new TradingSdk(
  { chainId: SupportedChainId.MAINNET, appCode: 'YOUR_APP_CODE' },
  { orderBookApi },
  adapter,
)
```

### Rate Limiting Configuration

The API enforces its own [rate limits](https://docs.cow.fi/cow-protocol/integrate/rate-limits); `limiterOpts` only throttles requests on the client side.

With the default `backoffOpts` (`DEFAULT_BACKOFF_OPTIONS`), `408`, `425`, `5xx` and network errors are retried up to 10 attempts. A `429` is retried only after the first or second failed attempt, whatever its status, so at most twice. The SDK waits for `Retry-After` or, when it is absent, a random 1–2 s after the first failed attempt and 2–4 s after the second. It returns the error straight away if `Retry-After` is above 5 s. The thrown `OrderBookApiError` exposes `retryAfterMs` and `rateLimitHeaders`. In browsers, these headers are only readable if the API lists them in `Access-Control-Expose-Headers`.

Custom `backoffOpts` replace the defaults; spread `DEFAULT_BACKOFF_OPTIONS` to keep its retry rules:

```typescript
import { RateLimiterOpts } from 'limiter'
import { BackoffOptions } from 'exponential-backoff'
import { DEFAULT_BACKOFF_OPTIONS } from '@cowprotocol/sdk-order-book'

const limiterOpts: RateLimiterOpts = {
  tokensPerInterval: 5,
  interval: 'second',
}

const backoffOpts: BackoffOptions = {
  ...DEFAULT_BACKOFF_OPTIONS,
  numOfAttempts: 5,
}

const orderBookApi = new OrderBookApi({
  chainId: SupportedChainId.MAINNET,
  limiterOpts,
  backoffOpts,
})
```

> **Note:** This package provides direct access to the CoW Protocol Order Book API. For a higher-level trading interface that handles signing and order management automatically, consider using the Trading SDK alongside this package.
