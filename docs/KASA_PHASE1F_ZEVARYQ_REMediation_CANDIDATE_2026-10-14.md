# ZEVARYQ / KASA — PHASE 1F REMEDIATION CANDIDATE (DRAFT)

**Date:** 14 October 2026 (WIB)  
**Classification:** First-party / AI-assisted / experimental engineering only.  
**Mainnet:** NO MERGE, NO DEPLOY, NO TRANSACTIONS, NO LP, NO SWAP.  
**Independent security release gate:** HARD HOLD. See issue #1115.

## Proven baseline kept unchanged

Frozen pre-existing source: `20d240f2732558d0ffa80cbd973524ea90fe08ef`; existing live WZVQ/Factory/Router source publicly verified 3/3 in Phase 23L. Four Solidity files under `contracts/` are not overwritten here. Production UI, genesis, validators, RPC, private keys, DNS, assets, treasury and liquidity remain unchanged.

Previously observed Phase 24: Factory `allPairsLength=0`, WZVQ `totalSupply=0`, no authenticated source-of-funds/quote-market evidence and no public swap. Historic CI evidence is not a current real-time health claim.

## Scope of this candidate

**New non-deployed source**: `contracts/ZVQRouterV2Candidate.sol`.

- Constructor accepts a **single immutable approvedQuoteToken address** and checks it has code. This limits this new Router's pairs to WZVQ + one chosen token; it **does not prove** the issuer or bridge/custody backing of that token. A risk officer and independent auditor must authorize the actual token address separately; there is NO approval of USDT, USDC, zBTC or zETH.
- Checks exact **net incoming balances** on addLiquidity, addLiquidityZVQ, swap token input; checks exact **net received** on token swap and LP exit paths. Fee-on-transfer or rebasing mismatch is intended to REVERT, not to be represented as broadly compatible.
- Calls continue using existing `ZVQPair` and `ZVQFactory` semantics; the Factory itself remains permissionless. *This is NOT permission control of Factory*. Existing Pair `burn` semantics and broader reentrancy/MEV risks require further human audit.
- New Router must have **separate address** after a *new authorized* deployment; it cannot repair immutable old on-chain bytecode, and the public wallet must not automatically switch to it.
- Manual review must consider recipient callbacks, synthetic ERC20 balanceOf lies, cross-operation reentrancy, reserve donations, gas impact, arithmetic overflows, yield/rebasing/blacklists and impermanent loss.

## Local regression suite (Foundry)

File: `test/ZVQDEXPhase1FRemediation.t.sol`.

1. Expected-weakness test: legacy Router can deliver taxed native→token output below nominal minimum.
2. V2 candidate rejects taxed swap and rolls back token receipt, wrapper supply and Pair reserves.
3. Expected-weakness test: legacy addLiquidityZVQ with taxed token can mint LP while actual token receipt is below specified contribution minimum.
4. V2 candidate rejects same taxed liquidity transaction, including Pair creation (full revert).
5. V2 candidate positive standard-token exact receipt.
6. V2 candidate rejects an EOA fake quote pair even if the permissionless Factory created it.

**Note:** Passing weakness-reproduction tests means the vulnerability / incompatibility remains on the OLD deployed Router. It does not mean safe.

## External reviewer decision required

All 21 prior Slither flags remain pending review (1 automated High, 5 Medium, 7 Low, 8 Info). KASA Phase 3 F01–F04 remain OPEN until actual independent severity assessment and remediation dispositions.

A human independent Solidity/EVM auditor must review exact source/runtime, assess this new variant in addition to old deployments, retest, and approve or reject changes in an attributable signed report. This code was AI-assisted. **Do not use it with live funds until all release gates PASS.**

ZEVARYQ Mainnet Chain ID 22028; public source proof PR #1112; independent audit blocker #1115; policy candidate PR #1118. No inference of live pool, backing, finality, accreditation or third-party endorsement.
