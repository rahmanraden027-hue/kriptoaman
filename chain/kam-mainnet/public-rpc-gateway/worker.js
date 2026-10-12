const ALLOWED_METHODS = new Set([
  'web3_clientVersion',
  'net_version',
  'eth_chainId',
  'eth_blockNumber',
  'eth_getBalance',
  'eth_getCode',
  'eth_getTransactionCount',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_call',
  'eth_estimateGas',
  'eth_feeHistory',
  'eth_gasPrice',
  'eth_getLogs',
]);

const MAX_BODY_BYTES = 64 * 1024;
const HEAVY_METHODS = new Set(['eth_getLogs', 'eth_call', 'eth_estimateGas', 'eth_feeHistory']);
const DEVELOPER_CONSOLE_URL = 'https://kriptoaman.com/KAMDeveloper';
const EXPECTED_CHAIN_ID = '0x560c';
// Candidate genesis fingerprint observed on active ZEVARYQ Explorer and Singapore recovery.
// This branch is review-only: validate private-node identity before any gateway cutover.
const EXPECTED_GENESIS_HASH = '0xc0098606b543a5cb94d2e7e8e31d27d30c38acd7a309bbc39437d243f114596c';
const NETWORK_IDENTITY = 'ZEVARYQ Mainnet';
const UPSTREAM_TIMEOUT_MS = 2500;
// Browser preflight is terminated at this edge so the protected origin never needs public OPTIONS access.
const APPROVED_BROWSER_ORIGINS = new Set([
  'https://explorer.kriptoaman.com',
  'https://kriptoaman.com',
]);
const CORS_HEADERS = {
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '600',
  vary: 'Origin',
};

// The existing public RPC host is DNS-only today; this prepares the optional
// Worker route without widening browser access if a reviewed cutover occurs.
function corsFor(request) {
  const origin = request.headers.get('origin');
  return APPROVED_BROWSER_ORIGINS.has(origin)
    ? { ...CORS_HEADERS, 'access-control-allow-origin': origin }
    : { vary: 'Origin' };
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'referrer-policy': 'no-referrer',
      'x-frame-options': 'DENY',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      ...CORS_HEADERS,
      ...headers,
    },
  });
}

function rpcError(id, code, message, status = 400) {
  return json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, status);
}

function isAllowedRpcItem(item) {
  return item && item.jsonrpc === '2.0' && typeof item.method === 'string' && ALLOWED_METHODS.has(item.method);
}

