# Phase 26C — ZEVARYQ Official-Market Admission Gate (Candidate, No Production Change)

**Date:** 14 October 2026 (WIB) · **Mode:** source-only on isolated draft PR; production files unchanged · **Mainnet status:** `PUBLIC_SWAP=HOLD`, `LIQUIDITY=HOLD`.

## Why this gate exists
Phase 26B Foundry local test confirmed that the deployed permissionless `ZVQFactory.createPair()` can record a nominal pair containing an externally owned address with no token code. A public Factory entry, token symbol, decimals, token bytecode, or a user-supplied `VITE_ZEVARYQ_SWAP_TOKENS_JSON` value cannot substantiate official ZEVARYQ endorsement, issuer custody, backing, live reserves or executable swap liquidity. The verified three source contracts remain valid, but public trading is not authorized.

## Branch-only proposed control
1. `src/data/zevaryqOfficialMarkets.js` establishes the canonical Chain ID 22028, verified public Factory, Router and WZVQ addresses; its `ZEVARYQ_OFFICIAL_SWAP_MARKETS` registry is **intentionally empty and frozen**.
2. `src/services/zevaryqSwap.js` is adapted **on this isolated branch only** to filter environment-provided token rows through the reviewed official-market registry and reject noncanonical Router/WZVQ environment values. Because zero quote assets have independently accepted authenticated issuer/bridge/custody evidence, the branch behaves **fail-closed**: no quote market can be configured, regardless of arbitrary env token JSON.
3. `tests/zevaryq-official-market-admission.test.mjs` checks spoofed USDT-style symbols, arbitrary token addresses, wrong chain, wrong Router/Factory/WZVQ, malformed addresses and the zero-market default. Regressions must fail CI.

This is a **defense-in-depth candidate**, not a cryptographic attestation that any future entered asset is authentic. Changing the list requires a separately approved and reviewed code change and must not be automated from token metadata, market-cap APIs or user-submitted values.

## Admission documentation required per future official pair
- Chain identity: `22028`, known genesis, exact deployed WZVQ, Router and Factory addresses.
- Destination-chain token contract, code hash/source verification, immutable/admin/proxy roles, precision, supply and holder risk.
- Authenticated issuer or cross-chain bridge source-chain identity, transfer/custody control, cryptographic/third-party reserve evidence, reconciliation and redemption procedure; no issuer-branded imitation assets.
- Independent signed security audit of WZVQ, Factory, Pair, Router plus market/token integration; resolution of high/critical reports and of [Phase 26A's High alert](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38504294234).
- Official pair deployed with approved token IDs, `factory.getPair` binding independently checked, Pair runtime/source, both reserves positive and supply/LP custody verified, oracle/price-manipulation safeguards documented.
- Owner-approved treasury source address, exact limits for ZVQ and authentic comparator, market pilot size and slippage/MEV budget, finality/validator continuity, rollback/pause plan and separate explicit transaction authorization.
- A new reviewed PR admitting one precise market and release approval before UI activation. Do not enable `VITE_ZEVARYQ_TRANSACTIONS_ENABLED=true` until all release gates pass.

## Existing evidence reused
- [Phase 23L — three Blockscout contract sources verified](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38502422451).
- [Phase 24 — 17/17 Foundry tests, Factory 0 pairs, WZVQ supply 0 at block 763667](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38503200920).
- [Phase 26A — automated Slither 21 flags, 1 High, 5 Medium, 7 Low, 8 Info](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38504294234).
- [Phase 26B — 7/7 local reproduction vectors, Factory accepts no-code asset address](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38505036703).
- [Issue #1115 — Independent audit and quote-asset gate](https://github.com/rahmanraden027-hue/kriptoaman/issues/1115).

**Strictly forbidden in Phase 26C:** contract changes to deployed addresses, new mainnet pair creation, issuance/bridge token deployment, crypto transfers, wrapping, liquidity, market prices fabricated from spot quotes, merges, production frontend deployments, DNS/RPC/validator/genesis/keys change. PR CI may run offline Node source-only tests. No independent auditor has signed off; no genuine ZEVARYQ USDT/USDC contract is currently approved by the available evidence.


## Phase 26D hardening — read-only real-liquidity and wrapped-backing gate
14 October 2026 ~10:34 WIB. Added **on this same draft branch** without merging, deploying, signing, creating pools, or changing mainnet state.

A future token's inclusion in the reviewed official allowlist is **not enough** to enable wallet quotes or swaps. `src/services/zevaryqDexLiquidityGate.js` injects a read-only Viem client and refuses an admitted market until all of the following are witnessed on chain at runtime:

- Chain ID 22028 (enforced by the parent service), canonical Factory/Router/WZVQ binding, exact token and approved pair addresses.
- `Factory.getPair(WZVQ, token) == pairAddress`; deployed code exists at the approved Pair.
- Pair `token0/token1` equal the canonical WZVQ/token addresses in the expected order.
- Both `getReserves()` balances are strictly positive, and LP totalSupply exceeds the initial permanently locked 1000 units.
- WZVQ circulating `totalSupply > 0`, and the wrapper contract's native ZVQ balance is at least the circulating wrapped supply.
- **Service-level transaction signing lock**: `executeZevaryqSwap` itself throws unless `VITE_ZEVARYQ_TRANSACTIONS_ENABLED === 'true'` even when a separate UI check is bypassed. This is defense in depth, **not** permission to flip that flag.

On-chain reads may be stale after execution, and positive reserves cannot prove issuer backing, fair pricing, custody, independent audits or economic safety. A separate signed auditor report, backed quote asset, treasury authorization, replay/slippage limits and QBFT finality are still required. The official market registry is intentionally empty; **no market was listed or activated** by this change. The 9 mocked-RPC tests are controlled unit tests, not proofs of existing funded pools.

Evidence: [GitHub Actions run #38506890961](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38506890961), **24/24 Node regression tests PASS**, zero failures, zero skips. The test runner never connects to mainnet and never sends transactions.
