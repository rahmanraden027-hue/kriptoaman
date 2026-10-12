import { createPublicClient, defineChain, http } from 'viem';
import { ZEVARYQ } from '@/theme/zevaryqWallet';

const CHAIN_ID = 22028;
const SHA_HASH = /^0x[0-9a-fA-F]{64}$/;
const MAX_AGE_MS = 120_000;
const FUTURE_TOLERANCE_MS = 30_000;

const chain = defineChain({
  id: ZEVARYQ.chainId, name: ZEVARYQ.network,
  nativeCurrency: { name: 'ZEVARYQ', symbol: 'ZVQ', decimals: 18 },
  rpcUrls: { default: { http: [ZEVARYQ.rpc] } },
});
const rpc = createPublicClient({
  chain, transport: http(ZEVARYQ.rpc, { timeout: 12000, retryCount: 0 }),
});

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
    // eth_syncing=false does not prove QBFT finality or the health of validators.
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
  // A close height alone is not a canonical-chain/finality guarantee.
  return {
    state: sameHeight && SHA_HASH.test(explorerHash) ? 'MATCHED_BLOCK' : gap < 0 ? 'HEAD_AHEAD' : gap > 25 ? 'LAGGING' : 'HEIGHT_ONLY',
    blockNumber: height, gap,
  };
}

async function readExplorerBlock() {
  // Explorer is a separate, optional read-only indexer source.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(ZEVARYQ.explorer + '/api/v2/blocks', {
      signal: controller.signal, headers: { Accept: 'application/json' }, cache: 'no-store',
    });
    if (!response.ok) throw new Error('Explorer unavailable');
    const body = await response.json();
    if (!Array.isArray(body?.items) || body.items.length === 0) throw new Error('Explorer returned no blocks');
    return body.items[0];
  } finally {
    clearTimeout(timer);
  }
}

/** Browser-only, public, read-only on-chain evidence. Never signs or writes. */
export async function fetchZevaryqWalletBlockProof() {
  const [chainId, block, sync] = await Promise.all([
    rpc.getChainId(),
    rpc.getBlock({ blockTag: 'latest' }),
    rpc.request({ method: 'eth_syncing' }).catch(() => null),
  ]);
  const proof = validateZevaryqBlockProof({
    chainId, block, syncResult: sync, observedAt: Date.now(),
  });
  const explorer = await readExplorerBlock().then(
    (value) => compareExplorerHead(proof, value),
    () => ({ state: 'UNAVAILABLE', blockNumber: null, gap: null }),
  );
  return { ...proof, explorer, source: ZEVARYQ.rpc };
}
