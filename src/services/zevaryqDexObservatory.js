import { createPublicClient, defineChain, http, isAddress } from 'viem';
import { ZEVARYQ } from '@/theme/zevaryqWallet';

// Historical contract addresses from the reviewed 2026-09-28 post-deployment
// verification workflow. These are observations, NOT proof of a current
// deployment, source verification, issuer provenance or trading readiness.
export const ZEVARYQ_DEX_RECORDED = Object.freeze({
  source: 'https://github.com/rahmanraden027-hue/kriptoaman/blob/main/.github/workflows/zevaryq-dex-postdeploy-verify.yml',
  wzvq: '0x99774C60e40a25b78870a26c7666B986f65c47F8',
  factory: '0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7',
  router: '0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062',
});

const chain = defineChain({
  id: ZEVARYQ.chainId,
  name: ZEVARYQ.network,
  nativeCurrency: { name: ZEVARYQ.name, symbol: ZEVARYQ.symbol, decimals: 18 },
  rpcUrls: { default: { http: [ZEVARYQ.rpc] } },
});

const client = createPublicClient({
  chain,
  transport: http(ZEVARYQ.rpc, { timeout: 12000, retryCount: 0 }),
});

const routerAbi = [
  { type: 'function', name: 'factory', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'WETH', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
];
const factoryAbi = [
  { type: 'function', name: 'allPairsLength', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allPairs', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] },
];
const pairAbi = [
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'token1', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  {
    type: 'function', name: 'getReserves', stateMutability: 'view', inputs: [],
    outputs: [{ type: 'uint112' }, { type: 'uint112' }, { type: 'uint32' }],
  },
];

const lower = (value) => String(value || '').toLowerCase();

async function readPair(address, index, blockNumber) {
  if (!isAddress(address)) throw new Error('Factory returned an invalid pool address');
  const code = await client.getBytecode({ address, blockNumber });
  if (!code || code === '0x') throw new Error('Pool has no contract bytecode');
  const [token0, token1, reserves] = await Promise.all([
    client.readContract({ address, abi: pairAbi, functionName: 'token0', blockNumber }),
    client.readContract({ address, abi: pairAbi, functionName: 'token1', blockNumber }),
    client.readContract({ address, abi: pairAbi, functionName: 'getReserves', blockNumber }),
  ]);
  if (!isAddress(token0) || !isAddress(token1) || lower(token0) === lower(token1)) {
    throw new Error('Pool tokens are invalid');
  }
  const hasReserves = reserves[0] > 0n && reserves[1] > 0n;
  return {
    index, address, token0, token1,
    reserve0: reserves[0].toString(),
    reserve1: reserves[1].toString(),
    hasReserves,
    // Reserve numbers are raw token units, never USD prices.
  };
}

/**
 * Read-only live on-chain observation. Never returns prices, fake token labels,
 * simulated transactions or claims of issuer/source verification.
 * Never submits a transaction or asks for a wallet signature.
 */
export async function fetchZevaryqDexEvidence() {
  const observedAt = new Date().toISOString();
  const chainId = await client.getChainId();
  if (chainId !== ZEVARYQ.chainId) {
    throw new Error('RPC chain mismatch: expected 22028, received ' + chainId);
  }

  const block = await client.getBlock({ blockTag: 'latest' });
  const lastBlockTime = Number(block.timestamp) * 1000;
  const blockAgeMillis = Date.now() - lastBlockTime;
  const ageSeconds = Math.floor(blockAgeMillis / 1000);
  // Future-dated blocks and old blocks must never be represented as fresh.
  const fresh = Number.isFinite(blockAgeMillis) && blockAgeMillis >= -30_000 && blockAgeMillis <= 120_000;
  const futureTimestamp = blockAgeMillis < -30_000;
  const [wrappedCode, factoryCode, routerCode] = await Promise.all([
    client.getBytecode({ address: ZEVARYQ_DEX_RECORDED.wzvq, blockNumber: block.number }),
    client.getBytecode({ address: ZEVARYQ_DEX_RECORDED.factory, blockNumber: block.number }),
    client.getBytecode({ address: ZEVARYQ_DEX_RECORDED.router, blockNumber: block.number }),
  ]);
  const hasBytecode = [wrappedCode, factoryCode, routerCode].every((code) => Boolean(code && code !== '0x'));
  const common = {
    observedAt, chainId, blockNumber: block.number.toString(),
    lastBlockAt: new Date(lastBlockTime).toISOString(),
    ageSeconds, fresh,
    contracts: ZEVARYQ_DEX_RECORDED,
    hasBytecode,
    pairCount: null, pairs: [],
  };

  if (!hasBytecode) {
    return { ...common, status: 'CONTRACT_CODE_MISSING', bindingsMatch: false };
  }

  const [boundFactory, boundWrapped, pairCount] = await Promise.all([
    client.readContract({ address: ZEVARYQ_DEX_RECORDED.router, abi: routerAbi, functionName: 'factory', blockNumber: block.number }),
    client.readContract({ address: ZEVARYQ_DEX_RECORDED.router, abi: routerAbi, functionName: 'WETH', blockNumber: block.number }),
    client.readContract({ address: ZEVARYQ_DEX_RECORDED.factory, abi: factoryAbi, functionName: 'allPairsLength', blockNumber: block.number }),
  ]);
  const bindingsMatch =
    lower(boundFactory) === lower(ZEVARYQ_DEX_RECORDED.factory) &&
    lower(boundWrapped) === lower(ZEVARYQ_DEX_RECORDED.wzvq);
  if (!bindingsMatch) {
    return { ...common, status: 'ROUTER_BINDING_MISMATCH', bindingsMatch, pairCount: pairCount.toString() };
  }

  // This is a bounded observation, not exhaustive DEX indexing. The pair
  // address and balances are obtained from live contract calls, never a catalog.
  const sampleSize = Number(pairCount > 6n ? 6n : pairCount);
  const indices = Array.from({ length: sampleSize }, (_, i) => BigInt(i));
  const addresses = await Promise.all(indices.map((index) =>
    client.readContract({
      address: ZEVARYQ_DEX_RECORDED.factory,
      abi: factoryAbi, functionName: 'allPairs', args: [index], blockNumber: block.number,
    })
  ));
  const pairs = await Promise.all(addresses.map((address, i) => readPair(address, i, block.number)));
  return {
    ...common,
    status: futureTimestamp ? 'FUTURE_BLOCK_TIMESTAMP' : !fresh ? 'STALE_BLOCK' : 'ONCHAIN_OBSERVED',
    bindingsMatch, pairCount: pairCount.toString(), pairs,
  };
}
