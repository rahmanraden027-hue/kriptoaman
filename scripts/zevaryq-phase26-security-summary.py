#!/usr/bin/env python3
"""Phase 26 static-analyzer evidence normalizer. Not a smart-contract security certification.

No network, wallet, private keys or blockchain transaction. Fail closed if scan missing/invalid.
"""
from __future__ import annotations
import hashlib
import json
import os
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
SOURCE_PATHS = [
    "chain/zevaryq-mainnet/trading/contracts/WZVQ.sol",
    "chain/zevaryq-mainnet/trading/contracts/ZVQFactory.sol",
    "chain/zevaryq-mainnet/trading/contracts/ZVQPair.sol",
    "chain/zevaryq-mainnet/trading/contracts/ZVQRouter.sol",
    "chain/zevaryq-mainnet/trading/foundry.toml",
]
OUT = BASE / "artifacts" / "phase26-static-security-summary.json"

def summarize(raw_path: Path, exit_code: int) -> dict:
    source_digests = {}
    for rel in SOURCE_PATHS:
        source_digests[rel] = hashlib.sha256((BASE / rel).read_bytes()).hexdigest()
    report = {
        "phase": "26A",
        "atUtc": datetime.now(timezone.utc).isoformat(),
        "sourceCommit": os.environ.get("PR_HEAD_SHA", "unknown"),
        "chainId": 22028,
        "tool": "slither-analyzer",
        "toolPinnedVersion": "0.11.6",
        "toolExitCode": exit_code,
        "sourceSha256": source_digests,
        "scope": "external static analysis of already-public DEX Solidity source; excludes professional manual audit",
        "status": "HOLD_SCAN_NOT_COMPLETE",
        "independentSecurityAudit": "NOT_PERFORMED",
        "quoteAssetIssuerBridgeProvenance": "NOT_ESTABLISHED",
        "factoryPairStatusLastObserved": {"blockNumber": 763667, "pairCount": 0, "wzvqSupplyWei": "0"},
        "publicSwapAuthorized": False,
        "liquidityAuthorized": False,
        "transactionCountByThisWorkflow": 0,
        "severityCounts": {},
        "detectors": [],
        "releaseAction": "BLOCK_ALL_SWAPS_UNTIL_INDEPENDENT_AUDIT_AND_PROVEN_LIQUIDITY",
    }
    if not raw_path.is_file():
        report["reason"] = "SLITHER_JSON_MISSING"
        return report
    raw_bytes = raw_path.read_bytes()
    report["slitherRawSha256"] = hashlib.sha256(raw_bytes).hexdigest()
    try:
        raw = json.loads(raw_bytes)
    except Exception:
        report["reason"] = "SLITHER_JSON_INVALID"
        return report
    if not isinstance(raw, dict) or raw.get("success") is not True:
        report["reason"] = "SLITHER_COMPILE_OR_ANALYSIS_FAILED"
        report["toolError"] = str(raw.get("error", ""))[:250] if isinstance(raw, dict) else "not a JSON object"
        return report
    detectors = raw.get("results", {}).get("detectors", [])
    if not isinstance(detectors, list):
        report["reason"] = "SLITHER_DETECTORS_INVALID"
        return report
    by_severity = Counter()
    items = []
    for d in detectors:
        if not isinstance(d, dict):
            report["reason"] = "SLITHER_DETECTOR_ITEM_INVALID"
            return report
        impact = str(d.get("impact") or "Unknown")
        by_severity[impact] += 1
        raw_loc = d.get("elements") if isinstance(d.get("elements"), list) else []
        paths = sorted({
            str(el.get("source_mapping", {}).get("filename_relative", ""))
            for el in raw_loc if isinstance(el, dict)
        })
        items.append({
            "check": str(d.get("check") or "unknown"),
            "impact": impact,
            "confidence": str(d.get("confidence") or "Unknown"),
            "description": str(d.get("description") or "")[:1200],
            "paths": [v for v in paths if v],
            "status": "PENDING_INDEPENDENT_TRIAGE",
        })
    report["status"] = "AUTOMATED_SCAN_COMPLETE_EXTERNAL_AUDIT_HOLD"
    report["severityCounts"] = dict(sorted(by_severity.items()))
    report["findingsTotal"] = len(items)
    report["detectors"] = items
    report["reason"] = "STATIC_WARNINGS_REQUIRE_INDEPENDENT_REVIEW; ZERO_TOOL_FINDINGS_WOULD_NOT_PROVE_SAFE"
    return report

def main() -> int:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    try:
        path = BASE / sys.argv[1] if len(sys.argv) > 1 else BASE / "artifacts/phase26-slither-raw.json"
        code = int(sys.argv[2]) if len(sys.argv) > 2 else -1
        output = summarize(path, code)
    except Exception as e:
        output = {
            "phase": "26A", "status": "HOLD_SCAN_NOT_COMPLETE",
            "reason": type(e).__name__ + ": " + str(e)[:180],
            "independentSecurityAudit": "NOT_PERFORMED",
            "publicSwapAuthorized": False, "liquidityAuthorized": False,
            "transactionCountByThisWorkflow": 0,
        }
    OUT.write_text(json.dumps(output, indent=2, sort_keys=True) + "\n")
    print("phase26_status=" + output["status"])
    print("detectors=" + str(output.get("findingsTotal", "N/A")))
    print("severity_counts=" + json.dumps(output.get("severityCounts", {}), sort_keys=True))
    print("independent_audit=NOT_PERFORMED; public_swap=HOLD")
    if output["status"] != "AUTOMATED_SCAN_COMPLETE_EXTERNAL_AUDIT_HOLD":
        print("phase26_reason=" + str(output.get("reason", "unknown")))
    return 0 if output["status"] == "AUTOMATED_SCAN_COMPLETE_EXTERNAL_AUDIT_HOLD" else 2

if __name__ == "__main__":
    sys.exit(main())
