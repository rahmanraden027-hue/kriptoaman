import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QueryClient, MutationObserver } from '@tanstack/react-query';
import { parseAbi, encodeFunctionResult, decodeFunctionResult, encodeFunctionData } from 'viem';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('React Query v5 + synthetic Admin Assets SDK: scoped invalidate, create/update/delete', async () => {
  const calls = [];
  const sdk = {
    create: async (record) => { calls.push(['create', record.label]); return { id: 'synthetic-1', ...record }; },
    update: async (id, patch) => { calls.push(['update', id, patch.label]); return { id, ...patch }; },
    delete: async (id) => { calls.push(['delete', id]); return undefined; },
  };
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  client.setQueryData(['platformCryptoAddresses'], [{ id: 'old' }]);
  client.setQueryData(['platformBankAccounts'], [{ id: 'unrelated' }]);
  const configured = (mutationFn) => new MutationObserver(client, {
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: ['platformCryptoAddresses'] }),
  });
  await configured((record) => sdk.create(record)).mutate({ label: 'synthetic' });
  await configured(({ id, d }) => sdk.update(id, d)).mutate({ id: 'synthetic-1', d: { label: 'synthetic-updated' } });
  await configured((id) => sdk.delete(id)).mutate('synthetic-1');
  assert.deepEqual(calls.map((c) => c[0]), ['create', 'update', 'delete']);
  assert.equal(client.getQueryState(['platformCryptoAddresses']).isInvalidated, true);
  assert.equal(client.getQueryState(['platformBankAccounts']).isInvalidated, false);
  client.clear();
});

test('React Query v5 + synthetic Secure Vault SDK: owner scoping, mutation rejection fails closed', async () => {
  const sdk = {
    records: [],
    async filter({ ownerEmail }) { return this.records.filter((x) => x.ownerEmail === ownerEmail); },
    async create(item) { if (item.ownerEmail !== 'owner@example.invalid') throw new Error('unauthorized'); this.records.push(item); return { id: 'synthetic-only' }; },
  };
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const get = (email, unlocked) => unlocked && email === 'owner@example.invalid'
    ? sdk.filter({ ownerEmail: email }) : [];
  assert.deepEqual(await get('not-owner@example.invalid', true), []);
  const observer = new MutationObserver(client, {
    mutationFn: (record) => sdk.create(record),
    onSuccess: () => client.invalidateQueries({ queryKey: ['secureVault'] }),
  });
  await assert.rejects(observer.mutate({ ownerEmail: 'other@example.invalid', encryptedValue: 'MOCK_NONSECRET' }), /unauthorized/);
  assert.equal(sdk.records.length, 0);
  client.clear();
});

class MockEip1193Provider {
  constructor() { this.calls = []; this.listeners = new Map(); }
  async request({ method }) {
    this.calls.push(method);
    if (method === 'eth_chainId') return '0x560c';
    if (method === 'eth_accounts') return [];
    if (method === 'eth_requestAccounts') throw Object.assign(new Error('User rejected'), { code: 4001 });
    throw new Error('Forbidden mock method: ' + method);
  }
  on(type, cb) { const listeners = this.listeners.get(type) || new Set(); listeners.add(cb); this.listeners.set(type, listeners); }
  removeListener(type, cb) { this.listeners.get(type)?.delete(cb); }
  emit(type, value) { for (const cb of this.listeners.get(type) || []) cb(value); }
}

test('EIP-1193 mock stays read-only; rejection and chain selection verified, no broadcast', async () => {
  const provider = new MockEip1193Provider();
  assert.equal(await provider.request({ method: 'eth_chainId' }), '0x560c');
  assert.deepEqual(await provider.request({ method: 'eth_accounts' }), []);
  await assert.rejects(provider.request({ method: 'eth_requestAccounts' }), (error) => error.code === 4001);
  let chain = '';
  const changed = (next) => { chain = next; };
  provider.on('chainChanged', changed);
  provider.emit('chainChanged', '0x1');
  assert.equal(chain, '0x1');
  provider.removeListener('chainChanged', changed);
  provider.emit('chainChanged', '0x560c');
  assert.equal(chain, '0x1');
  assert.equal(provider.calls.includes('eth_sendTransaction'), false);
  assert.equal(provider.calls.includes('eth_sendRawTransaction'), false);
});

test('EIP-6963 discovery mock prevents duplicate UUID and has no wallet request side effects', () => {
  const events = [
    { info: { uuid: 'mock-wallet-1', name: 'synthetic-wallet' }, provider: new MockEip1193Provider() },
    { info: { uuid: 'mock-wallet-1', name: 'synthetic-wallet-new' }, provider: new MockEip1193Provider() },
  ];
  const announced = new Map();
  for (const detail of events) if (detail?.info?.uuid && detail?.provider) announced.set(detail.info.uuid, detail);
  assert.equal(announced.size, 1);
  assert.equal(announced.get('mock-wallet-1').info.name, 'synthetic-wallet-new');
  assert.deepEqual(announced.get('mock-wallet-1').provider.calls, []);
});

