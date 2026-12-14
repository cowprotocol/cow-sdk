# Node.js example - viem

Run a headless CoW Protocol trade using viem.

## Setup

1. Edit `src/index.ts` and set:

- `PRIVATE_KEY`: your private key (starts with `0x`)
- Optionally adjust `DEFAULT_SELL_AMOUNT`, `RPC_URL`

2. Install deps (at repo root):

```
pnpm install
```

## Run

Dev (TS directly):

```
pnpm --filter example-nodejs-viem dev
```

Build + run:

```
pnpm --filter example-nodejs-viem build
pnpm --filter example-nodejs-viem start
```

## Signer-less example

`src/signerless.ts` runs the same trade without ever passing a signer or private key to the SDK:
the order is signed by a local viem account standing in for a cold wallet or custody service.
Unlike the ethers example, viem signs the quote's `orderTypedData` as-is (no `EIP712Domain` to strip).
Set `PRIVATE_KEY` in `src/signerless.ts`, then:

```
pnpm --filter example-nodejs-viem dev:signerless
```

## Pre-sign example

`src/presign.ts` creates a `PRESIGN` order and then builds its `setPreSignature` transaction with
`getPreSignCallData` on a signer-less adapter — no signer, no RPC call, no gas estimate — before
sending it from the owner's wallet. That last step stands in for a Safe, multisig, or custody stack.
Set `PRIVATE_KEY` in `src/presign.ts`, then:

```
pnpm --filter example-nodejs-viem dev:presign
```

## TWAP from an EOA

`src/twap.ts` creates a TWAP from a Safe. `src/twap-eoa.ts` creates one from a plain EOA: the
order is owned by the EOA's CoW Shed (ComposableCoW variant, v2.1.0). There is no full deposit up
front: a `pollFunds` pre-hook makes `ComposableCowPoller` fund each live part from the EOA. Anyone
can trigger funding without a fill, leaving unspent WETH in the user's shed. The shed grants the
Vault Relayer an unlimited WETH allowance. This example targets the production Sepolia
order book and watch-tower.

Set `PRIVATE_KEY` (0x-prefixed, test-only) and optionally `RPC_URL` in the environment or
`examples/nodejs/viem/.env`. This broadcasts up to two Sepolia transactions: a Poller approval
(only if needed) and the setup transaction through the CoW Shed factory. Fund the EOA with Sepolia
ETH for gas and 0.02 Sepolia WETH before running. Run one schedule at a time because overlapping
TWAPs share the same Poller allowance.

```
pnpm --filter example-nodejs-viem dev:twap-eoa
```
