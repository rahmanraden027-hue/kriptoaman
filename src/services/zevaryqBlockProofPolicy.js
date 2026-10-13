// On-chain evidence policy: pure functions, no RPC calls or signatures.
const CHAIN_ID = 22028;
const SHA_HASH = /^0x[0-9a-fA-F]{64}$/;
const MAX_AGE_MS = 120_000;
const FUTURE_TOLERANCE_MS = 30_000;

export function validateZevaryqBlockProof({ chainId, block, syncResult, observedAt }) {
  if (Number(chainId) !== CHAIN_ID) throw new Error('ZEVARYQ Chain ID mismatch');
  const height = typeof block?.number === 'bigint' ? block.number : BigInt(block?.number ?? -1);
  const hash = String(block?.hash || '');
  const timestamp = Number(block?.timestamp) * 1000;
  if (height <= 0n || !SHA_HASH.test(hash) || !Number.isFinite(timestamp) || timestamp <= 0) {
    throw new Error('ZEVARYQ RPC returned an invalid block proof');
  }
  const now = Number(observedAt);
  if (!Number.isFinite(now) || now <= 0) throw new Error('Invalid observation timestamp');
  const age = now - timestamp;
  const freshness = age < -FUTURE_TOLERANCE_MS ? 'FUTURE_TIMESTAMP' : age > MAX_AGE_MS ? 'STALE' : 'FRESH';
  return {
    chainId: CHAIN_ID,
    blockNumber: height.toString(),
    blockHash: hash,
    blockTimestamp: new Date(timestamp).toISOString(),
    observedAt: new Date(now).toISOString(),
    ageSeconds: Math.floor(age / 1000),
    freshness,
    sync: syncResult === false ? 'NOT_SYNCING' : syncResult ? 'SYNCING' : 'UNVERIFIED',
    // eth_syncing=false does not prove QBFT finality or validator health.
  };
}

export function compareExplorerHead(proof, explorerBlock) {
  if (!proof || !explorerBlock) return { state: 'UNAVAILABLE', blockNumber: null, gap: null };
  const height = Number(explorerBlock.height ?? explorerBlock.number);
  if (!Number.isSafeInteger(height) || height < 0) {
    return { state: 'UNAVAILABLE', blockNumber: null, gap: null };
  }
  const gap = Number(proof.blockNumber) - height;
  const sameHeight = gap === 0;
  const explorerHash = String(explorerBlock.hash || '');
  if (sameHeight && SHA_HASH.test(explorerHash) &&
      explorerHash.toLowerCase() !== proof.blockHash.toLowerCase()) {
    return { state: 'HASH_MISMATCH', blockNumber: height, gap };
  }
  return {
    state: sameHeight && SHA_HASH.test(explorerHash) ? 'MATCHED_BLOCK' : gap < 0 ? 'HEAD_AHEAD' : gap > 25 ? 'LAGGING' : 'HEIGHT_ONLY',
    blockNumber: height, gap,
  };
}
