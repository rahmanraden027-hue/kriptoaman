#!/usr/bin/env python3
"""Phase 24: RPC read-only checks on already-deployed ZEVARYQ DEX. No approvals or transactions."""
import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

RPC = "https://rpc.kriptoaman.com"
GENESIS = "0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c"
CONTRACTS = {
    "WZVQ": "0x99774C60e40a25b78870a26c7666B986f65c47F8",
    "Factory": "0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7",
    "Router": "0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062",
}
READ_METHODS = {"eth_chainId", "eth_getBlockByNumber", "eth_blockNumber", "eth_call", "eth_getCode", "eth_getBalance"}
OUT = Path("artifacts/phase24-dex-readonly.json")

def rpc(method, params):
    if method not in READ_METHODS:
        raise ValueError("FORBIDDEN_RPC_METHOD")
    data = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    req = Request(RPC, data=data, headers={"Content-Type": "application/json", "User-Agent": "zvq-phase24-readonly/1.0"}, method="POST")
    with urlopen(req, timeout=22) as response:
        obj = json.loads(response.read(500000))
    if not isinstance(obj, dict) or obj.get("error") or "result" not in obj:
        raise ValueError("RPC_READ_FAILED_" + method)
    return obj["result"]

def selector(signature):
    result = subprocess.check_output(["cast", "sig", signature], text=True, timeout=6).strip()
    if len(result) != 10 or not result.startswith("0x"):
        raise RuntimeError("BAD_FUNCTION_SELECTOR")
    return result

def call(address, signature, block):
    data = rpc("eth_call", [{"to": address, "data": selector(signature)}, block])
    if not isinstance(data, str) or not data.startswith("0x") or len(data) != 66:
        raise ValueError("INVALID_ETH_CALL_RESULT_" + signature)
    return int(data, 16)

def address_of(n):
    return "0x" + format(n, "040x")

def main():
    evidence = {
        "phase": "24", "timestampUtc": datetime.now(timezone.utc).isoformat(),
        "rpc": RPC, "chainWrites": 0, "configChanges": 0,
        "contracts": CONTRACTS, "status": "HOLD",
        "publicSwapAuthorized": False, "liquidityAuthorized": False,
        "independentSecurityAudit": "NOT_CONFIRMED",
        "quoteAssetProvenance": "NOT_CONFIRMED",
        "observations": {}, "reasons": [],
    }
    try:
        chain = rpc("eth_chainId", [])
        if chain.lower() != "0x560c":
            raise RuntimeError("CHAIN_ID_MISMATCH")
        blockzero = rpc("eth_getBlockByNumber", ["0x0", False])
        if not isinstance(blockzero, dict) or str(blockzero.get("hash","")).lower() != GENESIS:
            raise RuntimeError("GENESIS_MISMATCH")
        before_hex = rpc("eth_blockNumber", [])
        before = int(before_hex,16)
        codes = {name: rpc("eth_getCode", [addr, before_hex]) for name,addr in CONTRACTS.items()}
        if not all(isinstance(code, str) and len(code)>4 for code in codes.values()):
            raise RuntimeError("CONTRACT_CODE_MISSING")
        pairs = call(CONTRACTS["Factory"], "allPairsLength()", before_hex)
        supply = call(CONTRACTS["WZVQ"], "totalSupply()", before_hex)
        router_factory = address_of(call(CONTRACTS["Router"], "factory()", before_hex))
        router_wrapped = address_of(call(CONTRACTS["Router"], "WZVQ()", before_hex))
        if router_factory.lower() != CONTRACTS["Factory"].lower() or router_wrapped.lower() != CONTRACTS["WZVQ"].lower():
            raise RuntimeError("ROUTER_BINDINGS_MISMATCH")
        backing = int(rpc("eth_getBalance", [CONTRACTS["WZVQ"], before_hex]),16)
        evidence["observations"].update({
            "chainId":chain, "genesisHash":blockzero["hash"], "blockStart":before,
            "blockPinned":before_hex, "factoryAllPairsLength": pairs,
            "wzvqTotalSupplyWei": str(supply), "wzvqContractNativeBackingWei": str(backing),
            "routerFactory":router_factory, "routerWZVQ":router_wrapped,
            "contractsWithCode":list(codes),
        })
        if backing != supply:
            evidence["reasons"].append("WZVQ_BACKING_NOT_EQUAL_TO_SUPPLY_REVIEW_REQUIRED")
        if pairs == 0:
            evidence["reasons"].append("ZERO_FACTORY_PAIRS_NO_LIVE_SWAP_ROUTE")
        if supply == 0:
            evidence["reasons"].append("ZERO_WRAPPED_SUPPLY")
        time.sleep(12)
        after = int(rpc("eth_blockNumber", []),16)
        evidence["observations"]["blockEnd"] = after
        evidence["observations"]["blockAdvanced"] = (after > before)
        if after <= before:
            raise RuntimeError("BLOCK_NOT_ADVANCING")
        if backing != supply:
            raise RuntimeError("WZVQ_COLLATERAL_BACKING_MISMATCH")
        evidence["status"] = "READONLY_CHAIN_CHECK_PASS__PUBLIC_SWAP_HOLD"
        evidence["reasons"].extend(["INDEPENDENT_AUDIT_REQUIRED","AUTHENTIC_QUOTE_ASSET_REQUIRED","LIQUIDITY_AND_SIGNING_NOT_AUTHORIZED"])
    except Exception as exc:
        evidence["status"] = "HOLD_READONLY_GATE"
        evidence["error"] = type(exc).__name__ + ": " + str(exc)[:160]
    finally:
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_text(json.dumps(evidence,indent=2,sort_keys=True)+"\n")
        print(json.dumps(evidence,indent=2,sort_keys=True))
    return 0 if evidence["status"] == "READONLY_CHAIN_CHECK_PASS__PUBLIC_SWAP_HOLD" else 2

if __name__ == "__main__":
    sys.exit(main())
