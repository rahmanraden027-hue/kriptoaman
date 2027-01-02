import {discoveryFreshness,SNAPSHOT_LIMIT_MS} from './discovery-freshness.js';
// Source-backed discovery. Provider ranking and pool creation are separate observations.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const usd=n=>n===null?'—':new Intl.NumberFormat('id-ID',{style:'currency',currency:'USD',maximumFractionDigits:n<1?8:2,notation:n>=1000000?'compact':'standard'}).format(n);
const pct=n=>n===null?'—':(n>0?'+':'')+n.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
const section=el('section',undefined,'panel trending-intelligence');section.id='trending-intelligence';section.setAttribute('aria-label','Trending Intelligence');
section.innerHTML='<div class="panel-title"><div><p class="eyebrow">KRIPTOAMAN · MARKET DISCOVERY</p><h2>Trending Intelligence</h2></div><span class="tag">OBSERVASI PASAR</span></div><div class="trend-tabs" role="group" aria-label="Kategori penemuan aset"><button type="button" data-trend="trending" aria-pressed="true">Trending</button><button type="button" data-trend="new" aria-pressed="false">Pool Baru</button></div><p class="trend-status" role="status" aria-live="polite">Sinkronisasi GeckoTerminal…</p><div class="trend-grid"></div><button type="button" class="trend-expand" hidden>Jelajahi semua aset</button>';
const anchor=document.querySelector('#market');if(anchor)anchor.before(section);
let mode='trending',controller=null,generation=0,expanded=false;const cache=new Map(),retry=new Map();
const retrySuffix=data=>Number.isFinite(data?.nextRetryAt)&&data.nextRetryAt>Date.now()?' · Pembaruan '+new Date(data.nextRetryAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB':'';
const grid=section.querySelector('.trend-grid'),status=section.querySelector('.trend-status');
function render(data){
 if(data.status==='expired'||discoveryFreshness(data,mode).state==='expired'){renderExpired(data);return;}
 grid.replaceChildren();for(const row of data.rows.slice(0,expanded?12:3)){
  const card=el('article',undefined,'trend-card'),head=el('div',undefined,'trend-card-head'),badge=el('span',String(row.rank).padStart(2,'0'),'trend-rank'),title=el('div');title.append(el('h3',row.symbol),el('p',row.name));const identity=el('span',row.symbol.slice(0,2).toUpperCase(),'trend-token-identity');identity.title='Identitas token · '+row.symbol;if(row.logoUrl){const logo=el('img');logo.src=row.logoUrl;logo.alt='Logo '+row.symbol+' dari metadata sumber';logo.width=40;logo.height=40;logo.loading='lazy';logo.decoding='async';logo.referrerPolicy='no-referrer';logo.onerror=()=>logo.remove();identity.append(logo);}head.append(badge,identity,title,el('span',row.network.toUpperCase(),'trend-chain'));card.append(head);
  const price=el('div',undefined,'trend-price');price.append(el('strong',usd(row.price)));const change=el('span',pct(row.change24h)+' · 24h',row.change24h===null?'':row.change24h>=0?'positive':'negative');price.append(change);card.append(price);
  const metrics=el('dl',undefined,'trend-metrics');for(const [name,value]of [['Volume 24h',usd(row.volume24h)],['Likuiditas',usd(row.liquidity)],['5m / 1h',pct(row.change5m)+' / '+pct(row.change1h)],['Beli / jual 24h',(row.buys24h??'—')+' / '+(row.sells24h??'—')],['Kapitalisasi',usd(row.marketCap)],['FDV',usd(row.fdv)]]){const cell=el('div');cell.append(el('dt',name),el('dd',value));metrics.append(cell)}card.append(metrics);
  const detail=document.createElement('details');detail.className='trend-detail';const summary=document.createElement('summary');summary.textContent='Detail';detail.append(summary);for(const cell of [...metrics.children].slice(2))detail.append(cell);card.append(detail);
  const age=row.poolCreatedAt?Math.max(0,Math.floor((data.retrievedAt-row.poolCreatedAt)/3600000)):null;detail.append(el('p',mode==='new'?'POOL BARU · '+(age===null?'Waktu sumber':age<1?'<1 jam':age+' jam'):'TRENDING · Peringkat '+row.rank+' dari sumber','trend-reason'));
  const contract=el('code',row.address,'trend-address');contract.title=row.address;detail.append(el('small','Kontrak · '+row.network),contract);
  const link=el('a','Telusuri pool ↗');link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);grid.append(card);
 }
 const more=section.querySelector('.trend-expand');more.hidden=data.rows.length<=3;more.textContent=expanded?'Ringkas ke 3 aset':'Jelajahi '+data.rows.length+' aset';updateStatus(data);
}
function renderExpired(data){
 grid.replaceChildren();section.querySelector('.trend-expand').hidden=true;section.dataset.freshness='expired';section.querySelector('.tag').textContent='PEMBARUAN TERJADWAL';
 const observed=data.lastObservationAt||data.retrievedAt;
 status.textContent=(data.source||'GeckoTerminal')+' · Snapshot melewati batas kesegaran '+SNAPSHOT_LIMIT_MS[mode]/60000+' menit'+(observed?' · Terakhir '+new Date(observed).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB':'')+retrySuffix(data);
}
function updateStatus(data){
 const fresh=discoveryFreshness(data,mode);if(fresh.state==='expired'){renderExpired(data);return;}section.dataset.freshness=fresh.state;section.querySelector('.tag').textContent=fresh.state==='current'?'OBSERVASI TERKINI':'SNAPSHOT BERSUMBER';
 status.textContent=(data.source||'GeckoTerminal')+' · '+data.rows.length+' aset · Diambil '+new Date(data.retrievedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB · Usia '+fresh.ageSeconds+' detik · '+(fresh.state==='current'?'Observasi terkini':'Snapshot sumber · Pembaruan terjadwal')+retrySuffix(data);
}
async function load(){
 controller?.abort();const held=retry.get(mode);if(held?.nextRetryAt>Date.now()){generation++;const saved=cache.get(mode);if(saved)render(saved);else if(held.status==='expired')renderExpired(held);else{grid.replaceChildren();section.querySelector('.trend-expand').hidden=true;section.dataset.freshness='unavailable';section.querySelector('.tag').textContent='MENUNGGU SUMBER';status.textContent='GeckoTerminal'+retrySuffix(held)}return;}retry.delete(mode);const ctl=controller=new AbortController(),id=++generation,wanted=mode,saved=cache.get(wanted);if(saved)render(saved);else{grid.replaceChildren();section.querySelector('.trend-expand').hidden=true;status.textContent='Sinkronisasi '+(wanted==='new'?'pool baru':'trending')+' · GeckoTerminal…'}
 const timer=setTimeout(()=>ctl.abort(),15000);
 try{const response=await fetch('/api/trending-intelligence?mode='+wanted,{signal:ctl.signal});const data=await response.json();if(id!==generation)return;if(Number.isFinite(data.nextRetryAt)&&data.nextRetryAt>Date.now())retry.set(wanted,data);if(!response.ok||!['available','snapshot','expired'].includes(data.status)||data.mode!==wanted||!Array.isArray(data.rows)||(data.status!=='expired'&&!data.rows.length))throw Error('SOURCE_REFRESH');if(data.status==='expired'){cache.delete(wanted);renderExpired(data)}else{cache.set(wanted,data);render(data)}}catch{if(id!==generation)return;if(saved){if(discoveryFreshness(saved,mode).state==='expired'){cache.delete(wanted);renderExpired(saved)}else{updateStatus(saved);status.textContent+=' · Pembaruan terjadwal'}}else{section.dataset.freshness='unavailable';section.querySelector('.tag').textContent='MENUNGGU SUMBER';status.textContent='GeckoTerminal'+(retrySuffix(retry.get(wanted))||' · Pembaruan terjadwal')}}finally{clearTimeout(timer)}
}
section.querySelectorAll('[data-trend]').forEach(button=>button.onclick=()=>{mode=button.dataset.trend;expanded=false;section.querySelectorAll('[data-trend]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));load()});
section.querySelector('.trend-expand').onclick=()=>{expanded=!expanded;const saved=cache.get(mode);if(saved)render(saved)};
const poll=setInterval(()=>{if(!document.hidden)load()},120000),ageTimer=setInterval(()=>{const saved=cache.get(mode);if(saved){updateStatus(saved);if(discoveryFreshness(saved,mode).state==='expired')cache.delete(mode)}},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){const saved=cache.get(mode);if(saved)updateStatus(saved);load()}});
window.addEventListener('pagehide',()=>{controller?.abort();clearInterval(poll);clearInterval(ageTimer)},{once:true});if(anchor)load();
