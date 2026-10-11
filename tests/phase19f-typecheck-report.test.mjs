import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTypecheck } from '../.github/scripts/phase19f-typecheck-report.mjs';

test('Phase19F typecheck inventory groups compiler errors without suppressing them', () => {
  const log = [
    'src/pages/Market.jsx(5,3): error TS2322: Example props error',
    'src/pages/Market.jsx(7,9): error TS2339: Example missing field',
    'src/components/ui/card.jsx(1,1): error TS2322: Another error',
  ].join('\n');
  const report = summarizeTypecheck(log, 699);
  assert.equal(report.currentCount, 3);
  assert.equal(report.improvement, 696);
  assert.equal(report.passed, false);
  assert.deepEqual(report.byCode, [
    { key: 'TS2322', count: 2 },
    { key: 'TS2339', count: 1 },
  ]);
  assert.equal(report.byFile[0].key, 'src/pages/Market.jsx');
  assert.equal(report.byFile[0].count, 2);
});

test('Phase19F typecheck inventory rejects unparseable diagnostic formats', () => {
  assert.throws(() => summarizeTypecheck('error TS9999 occurred'), /could not be parsed/);
});

test('Phase19F typecheck inventory marks clean compiler logs as PASS', () => {
  const report = summarizeTypecheck('TypeScript finished successfully', 699);
  assert.equal(report.currentCount, 0);
  assert.equal(report.passed, true);
});
