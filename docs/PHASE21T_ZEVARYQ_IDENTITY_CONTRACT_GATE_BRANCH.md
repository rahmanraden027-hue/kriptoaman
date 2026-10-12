# Phase 21T — ZEVARYQ Identity & Contract Gate Repair (isolated branch)

**Status:** DRAFT / BRANCH ONLY — NOT DEPLOYED — RELEASE GATE HOLD  
**Branch:** `phase21t-zevaryq-identity-contract-gates-20261013`  
**Evidence authority:** [GitHub Issue #1108](https://github.com/rahmanraden027-hue/kriptoaman/issues/1108), observations around 2026-10-13 05:55–06:28 WIB.  
**Purpose:** eliminate misleading live KAM identity and contract-source-verification claims without altering genesis, consensus, balances, contracts, liquidity, DNS, production domains or release control.

## Read-only baseline (DO NOT re-audit absent drift)

- Three RPC routes on Chain ID `22028` (`0x560c`) agreed on genesis, block checkpoint and WZVQ/Factory/Router runtime fingerprints during the operator's 13 Oct 2026 terminal observation.
- WZVQ and Factory/Router bytecodes are present; WZVQ name/symbol/decimals = Wrapped ZEVARYQ/WZVQ/18; Router `factory()` and `WETH()` alias address match expected ZVQ contracts.
- WZVQ total supply = 0; ZVQ Factory allPairsLength = 0. **No proven live liquidity or executable pool on this Factory.**
- Blockscout `/api/v2/addresses/{address}` explicitly returned `is_verified=false` for WZVQ, Factory and Router. Source/runtime equivalence and independent smart-contract audit **remain unproven**.
- KAM `WKAM` historical deployment evidence disagrees with current on-chain state; preserve original records and investigate archival checkpoints separately. There is **no proven second active chain** solely from this contradiction.

## Limited scope of the branch changes

1. **Legacy dApp onboarding:** `examples/kam-dapp-starter/kam-network.js` now advertises ZEVARYQ Mainnet / ZVQ while preserving deprecated `KAM_NETWORK` and `switchToKAM` API aliases for existing integrations. The README and tests explain the historic folder name.
2. **Explorer workflow probe:** `.github/workflows/kam-explorer-v2-deploy.yml` no longer misclassifies `0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7` as `SECONDARY_WKAM`; the probe uses an address route, not a token route, because the address is the live ZVQ Factory in the recorded checkpoint.
3. **Wallet verification language:** `src/components/zevaryq-wallet/ZevaryqSwap.jsx` distinguishes successful read-only RPC code/metadata checks from source verification, security audit and liquidity authorization. This change does **not** activate swap or change wallet signing logic.
4. **Regression tests:** tests protect canonical Chain ID/symbol, historical KAM retention, correct ZVQ Factory classification and truthful UI labels.

## Historical source retention — do NOT overwrite

- `chain/kam-mainnet/registry/submissions/ethereum-lists/eip155-22028.json` stays unchanged as the old KAM submission snapshot. Treat it as **archive**, not as a new network to register.
- `chain/kam-mainnet/deployments/wkam.json` and original KAM DEX contract manifests stay unchanged for chain-forensic traceability.
- An official external registry amendment must be drafted against canonical `chain/kam-mainnet/registry/chainlist-22028.draft.json`, and confirmed with the provider before public publication. The same Chain ID must not be registered as two concurrent networks.

## Deployment/source verification outstanding

- Candidate build settings from `chain/zevaryq-mainnet/trading/foundry.toml`: `solc 0.8.24`, optimizer on, runs 200, EVM `paris`. Must compare **reproducible output against actual on-chain runtime**, respecting constructor immutables and compiler metadata. These settings alone are not proof.
- Inspect Blockscout creation transaction, creation status, receipt and compiler metadata; avoid claiming the source is matched until independently corroborated.
- Obtain independent security audit, authentic token/bridge provenance, nonzero on-chain pool reserves, explicit treasury/LP authorization and small reversible smoke tests prior to enabling public swap.
- Validate four separate QBFT validator hosts and finality via a dedicated protected evidence gate; local `net_peerCount=3` does not establish that.

## Release guardrails

- No merge or deployment from this branch without explicit CEO approval and required reviewed release-unlock process.
- No chain reset/genesis/key/validator/DNS/balance/token-state change. No signing, transaction broadcast, liquidity seeding or swap activation.
- Archived WKAM references are retained; production-specific ZVQ branding is canonical.
- Branch-only code review and offline tests are allowed. Workflow deployment or production promotion is **not authorized** by this document.
