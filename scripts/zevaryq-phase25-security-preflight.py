#!/usr/bin/env python3
"""Phase 25 ZEVARYQ DEX static triage. SOURCE READ ONLY, not an independent security audit.

Writes a report to the CI artifacts directory; never connects to RPC, a wallet, or an API.
The release state must always remain HOLD here, even when all evidence checks pass.
"""
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts/zevaryq-phase25-static-gate.json"

FILES = {
    "pair": "chain/zevaryq-mainnet/trading/contracts/ZVQPair.sol",
    "factory": "chain/zevaryq-mainnet/trading/contracts/ZVQFactory.sol",
    "router": "chain/zevaryq-mainnet/trading/contracts/ZVQRouter.sol",
    "wrapper": "chain/zevaryq-mainnet/trading/contracts/WZVQ.sol",
    "swap_service": "src/services/zevaryqSwap.js",
    "asset_registry": "src/data/zevaryqAssetRegistry.js",
    "wallet_ui": "src/components/zevaryq-wallet/ZevaryqSwap.jsx",
    "wallet_provider": "src/components/web3/Web3Provider.jsx",
}

def inspect_sources(root=ROOT):
    source = {}
    sha256 = {}
    for name, rel in FILES.items():
        raw = (root / rel).read_bytes()
        source[name] = raw.decode("utf-8")
        sha256[rel] = hashlib.sha256(raw).hexdigest()
    return source, sha256

def analyze(source):
    # Deliberately static pattern-based checks. They are NOT substitutes for a Solidity audit.
    def has(label, test):
        return {"name": label, "present": bool(test)}
    factory = source["factory"]
    service = source["swap_service"]
    registry = source["asset_registry"]
    provider = source["wallet_provider"]
    pair = source["pair"]
    router = source["router"]
    from_load = service.split("function loadTokens()",1)[1].split("export const ZEVARYQ_SWAP_TOKENS",1)[0]
    from_factory = factory.split("function createPair(",1)[1].split("}",1)[0]
    controls = [
        has("factory_pair_creation_public", bool(re.search(r"createPair\(address tokenA, address tokenB\) external",factory)) and not ("onlyOwner" in from_factory or "onlyRole" in from_factory)),
        has("registry_filters_symbol_address_decimals_only", all(w in from_load for w in ["isAddress(token.address)","token.decimals","seen.add(token.symbol)"]) and not any(w in from_load.lower() for w in ["issuer","bridge","custod","reserveproof","backingproof"])),
        has("planned_zbtc_zeth_not_executable", all(re.search(r"symbol: ['\"]%s['\"][\s\S]{0,280}status: ZEVARYQ_ASSET_STATUS.PLANNED" % symbol, registry) for symbol in ("zBTC","zETH")) and registry.count("executable: false") >= 2),
        has("wallet_release_env_gate_present", "VITE_ZEVARYQ_TRANSACTIONS_ENABLED !== 'true'" in provider and "readOnlyRelease" in source["wallet_ui"]),
        has("pair_reentrancy_lock_present", "modifier lock()" in pair and "external lock" in pair),
        has("router_deadline_present", "modifier ensure(uint256 deadline)" in router),
        has("quotes_use_real_onchain_router", "functionName: 'getAmountsOut'" in service),
    ]
    return controls

def build_report(root=ROOT):
    source, sha = inspect_sources(root)
    checks = analyze(source)
    missing = [x["name"] for x in checks if not x["present"]]
    return {
        "phase": "25A",
        "timestampUtc": datetime.now(timezone.utc).isoformat(),
        "kind": "preliminary_static_scope_review_not_independent_audit",
        "network": {"chainId": 22028, "symbol": "ZVQ"},
        "sourceSha256": sha,
        "staticChecks": checks,
        "status": "AUDIT_SCOPE_EVIDENCE_PASS_PUBLIC_SWAP_HOLD" if not missing else "HOLD_SOURCE_DRIFT",
        "missingStaticChecks": missing,
        "provenance": {
            "phase23VerifiedRun": 38502422451,
            "phase24ReadOnlyRun": 38503200920,
            "phase24PinnedBlock": 763667,
            "phase24FactoryPairs": 0,
            "phase24WrappedSupplyWei": "0",
            "note": "Historical observations only; not an assertion of current chain state.",
        },
        "findings": [
            {
                "id": "25A-01", "priority": "P1_RELEASE_BLOCKER",
                "category": "UNAPPROVED_QUOTE_ASSET",
                "summary": "Wallet token configuration accepts ERC20 code/symbol/decimals; this does not prove issuer, bridge, backing or token-rights provenance.",
                "required": "Publish independent token-contract, issuer/bridge-custody, reserve and redemption evidence before any pilot liquidity.",
            },
            {
                "id": "25A-02", "priority": "P1_REVIEW_REQUIRED",
                "category": "PERMISSIONLESS_FACTORY",
                "summary": "ZVQFactory createPair is public; disabling wallet signing does not prevent other participants from invoking the deployed factory.",
                "required": "Independent reviewer must assess unwanted pairs and wallet allowlisting. Never equate arbitrary pair creation with an approved market.",
            },
            {
                "id": "25A-03", "priority": "P1_RELEASE_BLOCKER",
                "category": "NO_LIVE_LIQUIDITY",
                "summary": "Last independent read-only chain snapshot found Factory allPairsLength=0 and WZVQ totalSupply=0.",
                "required": "Do not enable swaps. Prove exact approved on-chain pool, reserves, quotes and treasury authorization after security review.",
            },
            {
                "id": "25A-04", "priority": "P1_REVIEW_REQUIRED",
                "category": "DEX_ATTACK_SURFACE",
                "summary": "Pair/Router require adversarial review of malicious ERC20 callbacks, fee-on-transfer, rebasing tokens, donation/reserve manipulation, sandwich/MEV, refunds and LP accounting.",
                "required": "Commission independent signed audit with explicit commit hashes, reproduction cases and remediation sign-off.",
            },
            {
                "id": "25A-05", "priority": "P2_DOCUMENTATION_DRIFT",
                "category": "DEPLOYMENT_STATUS",
                "summary": "DEX candidate README still says no mainnet deployment, while exact runtime and source for 3 existing contracts were proven publicly.",
                "required": "Reconcile documentation in a separate reviewed metadata-only change without altering archival KAM deployments.",
            },
        ],
        "securityAudit": "INDEPENDENT_REPORT_NOT_PROVIDED",
        "assetIssuerBridgeBacking": "NOT_PROVEN",
        "publicSwapAuthorized": False,
        "liquidityAuthorized": False,
        "walletTransactionsAuthorized": False,
        "mainnetTransactions": 0,
        "productionChanges": 0,
    }

def main():
    try:
        report = build_report()
    except Exception as error:
        report = {
            "phase": "25A",
            "timestampUtc": datetime.now(timezone.utc).isoformat(),
            "status": "HOLD_EVIDENCE_ERROR",
            "error": type(error).__name__ + ": " + str(error)[:160],
            "securityAudit": "INDEPENDENT_REPORT_NOT_PROVIDED",
            "publicSwapAuthorized": False,
            "liquidityAuthorized": False,
            "mainnetTransactions": 0,
        }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0 if report["status"] == "AUDIT_SCOPE_EVIDENCE_PASS_PUBLIC_SWAP_HOLD" else 2

if __name__ == "__main__":
    sys.exit(main())
