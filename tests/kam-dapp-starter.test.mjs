import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KAM_NETWORK,
  ZEVARYQ_NETWORK,
  switchToZEVARYQ,
  switchToKAM,
  explorerAddressUrl,
  explorerTxUrl,
} from '../examples/kam-dapp-starter/kam-network.js';

test('legacy dApp starter exports canonical ZEVARYQ public network parameters', () => {
  assert.equal(KAM_NETWORK.name, 'ZEVARYQ Mainnet');
  assert.equal(KAM_NETWORK, ZEVARYQ_NETWORK);
  assert.equal(KAM_NETWORK.chainId, 22028);
  assert.equal(KAM_NETWORK.chainIdHex, '0x560c');
  assert.equal(KAM_NETWORK.nativeCurrency.symbol, 'ZVQ');
  assert.equal(KAM_NETWORK.nativeCurrency.name, 'ZEVARYQ');
  assert.equal(switchToKAM, switchToZEVARYQ);
  assert.equal(KAM_NETWORK.nativeCurrency.decimals, 18);
  assert.equal(new URL(KAM_NETWORK.rpcUrl).hostname, 'rpc.kriptoaman.com');
  assert.equal(new URL(KAM_NETWORK.explorerUrl).hostname, 'explorer.kriptoaman.com');
});

test('deprecated KAM switch alias adds only the canonical ZEVARYQ network when missing', async () => {
  const requests = [];
  const provider = {
    request: async (payload) => {
      requests.push(payload);
      if (payload.method === 'wallet_switchEthereumChain') {
        const error = new Error('Unknown chain');
        error.code = 4902;
        throw error;
      }
      return null;
    },
  };
  await switchToKAM(provider);
  assert.deepEqual(requests.map((request) => request.method), [
    'wallet_switchEthereumChain',
    'wallet_addEthereumChain',
  ]);
  assert.equal(requests[0].params[0].chainId, '0x560c');
  assert.equal(requests[1].params[0].chainName, 'ZEVARYQ Mainnet');
  assert.equal(requests[1].params[0].nativeCurrency.symbol, 'ZVQ');
  assert.equal(requests[1].params[0].nativeCurrency.name, 'ZEVARYQ');
  assert.deepEqual(requests[1].params[0].rpcUrls, ['https://rpc.kriptoaman.com']);
});

test('KAM dApp starter validates Explorer transaction and address identifiers', () => {
  const tx = `0x${'a'.repeat(64)}`;
  const address = `0x${'b'.repeat(40)}`;
  assert.equal(new URL(explorerTxUrl(tx)).pathname, `/tx/${tx}`);
  assert.equal(new URL(explorerAddressUrl(address)).pathname, `/address/${address}`);
  assert.throws(() => explorerTxUrl('0x1234'), /Invalid transaction hash/);
  assert.throws(() => explorerAddressUrl('0x1234'), /Invalid address/);
});
