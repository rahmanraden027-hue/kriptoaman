#!/usr/bin/env python3
"""Phase 23K: publish only matched, public Solidity sources to Blockscout.

No signatures, RPC writes, private keys, deployments, liquidity or wallet actions.
Requires independent Phase 23J source/runtime attestation to have already passed.
"""
import hashlib
import json
import os
import posixpath
import re
from pathlib import Path
import subprocess
import sys
import time
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
TRADE = ROOT / "chain/zevaryq-mainnet/trading"
EVIDENCE = ROOT / "artifacts/phase23k-blockscout-verification.json"
PROOF = ROOT / "artifacts/phase23j-source-runtime-evidence.json"
EXPLORER = "https://explorer.kriptoaman.com"
EXPECTED_COMPILER = "v0.8.24+commit.e11b9ed9"
CONTRACTS = {
    "WZVQ": "0x99774C60e40a25b78870a26c7666B986f65c47F8",
    "ZVQFactory": "0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7",
    "ZVQRouter": "0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062",
}
PROOF_KEYS = {"WZVQ": "WZVQ", "ZVQFactory": "FACTORY", "ZVQRouter": "ROUTER"}


def read_api(url):
    req = Request(url, headers={"Accept": "application/json", "User-Agent": "zevaryq-public-source-verification/1.0"})
    with urlopen(req, timeout=20) as response:
        return json.load(response)


def current_verification(address):
    data = read_api(f"{EXPLORER}/api/v2/addresses/{address}")
    if data.get("is_verified") is True:
        return True
    if data.get("is_verified") is False and data.get("is_contract") is True:
        return False
    raise RuntimeError("EXPLORER_CONTRACT_STATUS_UNRELIABLE")


def load_build_input():
    candidates = []
    for path in (TRADE / "out/build-info").glob("*.json"):
        data = json.loads(path.read_text())
        # Foundry build-info reports only 0.8.24 (the canonical solc release).
        # The full Blockscout compiler identifier is pinned separately.
        if str(data.get("solcVersion", "")) != "0.8.24":
            continue
        raw_input = data.get("input")
        if not isinstance(raw_input, dict) or raw_input.get("language") != "Solidity":
            continue
        # Remove Foundry-only input keys (allowPaths/basePath/includePaths/version)
        # which solc standard JSON and Blockscout must not receive.
        payload = {key: raw_input[key] for key in ("language", "sources", "settings")}
        settings = payload.get("settings") or {}
        optimizer = settings.get("optimizer") or {}
        if (settings.get("evmVersion") != "paris" or
                optimizer.get("enabled") is not True or optimizer.get("runs") != 200):
            continue
        sources = payload.get("sources") or {}
        if not all(any(p.endswith("/" + n + ".sol") for p in sources)
                   for n in CONTRACTS):
            continue
        candidates.append((path, payload))
    if len(candidates) != 1:
        raise RuntimeError(f"EXPECTED_ONE_REPRODUCIBLE_BUILD_INFO_FOUND_{len(candidates)}")
    path, payload = candidates[0]
    return payload, path.name


def select_contract_input(payload, name):
    """Submit only a target and its transitive imports to avoid nginx 413.

    The original compiler settings and exact source units are preserved.
    Blockscout independently recompiles and checks complete runtime metadata.
    """
    sources = payload["sources"]
    expected = "contracts/" + name + ".sol"
    if expected not in sources:
        raise RuntimeError("SOURCE_PATH_NOT_FOUND_" + name)
    required = set()

    def visit(path):
        if path in required:
            return
        src = sources.get(path)
        if not isinstance(src, dict) or not isinstance(src.get("content"), str):
            raise RuntimeError("MISSING_SOURCE_CONTENT_" + path)
        required.add(path)
        imports = re.findall(r'import\\s+(?:[^;]*?\\s+from\\s+)?["\\\']([^"\\\']+)["\\\']\\s*;', src["content"])
        for sub in imports:
            if not sub.startswith("."):
                raise RuntimeError("UNEXPECTED_NON_RELATIVE_IMPORT_" + sub)
            visit(posixpath.normpath(posixpath.join(posixpath.dirname(path), sub)))

    visit(expected)
    selected = {
        "language": payload["language"],
        "sources": {p: sources[p] for p in sorted(required)},
        "settings": payload["settings"],
    }
    content = json.dumps(selected, separators=(",", ":"), sort_keys=True).encode()
    if len(content) > 30000:
        raise RuntimeError("TARGETED_INPUT_EXCEEDS_30KB_" + name)
    return content, sorted(required)


