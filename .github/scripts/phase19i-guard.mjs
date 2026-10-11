import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

/** Approved paths for the Phase 19I isolated, read-only/type-contract scope. */
export const ALLOWED_PATHS = Object.freeze([
  '.github/scripts/phase19i-guard.mjs',
  '.github/workflows/phase19i-contract-security-qa.yml',
  'docs/PHASE19I_CONTRACT_SECURITY_AUDIT.md',
  'src/hooks/useZevaryqSurface.js',
  'src/components/home-v10/DataProvenanceBar.jsx',
  'src/components/autotrading/BacktestDateRangePicker.jsx',
  'src/pages/KAMDEX.jsx',
  'tests/phase19i-guard.test.mjs',
]);

/** Fail closed: explicitly deny any file outside the reviewed allowlist. */
export function verifyChangedPaths(paths) {
  if (!Array.isArray(paths) || paths.length === 0) {
    return { passed: false, denied: ['<empty git diff>'] };
  }
  const allowed = new Set(ALLOWED_PATHS);
  const denied = paths.filter((path) => !allowed.has(path));
  return { passed: denied.length === 0, denied };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('Path list required'); process.exit(2); }
  const changed = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean);
  const result = verifyChangedPaths(changed);
  console.log(JSON.stringify({ ...result, changed }, null, 2));
  if (!result.passed) process.exit(1);
}
