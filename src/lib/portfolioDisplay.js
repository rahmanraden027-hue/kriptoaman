/**
 * Return a finite numeric P/L percentage for display.
 * Keep formatting in the component so the same number is used for sign and toFixed.
 */
export function portfolioPnlPercentage(totalPL, totalPortfolioValue) {
  const pnl = Number(totalPL);
  const portfolio = Number(totalPortfolioValue);
  if (!Number.isFinite(pnl) || !Number.isFinite(portfolio) || portfolio <= 0) return 0;
  return (pnl / portfolio) * 100;
}