test('viem mock ABI: view-only router quote has bigint outputs without RPC or transaction', () => {
  const abi = parseAbi([
    'function WETH() view returns (address)',
    'function factory() view returns (address)',
    'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)',
  ]);
  const path = ['0x0000000000000000000000000000000000000001', '0x0000000000000000000000000000000000000002'];
  const data = encodeFunctionData({ abi, functionName: 'getAmountsOut', args: [100n, path] });
  assert.ok(data.startsWith('0x'));
  const rawResponse = encodeFunctionResult({ abi, functionName: 'getAmountsOut', result: [100n, 97n] });
  const amounts = decodeFunctionResult({ abi, functionName: 'getAmountsOut', data: rawResponse });
  assert.deepEqual(amounts, [100n, 97n]);
  const slippageBps = 50n;
  const minimum = amounts.at(-1) * (10_000n - slippageBps) / 10_000n;
  assert.equal(minimum, 96n);
  assert.ok(abi.every((item) => item.stateMutability === 'view'));
});

test('Source safety audit keeps SecureVault account gate, swap fail-closed and transaction suppression', () => {
  const vault = read('src/pages/SecureVault.jsx');
  const admin = read('src/pages/AdminPlatformAssets.jsx');
  const swap = read('src/services/zevaryqSwap.js');
  const wallet = read('src/components/web3/Web3Provider.jsx');
  assert.match(vault, /enabled:\s*unlocked\s*&&\s*user\?\.email\s*===\s*OWNER_EMAIL/);
  assert.match(admin, /enabled:\s*user\?\.role\s*===\s*'admin'/);
  assert.match(swap, /if\s*\(!config\.verified\)\s*throw/);
  assert.match(wallet, /READ_ONLY_RELEASE/);
  // The mock exercises no production origin, approval, wallet-connect handshake, or write method.
});

test('Existing XOR + minimum-length vault unlock is unsafe for production use (audit finding, not an endorsement)', () => {
  const vault = read('src/pages/SecureVault.jsx');
  assert.match(vault, /Simple XOR-based encryption/);
  assert.match(vault, /masterPassInput\.length\s*<\s*6/);
  assert.doesNotMatch(vault, /AES-GCM|Argon2|scrypt|PBKDF2/);
});

test('Admin Assets production source keeps role guard, six typed mutation functions and scoped v5 cache refreshes', () => {
  const source = read('src/pages/AdminPlatformAssets.jsx');
  assert.match(source, /if \(!user \|\| user\.role !== 'admin'\)/);
  assert.equal((source.match(/invalidateQueries\(\{ queryKey: \['platformCryptoAddresses'\] \}\)/g) || []).length, 3);
  assert.equal((source.match(/invalidateQueries\(\{ queryKey: \['platformBankAccounts'\] \}\)/g) || []).length, 3);
  assert.doesNotMatch(source, /invalidateQueries\(\['platform(?:CryptoAddresses|BankAccounts)'\]\)/);
  assert.equal((source.match(/mutationFn: \(\/\*\* @type/g) || []).length, 6);
});

test('Swap ABI readonly typing is compiler-only: required view/read contracts and fail-closed verification remain', () => {
  const source = read('src/services/zevaryqSwap.js');
  assert.match(source, /const ROUTER_ABI = \/\*\* @type \{const\} \*\/ \(\[/);
  assert.match(source, /const ERC20_ABI = \/\*\* @type \{const\} \*\/ \(\[/);
  for (const fn of ['WETH', 'factory', 'getAmountsOut', 'balanceOf', 'allowance']) {
    assert.ok(source.includes(`name: '${fn}'`));
  }
  assert.match(source, /if \(!config\.verified\) throw new Error/);
  assert.match(source, /if \(amountIn <= 0n\) throw/);
});

test('Injected provider is type-only with unknown fallback and explicit account/chain response contracts', () => {
  const declarations = read('src/vite-env.d.ts');
  assert.match(declarations, /interface KriptoAmanEip1193Provider/);
  assert.match(declarations, /interface Window\s*\{\s*ethereum\?: KriptoAmanEip1193Provider/);
  assert.match(declarations, /method: string; params\?: readonly unknown\[\] \| Record<string, unknown> \}\): Promise<unknown>/);
  assert.doesNotMatch(declarations, /Promise<any>|\[key: string\]: any/);
});
