// Phase 26C — admission policy candidate. No official quote markets are approved.
// This is a REVIEW-ONLY source policy: it cannot prove issuer rights or asset backing.
// Never populate this registry from user input, env JSON, a permissionless Factory event,
// an unauthenticated remote endpoint, or a symbol/decimals lookup.

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export const ZEVARYQ_CANONICAL_DEX = Object.freeze({
  chainId: 22028,
  factory: '0x36a416d3C74A5d4AF9Fd4826e010CE9B00289fc7',
  router: '0xd3C8d2cC1DD9B8ED8abAD3Cc916ADCBbc429d062',
  wzvq: '0x99774C60e40a25b78870a26c7666B986f65c47F8',
});

// Empty by design. Any future admission must be separately reviewed and approved
// against the externally signed security audit, authentic issuer/bridge/custody
// evidence, on-chain destination token, approved pair/reserves and treasury decision.
// Entries may be added only by a distinct PR and explicitly approved mainnet release.
export const ZEVARYQ_OFFICIAL_SWAP_MARKETS = Object.freeze([]);

const equalAddress = (a, b) =>
  typeof a === 'string' && typeof b === 'string' &&
  ADDRESS.test(a) && ADDRESS.test(b) && a.toLowerCase() === b.toLowerCase();

export function getApprovedZevaryqOfficialMarket({
  chainId = ZEVARYQ_CANONICAL_DEX.chainId,
  router = ZEVARYQ_CANONICAL_DEX.router,
  factory = ZEVARYQ_CANONICAL_DEX.factory,
  wzvq = ZEVARYQ_CANONICAL_DEX.wzvq,
  tokenAddress,
} = {}) {
  if (chainId !== ZEVARYQ_CANONICAL_DEX.chainId ||
      !equalAddress(router, ZEVARYQ_CANONICAL_DEX.router) ||
      !equalAddress(factory, ZEVARYQ_CANONICAL_DEX.factory) ||
      !equalAddress(wzvq, ZEVARYQ_CANONICAL_DEX.wzvq) ||
      !ADDRESS.test(tokenAddress || '') ||
      equalAddress(tokenAddress, wzvq)) {
    return null;
  }

  return ZEVARYQ_OFFICIAL_SWAP_MARKETS.find((market) =>
    market?.releaseStatus === 'APPROVED' &&
    market?.chainId === ZEVARYQ_CANONICAL_DEX.chainId &&
    equalAddress(market?.router, router) &&
    equalAddress(market?.factory, factory) &&
    equalAddress(market?.wzvq, wzvq) &&
    equalAddress(market?.tokenAddress, tokenAddress) &&
    ADDRESS.test(market?.pairAddress || '') &&
    market?.independentAuditStatus === 'SIGNED_PASS' &&
    market?.issuerOrBridgeProvenanceStatus === 'VERIFIED' &&
    market?.treasuryAuthorizationStatus === 'APPROVED' &&
    typeof market?.auditEvidenceId === 'string' && market.auditEvidenceId.trim() &&
    typeof market?.assetEvidenceId === 'string' && market.assetEvidenceId.trim() &&
    typeof market?.treasuryEvidenceId === 'string' && market.treasuryEvidenceId.trim()
  ) || null;
}

export function isApprovedZevaryqSwapToken(tokenAddress) {
  return Boolean(getApprovedZevaryqOfficialMarket({ tokenAddress }));
}