async function fetchOrigin(env, body, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  if (!env.KAM_EXPLORER_GATEWAY && !env.KAM_RPC_ORIGIN) {
    throw new Error('origin-not-configured');
  }

  if (env.KAM_EXPLORER_GATEWAY?.fetch) {
    let timeout;
    const timeoutPromise = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        const error = new Error('service-binding-timeout');
        error.name = 'AbortError';
        reject(error);
      }, timeoutMs);
    });
    try {
      const originPromise = env.KAM_EXPLORER_GATEWAY.fetch(
        'https://explorer.kriptoaman.com/rpc',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
        },
      );
      return await Promise.race([originPromise, timeoutPromise]);
    } finally {
      clearTimeout(timeout);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(env.KAM_RPC_ORIGIN, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      redirect: 'error',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function probeOrigin(env) {
  if (!env.KAM_RPC_ORIGIN) {
    return { ready: false, reason: 'origin-not-configured', status: 503 };
  }

  const startedAt = Date.now();
  try {
    const [chainResponse, blockResponse, genesisResponse] = await Promise.all([
      fetchOrigin(env, JSON.stringify({ jsonrpc: '2.0', id: 'ready-chain', method: 'eth_chainId', params: [] })),
      fetchOrigin(env, JSON.stringify({ jsonrpc: '2.0', id: 'ready-block', method: 'eth_blockNumber', params: [] })),
      fetchOrigin(env, JSON.stringify({ jsonrpc: '2.0', id: 'ready-genesis', method: 'eth_getBlockByNumber', params: ['0x0', false] })),
    ]);

    if (!chainResponse.ok || !blockResponse.ok || !genesisResponse.ok) {
      return {
        ready: false,
        reason: 'origin-http-error',
        status: 503,
        probeDurationMs: Date.now() - startedAt,
      };
    }

    const [chainPayload, blockPayload, genesisPayload] = await Promise.all([
      chainResponse.json().catch(() => null),
      blockResponse.json().catch(() => null),
      genesisResponse.json().catch(() => null),
    ]);
    const chainId = typeof chainPayload?.result === 'string' ? chainPayload.result.toLowerCase() : null;
    const blockHex = typeof blockPayload?.result === 'string' ? blockPayload.result : null;
    const genesis = genesisPayload?.result;
    const genesisHash = typeof genesis?.hash === 'string' ? genesis.hash.toLowerCase() : null;
    let blockNumber = null;
    try {
      if (blockHex) blockNumber = Number(BigInt(blockHex));
    } catch {
      blockNumber = null;
    }

    if (chainId !== EXPECTED_CHAIN_ID) {
      return {
        ready: false,
        reason: 'chain-id-mismatch',
        status: 503,
        chainId,
        blockNumber: Number.isSafeInteger(blockNumber) ? blockNumber : null,
        probeDurationMs: Date.now() - startedAt,
      };
    }

    if (!Number.isSafeInteger(blockNumber) || blockNumber < 0) {
      return {
        ready: false,
        reason: 'invalid-block-number',
        status: 503,
        chainId,
        blockNumber: null,
        probeDurationMs: Date.now() - startedAt,
      };
    }

    if (genesis?.number !== '0x0' || genesisHash !== EXPECTED_GENESIS_HASH) {
      return {
        ready: false,
        reason: 'genesis-hash-mismatch',
        status: 503,
        chainId,
        blockNumber,
        genesisVerified: false,
        probeDurationMs: Date.now() - startedAt,
      };
    }

    return {
      ready: true,
      reason: 'verified',
      status: 200,
      chainId,
      genesisVerified: true,
      blockNumber,
      probeDurationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ready: false,
      reason: error?.name === 'AbortError' ? 'origin-timeout' : 'origin-unreachable',
      status: 503,
      probeDurationMs: Date.now() - startedAt,
    };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const jsonFor = (body, status = 200, headers = {}) =>
      json(body, status, { ...corsFor(request), ...headers });
    const rpcReject = (id, code, message, status = 400) =>
      jsonFor({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, status);

    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('origin');
      const requestedMethod = request.headers.get('access-control-request-method');
      const requestedHeaders = (request.headers.get('access-control-request-headers') || '')
        .toLowerCase().split(',').map((value) => value.trim()).filter(Boolean);
      const approved = url.pathname === '/' &&
        APPROVED_BROWSER_ORIGINS.has(origin) &&
        requestedMethod?.toUpperCase() === 'POST' &&
        requestedHeaders.includes('content-type') &&
        requestedHeaders.every((value) => value === 'content-type');
      if (!approved) {
        return new Response(null, {
          status: 403,
          headers: { vary: 'Origin', 'cache-control': 'no-store' },
        });
      }
      return new Response(null, {
        status: 204,
        headers: { ...corsFor(request), 'cache-control': 'no-store' },
      });
    }

    if (url.pathname === '/health') {
      return jsonFor({
        service: 'kam-public-rpc-gateway',
        network: NETWORK_IDENTITY,
        expectedChainId: EXPECTED_CHAIN_ID,
        expectedGenesisHash: EXPECTED_GENESIS_HASH,
        auditOnlyActivation: true,
        originConfigured: Boolean(env.KAM_EXPLORER_GATEWAY || env.KAM_RPC_ORIGIN),
        originTransport: env.KAM_EXPLORER_GATEWAY ? 'service-binding' : (env.KAM_RPC_ORIGIN ? 'https-fallback' : 'none'),
      });
    }

    if (url.pathname === '/ready' && request.method === 'GET') {
      const readiness = await probeOrigin(env);
      return jsonFor({
        service: 'kam-public-rpc-gateway',
        network: NETWORK_IDENTITY,
        expectedChainId: EXPECTED_CHAIN_ID,
        expectedGenesisHash: EXPECTED_GENESIS_HASH,
        ready: readiness.ready,
        genesisVerified: readiness.genesisVerified === true,
        reason: readiness.reason,
        chainId: readiness.chainId ?? null,
        blockNumber: readiness.blockNumber ?? null,
        probeDurationMs: readiness.probeDurationMs ?? null,
      }, readiness.status);
    }

    // Human/browser navigation gets the full Developer Console while the RPC
    // contract at POST / remains unchanged for wallets, explorers and apps.
    if (request.method === 'GET' && url.pathname === '/') {
      return Response.redirect(DEVELOPER_CONSOLE_URL, 302);
    }

    if (request.method !== 'POST' || url.pathname !== '/') {
      return jsonFor({ error: 'JSON-RPC POST only' }, 405, { allow: 'GET, POST, OPTIONS' });
    }

    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return jsonFor({ error: 'Content-Type must be application/json' }, 415);
    }

    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) return jsonFor({ error: 'Request too large' }, 413);

    const clientKey = request.headers.get('cf-connecting-ip') || 'anonymous';
    if (env.RPC_RATE_LIMITER) {
      const { success } = await env.RPC_RATE_LIMITER.limit({ key: clientKey });
      if (!success) return jsonFor({ error: 'Rate limit exceeded' }, 429, { 'retry-after': '60' });
    }

    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return jsonFor({ error: 'Request too large' }, 413);

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return rpcReject(null, -32700, 'Parse error');
    }

    const batch = Array.isArray(payload);
    const items = batch ? payload : [payload];
    if (!items.length || items.length > 20) return rpcReject(null, -32600, 'Invalid Request');

    for (const item of items) {
      if (!isAllowedRpcItem(item)) {
        return rpcReject(item?.id, -32601, 'Method not available on public gateway', 403);
      }
    }

    if (env.RPC_HEAVY_RATE_LIMITER && items.some((item) => HEAVY_METHODS.has(item.method))) {
      const { success } = await env.RPC_HEAVY_RATE_LIMITER.limit({ key: clientKey });
      if (!success) return rpcReject(items[0]?.id, -32005, 'Heavy RPC rate limit exceeded', 429);
    }

    if (!env.KAM_EXPLORER_GATEWAY && !env.KAM_RPC_ORIGIN) return jsonFor({ error: 'RPC origin not configured' }, 503);

    let upstream;
    try {
      upstream = await fetchOrigin(env, raw);
    } catch (error) {
      if (error?.name === 'AbortError') return jsonFor({ error: 'RPC upstream timeout' }, 504);
      return jsonFor({ error: 'RPC upstream unavailable' }, 502);
    }

    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        ...corsFor(request),
      },
    });
  },
};
