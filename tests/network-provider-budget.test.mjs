import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/network-health.js';

function validResponse(url, options) {
  const address = String(url);
  if (address.includes('/blocks/tip/height')) return new Response('6413655');
  if (address.includes('/api/v1/tip')) return Response.json([{ block_no: 6413655 }]);
  if (address.includes('/api/v2')) return Response.json({ blockbook: { bestHeight: 6413655 } });
  if (address.includes('/wallet/getnowblock')) return Response.json({ block_header: { raw_data: { number: 6413655 } } });
  if (address.includes('blockcypher.com')) return Response.json({ height: 6413655 });
  const method = options.body ? JSON.parse(options.body).method : null;
  if (method === 'eth_blockNumber') return Response.json({ result: '0x61dd77' });
  if (method === 'getBlockHeight') return Response.json({ result: 6413655 });
  if (method === 'server_info') return Response.json({ result: { info: { validated_ledger: { seq: 6413655 } } } });
  if (method === 'chain_getHeader') return Response.json({ result: { number: '0x61dd77' } });
  return new Response('Unavailable', { status: 503 });
}

test('21 network probes stay below a 50-request limit and working Dogecoin fallback is reached', async () => {
  const original = globalThis.fetch;
  const tasks = [];
  let calls = 0;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(options.redirect, 'manual', 'redirects cannot invisibly consume budget');
      if (++calls > 50) throw Error('Too many subrequests');
      if (String(url).includes('doge1.trezor.io') || String(url).includes('doge2.trezor.io')) return new Response('Blocked', { status: 403 });
      return validResponse(url, options);
    };
    const response = await onRequestGet({ request: new Request('https://fixture.test/api/network-health?refresh=1'), env: {}, waitUntil: t => tasks.push(t) });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.summary.online, 21);
    assert.equal(data.networks.find(n => n.name === 'Dogecoin').status, 'online');
    assert.ok(calls <= 45);
    assert.equal(data.policy.externalProbesStarted, calls);
    await Promise.allSettled(tasks);
  } finally { globalThis.fetch = original; }
});

test('all-provider failure stops at the shared budget and cannot fabricate current health', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => { calls += 1; return new Response('Unavailable', { status: 503 }); };
    const response = await onRequestGet({ request: new Request('https://fixture.test/api/network-health?refresh=1'), env: {}, waitUntil: () => {} });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.summary.online, 0);
    assert.equal(calls, 45);
    assert.ok(data.networks.some(n => n.providers_tried.some(p => p.reason === 'probe_budget_exhausted')));
    assert.ok(data.networks.every(n => n.status !== 'online'));
  } finally { globalThis.fetch = original; }
});
