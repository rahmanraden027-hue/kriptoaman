import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceTimestamp, mergeObservedPrices, latestMarketPrice } from '../src/lib/marketFreshness.js';
import React from 'react';
import { renderToString } from 'react-dom/server';
import useCoinMarkets from '../src/components/home/useCoinMarkets.js';

test('missing and future source timestamps cannot become fresh at receipt', () => {
  assert.equal(sourceTimestamp({}, 1000), null);
  assert.equal(sourceTimestamp({ capturedAt: 2000 }, 1000), null);
  assert.equal(sourceTimestamp({ capturedAt: 500 }, 1000), 500);
});

test('late archived snapshot preserves newer collector prices', () => {
  const live = mergeObservedPrices({}, { BTC: { price: 100 } }, 2000, 'collector');
  const result = mergeObservedPrices(live, { BTC: { price: 90 }, ETH: { price: 20 } }, 1000, 'snapshot');
  assert.equal(result.BTC.price, 100);
  assert.equal(result.BTC.source, 'collector');
  assert.equal(result.ETH.observedAt, 1000);
});

test('per-asset observation takes precedence over envelope timestamp', () => {
  const result = mergeObservedPrices({}, { BTC: { price: 100, provenance: { observedAt: 500 } } }, 1000, 'collector');
  assert.equal(result.BTC.observedAt, 500);
});

test('newer catalog wins over old or undated browser hot cache', () => {
  const snapshot = { price: 110 };
  assert.equal(latestMarketPrice({ price: 90, observedAt: 1000 }, snapshot, 2000), snapshot);
  assert.equal(latestMarketPrice({ price: 90 }, snapshot, 2000), snapshot);
  assert.equal(latestMarketPrice({ price: 120, observedAt: 3000 }, snapshot, 2000).price, 120);
});

for (const scenario of ['cached', 'corrupt', 'blocked']) {
  test(`first render handles ${scenario} storage without waiting for requests`, () => {
    const storage = globalThis.localStorage;
    globalThis.localStorage = { getItem() {
      if (scenario === 'blocked') throw new Error('Storage blocked');
      if (scenario === 'corrupt') return '{broken';
      return JSON.stringify({ savedAt: Date.now() - 7200000, data: [
        { id: 'bitcoin', symbol: 'btc', current_price: 60000 },
      ] });
    } };
    let state;
    function Probe() { state = useCoinMarkets(); return React.createElement('span', null, state.coins.length); }
    try {
      renderToString(React.createElement(Probe));
      assert.equal(state.coins.length, scenario === 'cached' ? 1 : 0);
      assert.equal(state.loading, scenario !== 'cached');
      if (scenario === 'cached') assert.equal(state.isStale, true);
    } finally { globalThis.localStorage = storage; }
  });
}
