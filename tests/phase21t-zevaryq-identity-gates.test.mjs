import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ZEVARYQ_NETWORK,
  KAM_NETWORK,
  switchToKAM,
  switchToZEVARYQ,
} from '../examples/kam-dapp-starter/kam-network.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Phase 21T canonical EVM wallet onboarding never advertises the retired KAM asset', () => {
  const live = JSON.parse(read('public/kam-mainnet.json'));
  assert.equal(ZEVARYQ_NETWORK.name, 'ZEVARYQ Mainnet');
  assert.equal(ZEVARYQ_NETWORK.chainId, 22028);
  assert.equal(ZEVARYQ_NETWORK.chainIdHex, '0x560c');
  assert.deepEqual(ZEVARYQ_NETWORK.nativeCurrency, { name: 'ZEVARYQ', symbol: 'ZVQ', decimals: 18 });
  assert.equal(ZEVARYQ_NETWORK.nativeCurrency.symbol, live.nativeCurrency.symbol);
  assert.equal(KAM_NETWORK, ZEVARYQ_NETWORK); // Old import names remain compatibility aliases.
  assert.equal(switchToKAM, switchToZEVARYQ);
  assert.equal(live.commercialLaunchEnabled, false);
});

test('Phase 21T Explorer metadata never classifies live ZVQ Factory as a WKAM token', () => {
  const workflow = read('.github/workflows/kam-explorer-v2-deploy.yml');
  assert.match(workflow, /ZVQ_FACTORY='0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7'/);
  assert.match(workflow, /\/address\/\$ZVQ_FACTORY/);
  assert.match(workflow, /zvq_factory_address_detail_http/);
  assert.doesNotMatch(workflow, /SECONDARY_WKAM/);
  assert.doesNotMatch(workflow, /\/token\/\$ZVQ_FACTORY/);
});

test('Phase 21T Wallet must distinguish RPC checks from audited/source-verified contracts', () => {
  const wallet = read('src/components/zevaryq-wallet/ZevaryqSwap.jsx');
  assert.match(wallet, /RPC CHECKS PASSED/);
  assert.match(wallet, /RPC METADATA CHECKED/);
  assert.match(wallet, /Blockscout source verification, independent audit and live liquidity are separate release gates/);
  assert.doesNotMatch(wallet, /CONTRACTS VERIFIED|VERIFIED ON-CHAIN/);
});

test('Phase 21T preserves historical KAM submission and does not rewrite chain state', () => {
  const historical = JSON.parse(read('chain/kam-mainnet/registry/submissions/ethereum-lists/eip155-22028.json'));
  const canonical = JSON.parse(read('chain/kam-mainnet/registry/chainlist-22028.draft.json'));
  const freeze = JSON.parse(read('release/phase13-production-stability-lock.json'));
  assert.equal(historical.nativeCurrency.symbol, 'KAM'); // Intentionally preserved as historical evidence.
  assert.equal(canonical.nativeCurrency.symbol, 'ZVQ');
  assert.equal(historical.chainId, canonical.chainId);
  assert.equal(freeze.protectedInvariants.chainId, 22028);
  assert.equal(freeze.protectedInvariants.genesisUnchanged, true);
  assert.equal(freeze.protectedInvariants.commercialLaunchEnabled, false);
});
