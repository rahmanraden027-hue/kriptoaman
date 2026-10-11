import React from 'react';
import { BookOpen, BrainCircuit, ExternalLink, Network, SearchCheck, ShieldCheck, WalletCards } from 'lucide-react';
import { Link } from 'react-router-dom';

const PRODUCTS = Object.freeze([
  { name: 'KriptoAman', type: 'Global Crypto Intelligence', icon: ShieldCheck, to: '/' },
  { name: 'ZEVARYQ Network', type: 'Blockchain · Chain ID 22028', icon: Network, to: '/ZEVARYQ' },
  { name: 'ZEVARYQ Explorer', type: 'On-chain evidence', icon: SearchCheck, href: 'https://explorer.kriptoaman.com' },
  { name: 'ZEVARYQ Wallet', type: 'Wallet · Network access', icon: WalletCards, to: '/wallet-app' },
  { name: 'KriptoAman Intelligence', type: 'Market & risk context', icon: BrainCircuit, to: '/IntelligenceHub' },
  { name: 'KriptoAman Research', type: 'Research & documentation', icon: BookOpen, to: '/research' },
]);

function ProductCard({ product, index }) {
  const { name, type, icon: Icon, to, href } = product;
  const className = 'group relative min-h-[106px] overflow-hidden rounded-2xl border border-[#2D8CFF]/15 bg-[#0B1E2F]/80 p-3 transition hover:border-[#D7AF63]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7AF63] motion-reduce:transition-none';
  const content = (
    <>
      <div className="absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#D7AF63]/40 to-transparent" aria-hidden="true" />
      <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#2D8CFF]/25 bg-[#2D8CFF]/10 text-[#8EC9FF] transition group-hover:text-[#D7AF63]">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <b className="mt-2.5 block text-[11px] text-white">{name}</b>
      <span className="mt-1 block text-[9px] leading-4 text-slate-300">{type}</span>
      {href ? <ExternalLink className="absolute right-3 top-3 h-3 w-3 text-slate-400" aria-hidden="true" /> : null}
      {index < PRODUCTS.length - 1 ? <span className="absolute -right-1 top-1/2 hidden -translate-y-1/2 text-[#2D8CFF]/40 xl:block" aria-hidden="true">→</span> : null}
    </>
  );
  if (href) return <a href={href} className={className} target="_blank" rel="noopener noreferrer" data-ecosystem-product={name} data-product-status="external-route">{content}</a>;
  return <Link to={to} className={className} data-ecosystem-product={name} data-product-status="route-available">{content}</Link>;
}

export default function EcosystemRail() {
  return (
    <section className="relative overflow-hidden rounded-[24px] border border-[#D7AF63]/15 bg-[radial-gradient(circle_at_50%_120%,rgba(215,175,99,.07),transparent_34%),#050B16] p-4" aria-label="KriptoAman and ZEVARYQ ecosystem">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#D7AF63]">KRIPTOAMAN · ZEVARYQ</p>
          <h2 className="mt-1 text-lg font-black text-white">Satu Ekosistem. Intelijen Global.</h2>
        </div>
        <Link to="/Services" className="min-h-11 rounded-xl px-3 py-3 text-[10px] font-bold text-[#91C8FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D8CFF]">Seluruh ekosistem →</Link>
      </div>
      <div className="mt-3 grid gap-2 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {PRODUCTS.map((product, index) => <ProductCard key={product.name} product={product} index={index} />)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/5 pt-3 text-[10px] text-slate-400">
        <span>Produk dalam pengembangan:</span>
        <Link className="text-[#91C8FF] hover:underline" to="/QoryVExDiscovery">QoryVEx · Discovery</Link>
        <span data-ecosystem-product="ORIVEX" data-product-status="roadmap" aria-disabled="true">ORIVEX · Roadmap</span>
      </div>
    </section>
  );
}
