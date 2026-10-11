import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatFreshnessAge } from '../src/lib/freshnessDisplay.js';
const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Phase 20 identity: retained official brand assets and no public NEXUS label', () => {
  const home = source('src/pages/HomeV10.jsx');
  const hero = source('src/components/home-v10/CommandCenterHero.jsx');
  const ecosystem = source('src/components/home-v10/EcosystemRail.jsx');
  assert.match(home, /data-phase20-brand-identity="kriptoaman-zevaryq-v1"/);
  assert.match(home, /kriptoaman-mark-premium\.webp/);
  assert.match(hero, /data-visual-master-globe="signature-v1"/);
  assert.match(hero, /src="\/brand\/zevaryq-mark\.svg"/);
  assert.match(hero, />ZEVARYQ<\/b>/);
  assert.doesNotMatch([home, hero, ecosystem].join('\n'), /NEXUS/i);
});
test('Phase 20 ecosystem keeps live-route labels truthful and prior project discovery accessible', () => {
  const ecosystem = source('src/components/home-v10/EcosystemRail.jsx');
  for (const name of ['ZEVARYQ Network', 'ZEVARYQ Explorer', 'ZEVARYQ Wallet', 'KriptoAman Intelligence', 'KriptoAman Research', 'QoryVEx', 'ORIVEX']) {
    assert.ok(ecosystem.includes(name), name);
  }
  assert.match(ecosystem, /data-product-status="external-route"/);
  assert.match(ecosystem, /data-product-status="route-available"/);
  assert.doesNotMatch(ecosystem, /data-product-status="live-route"/);
  assert.match(ecosystem, /ORIVEX · Roadmap/);
});
test('Phase 20 official design tokens are canonical navy, electric blue and gold', () => {
  const css = source('src/index.css');
  const html = source('index.html');
  assert.match(css, /--ka-bg: #050B16;/);
  assert.match(css, /--ka-gold: #D7AF63;/);
  assert.match(css, /--ka-emerald: #2D8CFF;/);
  assert.match(html, /Global Crypto Intelligence \| ZEVARYQ Network/);
  assert.match(html, /name="theme-color" content="#050B16"/);
});
test('Phase 20 provenance never represents missing timestamps as newly refreshed data', () => {
  const now = '2026-10-11T12:00:00.000Z';
  assert.equal(formatFreshnessAge(null, now), null);
  assert.equal(formatFreshnessAge('', now), null);
  assert.equal(formatFreshnessAge(0, null), null);
  assert.equal(formatFreshnessAge(0, ''), null);
  assert.equal(formatFreshnessAge(0, 'not-a-date'), null);
  assert.equal(formatFreshnessAge(-1, now), null);
  assert.equal(formatFreshnessAge(0, now), '<1m');
  assert.equal(formatFreshnessAge(120_000, now), '2m');
  assert.equal(formatFreshnessAge(7_200_000, now), '2h');
});
test('Phase 20 uses existing data surfaces; no static price, fabricated RPC or signing change', () => {
  const home = source('src/pages/HomeV10.jsx');
  const hero = source('src/components/home-v10/CommandCenterHero.jsx');
  assert.match(home, /useMarketSurface\(\)/);
  assert.match(home, /useZevaryqSurface\(\)/);
  assert.match(hero, /Number\.isSafeInteger\(block\)/);
  assert.doesNotMatch(hero, /eth_sendTransaction|wallet_switchEthereumChain/);
});

test('Phase 20 unavailable network probes never display a verification age or timestamp', () => {
  const component = source('src/components/home-v10/DataProvenanceBar.jsx');
  assert.match(component, /state !== DATA_STATE\.UNAVAILABLE/);
  assert.match(component, /state !== DATA_STATE\.CHECKING/);
  assert.match(component, /hasVerifiedSource \? timestamp : null/);
  assert.match(component, /data-data-timestamp=\{observedAt \|\| ''\}/);
  assert.match(component, /formatTimestamp\(observedAt\)/);
});
