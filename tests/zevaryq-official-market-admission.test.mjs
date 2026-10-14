import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ZEVARYQ_CANONICAL_DEX,
  ZEVARYQ_OFFICIAL_SWAP_MARKETS,
  getApprovedZevaryqOfficialMarket,
  isApprovedZevaryqSwapToken,
} from '../src/data/zevaryqOfficialMarkets.js';

const realisticButUnverified = '0x1111111111111111111111111111111111111111';
const otherToken = '0x2222222222222222222222222222222222222222';

test('official quote asset registry is empty and immutable until independently authorized', () => {
  assert.equal(ZEVARYQ_CANONICAL_DEX.chainId, 22028);
  assert.equal(ZEVARYQ_CANONICAL_DEX.router, '0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062');
  assert.equal(ZEVARYQ_CANONICAL_DEX.factory, '0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7');
  assert.equal(ZEVARYQ_CANONICAL_DEX.wzvq, '0x99774C60e40a25b78870a26c7666B986f65c47F8');
  assert.ok(Object.isFrozen(ZEVARYQ_CANONICAL_DEX));
  assert.ok(Object.isFrozen(ZEVARYQ_OFFICIAL_SWAP_MARKETS));
  assert.equal(ZEVARYQ_OFFICIAL_SWAP_MARKETS.length, 0);
});

test('official asset gate rejects spoofed USDT or USDC symbols and arbitrary env-configured addresses', () => {
  for (const candidate of [realisticButUnverified, otherToken]) {
    assert.equal(isApprovedZevaryqSwapToken(candidate), false);
    assert.equal(getApprovedZevaryqOfficialMarket({ tokenAddress: candidate }), null);
    assert.equal(getApprovedZevaryqOfficialMarket({
      tokenAddress: candidate,
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      approved: true,
      issuerVerified: true,
      pairAddress: realisticButUnverified,
      reserve0: '999999999999',
      reserve1: '999999999999',
    }), null);
  }
});

test('official asset gate rejects untrusted network, route, wrapped-native, factory or malformed token', () => {
  const base = { tokenAddress: realisticButUnverified };
  assert.equal(getApprovedZevaryqOfficialMarket({ ...base, chainId: 1 }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ ...base, router: otherToken }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ ...base, wzvq: otherToken }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ ...base, factory: otherToken }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ tokenAddress: '0x1234' }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ tokenAddress: ZEVARYQ_CANONICAL_DEX.wzvq }), null);
  assert.equal(getApprovedZevaryqOfficialMarket({ tokenAddress: null }), null);
});

test('swap configuration filters env-provided token contracts through the approved registry', async () => {
  const service = await readFile(new URL('../src/services/zevaryqSwap.js', import.meta.url), 'utf8');
  const provider = await readFile(new URL('../src/components/web3/Web3Provider.jsx', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../src/components/zevaryq-wallet/ZevaryqSwap.jsx', import.meta.url), 'utf8');
  assert.match(service, /getApprovedZevaryqOfficialMarket/);
  assert.match(service, /\.filter\(\(token\) => Boolean\(getApprovedZevaryqOfficialMarket\(/);
  assert.match(service, /No release-approved, issuer\/bridge-provenance-checked official ZEVARYQ quote market exists/);
  assert.match(service, /Router does not match published ZEVARYQ Router/);
  assert.match(service, /Wrapper does not match published WZVQ/);
  assert.match(service, /if \(!config\.configured\)/);
  assert.match(provider, /VITE_ZEVARYQ_TRANSACTIONS_ENABLED !== 'true'/);
  assert.match(ui, /Signing Locked by Safety Gate/);
  assert.match(ui, /Swap remains locked/);
});

test('official swap registry cannot be expanded through Node process inputs or asset display catalog', async () => {
  const source = await readFile(new URL('../src/data/zevaryqOfficialMarkets.js', import.meta.url), 'utf8');
  const catalog = await readFile(new URL('../src/data/zevaryqAssetRegistry.js', import.meta.url), 'utf8');
  assert.match(source, /ZEVARYQ_OFFICIAL_SWAP_MARKETS = Object\.freeze\(\[\]\)/);
  assert.doesNotMatch(source, /process\.env|import\.meta\.env|fetch\(/);
  assert.match(catalog, /status: ZEVARYQ_ASSET_STATUS.PLANNED/);
  assert.match(catalog, /executable: false/);
});
