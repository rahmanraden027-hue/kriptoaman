# Phase 26B — Targeted Reproduction of Automated High / Medium DEX Flags

**14 October 2026** · **Mode:** local Foundry VM only; immutable Solidity source under `contracts/` unchanged; no chain RPC, signing, real assets, liquidity or mainnet transactions. **Gate:** audit review **HOLD**, public swap **HOLD**.

## Input
- [Phase 26A Slither scan #38504294234](https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38504294234) identified **21 preliminary flags**: 1 High, 5 Medium, 7 Low, 8 Informational.
- [Security issue #1115](https://github.com/rahmanraden027-hue/kriptoaman/issues/1115) governs independent review and authentic quote-asset validation. Slither classifications are **tool impact labels**, not validated exploit severities.

## Reproduction matrix (execute with isolated Foundry CI)
| Vector | Original alert / concern | Local test and expected evidence | Disposition now |
| --- | --- | --- | --- |
| H-01 | `arbitrary-send-eth` in `ZVQRouter.removeLiquidityZVQ()` | Without owning LP / token allowance, a caller cannot withdraw another wallet's LP. | **UNTRIAGED** until actual test and human audit |
| H-02 | High detector flags recipient-controlled native ZVQ delivery | LP owner can designate another recipient, who receives exactly the withdrawn native+token values; caller's LP decreases. | **EXPECTED PARAMETER SEMANTICS**, but auditor must sign off |
| H-03 | Native receiver reverts | Entire remove-liquidity path must revert atomically, restoring pair balances, reserves, LP ownership and total supply. | **UNTRIAGED** |
| M-01 | WZVQ `withdraw` low-level callback / reentrancy heuristics | Receiver attempts nested withdrawal after the first operation spends its WZVQ balance; nested call must fail without overdrawing backing. | **UNTRIAGED** |
| M-02 | Factory `createPair` warnings, state write after `initialize` | Duplicate reverse-order pair attempt rejects and leaves canonical mapping/array unchanged. | **UNTRIAGED** |
| M-03 | Permissionless Factory's address acceptance | A pair can be created for an address without bytecode. **This is a risk demonstration**, not proof of issuer legitimacy or a trusted market. | **OFFICIAL ASSET ALLOWLIST REQUIRED** |
| M-04 | Pair `totalSupply == 0` and LP initialization | 1000 initial LP units are locked to the zero address; no fresh LP can be minted with zero added assets. | **UNTRIAGED** |

Source under test: `WZVQ.sol`, `ZVQFactory.sol`, `ZVQPair.sol`, `ZVQRouter.sol` from the existing `main` branch; only new test, workflow and documentation are added. Mock token `MOCK26` is **local, artificial, non-backed test data and is never a mainnet asset**.

## Limits and disclosure
- A passing specific test does **not** dismiss the High detector categorically; recipient-controlled transfers may be legitimate API behavior yet additional vulnerabilities could exist with malicious tokens/LP approvals.
- The new tests do **not** reproduce all 21 detections, do not simulate chain finality, formal verification, an independent professional audit, or live market economics.
- Test outcomes must be labeled `TEST_VECTOR_PASS` versus `UNTRIAGED`, never `AUDIT_CERTIFIED`. If any test fails, preserve raw traces and treat as an actionable defect pending validation.
- Factory permissionlessness cannot be hidden via wallet UI. Only provenance-approved *official* pair/token allowlists should appear as trusted markets.
- No contract upgrades or patches, deployments, PR merges, addresses/Genesis/validator/DNS/RPC changes, live tokens, wallet approvals or liquidity actions are part of this branch.

**Security release requires:** independent signed finding-by-finding review including the High warning; authentication and backing of an actual quote asset, checked pool reserves, separately approved treasury pilot and QBFT finality evidence. Even a fully passing local test suite must keep mainnet public swap in **HOLD**.
