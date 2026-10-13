import { createPublicClient, defineChain, http } from 'viem';
import { ZEVARYQ } from '@/theme/zevaryqWallet';

import { validateZevaryqBlockProof, compareExplorerHead } from './zevaryqBlockProofPolicy';

const chain = defineChain({
  id: ZEVARYQ.chainId, name: ZEVARYQ.network,
  nativeCurrency: { name: 'ZEVARYQ', symbol: 'ZVQ', decimals: 18 },
  rpcUrls: { default: { http: [ZEVARYQ.rpc] } },
});
const rpc = createPublicClient({
  chain, transport: http(ZEVARYQ.rpc, { timeout: 12000, retryCount: 0 }),
});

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
