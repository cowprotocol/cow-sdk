import { ViemAdapter } from '@cowprotocol/sdk-viem-adapter'
import { createPublicClient, custom } from 'viem'
import { mainnet } from 'viem/chains'

describe('ViemAdapter.call', () => {
  test.each(['0x1234', '0x'])('returns the raw RPC response %s', async (response) => {
    const client = createPublicClient({
      chain: mainnet,
      transport: custom({
        async request({ method }) {
          if (method === 'eth_call') {
            return response
          }

          throw new Error(`Unexpected RPC method: ${method}`)
        },
      }),
    })

    const adapter = new ViemAdapter({ provider: client })

    const result = await adapter.call({
      to: '0x0000000000000000000000000000000000000001',
      data: '0x1234',
    })

    expect(result).toBe(response)
  })
})
