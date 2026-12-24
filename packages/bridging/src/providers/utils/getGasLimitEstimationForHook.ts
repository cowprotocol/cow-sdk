import { getGlobalAdapter } from '@cowprotocol/sdk-common'
import { isStateGasChain } from '@cowprotocol/sdk-config'
import { CowShedSdk } from '@cowprotocol/sdk-cow-shed'

import { QuoteBridgeRequest } from '../../types'
import {
  COW_SHED_PROXY_CREATION_GAS,
  DEFAULT_GAS_COST_FOR_HOOK_ESTIMATION,
  STATE_GAS_COST_FOR_HOOK_ESTIMATION,
  STATE_GAS_COW_SHED_PROXY_CREATION_GAS,
} from '../../const'

export async function getGasLimitEstimationForHook({
  cowShedSdk,
  request,
  extraGas,
  extraGasProxyCreation,
}: {
  cowShedSdk: CowShedSdk
  request: QuoteBridgeRequest
  extraGas?: number
  extraGasProxyCreation?: number
}): Promise<number> {
  const adapter = getGlobalAdapter()

  const proxyAddress = cowShedSdk.getCowShedAccount(request.sellTokenChainId, request.owner || request.account)
  const proxyCode = await adapter.getCode(proxyAddress)

  // The hook runs on the source chain
  const isStateGas = isStateGasChain(request.sellTokenChainId)
  const hookGas = isStateGas ? STATE_GAS_COST_FOR_HOOK_ESTIMATION : DEFAULT_GAS_COST_FOR_HOOK_ESTIMATION

  // Proxy is not deployed
  if (!proxyCode || proxyCode === '0x') {
    const baseGas = hookGas + (isStateGas ? STATE_GAS_COW_SHED_PROXY_CREATION_GAS : COW_SHED_PROXY_CREATION_GAS)
    return baseGas + (extraGasProxyCreation && extraGasProxyCreation > 0 ? extraGasProxyCreation : 0)
  }

  return hookGas + (extraGas && extraGas > 0 ? extraGas : 0)
}
