import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { validateZevaryqBlockProof, compareExplorerHead } from '../src/services/zevaryqBlockProofPolicy.js';

const NOW = 1_800_000_000_000;
const HASH_A = '0x' + 'a'.repeat(64);
const HASH_B = '0x' + 'b'.repeat(64);
const valid = (overrides = {}) => ({
  chainId: 22028,
  block: { number: 711760n, hash: HASH_A, timestamp: BigInt(NOW / 1000) },
  observedAt: NOW, syncResult: false, ...overrides,
});

test('ZEVARYQ block proof requires real Chain 22028, height, hash and timestamp', () => {
  const verified = validateZevaryqBlockProof(valid());
  assert.equal(verified.chainId, 22028);
  assert.equal(verified.blockNumber, '711760');
  assert.equal(verified.blockHash, HASH_A);
  assert.equal(verified.freshness, 'FRESH');
  assert.equal(verified.sync, 'NOT_SYNCING');
  assert.throws(() => validateZevaryqBlockProof(valid({ chainId: 1 })), /Chain ID mismatch/);
  assert.throws(() => validateZevaryqBlockProof(valid({ block: { number: 0n, hash: HASH_A, timestamp: 1n } })), /invalid block proof/);
  assert.throws(() => validateZevaryqBlockProof(valid({ block: { number: 711760n, hash: '0x123', timestamp: BigInt(NOW / 1000) } })), /invalid block proof/);
});

test('Old and future blocks cannot be reported as fresh', () => {
  const old = validateZevaryqBlockProof(valid({
    block: { number: 711760n, hash: HASH_A, timestamp: BigInt((NOW - 121_000) / 1000) },
  }));
  assert.equal(old.freshness, 'STALE');
  const future = validateZevaryqBlockProof(valid({
    block: { number: 711760n, hash: HASH_A, timestamp: BigInt((NOW + 31_000) / 1000) },
  }));
  assert.equal(future.freshness, 'FUTURE_TIMESTAMP');
});

test('Explorer hash mismatch is explicit; head-height parity is not by itself full consensus proof', () => {
  const proof = validateZevaryqBlockProof(valid());
  assert.equal(compareExplorerHead(proof, { height: 711760, hash: HASH_A }).state, 'MATCHED_BLOCK');
  assert.equal(compareExplorerHead(proof, { height: 711760, hash: HASH_B }).state, 'HASH_MISMATCH');
  assert.equal(compareExplorerHead(proof, { height: 711760 }).state, 'HEIGHT_ONLY');
  assert.equal(compareExplorerHead(proof, { height: 711700 }).state, 'LAGGING');
  assert.equal(compareExplorerHead(proof, { height: 711761 }).state, 'HEAD_AHEAD');
  assert.equal(compareExplorerHead(proof, { height: 'not-a-block' }).state, 'UNAVAILABLE');
});

test('Wallet homepage shows proof directly; never claims validator finality or releases Swap', async () => {
  const [wallet, ui, service] = await Promise.all([
    readFile(new URL('../src/pages/Wallet.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/zevaryq-wallet/OnchainNetworkProofCard.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/services/zevaryqWalletBlockProof.js', import.meta.url), 'utf8'),
  ]);
  assert.match(wallet, /<OnchainNetworkProofCard network=\{network\}/);
  assert.match(wallet, /<ZevaryqSwap web3=\{web3\}/);
  assert.match(ui, /data-wallet-onchain-proof="true"/);
  assert.match(ui, /data-proof-status=\{verified \? 'observed' : 'unverified'\}/);
  assert.match(ui, /does not prove QBFT finality/i);
  assert.match(service, /getBlock\(\{ blockTag: 'latest' \}\)/);
  assert.match(service, /getChainId\(\)/);
  assert.match(service, /eth_syncing/);
  assert.doesNotMatch(service, /writeContract|sendTransaction|eth_sendTransaction|Math\.random|privateKey/);
});
