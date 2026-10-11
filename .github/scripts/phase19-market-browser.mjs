import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PHASE19_PLAYWRIGHT_MODULE || 'playwright');
const output = 'phase19-browser-evidence';
const html = 'phase19-qa.html';
const entry = 'src/phase19-qa.jsx';
const rows = Array.from({ length: 600 }, (_, index) => ({
  id: index === 0 ? 'bitcoin' : `fixture-${index}`,
  symbol: index === 0 ? 'btc' : `f${index}`,
  name: index === 0 ? 'Bitcoin' : `Fixture ${index}`,
  current_price: index === 0 ? 60000 : index + 1,
  price_change_percentage_24h: index % 2 ? -1 : 1,
  market_cap_rank: index + 1,
}));
const results = [];
let server;
let browser;
await fs.mkdir(output, { recursive: true });
// Generated only in the QA checkout; never part of the production build.
try {
  await fs.writeFile(html, '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/src/phase19-qa.jsx"></script>');
  await fs.writeFile(entry, `import React from 'react';
import {createRoot} from 'react-dom/client';
import {LanguageProvider} from './lib/LanguageContext';
import Market from './pages/Market';
import './index.css';
createRoot(document.getElementById('root')).render(<LanguageProvider><Market/></LanguageProvider>);`);
  server = await createServer({ server: { host: '127.0.0.1', port: 5191, strictPort: true } });
  await server.listen();
  browser = await chromium.launch({ headless: true });
  for (const viewport of [{ width: 393, height: 852 }, { width: 1440, height: 900 }]) {
    for (const scenario of ['cached-outage', 'cold-race', 'empty-outage']) {
      const context = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, reducedMotion: 'reduce', locale: 'id-ID' });
      const page = await context.newPage();
      const errors = [];
      const requests = [];
      page.on('pageerror', error => errors.push(error.message));
      const timestamp = Date.now();
      await page.addInitScript(({ scenario, timestamp, rows }) => {
        localStorage.setItem('ka_language', 'id');
        if (scenario === 'cached-outage') localStorage.setItem('ka_market_snapshot_v5', JSON.stringify({ savedAt: timestamp - 7200000, data: rows.slice(0, 120), totalAssets: 600 }));
        // Cache-disabled and malformed storage behavior also has executable hook tests.
      }, { scenario, timestamp, rows });
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'http://127.0.0.1:5191') return route.abort();
        if (!url.pathname.startsWith('/api/')) return route.continue();
        assert.equal(route.request().method(), 'GET', 'QA must make only read requests');
        requests.push({ path: url.pathname + url.search, startedMs: Date.now() - timestamp });
        const send = payload => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
        if (scenario !== 'cold-race' || url.pathname === '/api/display-usd-idr') {
          await new Promise(resolve => setTimeout(resolve, 1500));
          return route.fulfill({ status: 503, contentType: 'application/json', body: '{"status":"unavailable"}' });
        }
        if (url.pathname === '/api/market-feed-hot') return send({ status: 'live', generatedAt: timestamp, assets: [{ symbol: 'BTC', price: 70000, observedAt: timestamp, change24h: 2 }] });
        if (url.pathname === '/api/market-hot') {
          await new Promise(resolve => setTimeout(resolve, 1500));
          return send({ capturedAt: timestamp - 7200000, stale: true, data: [{ symbol: 'BTC', price: 50000 }] });
        }
        if (url.pathname === '/api/market-snapshot-page') {
          const pageIndex = Number(url.searchParams.get('page'));
          await new Promise(resolve => setTimeout(resolve, pageIndex ? 1000 : 250));
          return send({ capturedAt: timestamp - 60000, totalAssets: 600, totalPages: 2, data: rows.slice(pageIndex * 500, (pageIndex + 1) * 500) });
        }
        return route.fulfill({ status: 503, body: '{}' });
      });
      const started = Date.now();
      try {
        await page.goto('http://127.0.0.1:5191/' + html);
        const surface = page.locator('[data-market-snapshot-state]');
        await surface.waitFor();
        if (scenario === 'cached-outage') {
          await page.waitForFunction(() => document.querySelector('[data-market-snapshot-state]')?.dataset.marketSnapshotState === 'DELAYED');
          await page.getByText('BTC', { exact: true }).first().waitFor();
        } else if (scenario === 'cold-race') {
          await page.waitForFunction(() => document.querySelector('[data-market-hot-feed-state]')?.dataset.marketHotFeedState === 'LIVE');
          await page.getByText('BTC', { exact: true }).first().waitFor();
        } else {
          await page.waitForFunction(() => document.querySelector('[data-market-snapshot-state]')?.dataset.marketSnapshotState === 'UNAVAILABLE');
          assert.ok(await page.getByText('Sumber belum tersedia', { exact: true }).count(), 'empty outage must not claim a saved snapshot');
        }
        const usableMs = Date.now() - started;
        assert.equal(await page.getByText(/^Rp 0(?:[.,\s]|$)/).count(), 0, 'missing FX must not show zero price');
        if (scenario === 'cached-outage') {
          await page.waitForTimeout(1800);
          assert.equal(await surface.getAttribute('data-market-snapshot-state'), 'DELAYED', 'failed refresh must retain stale cache');
        }
        await page.getByRole('button', { name: /IDR/ }).click();
        if (scenario === 'cold-race') {
          await page.waitForTimeout(1800); // Ensure old delayed snapshot already arrived.
          assert.ok(await page.getByText('$70,000', { exact: true }).count(), 'old snapshot must not overwrite collector');
          await page.getByRole('button', { name: /Muat 100 aset berikutnya/ }).click();
        }
        if (scenario !== 'empty-outage') {
          await page.getByPlaceholder(/Cari aset/).fill('Bitcoin');
          assert.equal(await surface.locator('.group.ka-surface').count(), 1, 'search must retain exactly one asset row');
          await page.getByPlaceholder(/Cari aset/).fill('');
        }
        const layout = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, background: getComputedStyle(document.querySelector('[data-market-snapshot-state]')).backgroundColor }));
        assert.equal(layout.width, viewport.width, 'test must use configured mobile viewport');
        assert.ok(layout.scrollWidth <= layout.width + 1, 'horizontal overflow');
        assert.equal(layout.background, 'rgb(5, 11, 22)');
        assert.deepEqual(errors, [], 'runtime errors');
        assert.ok(!requests.some(request => request.path.includes('network-health')), 'Market should not wait on network-health');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.screenshot({ path: `${output}/${scenario}-${viewport.width}.png`, fullPage: true });
        results.push({ viewport, scenario, status: 'PASS', usableMs, layout, requests, errors, measurement: 'isolated Market component / simulated API, not production latency' });
      } catch (error) {
        await page.screenshot({ path: `${output}/FAIL-${scenario}-${viewport.width}.png`, fullPage: true }).catch(() => {});
        results.push({ viewport, scenario, status: 'FAIL', error: error.message, requests, errors });
      } finally { await context.close(); }
    }
  }
} finally {
  await browser?.close();
  await server?.close();
  await fs.rm(html, { force: true });
  await fs.rm(entry, { force: true });
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ timestampUTC: new Date().toISOString(), productionAccess: false, results }, null, 2));
}
assert.equal(results.length, 6);
assert.ok(results.every(result => result.status === 'PASS'), 'Market viewport/scenario QA failed; inspect evidence');
