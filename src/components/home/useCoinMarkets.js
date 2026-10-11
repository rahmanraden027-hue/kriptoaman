import { useEffect, useRef, useState } from 'react';

const MARKET_ASSET_LIMIT = 5000;
const SERVER_PAGE_SIZE = 500;
const SERVER_PAGE_CONCURRENCY = 2;
const MARKET_CACHE_KEY = 'ka_market_snapshot_v5';
const MARKET_CACHE_FRESH_AGE = 30 * 60 * 1000;
const REFRESH_INTERVAL = 15 * 60 * 1000;
const REQUEST_TIMEOUT = 12 * 1000;

const fetchWithTimeout = async (url, options = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    return await fetch(url, { ...options, cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

const compactSnapshot = (data) => data.map((coin) => ({
  id: coin.id,
  symbol: coin.symbol,
  name: coin.name,
  image: coin.image || '',
  current_price: coin.current_price,
  price_change_percentage_24h: coin.price_change_percentage_24h,
  market_cap: coin.market_cap,
  total_volume: coin.total_volume,
  high_24h: coin.high_24h,
  low_24h: coin.low_24h,
  market_cap_rank: coin.market_cap_rank,
  sparkline_in_7d: {
    price: Array.isArray(coin.sparkline_in_7d?.price)
      ? coin.sparkline_in_7d.price.slice(-168)
      : [],
  },
}));

const normalize = (data) => {
  const map = {};
  const seen = new Set();
  const normalized = data
    .map((coin, index) => {
      const sym = String(coin?.symbol || '').toUpperCase();
      const entry = {
        id: coin?.id || sym.toLowerCase(),
        sym,
        name: coin?.name || sym,
        image: coin?.image || '',
        color: '#2D8CFF',
        price: Number.isFinite(Number(coin?.current_price)) ? Number(coin.current_price) : null,
        change24h: Number.isFinite(Number(coin?.price_change_percentage_24h))
          ? Number(coin.price_change_percentage_24h)
          : null,
        marketCap: Number.isFinite(Number(coin?.market_cap)) ? Number(coin.market_cap) : null,
        volume: Number.isFinite(Number(coin?.total_volume)) ? Number(coin.total_volume) : null,
        high24h: Number.isFinite(Number(coin?.high_24h)) ? Number(coin.high_24h) : null,
        low24h: Number.isFinite(Number(coin?.low_24h)) ? Number(coin.low_24h) : null,
        rank: Number(coin?.market_cap_rank) || index + 1,
        sparkline: Array.isArray(coin?.sparkline_in_7d?.price)
          ? coin.sparkline_in_7d.price
          : [],
      };
      if (!entry.id || !sym || seen.has(sym)) return null;
      seen.add(sym);
      map[sym] = entry;
      return entry;
    })
    .filter(Boolean)
    .slice(0, MARKET_ASSET_LIMIT);

  return { map, normalized };
};


const readInitialSnapshot = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(MARKET_CACHE_KEY) || 'null');
    const timestamp = Number(cached?.savedAt);
    if (!Array.isArray(cached?.data) || !Number.isFinite(timestamp) || timestamp <= 0 || timestamp > Date.now()) return null;
    return { ...cached, ...normalize(cached.data), savedAt: timestamp };
  } catch { return null; }
};

/**
 * Browser data boundary:
 * - reads only KriptoAman-owned API paths;
 * - may render the last verified local cache if the API is temporarily unavailable;
 * - never calls CoinGecko/CoinLore/CryptoCompare/exchange endpoints directly.
 *
 * Upstream venue/provider access belongs to server-side KriptoAman collectors only.
 */
