// Phase 26D: read-only, fail-closed on-chain readiness for FUTURE independently admitted markets.
// Checks chain state, not issuer rights, external audit, regional finality or treasury authorization.
// This function never approves, signs, transacts, creates pairs, or changes state.
import { ZEVARYQ_CANONICAL_DEX } from '../data/zevaryqOfficialMarkets.js';

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const same = (a, b) => typeof a === 'string' && typeof b === 'string'
  && ADDRESS.test(a) && ADDRESS.test(b) && a.toLowerCase() === b.toLowerCase();

const FACTORY_GET_PAIR_ABI = [{
  type: 'function', name: 'getPair', stateMutability: 'view',
  inputs: [{ name: 'tokenA', type: 'address' }, { name: 'tokenB', type: 'address' }],
  outputs: [{ type: 'address' }],
}];
const PAIR_ABI = [
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'token1', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'totalSupply', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  {
    type: 'function', name: 'getReserves', stateMutability: 'view', inputs: [],
    outputs: [{ type: 'uint112' }, { type: 'uint112' }, { type: 'uint32' }],
  },
];
const WZVQ_SUPPLY_ABI = [{
  type: 'function', name: 'totalSupply', stateMutability: 'view',
  inputs: [], outputs: [{ type: 'uint256' }],
}];

export async function verifyZevaryqDexLiquidityGate({ client, tokenAddress, market }) {
  if (!client || typeof client.readContract !== 'function' ||
      typeof client.getBytecode !== 'function' ||
      typeof client.getBalance !== 'function') {
    throw new Error('READ_ONLY_CLIENT_REQUIRED');
  }
  if (!market || market.releaseStatus !== 'APPROVED' ||
      !same(market.tokenAddress, tokenAddress) ||
      !same(market.factory, ZEVARYQ_CANONICAL_DEX.factory) ||
      !same(market.router, ZEVARYQ_CANONICAL_DEX.router) ||
      !same(market.wzvq, ZEVARYQ_CANONICAL_DEX.wzvq) ||
      !ADDRESS.test(market.pairAddress || '') ||
      same(market.pairAddress, ZERO_ADDRESS)) {
    throw new Error('OFFICIAL_MARKET_IDENTITY_HOLD');
  }

  const pairAddress = await client.readContract({
    address: ZEVARYQ_CANONICAL_DEX.factory,
    abi: FACTORY_GET_PAIR_ABI, functionName: 'getPair',
    args: [ZEVARYQ_CANONICAL_DEX.wzvq, tokenAddress],
  });
  if (!same(pairAddress, market.pairAddress)) {
    throw new Error('APPROVED_PAIR_NOT_FOUND_ON_FACTORY');
  }
  const pairCode = await client.getBytecode({ address: pairAddress });
  if (!pairCode || pairCode === '0x') {
    throw new Error('PAIR_CONTRACT_BYTECODE_MISSING');
  }

  const [token0, token1, reserves, lpSupply, wrappedSupply, nativeBacking] = await Promise.all([
    client.readContract({ address: pairAddress, abi: PAIR_ABI, functionName: 'token0' }),
    client.readContract({ address: pairAddress, abi: PAIR_ABI, functionName: 'token1' }),
    client.readContract({ address: pairAddress, abi: PAIR_ABI, functionName: 'getReserves' }),
    client.readContract({ address: pairAddress, abi: PAIR_ABI, functionName: 'totalSupply' }),
    client.readContract({ address: ZEVARYQ_CANONICAL_DEX.wzvq, abi: WZVQ_SUPPLY_ABI, functionName: 'totalSupply' }),
    client.getBalance({ address: ZEVARYQ_CANONICAL_DEX.wzvq }),
  ]);

  const expected0 = ZEVARYQ_CANONICAL_DEX.wzvq.toLowerCase() < tokenAddress.toLowerCase()
    ? ZEVARYQ_CANONICAL_DEX.wzvq : tokenAddress;
  const expected1 = same(expected0, tokenAddress) ? ZEVARYQ_CANONICAL_DEX.wzvq : tokenAddress;
  if (!same(token0, expected0) || !same(token1, expected1)) {
    throw new Error('PAIR_TOKEN_IDENTITIES_MISMATCH');
  }
  if (!Array.isArray(reserves) || reserves.length < 2 ||
      typeof reserves[0] !== 'bigint' || typeof reserves[1] !== 'bigint' ||
      reserves[0] <= 0n || reserves[1] <= 0n) {
    throw new Error('PAIR_HAS_NO_TWO_SIDED_RESERVES');
  }
  if (typeof lpSupply !== 'bigint' || lpSupply <= 1000n) {
    throw new Error('PAIR_HAS_NO_FUNDED_LP_SUPPLY');
  }
  if (typeof wrappedSupply !== 'bigint' || wrappedSupply <= 0n ||
      typeof nativeBacking !== 'bigint' || nativeBacking < wrappedSupply) {
    throw new Error('WZVQ_HAS_NO_FULL_NATIVE_BACKING');
  }
  // These are one-time checks; a fresh quote + slippage protection remain essential.
  return Object.freeze({ pairAddress, reserves: Object.freeze([reserves[0], reserves[1]]) });
}
