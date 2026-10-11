import test from 'node:test';
import assert from 'node:assert/strict';
import { portfolioPnlPercentage } from '../src/lib/portfolioDisplay.js';

test('portfolio display percent is numeric and formats a profit consistently', () => {
  const value = portfolioPnlPercentage(25, 100);
  assert.equal(value, 25);
  assert.equal(value.toFixed(2), '25.00');
});
test('portfolio display percent handles loss, empty and invalid totals', () => {
  assert.equal(portfolioPnlPercentage(-5, 100), -5);
  assert.equal(portfolioPnlPercentage(20, 0), 0);
  assert.equal(portfolioPnlPercentage(20, NaN), 0);
  assert.equal(portfolioPnlPercentage('bad', 100), 0);
});
