# Changelog

## [3.2.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.2.0...sdk-trading-solana-v3.2.1) (2026-12-24)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.6
    * @cowprotocol/sdk-common bumped to 0.15.0
    * @cowprotocol/sdk-config bumped to 3.1.0
    * @cowprotocol/sdk-order-book bumped to 6.0.1
    * @cowprotocol/sdk-trading bumped to 3.1.0

## [3.2.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.1.0...sdk-trading-solana-v3.2.0) (2026-12-22)


### ✨ Features

* **solana:** deduct the partner fee from the signed swap amounts ([#1137](https://github.com/cowprotocol/cow-sdk/issues/1137)) ([ee8d89f](https://github.com/cowprotocol/cow-sdk/commit/ee8d89ffceb1bfdf397aaf06e134b96684009118))

## [3.1.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.0.3...sdk-trading-solana-v3.1.0) (2026-12-17)


### ✨ Features

* **solana:** let callers size the compute unit fallback to their bundle ([#1119](https://github.com/cowprotocol/cow-sdk/issues/1119)) ([958c4e6](https://github.com/cowprotocol/cow-sdk/commit/958c4e668b578bc7130a19fb58a993d12448b5f1))


### 🐛 Bug Fixes

* **solana:** use Solscan as the Solana block explorer ([#1110](https://github.com/cowprotocol/cow-sdk/issues/1110)) ([36059c4](https://github.com/cowprotocol/cow-sdk/commit/36059c4828ea385da14f2067c312d8206c4e1bf9))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.5
    * @cowprotocol/sdk-common bumped to 0.14.12
    * @cowprotocol/sdk-config bumped to 3.0.1
    * @cowprotocol/sdk-order-book bumped to 6.0.0
    * @cowprotocol/sdk-trading bumped to 3.0.0

## [3.0.3](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.0.2...sdk-trading-solana-v3.0.3) (2026-12-15)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 5.1.0
    * @cowprotocol/sdk-trading bumped to 2.8.8

## [3.0.2](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.0.1...sdk-trading-solana-v3.0.2) (2026-12-09)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 5.0.1
    * @cowprotocol/sdk-trading bumped to 2.8.7

## [3.0.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v3.0.0...sdk-trading-solana-v3.0.1) (2026-12-02)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.4
    * @cowprotocol/sdk-common bumped to 0.14.11
    * @cowprotocol/sdk-config bumped to 3.0.0
    * @cowprotocol/sdk-order-book bumped to 5.0.0
    * @cowprotocol/sdk-trading bumped to 2.8.6

## [3.0.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v2.2.2...sdk-trading-solana-v3.0.0) (2026-12-01)


### ⚠ BREAKING CHANGES

* **solana:** link an on-chain order to its quote with a memo ([#1111](https://github.com/cowprotocol/cow-sdk/issues/1111))

### ✨ Features

* **solana:** link an on-chain order to its quote with a memo ([#1111](https://github.com/cowprotocol/cow-sdk/issues/1111)) ([71a3a83](https://github.com/cowprotocol/cow-sdk/commit/71a3a837686242060a95fa882fd03ff7f098feeb))

## [2.2.2](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v2.2.1...sdk-trading-solana-v2.2.2) (2026-11-30)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.3
    * @cowprotocol/sdk-common bumped to 0.14.10
    * @cowprotocol/sdk-config bumped to 2.11.4
    * @cowprotocol/sdk-order-book bumped to 4.7.2
    * @cowprotocol/sdk-trading bumped to 2.8.5

## [2.2.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v2.2.0...sdk-trading-solana-v2.2.1) (2026-11-24)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.2
    * @cowprotocol/sdk-common bumped to 0.14.9
    * @cowprotocol/sdk-config bumped to 2.11.3
    * @cowprotocol/sdk-order-book bumped to 4.7.1
    * @cowprotocol/sdk-trading bumped to 2.8.4

## [2.2.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v2.1.0...sdk-trading-solana-v2.2.0) (2026-11-23)


### ✨ Features

* **solana:** add ReclaimOrder instruction to the trading sdk ([#1106](https://github.com/cowprotocol/cow-sdk/issues/1106)) ([c20d290](https://github.com/cowprotocol/cow-sdk/commit/c20d290b41b53494ada249bff37910c279772c96))

## [2.1.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v2.0.0...sdk-trading-solana-v2.1.0) (2026-11-18)


### ✨ Features

* **solana:** resolve a compute budget for sponsored order bundles ([#1095](https://github.com/cowprotocol/cow-sdk/issues/1095)) ([5a9846a](https://github.com/cowprotocol/cow-sdk/commit/5a9846a38bfc97433ba49ec584a4510eb542d3e8))

## [2.0.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.2.1...sdk-trading-solana-v2.0.0) (2026-11-17)


### ⚠ BREAKING CHANGES

* **solana:** require the token program ids that derive token accounts ([#1100](https://github.com/cowprotocol/cow-sdk/issues/1100))

### 🐛 Bug Fixes

* **solana:** require the token program ids that derive token accounts ([#1100](https://github.com/cowprotocol/cow-sdk/issues/1100)) ([151cb81](https://github.com/cowprotocol/cow-sdk/commit/151cb814c866fdedb9d2c0aecdb238c5f7c119fd))

## [1.2.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.2.0...sdk-trading-solana-v1.2.1) (2026-11-16)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-trading bumped to 2.8.3

## [1.2.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.1.0...sdk-trading-solana-v1.2.0) (2026-11-12)


### ✨ Features

* **solana:** name the receiver a sponsored order pays out to ([#1091](https://github.com/cowprotocol/cow-sdk/issues/1091)) ([27659a4](https://github.com/cowprotocol/cow-sdk/commit/27659a440c530d8edccba8d6d991c3e84a6de0d6))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.7.0
    * @cowprotocol/sdk-trading bumped to 2.8.2

## [1.1.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.0.3...sdk-trading-solana-v1.1.0) (2026-11-09)


### ✨ Features

* **solana:** detect program-owned wallets ([#1089](https://github.com/cowprotocol/cow-sdk/issues/1089)) ([e695a34](https://github.com/cowprotocol/cow-sdk/commit/e695a349dbda7975618df9e824fce79b83c6ffdf))

## [1.0.3](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.0.2...sdk-trading-solana-v1.0.3) (2026-11-09)


### 🐛 Bug Fixes

* **solana:** export deriveAta so consumers can derive off-curve ATAs ([#1087](https://github.com/cowprotocol/cow-sdk/issues/1087)) ([81b198a](https://github.com/cowprotocol/cow-sdk/commit/81b198aeda941dee2106fe115ef7aab61d2a7fa7))

## [1.0.2](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.0.1...sdk-trading-solana-v1.0.2) (2026-11-04)


### 🐛 Bug Fixes

* **solana:** report quote costs in amountsAndCosts ([#1084](https://github.com/cowprotocol/cow-sdk/issues/1084)) ([a252c08](https://github.com/cowprotocol/cow-sdk/commit/a252c08716fd75f329d6f1f161cb2148db8b7fa1))


### 🔧 Miscellaneous

* rename private typescript-config package ([#1079](https://github.com/cowprotocol/cow-sdk/issues/1079)) ([862826d](https://github.com/cowprotocol/cow-sdk/commit/862826db7165f551f8dcc62c5fa7b7f240961f53))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.1
    * @cowprotocol/sdk-common bumped to 0.14.8
    * @cowprotocol/sdk-config bumped to 2.11.2
    * @cowprotocol/sdk-order-book bumped to 4.6.1
    * @cowprotocol/sdk-trading bumped to 2.8.1

## [1.0.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v1.0.0...sdk-trading-solana-v1.0.1) (2026-11-04)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.1.0
    * @cowprotocol/sdk-order-book bumped to 4.6.0
    * @cowprotocol/sdk-trading bumped to 2.8.0

## [1.0.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.16.2...sdk-trading-solana-v1.0.0) (2026-11-03)


### ⚠ BREAKING CHANGES

* **solana:** build appData instead of hard-coding zero bytes ([#1078](https://github.com/cowprotocol/cow-sdk/issues/1078))

### 🐛 Bug Fixes

* **solana:** build appData instead of hard-coding zero bytes ([#1078](https://github.com/cowprotocol/cow-sdk/issues/1078)) ([7f9d872](https://github.com/cowprotocol/cow-sdk/commit/7f9d872f05b27b86581fcc1afab383f5aaa73223))


### 🔧 Miscellaneous

* update coverage badges ([#1081](https://github.com/cowprotocol/cow-sdk/issues/1081)) ([968bf48](https://github.com/cowprotocol/cow-sdk/commit/968bf48590d57136949d47ef6b9e6a491a30bb0e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.13
    * @cowprotocol/sdk-common bumped to 0.14.7
    * @cowprotocol/sdk-config bumped to 2.11.1
    * @cowprotocol/sdk-order-book bumped to 4.5.1
    * @cowprotocol/sdk-trading bumped to 2.7.11

## [0.16.2](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.16.1...sdk-trading-solana-v0.16.2) (2026-11-02)


### 🐛 Bug Fixes

* **solana:** quote a native SOL buy against the sentinel, not WSOL ([#1074](https://github.com/cowprotocol/cow-sdk/issues/1074)) ([e761f99](https://github.com/cowprotocol/cow-sdk/commit/e761f99e929e3a37d374f536beaf2a22f927a6ae))

## [0.16.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.16.0...sdk-trading-solana-v0.16.1) (2026-10-26)


### 🔧 Miscellaneous

* update coverage badges ([#1062](https://github.com/cowprotocol/cow-sdk/issues/1062)) ([3f8abf0](https://github.com/cowprotocol/cow-sdk/commit/3f8abf0198b6be7ce170e216b59bdb8f9f74244c))
* update coverage badges ([#1072](https://github.com/cowprotocol/cow-sdk/issues/1072)) ([4016b92](https://github.com/cowprotocol/cow-sdk/commit/4016b92d47a04acb7e7b4fb77c849ac63305174f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.12
    * @cowprotocol/sdk-common bumped to 0.14.6
    * @cowprotocol/sdk-config bumped to 2.11.0
    * @cowprotocol/sdk-order-book bumped to 4.5.0
    * @cowprotocol/sdk-trading bumped to 2.7.10

## [0.16.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.15.1...sdk-trading-solana-v0.16.0) (2026-10-23)


### ✨ Features

* **solana:** report quote costs in the traded token ([#1067](https://github.com/cowprotocol/cow-sdk/issues/1067)) ([159b456](https://github.com/cowprotocol/cow-sdk/commit/159b4562a71f3b1171ce9358e6dce6fe4d06b1fa))


### 🐛 Bug Fixes

* **solana:** derive token accounts for off-curve owners ([#1064](https://github.com/cowprotocol/cow-sdk/issues/1064)) ([fd25054](https://github.com/cowprotocol/cow-sdk/commit/fd250541d4da969bd105b1dcce154cb39f509e65))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.4.0
    * @cowprotocol/sdk-trading bumped to 2.7.9

## [0.15.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.15.0...sdk-trading-solana-v0.15.1) (2026-10-13)


### 🔧 Miscellaneous

* update coverage badges ([#1055](https://github.com/cowprotocol/cow-sdk/issues/1055)) ([f436dc8](https://github.com/cowprotocol/cow-sdk/commit/f436dc8c53ee5e43c77671471835e2916cb19511))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.11
    * @cowprotocol/sdk-common bumped to 0.14.5
    * @cowprotocol/sdk-config bumped to 2.10.0
    * @cowprotocol/sdk-order-book bumped to 4.3.4
    * @cowprotocol/sdk-trading bumped to 2.7.8

## [0.15.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.14.1...sdk-trading-solana-v0.15.0) (2026-10-09)


### ✨ Features

* migrate to 0.5 solana settlement ([#1056](https://github.com/cowprotocol/cow-sdk/issues/1056)) ([ba2ddf6](https://github.com/cowprotocol/cow-sdk/commit/ba2ddf68e2d8df109aa16926a18200de1d7b2075))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.10
    * @cowprotocol/sdk-common bumped to 0.14.4
    * @cowprotocol/sdk-config bumped to 2.9.0
    * @cowprotocol/sdk-order-book bumped to 4.3.3
    * @cowprotocol/sdk-trading bumped to 2.7.7

## [0.14.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.14.0...sdk-trading-solana-v0.14.1) (2026-10-08)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.3.2
    * @cowprotocol/sdk-trading bumped to 2.7.6

## [0.14.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.13.0...sdk-trading-solana-v0.14.0) (2026-10-07)


### ✨ Features

* bump settlement contract to 0.4.1-alpha ([#1050](https://github.com/cowprotocol/cow-sdk/issues/1050)) ([f092d0e](https://github.com/cowprotocol/cow-sdk/commit/f092d0eabce8df5dbbab93f3543aa896ae856de2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.9
    * @cowprotocol/sdk-common bumped to 0.14.3
    * @cowprotocol/sdk-config bumped to 2.8.0
    * @cowprotocol/sdk-order-book bumped to 4.3.1
    * @cowprotocol/sdk-trading bumped to 2.7.5

## [0.13.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.12.1...sdk-trading-solana-v0.13.0) (2026-10-01)


### ✨ Features

* use partiallySignedTx instead of transaction in order book API ([#1043](https://github.com/cowprotocol/cow-sdk/issues/1043)) ([044732e](https://github.com/cowprotocol/cow-sdk/commit/044732ec63d45f133836778e253897c10f5b4185))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.3.0
    * @cowprotocol/sdk-trading bumped to 2.7.4

## [0.12.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.12.0...sdk-trading-solana-v0.12.1) (2026-09-29)


### 🔧 Miscellaneous

* update coverage badges ([#1026](https://github.com/cowprotocol/cow-sdk/issues/1026)) ([e44f931](https://github.com/cowprotocol/cow-sdk/commit/e44f931c2fc579d31f0773a79aeffd5678a9ed49))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.8
    * @cowprotocol/sdk-common bumped to 0.14.2
    * @cowprotocol/sdk-config bumped to 2.7.2
    * @cowprotocol/sdk-order-book bumped to 4.2.1
    * @cowprotocol/sdk-trading bumped to 2.7.3

## [0.12.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.11.0...sdk-trading-solana-v0.12.0) (2026-09-28)


### ✨ Features

* **solana:** support buy sol orders ([#1032](https://github.com/cowprotocol/cow-sdk/issues/1032)) ([7627f89](https://github.com/cowprotocol/cow-sdk/commit/7627f89e531573203e6633d3cbd235d2fdf76412))
* **solana:** support order cancellation ([#1034](https://github.com/cowprotocol/cow-sdk/issues/1034)) ([842085a](https://github.com/cowprotocol/cow-sdk/commit/842085a5ef5a656b1e8b616addd33c68bc978547))

## [0.11.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.10.0...sdk-trading-solana-v0.11.0) (2026-09-25)


### ✨ Features

* **solana:** add sponsored transactions ([#1027](https://github.com/cowprotocol/cow-sdk/issues/1027)) ([bf19e47](https://github.com/cowprotocol/cow-sdk/commit/bf19e4750951cef3db83875040b1ae32eb12c63e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.2.0
    * @cowprotocol/sdk-trading bumped to 2.7.2

## [0.10.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.9.0...sdk-trading-solana-v0.10.0) (2026-09-25)


### ✨ Features

* **solana:** add limit order builder ([#1029](https://github.com/cowprotocol/cow-sdk/issues/1029)) ([7456023](https://github.com/cowprotocol/cow-sdk/commit/74560231fabb142069e6f796798105dbc0e06df8))


### 🔧 Miscellaneous

* bump contract version ([566f50f](https://github.com/cowprotocol/cow-sdk/commit/566f50f638c7462a25b2ac743f3a65e981ffb3a9))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.7
    * @cowprotocol/sdk-common bumped to 0.14.1
    * @cowprotocol/sdk-config bumped to 2.7.1
    * @cowprotocol/sdk-order-book bumped to 4.1.1
    * @cowprotocol/sdk-trading bumped to 2.7.1

## [0.9.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.8.0...sdk-trading-solana-v0.9.0) (2026-09-21)


### ✨ Features

* **solana:** use cow protocol quotes ([#1023](https://github.com/cowprotocol/cow-sdk/issues/1023)) ([dc76c98](https://github.com/cowprotocol/cow-sdk/commit/dc76c98475855d7d291c762c664050aa06dd12fb))


### 🔧 Miscellaneous

* update coverage badges ([#1011](https://github.com/cowprotocol/cow-sdk/issues/1011)) ([3701bb5](https://github.com/cowprotocol/cow-sdk/commit/3701bb53a4815d553757db70ebd8bba8db02f0db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.6
    * @cowprotocol/sdk-common bumped to 0.14.0
    * @cowprotocol/sdk-order-book bumped to 4.1.0
    * @cowprotocol/sdk-trading bumped to 2.7.0

## [0.8.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.7.0...sdk-trading-solana-v0.8.0) (2026-09-18)


### ✨ Features

* **solana:** approveCowProtocol method and docs update ([#1017](https://github.com/cowprotocol/cow-sdk/issues/1017)) ([eeb0e70](https://github.com/cowprotocol/cow-sdk/commit/eeb0e7070e7310d87c67fba5883f512b509ce83d))
* **solana:** migrate to 0.4 settlement program ([#1019](https://github.com/cowprotocol/cow-sdk/issues/1019)) ([9baf9cb](https://github.com/cowprotocol/cow-sdk/commit/9baf9cbb650434ed6b1a46ce63b9c82b0736be76))
* **solana:** override appData ([#1018](https://github.com/cowprotocol/cow-sdk/issues/1018)) ([0c2a8cf](https://github.com/cowprotocol/cow-sdk/commit/0c2a8cf967cc2f38a68135dca09a1696e0f42ba6))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-app-data bumped to 6.0.5
    * @cowprotocol/sdk-config bumped to 2.7.0
    * @cowprotocol/sdk-order-book bumped to 4.0.6
    * @cowprotocol/sdk-trading bumped to 2.6.0

## [0.7.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.6.0...sdk-trading-solana-v0.7.0) (2026-09-18)


### ✨ Features

* sol suggested slippage echo ([#1020](https://github.com/cowprotocol/cow-sdk/issues/1020)) ([9bf45df](https://github.com/cowprotocol/cow-sdk/commit/9bf45dfdb815e180d3b0a7bde0ab3a04f3c4d70c))

## [0.6.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.5.1...sdk-trading-solana-v0.6.0) (2026-09-16)


### ✨ Features

* add multiplier configuration for slippage ([#1016](https://github.com/cowprotocol/cow-sdk/issues/1016)) ([ccdaf18](https://github.com/cowprotocol/cow-sdk/commit/ccdaf18958d77016798d899be1ef06c6588f5bb3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-order-book bumped to 4.0.5
    * @cowprotocol/sdk-trading bumped to 2.5.0

## [0.5.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.5.0...sdk-trading-solana-v0.5.1) (2026-09-14)


### 🔧 Miscellaneous

* update coverage badges ([#948](https://github.com/cowprotocol/cow-sdk/issues/948)) ([151d7a4](https://github.com/cowprotocol/cow-sdk/commit/151d7a4bc51194ffa7dc46a102eb2bc0e3537124))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-trading bumped to 2.4.2

## [0.5.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.4.1...sdk-trading-solana-v0.5.0) (2026-09-09)


### ✨ Features

* **solana:** expose the CreateOrder instruction for bundling ([#999](https://github.com/cowprotocol/cow-sdk/issues/999)) ([cd19b73](https://github.com/cowprotocol/cow-sdk/commit/cd19b7366975e5def6ae2442810a8d2c8f3073ac))
* **solana:** replace sol on wsol in quiotes ([#1003](https://github.com/cowprotocol/cow-sdk/issues/1003)) ([0d588a8](https://github.com/cowprotocol/cow-sdk/commit/0d588a84bfb1fe28ec05dac7c114b1b73cd29e4c))

## [0.4.1](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.4.0...sdk-trading-solana-v0.4.1) (2026-09-08)


### 🐛 Bug Fixes

* **solana:** add 0x prefix to orderId ([#997](https://github.com/cowprotocol/cow-sdk/issues/997)) ([50c9ff7](https://github.com/cowprotocol/cow-sdk/commit/50c9ff7a3a0bc2513ea56fbd2cd2582bb11afdb1))

## [0.4.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.3.0...sdk-trading-solana-v0.4.0) (2026-09-07)


### ✨ Features

* derive pda address from the seed ([#995](https://github.com/cowprotocol/cow-sdk/issues/995)) ([e7bf33f](https://github.com/cowprotocol/cow-sdk/commit/e7bf33ffdcc27ff4121573988b23443df9097e14))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-config bumped to 2.6.0
    * @cowprotocol/sdk-order-book bumped to 4.0.4
    * @cowprotocol/sdk-trading bumped to 2.4.1

## [0.3.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.2.0...sdk-trading-solana-v0.3.0) (2026-09-04)


### ✨ Features

* trading sdk for solana ([#973](https://github.com/cowprotocol/cow-sdk/issues/973)) ([60b39b9](https://github.com/cowprotocol/cow-sdk/commit/60b39b93883889d794f02138b8dbef74f7dc6c5b))


### 🔧 Miscellaneous

* release main ([#986](https://github.com/cowprotocol/cow-sdk/issues/986)) ([1c82bfb](https://github.com/cowprotocol/cow-sdk/commit/1c82bfb80469a631de5f4e035a06511402e81c4f))

## [0.2.0](https://github.com/cowprotocol/cow-sdk/compare/sdk-trading-solana-v0.1.0...sdk-trading-solana-v0.2.0) (2026-09-04)


### ✨ Features

* trading sdk for solana ([#973](https://github.com/cowprotocol/cow-sdk/issues/973)) ([60b39b9](https://github.com/cowprotocol/cow-sdk/commit/60b39b93883889d794f02138b8dbef74f7dc6c5b))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @cowprotocol/sdk-config bumped to 2.5.0
    * @cowprotocol/sdk-order-book bumped to 4.0.3
    * @cowprotocol/sdk-trading bumped to 2.4.0
