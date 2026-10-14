import assert from 'node:assert/strict';
import test from 'node:test';

import { verifyZevaryqDexLiquidityGate } from '../src/services/zevaryqDexLiquidityGate.js';
import { ZEVARYQ_CANONICAL_DEX } from '../src/data/zevaryqOfficialMarkets.js';

const WZVQ = ZEVARYQ_CANONICAL_DEX.wzvq;
const TOKEN = '0x1111111111111111111111111111111111111111';
const PAIR = '0x3333333333333333333333333333333333333333';
const OTHER_PAIR = '0x4444444444444444444444444444444444444444';

const proposedMarket = Object.freeze({
  releaseStatus: 'APPROVED',
  factory: ZEVARYQ_CANONICAL_DEX.factory,
  router: ZEVARYQ_CANONICAL_DEX.router,
  wzvq: WZVQ,
  tokenAddress: TOKEN,
  pairAddress: PAIR,
});
function fixture(overrides = {}) {
  const value = {
    factoryPair: PAIR, bytecode: '0x6001600055',
    token0: TOKEN, token1: WZVQ,
    reserves: [1000n, 1000n, 30],
    lpSupply: 1_000_000n,
    wrappedSupply: 100_000n, nativeBacking: 100_000n,
    ...overrides,
  };
  const calls = [];
  const client = {
    readContract: async ({ address, functionName, args }) => {
      calls.push({ kind: 'eth_call', address, functionName, args });
      if (functionName === 'getPair') return value.factoryPair;
      if (functionName === 'token0') return value.token0;
      if (functionName === 'token1') return value.token1;
      if (functionName === 'getReserves') return value.reserves;
      if (functionName === 'totalSupply') {
        return address.toLowerCase() === PAIR.toLowerCase() ? value.lpSupply : value.wrappedSupply;
      }
      throw Error('TEST_UNEXPECTED_CONTRACT_READ');
    },
    getBytecode: async ({ address }) => {
      calls.push({ kind: 'eth_getCode', address }); return value.bytecode;
    },
    getBalance: async ({ address }) => {
      calls.push({ kind: 'eth_getBalance', address }); return value.nativeBacking;
    },
    writeContract: () => { throw Error('WRITE_FUNCTION_MUST_NOT_BE_CALLED'); },
    sendTransaction: () => { throw Error('SEND_FUNCTION_MUST_NOT_BE_CALLED'); },
  };
  return { client, calls };
}

test('authorized candidate must match exact immutable Factory, Router, WZVQ and expected pair', async () => {
  const { client, calls } = fixture();
  const result = await verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN });
  assert.equal(result.pairAddress, PAIR);
  assert.deepEqual(result.reserves, [1000n, 1000n]);
  assert.ok(calls.length > 3);
  assert.ok(calls.every(({ kind }) => ['eth_call', 'eth_getCode', 'eth_getBalance'].includes(kind)));
  assert.equal(Object.isFrozen(result), true);
});

test('absent or malformed official market cannot be passed as executable', async () => {
  const { client, calls } = fixture();
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, tokenAddress: TOKEN, market: null }), /OFFICIAL_MARKET_IDENTITY_HOLD/);
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, tokenAddress: TOKEN, market: { ...proposedMarket, releaseStatus: 'PLANNED' } }), /OFFICIAL_MARKET_IDENTITY_HOLD/);
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, tokenAddress: TOKEN, market: { ...proposedMarket, pairAddress: '0x0' } }), /OFFICIAL_MARKET_IDENTITY_HOLD/);
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, tokenAddress: TOKEN, market: { ...proposedMarket, factory: OTHER_PAIR } }), /OFFICIAL_MARKET_IDENTITY_HOLD/);
  assert.deepEqual(calls, []);
});

test('permissionless Factory pair must equal independently reviewed approved pair address', async () => {
  const { client } = fixture({ factoryPair: OTHER_PAIR });
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /APPROVED_PAIR_NOT_FOUND_ON_FACTORY/);
});

test('EOA/un-deployed pair is rejected even if Factory advertises its address', async () => {
  const { client } = fixture({ bytecode: '0x' });
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /PAIR_CONTRACT_BYTECODE_MISSING/);
});

test('pair tokens must match WZVQ and the accepted comparator in canonical order', async () => {
  const { client } = fixture({ token0: OTHER_PAIR });
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /PAIR_TOKEN_IDENTITIES_MISMATCH/);
});

test('neither zero nor one-sided reserves are actionable liquidity', async () => {
  for (const reserves of [[0n, 100n, 1], [100n, 0n, 1], [0n, 0n, 1]]) {
    const { client } = fixture({ reserves });
    await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /PAIR_HAS_NO_TWO_SIDED_RESERVES/);
  }
});

test('empty LP token supply cannot pass the live liquidity gate', async () => {
  const { client } = fixture({ lpSupply: 1000n });
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /PAIR_HAS_NO_FUNDED_LP_SUPPLY/);
});

test('WZVQ zero supply and under-collateralized wrapper cannot pass', async () => {
  for (const changes of [
    { wrappedSupply: 0n, nativeBacking: 0n },
    { wrappedSupply: 100_000n, nativeBacking: 99_999n },
  ]) {
    const { client } = fixture(changes);
    await assert.rejects(verifyZevaryqDexLiquidityGate({ client, market: proposedMarket, tokenAddress: TOKEN }), /WZVQ_HAS_NO_FULL_NATIVE_BACKING/);
  }
});

test('unavailable read-only client is always denied, with no RPC access', async () => {
  await assert.rejects(verifyZevaryqDexLiquidityGate({ client: {}, market: proposedMarket, tokenAddress: TOKEN }), /READ_ONLY_CLIENT_REQUIRED/);
});
