import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173';
const out = 'phase20a-evidence';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
let externalRequestsBlocked = 0;
let mockedApiRequests = 0;
try {
  for (const spec of [
    { name: 'android-393x852', width: 393, height: 852, isMobile: true },
    { name: 'desktop-1440x900', width: 1440, height: 900, isMobile: false },
  ]) {
    const context = await browser.newContext({ viewport: { width: spec.width, height: spec.height }, isMobile: spec.isMobile, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await context.route('**/*', (route) => {
      const req = new URL(route.request().url());
      if (req.origin !== base) {
        externalRequestsBlocked++;
        return route.abort('blockedbyclient');
      }
      if (req.pathname.startsWith('/api/')) {
        mockedApiRequests++;
        return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'offline-isolated-fixture' }) });
      }
      return route.continue();
    });
    const page = await context.newPage();
    const response = await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    assert.equal(response?.status(), 200, 'Local preview should respond');
    await page.locator('[data-phase20-brand-identity="kriptoaman-zevaryq-v1"]').waitFor({ timeout: 20000 });
    const hero = page.locator('[data-visual-master-globe="signature-v1"]');
    assert.equal(await hero.count(), 1, 'Existing globe must survive');
    assert.equal(await hero.locator('img[src="/brand/zevaryq-mark.svg"]').count(), 1, 'Official ZEVARYQ mark in globe');
    assert.equal(await page.locator('[data-ecosystem-product="KriptoAman Intelligence"]').count(), 1);
    assert.equal(await page.locator('[data-ecosystem-product="ZEVARYQ Explorer"]').count(), 1);
    assert.equal(await page.getByRole('link', { name: /Jelajahi Market/i }).count(), 1);
    // This screenshot shows an outage, not fake real-time values. All API calls are intercepted.
    const visibleText = await page.locator('body').innerText();
    assert.equal(/\bNEXUS\b/i.test(visibleText), false, 'Retired word must not be visible');
    const explicitAges = await page.locator('[data-trust-signal] [data-data-age-ms]').count();
    assert.equal(explicitAges, 0);
    const screenshot = out + '/phase20a-' + spec.name + '.png';
    await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
    const dims = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    results.push({ name: spec.name, pass: true, screenshot, viewport: [spec.width, spec.height], horizontalOverflowPx: Math.max(0, dims.scrollWidth - dims.innerWidth) });
    await context.close();
  }
  const summary = { pass: results.every(x=>x.pass), fixtureOnly: true, productionAccess: false, mockApiResponses: mockedApiRequests, blockedExternalRequests: externalRequestsBlocked, results };
  writeFileSync(out + '/browser-results.json', JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
