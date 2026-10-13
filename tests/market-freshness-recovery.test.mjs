import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { onRequestGet as health, scheduleMarketRefresh } from '../functions/api/market-snapshot.js';
import { onRequestGet as page } from '../functions/api/market-snapshot-page.js';

test('stale market metadata cannot report healthy; fresh persisted data remains healthy', async () => {
  for (const [age, expected] of [[60_000, true], [16 * 60_000, false], [59 * 60_000, false]]) {
    const row = { source: 'fixture', asset_count: 4986, captured_at: Date.now() - age };
    const db = { prepare: () => ({ bind: () => ({ first: async () => row }) }) };
    const response = await health({ env: { AUTH_DB: db }, request: new Request('https://fixture.test/api/market-snapshot?health=1') });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.healthy, expected);
    assert.equal(payload.stale, !expected);
  }
});

test('fresh page traffic does not trigger collection and missing background capability is safe', () => {
  let called = false;
  assert.equal(scheduleMarketRefresh({ env: { AUTH_DB: {} }, waitUntil: () => { called = true; } }, Date.now()), false);
  assert.equal(scheduleMarketRefresh({ env: { AUTH_DB: {} } }, Date.now() - 3600_000), false);
  assert.equal(called, false);
});

test('a stale cached first page schedules bounded recovery without blocking its response', async () => {
  const oldCaches = globalThis.caches;
  const oldConsole = console.error;
  const tasks = [];
  const capturedAt = Date.now() - 20 * 60_000;
  const cached = () => new Response(JSON.stringify({ capturedAt, totalAssets: 4986, data: [{ id: '1' }] }), {
    headers: { 'X-KriptoAman-Market-Captured-At': String(capturedAt) },
  });
  globalThis.caches = { default: { match: async () => cached() } };
  console.error = () => {};
  try {
    const context = { env: { AUTH_DB: {} }, request: new Request('https://fixture.test/api/market-snapshot-page?page=0'), waitUntil: task => tasks.push(task) };
    const response = await page(context);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-KriptoAman-Market-Stale'), 'true');
    assert.equal((await response.json()).data[0].id, '1');
    assert.equal(tasks.length, 1);
    await page(context);
    assert.equal(tasks.length, 1, 'immediate repeated traffic must not retry failed collection');
    await Promise.all(tasks);
  } finally {
    globalThis.caches = oldCaches;
    console.error = oldConsole;
  }
});

const preload = `
const originalTimer = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...args) => originalTimer(fn, ms === 25000 ? 0 : ms, ...args);
let network = 99, onchain = 99, blocks = 99, indexed = 99;
globalThis.fetch = async (url, options = {}) => {
  const u = String(url);
  let payload;
  if (u.includes('/api/health')) payload = {ok:true,overall:'ok'};
  else if (u.includes('/api/market-snapshot-page')) payload = {totalAssets:4986,capturedAt:Date.now() - Number(process.env.TEST_MARKET_AGE || 0),source:'fixture'};
  else if (u.includes('/api/kam/network-status')) payload = {live:true,verified:true,chainId:22028,chainIdHex:'0x560c',syncStatus:'synced',blockNumber:++network,probeDurationMs:10};
  else if (u.includes('/api/zvq-token-intelligence')) payload = {status:'live',chainId:22028,provenance:{ownership:'first-party',endpoint:'rpc.kriptoaman.com'},head:{number:++onchain},latencyMs:10};
  else if (u.includes('/api/v2/blocks')) payload = {items:[{height:++indexed}]};
  else if (u.includes('/developer/network.json')) payload = {chainId:22028,chainIdHex:'0x560c',nativeCurrency:{symbol:'ZVQ'}};
  else {const request=JSON.parse(options.body);payload={result:request.method==='eth_chainId'?'0x560c':'0x'+(++blocks).toString(16)};}
  if (process.env.TEST_HTTP_FAILURE && u.includes('/api/health')) return new Response(JSON.stringify({internal:'secret-proof'}), {status:503});
  return new Response(JSON.stringify(payload));
};
`;

for (const [name, env, expected, exit] of [
  ['successful observation', {}, 'STABLE', 0],
  ['stale market assertion', { TEST_MARKET_AGE: '1000000' }, 'FAILED', 1],
  ['HTTP sample failure', { TEST_HTTP_FAILURE: '1' }, 'FAILED', 1],
]) {
  test(name + ' writes auditable evidence and preserves correct exit status', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'market-recovery-'));
    try {
      const loader = join(dir, 'preload.mjs');
      await writeFile(loader, preload);
      const result = spawnSync(process.execPath, ['--import', loader, fileURLToPath(new URL('../scripts/observe-phase16e-production.mjs', import.meta.url))], {
        env: { ...process.env, ...env, PHASE16E_EVIDENCE_DIR: dir }, encoding: 'utf8', timeout: 5000,
      });
      assert.equal(result.status, exit, result.stderr);
      const text = await readFile(join(dir, 'phase16e-production-observation.json'), 'utf8');
      const evidence = JSON.parse(text);
      assert.equal(evidence.result, expected);
      assert.equal(evidence.mutationPolicy.readOnly, true);
      assert.ok(evidence.checkedAt);
      assert.ok(!text.includes('secret-proof'), 'failure evidence must exclude upstream bodies');
      if (env.TEST_MARKET_AGE) assert.ok(evidence.assertions.some(a => a.pass === false && a.message.includes('freshness')));
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
}
