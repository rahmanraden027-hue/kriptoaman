import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyChangedPaths } from '../.github/scripts/phase19i-guard.mjs';

test('Phase19I allowlist permits reviewed type-only and QA files', () => {
  const result = verifyChangedPaths(['src/hooks/useZevaryqSurface.js', 'tests/phase19i-guard.test.mjs']);
  assert.equal(result.passed, true);
  assert.deepEqual(result.denied, []);
});
test('Phase19I forbids swap, signing, vault, admin, and production workflow paths', () => {
  const blocked = [
    'src/services/zevaryqSwap.js',
    'src/pages/AdminPlatformAssets.jsx',
    'src/pages/KAMTransactionLab.jsx',
    'src/pages/SecureVault.jsx',
    '.github/workflows/deploy-production.yml',
    'functions/market-hot.js',
  ];
  assert.deepEqual(verifyChangedPaths(blocked), { passed: false, denied: blocked });
});
test('Phase19I denies an empty or unexpected diff', () => {
  assert.equal(verifyChangedPaths([]).passed, false);
  assert.deepEqual(verifyChangedPaths(['src/pages/Login.jsx']).denied, ['src/pages/Login.jsx']);
});
