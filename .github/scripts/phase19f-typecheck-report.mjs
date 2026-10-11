import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ERROR_LINE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)$/;

/** Produce an inventory; do not silence or waive any compiler diagnostics. */
export function summarizeTypecheck(log, baselineCount = 699) {
  const errors = [];
  for (const line of log.split(/\r?\n/)) {
    const match = ERROR_LINE.exec(line.trim());
    if (match) {
      errors.push({
        file: match[1],
        line: Number(match[2]),
        column: Number(match[3]),
        code: match[4],
        message: match[5],
      });
    }
  }
  if (log.includes('error TS') && errors.length === 0) {
    throw new Error('TypeScript diagnostics could not be parsed; refusing a misleading report');
  }
  const byCode = {};
  const byFile = {};
  for (const item of errors) {
    byCode[item.code] = (byCode[item.code] || 0) + 1;
    byFile[item.file] = (byFile[item.file] || 0) + 1;
  }
  const rank = (group) => Object.entries(group)
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([key, count]) => ({ key, count }));
  return {
    source: 'tsc -p ./jsconfig.json',
    baselineCount,
    currentCount: errors.length,
    improvement: baselineCount - errors.length,
    passed: errors.length === 0 && !/error TS/.test(log),
    byCode: rank(byCode),
    byFile: rank(byFile),
    firstDiagnostics: errors.slice(0, 20),
    warnings: ['Full typecheck remains the mandatory release gate; lower error count is not release approval.'],
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = process.argv[2];
  const destination = process.argv[3];
  if (!source || !destination) {
    console.error('Usage: node phase19f-typecheck-report.mjs <typecheck.log> <summary.json>');
    process.exit(2);
  }
  const summary = summarizeTypecheck(readFileSync(source, 'utf8'));
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, JSON.stringify(summary, null, 2) + '\n');
  console.log('Typecheck diagnostics:', summary.currentCount);
  console.log('Phase 19 baseline:', summary.baselineCount);
  console.log('Net errors reduced:', summary.improvement);
  console.log('Top TS codes:', JSON.stringify(summary.byCode.slice(0, 8)));
  console.log('Top files:', JSON.stringify(summary.byFile.slice(0, 8)));
  console.log('Release typecheck gate:', summary.passed ? 'PASS' : 'FAIL');
}
