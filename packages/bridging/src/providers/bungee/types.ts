// Bungee events (Socket) and Across status API responses, used to resolve orders already bridged through Bungee

export enum BungeeEventStatus {
  COMPLETED = 'COMPLETED',
  PENDING = 'PENDING',
}

export enum BungeeBridgeName {
  ACROSS = 'across',
  CCTP_V2 = 'cctp-v2',
  CCTP_V2_FAST = 'cctp-v2-fast',
  GNOSIS_NATIVE = 'gnosis-native-bridge',
}

export type BungeeEvent = {
  identifier: string
  // When srcTxStatus is PENDING the tx hash is undefined
  srcTransactionHash?: string
  bridgeName: BungeeBridgeName
  fromChainId: number
  gasUsed: string
  isCowswapTrade: boolean
  isSocketTx: boolean
  metadata: string
  orderId: string
  recipient: string
  sender: string
  socketContractVersion: string
  srcAmount: string
  srcBlockHash: string
  srcBlockNumber: number
  srcBlockTimeStamp: number
  srcTokenAddress: string
  srcTokenDecimals: number
  srcTokenLogoURI: string
  srcTokenName: string
  srcTokenSymbol: string
  to: string
  toChainId: number
  // When destTxStatus is PENDING the tx hash and destAmount are undefined
  destTransactionHash?: string
  destAmount?: string
  destBlockHash: string
  destBlockNumber: number
  destBlockTimeStamp: number
  destTokenAddress: string
  destTokenDecimals: number
  destTokenLogoURI: string
  destTokenName: string
  destTokenSymbol: string
  srcTxStatus: BungeeEventStatus
  destTxStatus: BungeeEventStatus
}
export type BungeeEventsAPIResponse = {
  success: boolean
  result: Array<BungeeEvent>
}

export interface AcrossStatusAPIResponse {
  status: 'filled' | 'pending' | 'expired' | 'refunded' | 'slowFillRequested'
  originChainId: string
  depositId: string
  depositTxHash?: string
  fillTx?: string
  destinationChainId?: string
  depositRefundTxHash?: string
  pagination?: {
    currentIndex: number
    maxIndex: number
  }
}

export type AcrossStatus = AcrossStatusAPIResponse['status']
