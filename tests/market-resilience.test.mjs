import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('market preserves the last known-good snapshot without a hard expiry', async () => {
  const source = await read('src/components/home/useCoinMarkets.js');
  assert.match(source, /const MARKET_CACHE_KEY = 'ka_market_snapshot_v5';/);
  assert.match(source, /localStorage\.getItem\(MARKET_CACHE_KEY\)/);
  assert.match(source, /useState\(readInitialSnapshot\)/);
  assert.match(source, /useState\(initial\?\.normalized \|\| \[\]\)/);
  assert.doesNotMatch(source, /MARKET_CACHE_MAX_AGE/);
  assert.match(source, /compactSnapshot/);
  assert.match(source, /isStale/);
  assert.match(source, /cacheAgeMs/);
});

test('market providers use bounded requests and automatic recovery events', async () => {
  const source = await read('src/components/home/useCoinMarkets.js');
  assert.match(source, /AbortController/);
  assert.match(source, /REQUEST_TIMEOUT/);
  assert.match(source, /addEventListener\('online'/);
  assert.match(source, /visibilitychange/);
  assert.match(source, /\/api\/market-snapshot-page\?page=/);
  for (const host of ['api.coinlore.net','api.coingecko.com','min-api.cryptocompare.com']) {
    assert.ok(!source.toLowerCase().includes(host), `browser market path must not contact ${host}`);
  }
});

test('service worker cannot become a stale market or internal API layer', async () => {
  const source = await read('public/sw.js');
  assert.match(source, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(source, /APP_METADATA_PATHS\.has\(url\.pathname\)/);
  assert.match(source, /fetchWithDeadline/);
  assert.ok(!source.includes('DATA_CACHE'));
  for (const domain of [
    'api.coinlore.net',
    'api.coingecko.com',
    'min-api.cryptocompare.com',
    'api.exchangerate-api.com',
  ]) {
    assert.ok(!source.includes(domain), `service worker must not cache ${domain}`);
  }
});

test('live prices and market UI expose persistent fallback state', async () => {
  const [live, market] = await Promise.all([
    read('src/components/market/useLivePrices.jsx'),
    read('src/pages/Market.jsx'),
  ]);
  assert.match(live, /ka_live_prices_v2/);
  assert.match(live, /const loadCache=/);
  assert.match(live, /feedSource/);
  assert.match(live, /lastLiveUpdate/);
  assert.match(market, /Showing the last successfully saved snapshot/);
  assert.match(market, /Menampilkan snapshot terakhir/);
  assert.match(market, /role="status"/);
});

test('server snapshot survives total upstream provider failure', async () => {
  const [endpoint, pageEndpoint, client, migration] = await Promise.all([
    read('functions/api/market-snapshot.js'),
    read('functions/api/market-snapshot-page.js'),
    read('src/components/home/useCoinMarkets.js'),
    read('migrations/0003_market_snapshot.sql'),
  ]);
  assert.match(endpoint, /CREATE TABLE IF NOT EXISTS market_snapshots/);
  assert.match(endpoint, /MIN_ACCEPTED_ASSETS = 4500/);
  assert.match(endpoint, /context\.waitUntil/);
  assert.match(endpoint, /env\.AUTH_DB/);
  assert.match(endpoint, /url\.searchParams\.get\('refresh'\) === '1'/);
  assert.match(endpoint, /if \(forceRefresh && meta\.refreshDue\)/);
  assert.match(endpoint, /refreshSnapshotSingleFlight\(env\.AUTH_DB, env\)/);
  assert.match(endpoint, /refreshPerformed/);
  assert.match(pageEndpoint, /FROM market_snapshots WHERE id = \?/);
  assert.match(client, /const fetchServerPage = async \(page\)/);
  assert.match(client, /const firstPayload = await fetchServerPage\(0\)/);
  assert.match(client, /void hydrateServerPages\(firstPayload, generation\)/);
  assert.match(migration, /CHECK \(asset_count >= 2001\)/);
});

test('market disaster recovery monitoring and UI fallbacks are release-gated', async () => {
  const [workflow, health, market, install] = await Promise.all([
    read('.github/workflows/market-health.yml'),
    read('scripts/check-market-health.mjs'),
    read('src/pages/Market.jsx'),
    read('src/components/pwa/PWAInstallPrompt.jsx'),
  ]);
  const warmWorkflow = await read('.github/workflows/market-snapshot-warm.yml');
  assert.match(workflow, /cron: '\*\/15 \* \* \* \*'/);
  assert.match(health, /MIN_ASSETS = 4500/);
  assert.match(health, /MAX_AGE_MS/);
  assert.match(warmWorkflow, /health=1&refresh=1/);
  assert.match(warmWorkflow, /payload\.ageMs/);
  assert.match(warmWorkflow, /payload\.assetCount\) < 4500/);
  assert.doesNotMatch(market, /fallbackSparkline/);
  assert.match(market, /chartUnavailable/);
  assert.match(market, /max-w-7xl/);
  assert.match(market, /xl:grid-cols-2/);
  assert.match(install, /bottom-\[calc\(6\.75rem\+env\(safe-area-inset-bottom,0px\)\)\]/);
  assert.match(install, /right-2/);
  assert.match(install, /scrollActive/);
  assert.match(install, /pointer-events-none translate-x-2 opacity-0/);
  assert.doesNotMatch(install, /left-1\/2[^\n]*-translate-x-1\/2/);
});
