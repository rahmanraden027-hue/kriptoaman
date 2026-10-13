import test from 'node:test';
import assert from 'node:assert/strict';
import { assessZvqBlockTime, canPreviewRecordedZvqSwap } from '../src/services/zevaryqSwapEvidencePolicy.js';

const at = 1_800_000_000_000;
test('only recent and bounded-future blockchain timestamps are fresh', () => {
  assert.equal(assessZvqBlockTime(at / 1000, at).status, 'ONCHAIN_OBSERVED');
  assert.equal(assessZvqBlockTime((at - 119_000) / 1000, at).fresh, true);
  assert.equal(assessZvqBlockTime((at - 121_000) / 1000, at).status, 'STALE_BLOCK');
  assert.equal(assessZvqBlockTime((at + 31_000) / 1000, at).status, 'FUTURE_BLOCK_TIMESTAMP');
  assert.equal(assessZvqBlockTime((at + 30_000) / 1000, at).fresh, true);
  assert.equal(assessZvqBlockTime('not-a-time', at).status, 'INVALID_BLOCK_TIMESTAMP');
});

const addresses = {
  wzvq: '0x99774C60e40a25b78870a26c7666B986f65c47F8',
  router: '0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062',
  token: '0x1111111111111111111111111111111111111111',
  unrelated: '0x2222222222222222222222222222222222222222',
};

const fixture = () => ({
  phase: 'success',
  recorded: { wzvq: addresses.wzvq, router: addresses.router },
  registry: { configured: true, wzvq: addresses.wzvq, router: addresses.router,
    tokens: [{ symbol: 'TEST', address: addresses.token }] },
  evidence: { status: 'ONCHAIN_OBSERVED', chainId: 22028, fresh: true, bindingsMatch: true,
    pairs: [{ token0: addresses.wzvq, token1: addresses.token, reserve0: '10',
      reserve1: '20', hasReserves: true }] },
});

test('valid recorded WZVQ-paired, allowlisted token reserves permit preview only', () => {
  assert.equal(canPreviewRecordedZvqSwap(fixture()), true);
});

test('failed chain, freshness, pool reserve, routing or registry checks cannot show quote', () => {
  for (const change of [
    (x) => { x.phase = 'loading'; },
    (x) => { x.evidence.chainId = 1; },
    (x) => { x.evidence.fresh = false; },
    (x) => { x.evidence.status = 'STALE_BLOCK'; },
    (x) => { x.evidence.bindingsMatch = false; },
    (x) => { x.registry.configured = false; },
    (x) => { x.registry.router = addresses.unrelated; },
    (x) => { x.registry.wzvq = addresses.unrelated; },
    (x) => { x.evidence.pairs = []; },
    (x) => { x.evidence.pairs[0].hasReserves = false; },
    (x) => { x.evidence.pairs[0].token1 = addresses.unrelated; },
    (x) => { x.registry.tokens = []; },
    (x) => { x.registry.tokens[0].address = addresses.unrelated; },
  ]) {
    const sample = fixture();
    change(sample);
    assert.equal(canPreviewRecordedZvqSwap(sample), false);
  }
});
