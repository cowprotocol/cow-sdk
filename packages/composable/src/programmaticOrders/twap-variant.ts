import { getGlobalAdapter } from '@cowprotocol/sdk-common'

import type { TwapVariant } from './twap-types'

const DCA_SALT_PREFIX = '0xdca0beefcafe0001' // DCA Beef Café v1

/** Generates a bytes32 DCA salt with a versioned prefix and 24 random bytes. */
export function createDcaSalt(): `0x${string}` {
  return `${DCA_SALT_PREFIX}${getGlobalAdapter().utils.randomBytes(24).slice(2)}`
}

export function getTwapVariant(salt: string): TwapVariant {
  return salt.toLowerCase().startsWith(DCA_SALT_PREFIX) ? 'dca' : 'twap'
}
