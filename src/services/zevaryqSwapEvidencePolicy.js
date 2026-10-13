// Deterministic evidence guards, deliberately independent of wallet signing.
const MAX_BLOCK_AGE_MS = 120_000;
const MAX_FUTURE_SKEW_MS = 30_000;

export function assessZvqBlockTime(timestampSeconds, observedAtMillis) {
  const blockMillis = Number(timestampSeconds) * 1000;
  const now = Number(observedAtMillis);
  if (!Number.isFinite(blockMillis) || blockMillis <= 0 || !Number.isFinite(now) || now <= 0) {
    return { ageSeconds: null, fresh: false, status: 'INVALID_BLOCK_TIMESTAMP' };
  }
  const ageMillis = now - blockMillis;
  const ageSeconds = Math.floor(ageMillis / 1000);
  if (ageMillis < -MAX_FUTURE_SKEW_MS) {
    return { ageSeconds, fresh: false, status: 'FUTURE_BLOCK_TIMESTAMP' };
  }
  if (ageMillis > MAX_BLOCK_AGE_MS) {
    return { ageSeconds, fresh: false, status: 'STALE_BLOCK' };
  }
  return { ageSeconds, fresh: true, status: 'ONCHAIN_OBSERVED' };
}

const normalized = (address) => typeof address === 'string' ? address.toLowerCase() : '';

/**
 * UI/read-only quote preview eligibility. Neither this check nor receipt of
 * a router quote approves contract provenance, liquidity, or token custody.
 * Execution is separately forbidden unless its service-level release gate passes.
 */
export function canPreviewRecordedZvqSwap({ phase, evidence, registry, recorded }) {
  if (phase !== 'success' || Number(evidence?.chainId) !== 22028 || evidence?.fresh !== true ||
    evidence?.status !== 'ONCHAIN_OBSERVED' || !evidence?.bindingsMatch) return false;
  if (!registry?.configured || !Array.isArray(registry.tokens)) return false;
  const wrapped = normalized(recorded?.wzvq);
  if (!wrapped ||
    normalized(registry.wzvq) !== wrapped ||
    normalized(registry.router) !== normalized(recorded?.router)) return false;
  return Array.isArray(evidence.pairs) && evidence.pairs.some((pair) => {
    if (!pair.hasReserves || !pair.token0 || !pair.token1) return false;
    const poolTokens = [normalized(pair.token0), normalized(pair.token1)];
    return poolTokens.includes(wrapped) &&
      registry.tokens.some((token) => poolTokens.includes(normalized(token.address)));
  });
}
