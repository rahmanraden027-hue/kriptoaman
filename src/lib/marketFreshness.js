export function sourceTimestamp(payload, now = Date.now()) {
  const timestamp = Number(payload?.capturedAt || payload?.generatedAt);
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now ? timestamp : null;
}

export function latestMarketPrice(live, snapshot, snapshotAt) {
  if (!snapshot) return live;
  if (!live || !live.observedAt || Number(snapshotAt) > Number(live.observedAt)) return snapshot;
  return live;
}

// Receipt time must never make an archived snapshot appear newly observed.
export function mergeObservedPrices(previous, incoming, observedAt, source) {
  const merged = { ...previous };
  for (const [symbol, data] of Object.entries(incoming)) {
    const timestamp = Number(data.provenance?.observedAt) || observedAt;
    if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > Date.now()) continue;
    if (Number(previous[symbol]?.observedAt) > timestamp) continue;
    merged[symbol] = {
      ...previous[symbol], ...data, observedAt: timestamp, source,
      tick: previous[symbol]?.price
        ? data.price > previous[symbol].price ? 'up' : data.price < previous[symbol].price ? 'down' : null
        : null,
    };
  }
  return merged;
}
