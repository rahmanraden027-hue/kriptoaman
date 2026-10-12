import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CircleAlert, RotateCw, ShieldCheck } from 'lucide-react';
import { ZEVARYQ } from '@/theme/zevaryqWallet';
import { fetchZevaryqWalletBlockProof } from '@/services/zevaryqWalletBlockProof';

const compact = (value) => typeof value === 'string' && value.length > 20
  ? value.slice(0, 12) + '…' + value.slice(-10) : value || '—';

function EvidenceTile({ label, value, note }) {
  return <div className="min-w-0 rounded-xl border border-[#1A3A59]/75 bg-[#071522]/70 p-3">
    <dt className="text-[10px] uppercase tracking-wider text-[#9FB3C8]">{label}</dt>
    <dd className="mt-1 break-all font-mono text-sm font-bold text-[#F4F7FB]">{value ?? '—'}</dd>
    {note && <p className="mt-1 text-[10px] leading-4 text-[#6F859B]">{note}</p>}
  </div>;
}

export default function OnchainNetworkProofCard({ network }) {
  const mounted = useRef(false);
  const requestId = useRef(0);
  const priorHeight = useRef(null);
  const [proof, setProof] = useState({ phase: 'loading', data: null, error: '', movement: 'UNVERIFIED' });
  const [expanded, setExpanded] = useState(false);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setProof({ phase: 'loading', data: null, error: '', movement: 'UNVERIFIED' });
    try {
      const data = await fetchZevaryqWalletBlockProof();
      if (!mounted.current || id !== requestId.current) return;
      const height = BigInt(data.blockNumber);
      const movement = priorHeight.current == null ? 'FIRST_SAMPLE'
        : height > priorHeight.current ? 'ADVANCED'
          : height < priorHeight.current ? 'REGRESSION' : 'NO_ADVANCE_OBSERVED';
      priorHeight.current = height;
      setProof({ phase: 'success', data, error: '', movement });
    } catch {
      if (mounted.current && id === requestId.current) {
        setProof({ phase: 'error', data: null, error: 'RPC block proof unavailable. Network identity or fresh block data could not be independently checked.', movement: 'UNVERIFIED' });
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    // Conservative read-only refresh cadence; avoid public-RPC load offscreen.
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 120_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mounted.current = false;
      requestId.current += 1;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const data = proof.data;
  const gatewayObservedAt = network?.data?.checkedAt?.getTime?.() ?? NaN;
  const gatewayAge = Date.now() - gatewayObservedAt;
  const gateway = network?.data?.rpc === 'connected' &&
    Number.isSafeInteger(network?.data?.blockNumber) && network.data.blockNumber >= 0 &&
    Number.isFinite(gatewayAge) && gatewayAge >= -30_000 && gatewayAge <= 120_000
      ? network.data : null;
  const verified = proof.phase === 'success' && data?.chainId === 22028 &&
    data.freshness === 'FRESH' && proof.movement !== 'REGRESSION';
  const serverHead = Number(gateway?.blockNumber);
  const serverDiff = data && gateway && Number.isSafeInteger(serverHead)
    ? Math.abs(Number(data.blockNumber) - serverHead) : null;
  const rpcCrossCheck = serverDiff == null ? 'Not available'
    : serverDiff > 25 ? 'Height difference >25' : 'Height difference ' + serverDiff;

  return (
    <section className="zv-card p-5" aria-labelledby="wallet-onchain-proof-title"
      data-wallet-onchain-proof="true" data-proof-status={verified ? 'observed' : 'unverified'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="zv-label">On-chain Network Proof</p>
          <h2 id="wallet-onchain-proof-title" className="mt-1 text-xl font-black">ZEVARYQ Mainnet</h2>
          <p className="mt-1 text-xs text-[#9FB3C8]">Live public RPC observations • no simulated values</p>
        </div>
        <button type="button" className="zv-button-secondary" onClick={refresh}
          disabled={proof.phase === 'loading'} aria-label="Refresh on-chain ZEVARYQ block proof">
          <RotateCw className="h-4 w-4"/> Refresh
        </button>
      </div>
      <p role="status" aria-live="polite" className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${verified ? 'border-emerald-400/25 bg-emerald-400/5 text-emerald-300' : 'border-amber-400/25 bg-amber-400/5 text-amber-200'}`}>
        {verified ? <ShieldCheck className="h-4 w-4 shrink-0"/> : <CircleAlert className="h-4 w-4 shrink-0"/>}
        {proof.phase === 'loading' ? 'Checking independent RPC proof…'
          : verified ? 'Chain 22028 — fresh independent RPC block observed'
            : gateway ? 'Gateway block verified · independent proof unavailable'
              : proof.phase === 'error' ? 'On-chain verification unavailable'
                : 'On-chain evidence needs attention'}
      </p>
      {proof.error && <p role="alert" className="mt-2 text-xs text-amber-200">{proof.error}</p>}
      <dl className="mt-4 grid grid-cols-2 gap-2">
        <EvidenceTile label="Chain ID" value={data?.chainId ?? (gateway ? ZEVARYQ.chainId : '—')}
          note={data ? 'Direct eth_chainId' : gateway ? 'Verified gateway report' : 'Not verified'}/>
        <EvidenceTile label="Block height" value={data?.blockNumber ? Number(data.blockNumber).toLocaleString('id-ID')
          : gateway ? gateway.blockNumber.toLocaleString('id-ID') : '—'}
          note={data ? 'Direct RPC block' : gateway ? 'Verified gateway block' : 'Not available'}/>
      </dl>
      <button type="button" className="mt-3 min-h-11 w-full rounded-xl border border-[#1A3A59] bg-[#0B1E2F] px-4 text-xs font-bold text-[#F2C86B]"
        aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        {expanded ? 'Hide technical evidence' : 'View block hash, Explorer and sync evidence'}
      </button>
      {expanded && <dl className="mt-3 grid grid-cols-2 gap-2">
        <EvidenceTile label="Block hash" value={compact(data?.blockHash)} note="From eth_getBlockByNumber"/>
        <EvidenceTile label="Block timestamp" value={data?.blockTimestamp ? new Date(data.blockTimestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '—'} note="Block time, not server time"/>
        <EvidenceTile label="RPC sync flag" value={data?.sync ?? '—'} note="Does not prove QBFT finality"/>
        <EvidenceTile label="Block movement" value={proof.movement === 'ADVANCED' ? 'Advanced since last check'
          : proof.movement === 'REGRESSION' ? 'Height regression'
            : proof.movement === 'NO_ADVANCE_OBSERVED' ? 'No increase observed'
              : 'Needs second check'} note="Refresh again to compare observations"/>
        <EvidenceTile label="Explorer head" value={data?.explorer?.blockNumber?.toLocaleString('id-ID') ?? '—'}
          note={data?.explorer?.state || 'Independent indexing not checked'}/>
        <EvidenceTile label="Gateway cross-check" value={rpcCrossCheck} note="Height alone is not proof of same fork"/>
      </dl>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#9FB3C8]">
        <p>Checked: {data?.observedAt ? new Date(data.observedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB'
          : gateway?.checkedAt ? gateway.checkedAt.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB'
            : 'Unavailable'}</p>
        <a href={data?.blockNumber || gateway?.blockNumber
          ? `${ZEVARYQ.explorer}/block/${data?.blockNumber || gateway.blockNumber}` : ZEVARYQ.explorer}
          target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[#7CC7FF]">
          Open Explorer <ArrowUpRight className="h-3.5 w-3.5"/>
        </a>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-[#9FB3C8]">
        Direct RPC: {ZEVARYQ.rpc}. Fallback block height, when labeled, comes from the verified first-party gateway.
        Block hash and timestamp are independent RPC observations, not proof that all QBFT validators are healthy.
        Token symbols/logos do not establish issuer backing or swap liquidity. Real Swap remains separately gated.
      </p>
    </section>
  );
}
