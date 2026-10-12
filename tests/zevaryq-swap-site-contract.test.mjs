import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('ZEVARYQ Swap has an isolated public route, separate from the wallet', async () => {
  const [app, page] = await Promise.all([
    read('src/FullAppShell.jsx'),
    read('src/pages/ZevaryqSwapSite.jsx'),
  ]);
  assert.match(app, /path="\/zevaryq-swap"/);
  assert.match(app, /<Web3Provider><ZevaryqSwapSite/);
  assert.match(app, /path="\/wallet-app"/);
  assert.match(page, /data-swap-surface="zevaryq-hybrid-staging"/);
  assert.match(page, /No synthetic token prices/);
});

test('live DEX evidence requires Chain 22028 and actual contract/pool calls', async () => {
  const evidence = await read('src/services/zevaryqDexObservatory.js');
  for (const marker of [
    'client.getChainId()', 'client.getBlock(', 'client.getBytecode(',
    "functionName: 'factory'", "functionName: 'WETH'",
    "functionName: 'allPairsLength'", "functionName: 'getReserves'",
    'ageSeconds <= 120', 'ROUTER_BINDING_MISMATCH', 'CONTRACT_CODE_MISSING',
  ]) assert.ok(evidence.includes(marker), 'Missing evidence check: ' + marker);
  assert.doesNotMatch(evidence, /eth_sendTransaction|eth_sendRawTransaction|walletClient|private.?key|Math\.random/i);
});

test('swap site fails closed when there is no verified live pool or token registry', async () => {
  const [page, service] = await Promise.all([
    read('src/pages/ZevaryqSwapSite.jsx'),
    read('src/services/zevaryqSwap.js'),
  ]);
  assert.match(page, /data\?\.pairs\?\.some\(\(pair\) => \{/);
  assert.match(page, /poolTokens\.includes\(ZEVARYQ_DEX_RECORDED\.wzvq\.toLowerCase\(\)\)/);
  assert.match(page, /registry\.tokens\.some/);
  assert.match(page, /registry\.configured/);
  assert.match(page, /data\?\.status === 'ONCHAIN_OBSERVED'/);
  assert.match(page, /Routes unavailable — not simulated/);
  assert.match(page, /\{canReadQuote && <ZevaryqSwap/);
  assert.match(service, /const TRANSACTIONS_ENABLED = import\.meta\.env\.VITE_ZEVARYQ_TRANSACTIONS_ENABLED === 'true'/);
  assert.match(service, /if \(!TRANSACTIONS_ENABLED\) throw new Error/);
  assert.match(service, /waitForTransactionReceipt/);
});
