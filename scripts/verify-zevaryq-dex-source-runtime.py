#!/usr/bin/env python3
"""Read-only exact runtime attestation for the three ZEVARYQ DEX candidates."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from datetime import datetime, timezone
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
TRADING = ROOT / 'chain/zevaryq-mainnet/trading'
OUTPUT = ROOT / 'artifacts/phase23j-source-runtime-evidence.json'
RPC = 'https://rpc.kriptoaman.com'
GENESIS = '0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c'
CONTRACTS = {
    'WZVQ': ('WZVQ.sol', 'WZVQ', '0x99774C60e40a25b78870a26c7666B986f65c47F8'),
    'FACTORY': ('ZVQFactory.sol', 'ZVQFactory', '0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7'),
    'ROUTER': ('ZVQRouter.sol', 'ZVQRouter', '0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062'),
}


def rpc(method, params):
    payload = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params}).encode()
    req = Request(RPC, data=payload, headers={'Content-Type': 'application/json'})
    with urlopen(req, timeout=20) as response:
        parsed = json.load(response)
    if not isinstance(parsed, dict) or parsed.get('error') or 'result' not in parsed:
        raise ValueError('RPC rejected ' + method)
    return parsed['result']


def runtime_bytes(code):
    if not isinstance(code, str) or not re.fullmatch(r'0x(?:[0-9a-fA-F]{2})*', code):
        raise ValueError('Invalid runtime hex (unlinked/placeholder artifacts forbidden)')
    return bytes.fromhex(code[2:])


def immutable_spans(artifact, name):
    refs = artifact.get('deployedBytecode', {}).get('immutableReferences', {})
    if not isinstance(refs, dict):
        raise ValueError('Immutable references not supplied as a map')
    spans = []
    for positions in refs.values():
        if not isinstance(positions, list):
            raise ValueError('Invalid immutable positions')
        for item in positions:
            start, length = item.get('start'), item.get('length')
            if not isinstance(start, int) or not isinstance(length, int) or start < 0 or length != 32:
                raise ValueError('Unexpected immutable position or width')
            spans.append((start, start + length))
    spans.sort()
    if any(spans[i][0] < spans[i - 1][1] for i in range(1, len(spans))):
        raise ValueError('Overlapping immutable spans')
    if name != 'ROUTER' and spans:
        raise ValueError('Unexpected immutable values in ' + name)
    if name == 'ROUTER' and not spans:
        raise ValueError('No router immutable references to attest')
    return spans


def attestation(compiled, deployed, spans, name):
    if len(compiled) != len(deployed):
        return False, 'LENGTH_MISMATCH', 0
    normalized_compiled = bytearray(compiled)
    normalized_deployed = bytearray(deployed)
    seen_values = []
    expected = {
        bytes.fromhex(CONTRACTS['FACTORY'][2][2:].lower()).rjust(32, b'\x00'),
        bytes.fromhex(CONTRACTS['WZVQ'][2][2:].lower()).rjust(32, b'\x00'),
    }
    for start, end in spans:
        if end > len(deployed):
            return False, 'IMMUTABLE_OUT_OF_RANGE', len(seen_values)
        actual = deployed[start:end]
        if actual not in expected:
            return False, 'UNEXPECTED_ROUTER_IMMUTABLE', len(seen_values)
        seen_values.append(actual)
        normalized_compiled[start:end] = b'\x00' * (end - start)
        normalized_deployed[start:end] = b'\x00' * (end - start)
    if name == 'ROUTER' and set(seen_values) != expected:
        return False, 'MISSING_EXPECTED_ROUTER_BINDINGS', len(seen_values)
    # Metadata must also match. Do not silently strip CBOR or normalize arbitrary differences.
    if normalized_compiled != normalized_deployed:
        return False, 'BYTECODE_OR_METADATA_MISMATCH', len(seen_values)
    return True, 'MATCH_EXACT_EXCEPT_VALIDATED_IMMUTABLES', len(seen_values)


def execute():
    proof = {
        'phase': '23J',
        'timestampUtc': datetime.now(timezone.utc).isoformat(),
        'repositoryCommit': os.environ.get('GITHUB_SHA', 'unknown'),
        'rpc': RPC,
        'compilerConfiguration': {'solc': '0.8.24', 'optimizer': True, 'optimizerRuns': 200, 'evmVersion': 'paris'},
        'explorerSourceVerified': 'NOT_CHECKED_SEPARATE_GATE',
        'securityAudit': 'HOLD',
        'liquidityAndSwap': 'HOLD',
        'contracts': {},
        'status': 'HOLD',
    }
    try:
        proof['chainId'] = rpc('eth_chainId', [])
        if proof['chainId'].lower() != '0x560c':
            raise ValueError('WRONG_CHAIN_ID')
        genesis = rpc('eth_getBlockByNumber', ['0x0', False])
        proof['genesisHash'] = genesis.get('hash') if isinstance(genesis, dict) else None
        if str(proof['genesisHash']).lower() != GENESIS:
            raise ValueError('GENESIS_HASH_MISMATCH')
        block = rpc('eth_blockNumber', [])
        if not isinstance(block, str) or not re.fullmatch(r'0x[0-9a-fA-F]+', block):
            raise ValueError('INVALID_SNAPSHOT_BLOCK')
        proof['block'] = int(block, 16)
        proof['blockHex'] = block
        for name, (file_name, artifact_name, address) in CONTRACTS.items():
            entry = {'address': address, 'match': False}
            proof['contracts'][name] = entry
            try:
                artifact = json.loads((TRADING / 'out' / file_name / (artifact_name + '.json')).read_text())
                compiled = runtime_bytes(artifact['deployedBytecode']['object'])
                deployed = runtime_bytes(rpc('eth_getCode', [address, block]))
                if not compiled or not deployed:
                    raise ValueError('EMPTY_RUNTIME')
                spans = immutable_spans(artifact, name)
                matched, explanation, count = attestation(compiled, deployed, spans, name)
                entry.update({
                    'compiledBytes': len(compiled), 'onChainBytes': len(deployed),
                    'compiledSha256': hashlib.sha256(compiled).hexdigest(),
                    'onChainSha256': hashlib.sha256(deployed).hexdigest(),
                    'immutableReferencesValidated': count,
                    'match': matched, 'reason': explanation,
                })
            except Exception as error:
                entry['reason'] = type(error).__name__ + ': ' + str(error)[:160]
        proof['status'] = 'SOURCE_RUNTIME_MATCH' if all(item['match'] for item in proof['contracts'].values()) else 'HOLD_SOURCE_RUNTIME_MISMATCH'
    except Exception as error:
        proof['error'] = type(error).__name__ + ': ' + str(error)[:160]
        proof['status'] = 'HOLD_RPC_OR_NETWORK_IDENTITY'
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(proof, indent=2, sort_keys=True) + '\n')
    print(json.dumps(proof, indent=2, sort_keys=True))
    return 0 if proof['status'] == 'SOURCE_RUNTIME_MATCH' else 2


if __name__ == '__main__':
    sys.exit(execute())
