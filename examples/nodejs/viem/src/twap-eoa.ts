import 'dotenv/config'
import { createPublicClient, createWalletClient, encodeFunctionData, erc20Abi, http, maxUint256, toHex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import {
  SupportedChainId,
  OrderBookApi,
  buildAppData,
  COMPOSABLE_COW_CONTRACT_ADDRESS,
  COW_PROTOCOL_VAULT_RELAYER_ADDRESS,
  WRAPPED_NATIVE_CURRENCIES,
  setGlobalAdapter,
  isStateGasChain,
} from '@cowprotocol/cow-sdk'
import { ViemAdapter } from '@cowprotocol/sdk-viem-adapter'
// NOTE: Twap is NOT re-exported by `@cowprotocol/cow-sdk` — import it from the composable package.
import {
  Twap,
  type TwapData,
  StartTimeValue,
  DurationType,
  ComposableCowPoller,
  TWAP_ADDRESS,
} from '@cowprotocol/sdk-composable'
import {
  CowShedSdk,
  type ICoWShedCall,
  COW_SHED_2_1_0_VERSION,
  COW_SHED_FACTORY_FOR_COMPOSABLE_COW,
  COW_SHED_IMPLEMENTATION_FOR_COMPOSABLE_COW,
} from '@cowprotocol/sdk-cow-shed'

// =================== Config ===================
const RPC_URL = process.env.RPC_URL || 'https://sepolia.gateway.tenderly.co'
const PRIVATE_KEY = process.env.PRIVATE_KEY || '' // the EOA's private key (0x...)
const APP_CODE = 'CoWSdkNodeExampleViem'
// ComposableCowPoller: pulls each part's sell amount from the EOA just in time.
// Same address on every chain it is deployed on.
const POLLER_ADDRESS = '0xd8088f0d57dB91AC6404FB3a9723A890100a6bB3'
// CoW Swap and Explorer use this ID to recognize the "TWAP funding" hook.
const POLL_FUNDS_DAPP_ID = 'cow-swap://libs/hook-dapp-lib/twap/eoa-poll-funds'
// ===============================================================

/**
 * TWAP from a plain EOA (no Safe). See `twap.ts` for the Safe version.
 *
 * An EOA cannot own a ComposableCoW order itself: every part is validated with ERC-1271 against
 * the owner. Instead:
 *   - the order owner is the EOA's CoW Shed, a per-EOA proxy at a deterministic address that the
 *     EOA administers. It must be the ComposableCoW variant of CoW Shed (v2.1.0);
 *   - no full deposit up front: the `pollFunds(scheduleId)` pre-hook in the order's app-data makes
 *     ComposableCowPoller fund each live part from the EOA, just in time. Anyone can trigger funding
 *     without a fill, which leaves unspent WETH in the user's shed. Bought tokens go to `receiver`
 *     (the EOA).
 *
 * The flow is:
 *   1. The EOA approves the Poller for the total sell amount (separate tx, only if needed).
 *   2. Build the app-data with the `pollFunds` pre-hook and upload it to the order book.
 *   3. Build the order with `Twap.fromData(twapData, salt)`.
 *   4. One tx through the CoW Shed factory (`executeOwnHooks`), which deploys the shed on first use
 *      and runs, from the shed: register the Poller schedule, approve the Vault Relayer, create the
 *      TWAP on ComposableCoW. The watch-tower then posts each part to the order book.
 *
 * This example targets the production Sepolia order book and watch-tower.
 *
 * To cancel later, through `executeOwnHooks`: call ComposableCoW.remove(twap.id) using
 * `twap.removeCalldata`, and optionally Poller.revokeFromShed using `poller.encodeRevokeFromShed(...)`.
 * `remove` stops settlement, but an open part can still show as open in the order book until expiry.
 * To mark it as cancelled there, add GPv2Settlement.invalidateOrder(orderUid) to the same batch.
 * Page through `getTwapPartOrders({ eventId, chainId })` on a `ProgrammaticOrderApi` instance and use
 * the current open part's `orderUid`. The list includes future parts. Skip invalidation if none is open.
 * None of these calls resets token allowances or withdraws unspent tokens.
 *
 * Note: the EOA must hold 0.02 Sepolia WETH and Sepolia ETH for gas.
 */
async function main() {
  const chainId = SupportedChainId.SEPOLIA

  if (!PRIVATE_KEY) {
    console.log('Set PRIVATE_KEY to run this example')
    process.exit(0)
  }

  const publicClient = createPublicClient({ chain: sepolia, transport: http(RPC_URL) })
  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`)
  const walletClient = createWalletClient({ chain: sepolia, transport: http(RPC_URL), account })

  const adapter = new ViemAdapter({ provider: publicClient, signer: account })
  setGlobalAdapter(adapter)

  const orderBookApi = new OrderBookApi({ chainId })
  const eoa = account.address

  // The order owner: the EOA's ComposableCoW CoW Shed. Pass both the factory and the implementation
  // and pin the version: the default CoW Shed derives a different proxy that cannot own TWAPs.
  const cowShedSdk = new CowShedSdk(
    adapter,
    {
      factoryAddress: COW_SHED_FACTORY_FOR_COMPOSABLE_COW[COW_SHED_2_1_0_VERSION],
      implementationAddress: COW_SHED_IMPLEMENTATION_FOR_COMPOSABLE_COW[COW_SHED_2_1_0_VERSION],
    },
    COW_SHED_2_1_0_VERSION,
  )
  const shed = cowShedSdk.getCowShedAccount(chainId, eoa)

  console.log('EOA (funder, receiver):', eoa)
  console.log('CoW Shed (order owner):', shed)

  const WETH = WRAPPED_NATIVE_CURRENCIES[chainId]
  const USDC = { address: '0xbe72E441BF55620febc26715db68d3494213D8Cb', decimals: 18 }
  const sellToken = WETH.address as `0x${string}`
  const sellAmount = 20_000_000_000_000_000n // 0.02 WETH total, sold over all parts

  // 1. The Poller pulls each part from the EOA, so it needs an allowance for the total sell amount.
  //    Tokens with EIP-2612 permit can instead add the permit call first in the shed calls below.
  //    For USDT-style tokens, if 0 < pollerAllowance < sellAmount, first send approve(POLLER_ADDRESS, 0)
  //    from the EOA and wait for it to succeed.
  const pollerAllowance = await publicClient.readContract({
    address: sellToken,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [eoa, POLLER_ADDRESS],
  })
  if (pollerAllowance < sellAmount) {
    console.log('Approving the Poller...')
    const approveTxHash = await walletClient.writeContract({
      address: sellToken,
      abi: erc20Abi,
      functionName: 'approve',
      args: [POLLER_ADDRESS, sellAmount],
    })
    const approvalReceipt = await publicClient.waitForTransactionReceipt({ hash: approveTxHash })
    if (approvalReceipt.status !== 'success') throw new Error(`Poller approval reverted: ${approveTxHash}`)
    console.log('Approved the Poller:', approveTxHash)
  }

  // 2. One fresh salt for both the TWAP and its Poller schedule. The schedule id does not depend on
  //    the app-data, so compute it first and put `pollFunds(scheduleId)` in the app-data pre-hooks.
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)))
  const poller = new ComposableCowPoller(POLLER_ADDRESS)
  const scheduleId = poller.getScheduleId({ funder: eoa, handler: TWAP_ADDRESS, owner: shed, salt })

  const { appDataKeccak256, fullAppData } = await buildAppData(
    { appCode: APP_CODE, slippageBps: 0, orderClass: 'twap' },
    {
      metadata: {
        hooks: {
          pre: [
            {
              target: POLLER_ADDRESS,
              callData: poller.encodePollFunds(scheduleId),
              // Signed into the order, so it can't be raised later. New storage costs about 5x more on
              // Ethereum (from the Glamsterdam fork) and Sepolia: pollFunds needs up to ~670k gas there.
              gasLimit: isStateGasChain(chainId) ? '800000' : '350000',
              dappId: POLL_FUNDS_DAPP_ID,
            },
          ],
        },
      },
    },
  )
  // Solvers learn the pollFunds hook from this document, so it must be uploaded.
  console.log('Uploading app-data...')
  await orderBookApi.uploadAppData(appDataKeccak256, fullAppData)
  console.log('Uploaded app-data:', appDataKeccak256)

  // 3. Build the TWAP. sellAmount / buyAmount are the TOTALS across all parts. Set `receiver` to the
  //    EOA explicitly: with the zero address, bought tokens would stay in the shed (the owner).
  const twapData: TwapData = {
    sellToken,
    buyToken: USDC.address,
    receiver: eoa,
    sellAmount,
    buyAmount: 1_000_000_000_000_000n, // 0.001 USDC total min received (illustrative Sepolia-only limit, use a quote-based minimum for real trades)
    numberOfParts: 2n,
    timeBetweenParts: 1800n, // 30 min between parts
    startTime: { startType: StartTimeValue.AT_MINING_TIME },
    durationOfPart: { durationType: DurationType.AUTO }, // each part open for the full interval
    appData: appDataKeccak256,
  }

  const twap = Twap.fromData(twapData, salt)

  const validity = twap.isValid()
  if (!validity.isValid) throw new Error(`Invalid TWAP: ${validity.reason}`)

  // 4. The shed calls. All must succeed, otherwise e.g. the schedule could be registered without
  //    the order being created.
  const calls: ICoWShedCall[] = [
    {
      // Register the funding schedule: same handler, salt and static input as the TWAP.
      target: POLLER_ADDRESS,
      value: 0n,
      callData: poller.encodeRegisterFromShed({ ...twap.leaf, authEpoch: 0n, funder: eoa, owner: shed }),
      allowFailure: false,
      isDelegateCall: false,
    },
    {
      // The settlement pulls each part's sell amount from the shed after pollFunds moved it there.
      // The shed grants the Vault Relayer an unlimited WETH allowance, as in CoW Swap.
      // A new exact approval could overwrite allowance needed by another order.
      // For USDT-style tokens, if the shed already has a nonzero allowance for the Vault Relayer,
      // insert approve(relayer, 0) immediately before this approval in the same batch.
      target: sellToken,
      value: 0n,
      callData: encodeFunctionData({
        abi: erc20Abi,
        functionName: 'approve',
        args: [COW_PROTOCOL_VAULT_RELAYER_ADDRESS[chainId] as `0x${string}`, maxUint256],
      }),
      allowFailure: false,
      isDelegateCall: false,
    },
    {
      // `createCalldata` encodes create / createWithContext automatically
      // (AT_MINING_TIME needs the timestamp factory).
      target: COMPOSABLE_COW_CONTRACT_ADDRESS[chainId],
      value: 0n,
      callData: twap.createCalldata,
      allowFailure: false,
      isDelegateCall: false,
    },
  ]

  // `executeOwnHooks` on the factory deploys the shed if needed, then runs the calls from it.
  const setupTx = cowShedSdk.encodeExecuteOwnHooks({ calls, chainId })
  console.log('Sending setup transaction...')
  const setupTxHash = await walletClient.sendTransaction({
    to: setupTx.to as `0x${string}`,
    data: setupTx.data as `0x${string}`,
    value: setupTx.value,
  })
  const receipt = await publicClient.waitForTransactionReceipt({ hash: setupTxHash })
  if (receipt.status !== 'success') throw new Error(`Setup transaction reverted: ${setupTxHash}`)

  console.log('TWAP created. Order id:', twap.id, 'tx:', setupTxHash)
  console.log('Schedule id:', scheduleId, 'salt:', salt, '(needed to revoke the schedule)')
  console.log(`TWAP history: https://explorer.cow.fi/sepolia/address/${eoa}?tab=twap`)
  console.log(`Part orders: https://explorer.cow.fi/sepolia/address/${shed}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
