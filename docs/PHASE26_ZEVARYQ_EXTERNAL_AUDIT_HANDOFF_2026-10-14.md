# Phase 26 — ZEVARYQ DEX: Independent Audit Handoff and Quote-Asset Admission

**Date:** 2026-10-14 · **Status:** External security audit **NOT COMPLETED**; production swap/LP **HOLD**. This is an auditor briefing and automated scan, **not** an independent audit. Public source verification must not be interpreted as safety or liquidity.

## Locked identity and source evidence
- Network: **ZEVARYQ Mainnet, Chain ID 22028 (0x560c)**.
- Genesis hash: `0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c`.
- WZVQ `0x99774C60e40a25b78870a26c7666B986f65c47F8`
- ZVQFactory `0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7`
- ZVQRouter `0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062`
- ZVQPair is a deployable template constructed by Factory. **No Pair was observed at Phase 24 checkpoint** (`allPairsLength=0` at block 763667).
- Solidity project: `chain/zevaryq-mainnet/trading/`; `foundry.toml`: solc **0.8.24**, optimizer enabled, **200** runs, EVM **Paris**. Auditor must record precise Git commit and compiler toolchain, rather than relying only on named versions.
- Prior accepted sources: [Blockscout published code 3/3](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38502422506), [public GET-only evidence 3/3](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38502422451), [17/17 Foundry tests and RPC state](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38503200920), [preliminary Phase 25 threat scope](https://github.com/rahmanraden027-hue/kriptoaman/pull/1114).
- Phase 24 on-chain observation: blocks **763667 → 763673**, `WZVQ.totalSupply=0`, `WZVQ` native backing `0`, `Factory.allPairsLength=0`. These are timestamped observations, **not** guarantees about subsequent network state.

## External auditor delivery requirements
1. Written engagement scope and independent reviewer identity; source commit, on-chain addresses, compiler and chain IDs explicitly specified.
2. Manual plus automated assessment of **WZVQ, ZVQFactory, ZVQPair, ZVQRouter**, shared imports and routing through `src/services/zevaryqSwap.js` and `src/components/web3/Web3Provider.jsx`.
3. Adversarial and economic review: public/permissionless Factory pair creation; malicious and non-standard ERC-20s (fee-on-transfer, rebasing, returns nothing/false, callback reentrancy); `ZVQPair` invariant and reserve manipulation; unauthorized official market assumptions; LP mint/burn; native wrapper backing, refunds and withdrawal callback effects; slippage/deadlines; sandwich/MEV and lack of a price oracle; publisher/asset spoofing; asset decimal mismatches and registry checks.
4. Deliver **severity, likelihood and impact with evidence/PoC** or explicit rationale; reproducible commands/test vectors; independent reviewer conclusions. No automatic Critical/High clearance is implied by passing Slither, CodeQL or Foundry tests.
5. Code changes, if needed, must be reviewed on **separate isolation branch** and subjected to an independent re-test. Existing deployed immutable code cannot be silently patched; replacing addresses requires distinct owner-signed migration and renewed source verification.
6. Signed final audit report with reviewed commit IDs, remediated/open issues and an explicit disclaimer of scope.

## Quote-asset admissibility — stop if any evidence missing
No quote token currently has an accepted authentic issuer/bridge backing dossier for ZEVARYQ, based on the documents reviewed for Phase 25. This is not a worldwide claim of nonexistence.

| Asset | Evidence state | Production handling |
| --- | --- | --- |
| Native ZVQ | Known Chain ID and native gas asset | No ZVQ/non-ZVQ trading pool demonstrated |
| WZVQ | Publicly source-verified wrapper; supply zero at Phase 24 snapshot | Do not wrap/add liquidity without separate approval |
| zBTC/zETH | First-party planned asset catalog entries (not executable) | Do not list for swap as backed assets |
| USDT/USDC | No accepted destination-chain issuer or independently authenticated bridge/asset backing dossier | Do not mint imitation tokens or represent as official USDT/USDC |

An applicant must supply destination-chain contract/address, supported source-chain contract, verified issuer or bridge identity, mint/burn roles, bridge escrow or custody attestation, verifiable circulating supply and backing, audit reports and admin capabilities, redemption path and final owner approval. A matching symbol/decimals **is not proof**.

## Phase 26 workflow
`.github/workflows/zevaryq-phase26-security-scan.yml` executes pinned `slither-analyzer==0.11.6` on the unchanged contract project using an isolated GitHub-hosted runner and Foundry. The JSON results are normalized by `scripts/zevaryq-phase26-security-summary.py` into 30-day evidence. Findings are **untriaged** until an independent reviewer signs off. A successful scan only means *the scan ran*, not that the contract is safe.

## Hard release control
- **HOLD**: independent signed security audit, authentic quote-asset provenance/backing, endorsed official pair allowlist, nonzero independently validated pool reserves, regional QBFT finality, exact pilot source-wallet and maximum amounts, and separate written owner approval for any transaction.
- Do **not** merge PRs #1112/#1113/#1114 or this branch merely because CI is green. Do not enable `VITE_ZEVARYQ_TRANSACTIONS_ENABLED`, addLiquidity, wrap, createPair, approve, transfer or swap; do not modify Genesis, validators, keys, DNS, RPC, Explorer, or production UI under this task.
- Scans and reports may run read-only; the first real swap and LP action require a **separate authorization** after all gates PASS.

Related formal work item: [Independent security and quote-asset gate #1115](https://github.com/rahmanraden027-hue/kriptoaman/issues/1115).
