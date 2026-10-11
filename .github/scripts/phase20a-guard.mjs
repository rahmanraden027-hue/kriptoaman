import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE_MAIN = '8479b55f0bf598b22ed0333f7f3a8eff02e0adaa';
const ALLOWED = new Set([
  '.github/scripts/phase20a-guard.mjs',
  '.github/scripts/phase20a-browser-qa.mjs',
  '.github/workflows/phase20a-identity-visual-qa.yml',
  'docs/PHASE20A_IDENTITY_AND_VISUAL_REPORT.md',
  'index.html',
  'src/pages/HomeV10.jsx',
  'src/components/home-v10/CommandCenterHero.jsx',
  'src/components/home-v10/EcosystemRail.jsx',
  'src/components/home-v10/DataProvenanceBar.jsx',
  'src/index.css',
  'src/lib/freshnessDisplay.js',
  'tests/phase20-identity-visual.test.mjs',
  'tests/dual-production-visual-architecture.test.mjs',
  'tests/home-live-intelligence-command-center-v1.test.mjs',
  'tests/phase10k-home-v10-production-lock.test.mjs',
  'tests/phase15b-command-center-data-contract.test.mjs',
  'tests/phase16c-final-command-center.test.mjs',
  'tests/phase9b-kriptoaman-master-brand-freeze.test.mjs',
  'tests/production-visual-master-v1.test.mjs'
]);
export function validatePhase20Scope(paths) {
  if (!Array.isArray(paths) || paths.length === 0) return { pass: false, denied: ['empty-diff'] };
  const denied = paths.filter(p=>!ALLOWED.has(p));
  return { pass: denied.length===0, denied };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file=process.argv[2];
  if (!file) process.exit(2);
  const changed=readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean);
  const output = { base: BASE_MAIN, changed, ...validatePhase20Scope(changed) };
  console.log(JSON.stringify(output,null,2));
  if (!output.pass) process.exit(1);
}
