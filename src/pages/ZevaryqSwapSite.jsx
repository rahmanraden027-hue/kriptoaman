import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, CircleAlert, ExternalLink, RefreshCcw, ShieldCheck, WalletCards } from 'lucide-react';
import { useWeb3 } from '@/components/web3/Web3Provider';
import ZevaryqMark from '@/components/zevaryq-wallet/ZevaryqMark';
import ZevaryqWalletConnector from '@/components/zevaryq-wallet/ZevaryqWalletConnector';
import ZevaryqSwap from '@/components/zevaryq-wallet/ZevaryqSwap';
import { getZevaryqSwapConfiguration } from '@/services/zevaryqSwap';
import { fetchZevaryqDexEvidence, ZEVARYQ_DEX_RECORDED } from '@/services/zevaryqDexObservatory';
import { ZEVARYQ } from '@/theme/zevaryqWallet';
import './ZevaryqWallet.css';

const shortAddress = (address) => address ? address.slice(0, 8) + '…' + address.slice(-6) : '—';
const explorerAddress = (address) => ZEVARYQ.explorer + '/address/' + address;

function EvidenceItem({ label, value, detail }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[#1A3A59] bg-[#071522]/70 p-4">
      <p className="text-[10px] font-black uppercase tracking-widest text-[#9FB3C8]">{label}</p>
      <p className="mt-2 break-all text-lg font-black text-white">{value || 'Unavailable'}</p>
      {detail && <p className="mt-1 text-xs leading-5 text-[#9FB3C8]">{detail}</p>}
    </div>
  );
}

function ContractLink({ label, address }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-[#1A3A59]/70 py-3 last:border-0">
      <span className="text-xs font-bold text-[#C6D5E3]">{label}</span>
      <a href={explorerAddress(address)} target="_blank" rel="noreferrer"
        className="flex min-w-0 items-center gap-1 font-mono text-xs text-[#7CC7FF] underline-offset-4 hover:underline">
        {shortAddress(address)} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
      </a>
    </div>
  );
}

