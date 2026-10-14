# Phase 25A — ZEVARYQ DEX Security Triage and Quote-Asset Admission

**Snapshot date:** 14 October 2026. **Status:** PRELIMINARY REVIEW / PUBLIC SWAP HOLD. **Scope:** published Solidity and GitHub workflow evidence, not an independent professional security audit.

## Accepted existing evidence — do not repeat without drift
- Existing WZVQ, ZVQFactory, ZVQRouter: source/runtime match and public Blockscout `is_verified=true` for all three ([Phase 23L published source run](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38502422506); [independent public proof](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38502422451)).
- [Phase 24 snapshot](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38503200920) at block **763667**: Chain ID `22028`, exact expected genesis, deployed Router references canonical Factory/WZVQ; block progressed **763667 → 763673**; Factory `allPairsLength() = 0`; WZVQ `totalSupply() = 0`; wrapper native backing `0`. **No funded Factory pair was observed**.
- 17/17 local Foundry tests succeeded (unit 10, fuzz/invariant group 5, deployment simulation 2). These are **not** a security assurance or proof of production liquidity. Independent audit and regional QBFT finality remain separate gates.

## Pre-audit prioritized findings (assessed from source, not exploit confirmations)

| Finding | Status | Basis | Must be resolved for a pilot |
|---|---|---|---|
| 25A-01 Quote asset provenance | **P1 release HOLD** | `src/services/zevaryqSwap.js` checks token code, symbol and decimals but has no issuer/bridge/custody provenance gate. Environment token listing is not approval. | Signed issuer or audited bridge attestation, original-chain origin, custodian authorization, on-chain supply and backing/reconciliation, redemption/security controls. |
| 25A-02 Permissionless factory | **P1 audit scope** | `ZVQFactory.createPair()` is public. UI signing lock does **not** lock third-party calls to a deployed mainnet contract. | Verify pair allowlisting and clearly separate arbitrary Factory pairs from **official/authorized** markets. Monitor unexpected pair creation. |
| 25A-03 Zero live swap routes | **P1 release HOLD** | On-chain Phase 24 pinned snapshot: **0 pairs, 0 WZVQ supply**. | First verify approved quote asset, independent audit, treasury pilot budget and owner-signed approval. Only thereafter consider creation of a real pair and funding. |
| 25A-04 Pair/Router economic and token interaction attack surface | **P1 audit scope** | `ZVQPair` uses token transfers, external callbacks and reserve accounting. Router exposes swaps, LP add/remove, native refund paths and constant-product spot quotes. | Independent audit for ERC20 behavior (false/empty return, callbacks, transfer fees, rebasing), integer bounds, LP share calculations, protocol reserve accounting, fee math, MEV/sandwich, reserve price manipulation, direct-transfer donations, slippage, refund and reentrancy. No exploitable vulnerability is asserted here without proof. |
| 25A-05 Historical documentation drift | **P2 documentation** | Candidate README still says deployment not authorized/not done, even though three contracts have been deployed and publicly verified. | Separate factual document update; preserve historical KAM/WKAM evidence. |

## Required external security review
Engage an independent auditor with exact Git commit, compiler `0.8.24` / Paris, deployed three-contract addresses, the `ZVQPair` factory creation logic and wallet transaction pathways. Their report must name methods and assumptions, include PoC for material findings or a reasoned explanation, severity, remediation recommendation, re-test, and signed final disposition. Treat any open Critical/High finding as a hard HOLD. A green GitHub "Security Audit" workflow or CodeQL scan **does not** satisfy this requirement.

## Asset admission policy (no issuer impersonation)
- **ZVQ:** native gas asset, confirmed Chain ID 22028; not an approved price quote asset by itself.
- **WZVQ:** verified native wrapper; observed no circulating wrapped supply at Phase 24 snapshot.
- **zBTC / zETH:** visual/asset-layer candidates marked `PLANNED` and `executable=false` in `zevaryqAssetRegistry.js`; no accepted backing, bridge, token contract or liquidity.
- **USDT / USDC:** no destination-chain issuer-recognized contract, mint/burn authority, audited bridge, backing and redemption chain of evidence has been furnished for ZEVARYQ. Do not issue imitation USDT/USDC or label any locally invented token as the issuer's asset.
- **Test-only mock tokens:** allowed solely in isolated local EVM for deterministic DEX regression tests, never as mainnet or brand-labeled assets.

## Stop/Go gates (in order)
1. **PASS:** three exact publicly verified sources and reproducible on-chain bindings — Phase 23L.
2. **PASS:** local unit/fuzz/deployment simulation and read-only RPC base state — Phase 24, **at the recorded historical checkpoint**.
3. **HOLD:** independent external audited security report of all four contracts, including Pair creation mechanism and user-wallet integration.
4. **HOLD:** issuer/bridge/custodian provenance and backing for a concrete destination-chain quote asset.
5. **HOLD:** named official token and pool allowlist, verified current on-chain state and quote-reserve accounting.
6. **HOLD:** validated consensus/QBFT continuity and safety at pilot execution time.
7. **HOLD:** treasury source address, exact maximum ZVQ and comparator token budget, price band/slippage/MEV limits and separate explicit owner authorization.
8. **HOLD:** *only after earlier gates*: isolated transaction pilot, signed owner wallet execution, receipt reconciliation and safe rollback plan; approve a public swap UI release only afterward.

**Restrictions:** No transfer, wrap, approve, sign, broadcast, createPair, addLiquidity, deploy, merge, DNS/validator/genesis/key configuration mutation or production UI edit during this phase. PR is draft-only; audit outputs are evidence artifacts, not authority to unlock trading. If external auditor notes a deployed-code vulnerability that cannot be patched in place, treat new version deployment as an entirely separate authorization and migration process.
