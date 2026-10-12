# Phase 22Q — ZEVARYQ Mainnet identity and RPC recovery gate

**Review-only change. No production, DNS, validator, signing, balance, liquidity, or genesis mutation.**

## Why this patch exists

The active ZEVARYQ chain has Chain ID `22028` (`0x560c`). An observed recovery-node RPC and the Explorer JSON-RPC returned the same block-zero hash:

`0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c`

That hash is an **observed candidate fingerprint**, not proof of a new genesis versus historical KAM without authenticated historical data. The previous public RPC gateway identified itself as "KriptoAman Mainnet Candidate" and its readiness probe checked only chain ID and block number. A chain sharing the same chain ID but not the same genesis could be misclassified as ready.

## Implementation in this branch

1. Public gateway `/health` and `/ready` now describe the network as **ZEVARYQ Mainnet**, without renaming legacy service bindings, directories, or deployment resources.
2. `/ready` reads `eth_chainId`, `eth_blockNumber`, and `eth_getBlockByNumber("0x0", false)` through the existing bounded read-only upstream transport. Only matching chain ID, valid head, and the approved candidate block-zero hash can return `ready:true`.
3. Missing/mismatched genesis fails closed with `HTTP 503`, `genesisVerified:false`, and reason `genesis-hash-mismatch`.
4. Tests cover matching, mismatched, and absent genesis. Public RPC method allowlists, CORS, rate limits, and privileged-method rejection remain unchanged.

## Operator acceptance gates before any cutover

- Confirm this block-zero hash independently from the recovery node, Explorer, and every signer node's authorized read-only RPC; do not infer node failure from a missing `--rpc-http-port` argument.
- Verify signed-block progression, QBFT signer membership and regional topology separately. Four local Besu processes are **not** equivalent to four independent geographic validator hosts.
- Diagnose the current main RPC TCP/HTTPS listener and origin route independently. An Explorer RPC path working on one client is **not** a substitute for the main public RPC production acceptance.
- Establish a consistent off-host and isolated restore procedure. Automated image availability does **not** attest database consistency, key isolation, or safe restoration.
- Run `node --test tests/kam-rpc-security.test.mjs` plus existing staging checks, inspect the results, and require formal release approval. If any gate fails, hold the public route.

## Explicit exclusions

- No changes to `genesis.json` or the four validator private keys.
- No restart, GitHub runner registration, production deploy/merge, DNS/Cloudflare setting changes, transaction submission, token migration, or liquidity action.
- Do not rewrite `technicalContinuity.newGenesis` until old-chain archival evidence and the active chain identity are reconciled.
- Never export signing keys into GitHub Actions or test snapshots.

**Rollback:** this change lives on a separate review branch; abandoning the unmerged branch leaves the current production path untouched.