export default function ZevaryqSwapSite() {
  const web3 = useWeb3();
  const [evidence, setEvidence] = useState({ phase: 'loading', data: null, error: '' });
  const [showConnector, setShowConnector] = useState(false);
  const refresh = useCallback(async () => {
    setEvidence((previous) => ({ ...previous, phase: 'loading', error: '' }));
    try {
      const data = await fetchZevaryqDexEvidence();
      setEvidence({ phase: 'success', data, error: '' });
    } catch (error) {
      setEvidence({ phase: 'error', data: null, error: error?.message || 'Live RPC observation unavailable.' });
    }
  }, []);
  useEffect(() => {
    // No background polling: one bounded read when entering the page.
    // Users explicitly refresh to avoid unnecessary load on the public RPC.
    void refresh();
  }, [refresh]);

  const data = evidence.data;
  const registry = getZevaryqSwapConfiguration();
  const executionApproved = import.meta.env.VITE_ZEVARYQ_SWAP_EXECUTION_APPROVED === 'true';
  const canReadQuote = Boolean(
    evidence.phase === 'success' &&
    data?.status === 'ONCHAIN_OBSERVED' &&
    data?.bindingsMatch &&
    registry.router?.toLowerCase() === ZEVARYQ_DEX_RECORDED.router.toLowerCase() &&
    registry.wzvq?.toLowerCase() === ZEVARYQ_DEX_RECORDED.wzvq.toLowerCase() &&
    data?.pairs?.some((pair) => {
      if (!pair.hasReserves || !registry.configured) return false;
      const poolTokens = [pair.token0.toLowerCase(), pair.token1.toLowerCase()];
      return poolTokens.includes(ZEVARYQ_DEX_RECORDED.wzvq.toLowerCase()) &&
        registry.tokens.some((token) => poolTokens.includes(token.address.toLowerCase()));
    }) &&
    registry.configured
  );
  const onChainOk = data?.status === 'ONCHAIN_OBSERVED';
  const observationLabel = evidence.phase === 'error'
    ? 'RPC UNAVAILABLE'
    : evidence.phase === 'loading'
      ? 'CHECKING LIVE RPC'
      : onChainOk ? 'ON-CHAIN OBSERVED' : data?.status || 'UNVERIFIED';

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#04101C] px-4 pb-20 pt-8 text-white sm:px-6 lg:px-8"
      data-swap-surface="zevaryq-hybrid-staging" data-execution-policy="fail-closed">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A3A59] pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <ZevaryqMark className="h-12 w-12 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-black tracking-[.18em] text-[#F2C86B]">ZEVARYQ SWAP</p>
              <h1 className="text-2xl font-black sm:text-3xl">On-chain trading workspace</h1>
              <p className="text-xs text-[#9FB3C8]">Mainnet identity: Chain 22028 • Verified-data only</p>
            </div>
          </div>
          <a className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#1A3A59] px-4 text-xs font-bold text-[#C6D5E3]"
            href="/wallet-app">Open ZEVARYQ Wallet <ArrowUpRight className="h-4 w-4"/></a>
        </header>

        <section className="zv-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="zv-label">Chain integrity monitor</p>
              <h2 className="mt-1 text-xl font-black">Real blockchain evidence</h2>
            </div>
            <button type="button" onClick={refresh} disabled={evidence.phase === 'loading'}
              className="zv-button-secondary disabled:opacity-50">
              <RefreshCcw className="h-4 w-4"/> Refresh on-chain data
            </button>
          </div>
          <div role="status" aria-live="polite" className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            {onChainOk ? <CheckCircle2 className="h-4 w-4 text-emerald-300"/> : <CircleAlert className="h-4 w-4 text-amber-300"/>}
            <strong className={onChainOk ? 'text-emerald-300' : 'text-amber-300'}>{observationLabel}</strong>
            <span className="text-[#9FB3C8]">Contract code is not an independent source audit or issuer endorsement.</span>
          </div>
          {evidence.error && <p role="alert" className="mt-3 rounded-xl border border-amber-500/30 p-3 text-sm text-amber-200">{evidence.error}</p>}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EvidenceItem label="Live RPC chain" value={data?.chainId} detail="Expected 22028"/>
            <EvidenceItem label="Block height" value={data?.blockNumber} detail={data?.lastBlockAt ? 'Timestamp: ' + data.lastBlockAt : 'Awaiting RPC evidence'}/>
            <EvidenceItem label="Factory pair count" value={data?.pairCount} detail="From contract allPairsLength()"/>
            <EvidenceItem label="Last block age" value={data ? data.ageSeconds + ' seconds' : null}
              detail={data?.fresh ? 'Fresh within 120 seconds' : 'Freshness not confirmed'}/>
          </div>
          <p className="mt-3 text-xs text-[#9FB3C8]">
            Observation: {data?.observedAt || 'pending'} • RPC: {ZEVARYQ.rpc}.
            No synthetic token prices, volume, liquidity or transaction hashes.
          </p>
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="space-y-5">
            <section className="zv-card p-5 sm:p-6">
              <p className="zv-label">Deployment evidence</p>
              <h2 className="mt-1 text-xl font-black">ZVQ contracts on Chain 22028</h2>
              <p className="mt-2 text-xs leading-5 text-[#9FB3C8]">
                Historical contract addresses are candidates recorded in the GitHub post-deploy workflow.
                Live bytecode and router bindings must pass independently before quoting.
              </p>
              <div className="mt-3">
                <ContractLink label="Wrapped ZVQ" address={ZEVARYQ_DEX_RECORDED.wzvq}/>
                <ContractLink label="Factory" address={ZEVARYQ_DEX_RECORDED.factory}/>
                <ContractLink label="Router" address={ZEVARYQ_DEX_RECORDED.router}/>
              </div>
              <div className="mt-3 rounded-xl border border-[#1A3A59] bg-[#071522]/70 p-3 text-xs text-[#C6D5E3]">
                Bytecode: {data ? data.hasBytecode ? 'Observed' : 'Missing / incomplete' : 'Not verified'} •
                Router bindings: {data ? data.bindingsMatch ? 'Matched' : 'Not matched' : 'Not verified'}
              </div>
              <a className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#7CC7FF]"
                href={ZEVARYQ_DEX_RECORDED.source} target="_blank" rel="noreferrer">
                View GitHub source evidence <ExternalLink className="h-4 w-4"/>
              </a>
            </section>

            <section className="zv-card p-5 sm:p-6">
              <p className="zv-label">Real token & pool observation</p>
              <h2 className="mt-1 text-xl font-black">On-chain pools</h2>
              {!data?.pairs?.length ? (
                <p className="mt-3 text-sm leading-6 text-[#9FB3C8]">
                  No verifiable pool data in this observation. Swap execution stays locked.
                  Token logos and candidate symbols are not evidence of issued or tradeable tokens.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.pairs.map((pair) => (
                    <div key={pair.address} className="rounded-2xl border border-[#1A3A59] bg-[#071522]/65 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#F4F7FB]">Pool #{pair.index + 1}</span>
                        <span className={pair.hasReserves ? 'text-emerald-300' : 'text-amber-300'}>
                          {pair.hasReserves ? 'Non-zero reserves' : 'No executable reserves'}
                        </span>
                      </div>
                      <p className="mt-2 break-all font-mono text-[#9FB3C8]">Token 0: {pair.token0}</p>
                      <p className="mt-1 break-all font-mono text-[#9FB3C8]">Token 1: {pair.token1}</p>
                      <p className="mt-2 text-[#C6D5E3]">Raw reserves: {pair.reserve0} / {pair.reserve1}</p>
                      <a className="mt-2 inline-flex items-center gap-1 text-[#7CC7FF]"
                        href={explorerAddress(pair.address)} target="_blank" rel="noreferrer">
                        Verify pool in Explorer <ExternalLink className="h-3 w-3"/>
                      </a>
                    </div>
                  ))}
                </div>
              )}
              {data && Number(data.pairCount) > 6 && <p className="mt-3 text-xs text-[#9FB3C8]">Only the first six pairs are sampled. No claim of full token coverage.</p>}
              <p className="mt-3 text-xs text-[#9FB3C8]">Raw reserves are not prices. A token remains unverified until contract provenance, decimals, issuer/backing and liquidity checks pass.</p>
            </section>

            <section className="zv-card p-5 sm:p-6">
              <p className="zv-label">Cross-chain routes</p>
              <h2 className="mt-1 text-xl font-black">Multi-chain Swap • gated</h2>
              <p className="mt-2 text-sm leading-6 text-[#9FB3C8]">
                BTC, ETH, SOL, BNB, USDT and USDC require route-provider verification,
                source/destination chain confirmation and independent bridge/custody checks.
                No external route is enabled or priced until these checks succeed.
              </p>
              <span className="mt-3 inline-flex rounded-full border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-200">
                Routes unavailable — not simulated
              </span>
            </section>
          </div>

          <div className="space-y-5">
            <section className="zv-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="zv-label">Wallet gateway</p>
                  <h2 className="mt-1 text-xl font-black">Secure self-custody</h2>
                </div>
                <WalletCards className="h-7 w-7 text-[#F2C86B]"/>
              </div>
              <p className="mt-3 text-sm text-[#9FB3C8]">
                {web3?.isConnected ? 'Wallet connected. Confirm the chain and contract before any action.' :
                  'Connect a compatible external wallet. No private key is requested by this site.'}
              </p>
              <button type="button" className="zv-button-secondary mt-4 w-full"
                onClick={() => setShowConnector((current) => !current)}>
                {showConnector ? 'Hide wallet connector' : web3?.isConnected ? 'Wallet connection details' : 'Connect wallet'}
              </button>
              {showConnector && <div className="mt-4"><ZevaryqWalletConnector web3={web3}/></div>}
            </section>

            <section className="zv-card p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#F2C86B]"/>
                <p className="zv-label">Swap execution gate</p>
              </div>
              <h2 className="mt-2 text-xl font-black">{canReadQuote ? 'Eligible on-chain quote detected' : 'Trading not enabled'}</h2>
              <p className="mt-2 text-sm leading-6 text-[#9FB3C8]">
                {canReadQuote
                  ? 'Only live router quotes for explicitly registered Chain 22028 token contracts can be previewed. Signing still requires a separate production authorization and user confirmation.'
                  : 'A fresh Chain 22028 block, matching Router/Factory/WZVQ contracts, a registered token and a real non-zero reserve pool are all required.'}
              </p>
              <p className="mt-3 text-xs font-bold text-[#F2C86B]">
                Wallet signing: {web3?.readOnlyRelease || !executionApproved ? 'LOCKED BY RELEASE GATE' : 'User confirmation required'}
              </p>
            </section>
            {canReadQuote && <ZevaryqSwap web3={web3} onConnect={() => setShowConnector(true)}/>}
            {!canReadQuote && (
              <section className="rounded-2xl border border-[#1A3A59] bg-[#071522] p-5 text-sm leading-6 text-[#9FB3C8]">
                <CircleAlert className="mb-2 h-5 w-5 text-amber-300"/>
                No tradeable quote is shown. Swapping is unavailable until verified liquidity and
                approved asset registry data are supplied. This is not a simulated exchange.
              </section>
            )}
          </div>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1A3A59] pt-5 text-xs text-[#9FB3C8]">
          <span>ZEVARYQ Swap • No custody • No fabricated data • Production release gated</span>
          <a className="inline-flex items-center gap-1 text-[#7CC7FF]" href={ZEVARYQ.explorer} target="_blank" rel="noreferrer">
            Explorer <ExternalLink className="h-3.5 w-3.5"/>
          </a>
        </footer>
      </div>
    </main>
  );
}
