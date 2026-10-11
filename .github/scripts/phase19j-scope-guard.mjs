import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PHASE19J_BASE = '5144e607ae8a1654314d81b0224cf0137d17950a';
const ALLOWLIST = new Set([
  'tests/phase19j-secure-contract-mocks.test.mjs',
  '.github/workflows/phase19j-contract-security-qa.yml',
  '.github/scripts/phase19j-scope-guard.mjs',
  'src/pages/AdminPlatformAssets.jsx',
  'src/services/zevaryqSwap.js',
  'src/vite-env.d.ts',
  'docs/PHASE19J_SECURITY_REPORT.md',
]);

export function guardPaths(paths) {
  if (!Array.isArray(paths) || paths.length === 0) return { pass: false, denied: ['missing-diff'] };
  const denied = paths.filter((path) => !ALLOWLIST.has(path));
  return { pass: denied.length === 0, denied };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) process.exit(2);
  const paths = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  const report = guardPaths(paths);
  console.log(JSON.stringify({ base: PHASE19J_BASE, changed: paths, ...report }, null, 2));
  if (!report.pass) process.exit(1);
}