export default function useCoinMarkets() {
  const [initial] = useState(readInitialSnapshot);
  const [markets, setMarkets] = useState(initial?.map || {});
  const [coins, setCoins] = useState(initial?.normalized || []);
  const [loading, setLoading] = useState(!initial?.normalized?.length);
  const [source, setSource] = useState(initial ? 'kriptoaman-cache' : 'cache');
  const [lastUpdated, setLastUpdated] = useState(initial?.savedAt || null);
  const [isStale, setIsStale] = useState(initial ? Date.now() - initial.savedAt > MARKET_CACHE_FRESH_AGE : false);
  const [cacheAgeMs, setCacheAgeMs] = useState(initial ? Math.max(0, Date.now() - initial.savedAt) : null);
  const [totalAssets, setTotalAssets] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    let alive = true;
    let loadGeneration = 0;

    const applyData = (data, provider, savedAt = Date.now()) => {
      if (!alive || !Array.isArray(data) || data.length === 0) return false;
      const { map, normalized } = normalize(data);
      if (normalized.length === 0) return false;

      setCoins(normalized);
      setMarkets(map);
      setSource(provider);
      const age = Math.max(0, Date.now() - savedAt);
      setLastUpdated(savedAt);
      setCacheAgeMs(age);
      setIsStale(age > MARKET_CACHE_FRESH_AGE);
      setLoading(false);
      return true;
    };

    const boundedTotalAssets = (value, fallback = 0) => {
      const parsed = Number(value);
      const count = Number.isFinite(parsed) && parsed > 0 ? parsed : Number(fallback) || 0;
      return count > 0 ? Math.min(Math.trunc(count), MARKET_ASSET_LIMIT) : null;
    };

    const cached = initial;
    if (cached?.data?.length) setTotalAssets(boundedTotalAssets(cached.totalAssets, cached.data.length));

    const saveCache = (data, savedAt, provider, authoritativeTotal = null) => {
      try {
        localStorage.setItem(
          MARKET_CACHE_KEY,
          JSON.stringify({
            savedAt,
            source: provider,
            totalAssets: boundedTotalAssets(authoritativeTotal, data.length),
            data: compactSnapshot(data),
          }),
        );
      } catch {
        // Quota/privacy-mode failures must not invalidate fresh server data.
      }
    };

    const fetchServerPage = async (page) => {
      const response = await fetchWithTimeout(
        `/api/market-snapshot-page?page=${page}&limit=${SERVER_PAGE_SIZE}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!response.ok) throw new Error(`KriptoAman market page request failed: ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload?.data) || payload.data.length === 0) {
        throw new Error(`KriptoAman market page ${page} returned no assets`);
      }
      if (!Number.isFinite(Number(payload.capturedAt)) || Number(payload.capturedAt) <= 0 || Number(payload.capturedAt) > Date.now()) {
        throw new Error('Market snapshot has no valid source timestamp');
      }
      return payload;
    };

    const hydrateServerPages = async (firstPayload, generation) => {
      const capturedAt = Number(firstPayload.capturedAt);
      const authoritativeTotal = boundedTotalAssets(firstPayload.totalAssets, firstPayload.data.length);
      const maxPages = Math.min(
        Number(firstPayload.totalPages) || 1,
        Math.ceil(MARKET_ASSET_LIMIT / SERVER_PAGE_SIZE),
      );
      let combined = firstPayload.data.slice(0, MARKET_ASSET_LIMIT);

      for (let startPage = 1; startPage < maxPages; startPage += SERVER_PAGE_CONCURRENCY) {
        if (!alive || generation !== loadGeneration) return;
        const pages = Array.from(
          { length: SERVER_PAGE_CONCURRENCY },
          (_, offset) => startPage + offset,
        ).filter((page) => page < maxPages);
        const results = await Promise.allSettled(pages.map((page) => fetchServerPage(page)));

        for (const result of results) {
          if (result.status !== 'fulfilled') continue;
          const pagePayload = result.value;
          if (Number(pagePayload.capturedAt) !== Number(firstPayload.capturedAt)) return;
          combined.push(...pagePayload.data);
        }

        combined = combined.slice(0, MARKET_ASSET_LIMIT);
        if (!alive || generation !== loadGeneration) return;
        applyData(combined, 'kriptoaman-market-db', capturedAt);
      }
      if (alive && generation === loadGeneration) saveCache(combined, capturedAt, 'kriptoaman-market-db', authoritativeTotal);
    };

    const load = async () => {
      const generation = ++loadGeneration;
      try {
        const firstPayload = await fetchServerPage(0);
        if (!alive || generation !== loadGeneration) return;
        const savedAt = Number(firstPayload.capturedAt);
        const authoritativeTotal = boundedTotalAssets(firstPayload.totalAssets, firstPayload.data.length);
        setTotalAssets(authoritativeTotal);
        applyData(firstPayload.data, 'kriptoaman-market-db', savedAt);
        saveCache(firstPayload.data, savedAt, 'kriptoaman-market-db', authoritativeTotal);
        void hydrateServerPages(firstPayload, generation);
      } catch {
        if (alive && generation === loadGeneration) {
          setLoading(false);
          setIsStale(true);
        }
      }
    };

    const refreshWhenOnline = () => load();
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    timer.current = setInterval(load, REFRESH_INTERVAL);
    window.addEventListener('online', refreshWhenOnline);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      alive = false;
      loadGeneration += 1;
      if (timer.current) clearInterval(timer.current);
      window.removeEventListener('online', refreshWhenOnline);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!lastUpdated) return;
    const updateAge = () => {
      const age = Math.max(0, Date.now() - lastUpdated);
      setCacheAgeMs(age);
      setIsStale(age > MARKET_CACHE_FRESH_AGE);
    };
    const ageTimer = setInterval(updateAge, 30_000);
    return () => clearInterval(ageTimer);
  }, [lastUpdated]);

  return {
    markets,
    coins,
    loading,
    source,
    lastUpdated,
    isStale,
    cacheAgeMs,
    assetLimit: MARKET_ASSET_LIMIT,
    totalAssets,
    dataAvailable: coins.length > 0,
  };
}