def post_standard_input(name, address, input_path):
    command = [
        "curl", "--silent", "--show-error", "--max-time", "90",
        "--output", "-", "--write-out", "\n%{http_code}",
        "--form", f"compiler_version={EXPECTED_COMPILER}",
        "--form", f"contract_name={name}",
        "--form", "license_type=mit",
        "--form", "autodetect_constructor_args=false",
        "--form", f"files[0]=@{input_path};type=application/json",
    ]
    if name == "ZVQRouter":
        args = "".join(
            x[2:].lower().rjust(64, "0") for x in
            [CONTRACTS["ZVQFactory"], CONTRACTS["WZVQ"]]
        )
        command += ["--form", "constructor_args=" + args]
    command += [f"{EXPLORER}/api/v2/smart-contracts/{address}/verification/via/standard-input"]
    result = subprocess.run(command, text=True, capture_output=True, timeout=100, check=False)
    lines = result.stdout.rsplit("\n", 1)
    if len(lines) != 2:
        raise RuntimeError("VERIFICATION_NO_HTTP_RESPONSE")
    body, code = lines
    try:
        parsed = json.loads(body)
    except ValueError:
        parsed = {"message": body[:150]}
    return {"http": code, "response": parsed, "curlExit": result.returncode}


def main():
    evidence = {
        "phase": "23K",
        "timestampUtc": datetime.now(timezone.utc).isoformat(),
        "explorer": EXPLORER,
        "compiler": EXPECTED_COMPILER,
        "chainId": 22028,
        "contracts": {},
        "status": "HOLD",
        "mutationScope": "EXPLORER_SOURCE_METADATA_ONLY",
        "mainnetTransactions": 0,
        "liquidity": "HOLD",
        "securityAudit": "HOLD",
    }
    try:
        previous = json.loads(PROOF.read_text())
        if (previous.get("status") != "SOURCE_RUNTIME_MATCH" or
                previous.get("genesisHash") != "0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c" or
                previous.get("chainId") != "0x560c"):
            raise RuntimeError("PHASE23J_PROOF_NOT_PASS")
        for name, address in CONTRACTS.items():
            p = previous["contracts"][PROOF_KEYS[name]]
            if not p.get("match") or str(p.get("address", "")).lower() != address.lower():
                raise RuntimeError("SOURCE_RUNTIME_GATE_NOT_PASS_FOR_" + name)
        payload, build_file = load_build_input()
        evidence["buildInfoName"] = build_file
        # Stored under temporary build output, not committed and not uploaded as a log.
        form_file = TRADE / "out/phase23k-standard-input.json"
        for name, address in CONTRACTS.items():
            entry = evidence["contracts"][name] = {"address": address, "verified": False}
            if current_verification(address):
                entry.update({"alreadyVerified": True, "verified": True})
                continue
            content, source_paths = select_contract_input(payload, name)
            entry["inputSha256"] = hashlib.sha256(content).hexdigest()
            entry["inputBytes"] = len(content)
            entry["sourcePaths"] = source_paths
            form_file.write_bytes(content)
            reply = post_standard_input(name, address, form_file)
            entry["httpStatus"] = reply["http"]
            entry["curlExit"] = reply["curlExit"]
            response = reply["response"]
            # Keep only terse diagnostics; do not include source content in logs.
            entry["submissionMessage"] = str(response.get("message", ""))[:180]
            entry["submissionStatus"] = str(response.get("status", ""))[:80]
            if reply["curlExit"] or reply["http"] not in ("200", "201", "202"):
                entry["reason"] = "SUBMISSION_REJECTED"
                break
            entry["submitted"] = True
            for attempt in range(12):
                time.sleep(5)
                try:
                    if current_verification(address):
                        entry["verified"] = True
                        break
                except (HTTPError, TimeoutError) as exc:
                    entry["lastPollError"] = type(exc).__name__
            if not entry["verified"]:
                entry["reason"] = "SUBMITTED_BUT_UNCONFIRMED"
                break
        evidence["status"] = (
            "ALL_THREE_BLOCKSCOUT_VERIFIED"
            if len(evidence["contracts"]) == 3 and
            all(x["verified"] for x in evidence["contracts"].values())
            else "HOLD_PENDING_OR_REJECTED"
        )
    except Exception as err:
        evidence["error"] = f"{type(err).__name__}: {str(err)[:200]}"
        evidence["status"] = "HOLD_PREFLIGHT_OR_API_FAILURE"
    finally:
        EVIDENCE.parent.mkdir(parents=True, exist_ok=True)
        EVIDENCE.write_text(json.dumps(evidence, indent=2, sort_keys=True) + "\n")
        print(json.dumps(evidence, indent=2, sort_keys=True))
    return 0 if evidence["status"] == "ALL_THREE_BLOCKSCOUT_VERIFIED" else 2


if __name__ == "__main__":
    sys.exit(main())
