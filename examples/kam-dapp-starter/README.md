# ZEVARYQ dApp Starter (legacy directory path)

A minimal dependency-free starter for building against the ZEVARYQ public developer endpoints. The folder name `kam-dapp-starter` is retained for import/link compatibility only; it does not indicate a separate active KAM network.

## Network

- Network: ZEVARYQ Mainnet
- Chain ID: `22028` (`0x560c`)
- Native currency: `ZVQ` (18 decimals)
- RPC: `https://rpc.kriptoaman.com`
- Explorer: `https://explorer.kriptoaman.com`
- Developer docs: `https://explorer.kriptoaman.com/developer/docs`

## Run locally

From the repository root:

```bash
cd examples/kam-dapp-starter
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Included helpers

`kam-network.js` exports:

- `ZEVARYQ_NETWORK` — canonical ZEVARYQ public connection parameters.
- `KAM_NETWORK` — deprecated import alias pointing to the same ZEVARYQ configuration (not a second network).
- `jsonRpc(method, params)` — small JSON-RPC helper.
- `latestBlocks()` — reads the fixed public recent-blocks endpoint.
- `latestTransactions()` — reads the fixed public recent-transactions endpoint.
- `networkStats()` — reads the fixed public statistics endpoint.
- `verifyNetwork()` — checks `eth_chainId` and latest block number.
- `addToWallet()` — requests the network through `wallet_addEthereumChain`.
- `switchToZEVARYQ()` — switches to ZEVARYQ, adding it if the wallet returns error `4902`.
- `switchToKAM()` — deprecated compatibility alias for `switchToZEVARYQ()`.
- `requestAccounts()` — asks the injected wallet for account access.
- `explorerTxUrl(hash)` and `explorerAddressUrl(address)` — validated Explorer links.

The starter intentionally exposes fixed Explorer REST helpers instead of accepting an arbitrary path. This keeps the example narrow and prevents caller-controlled URL construction through the convenience API.

## Security model

This starter never requests or stores a seed phrase, private key, keystore password, validator credential, treasury credential, or signing secret. User transactions should be reviewed and signed in the user's wallet.

Start with read-only RPC calls, validate Chain ID `22028`, and only then enable wallet-signed write flows.

## Status discipline

The starter describes public developer endpoints that can be independently probed. For wallet onboarding, use **ZEVARYQ Mainnet / ZVQ / Chain ID 22028**; do not present the old KAM name/symbol as a separate active network. It does not modify or supersede separate internal network-promotion/readiness gates maintained elsewhere in the project.
