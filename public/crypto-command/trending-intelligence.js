// Source-backed discovery. Provider ranking and pool creation are separate observations.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const usd=n=>n===null?'Data sumber menyusul':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n<1?8:2,notation:n>=1000000?'compact':'standard'}).format(n);
const pct=n=>n===null?'—':(n>0?'+':'')+n.toFixed(2)+'%';
const section=el('section',undefined,'panel trending-intelligence');section.id='trending-intelligence';section.setAttribute('aria-label','Trending Intelligence');
section.innerHTML='<div class="panel-title"><div><p class="eyebrow">KRIPTOAMAN · MARKET DISCOVERY</p><h2>Trending Intelligence</h2></div><span class="tag">OBSERVASI PASAR</span></div><p class="trend-intro">Temukan perhatian pasar. Telusuri likuiditas, aktivitas, dan peluang riset.</p><div class="trend-tabs" role="group" aria-label="Kategori penemuan aset"><button type="button" data-trend="trending" aria-pressed="true">Trending</button><button type="button" data-trend="new" aria-pressed="false">Pool Baru</button></div><p class="trend-status" role="status" aria-live="polite">Sinkronisasi GeckoTerminal…</p><div class="trend-grid"></div><button type="button" class="trend-expand" hidden>Jelajahi semua aset</button><p class="trend-scope">Trending mengikuti urutan sumber. Pool Baru menunjukkan penemuan pool; usia token ditelusuri melalui kontraknya. Kapitalisasi dan FDV ditampilkan terpisah.</p>';
const anchor=document.querySelector('#market');if(anchor)anchor.before(section);
let mode='trending',controller=null,generation=0,expanded=false;const cache=new Map();
const grid=section.querySelector('.trend-grid'),status=section.querySelector('.trend-status');
function render(data){
 grid.replaceChildren();for(const row of data.rows.slice(0,expanded?12:3)){
  const card=el('article',undefined,'trend-card'),head=el('div',undefined,'trend-card-head'),badge=el('span',String(row.rank).padStart(2,'0'),'trend-rank'),title=el('div');title.append(el('h3',row.symbol),el('p',row.name));head.append(badge,title,el('span',row.network.toUpperCase(),'trend-chain'));card.append(head);
  const price=el('div',undefined,'trend-price');price.append(el('strong',usd(row.price)));const change=el('span',pct(row.change24h)+' · 24h',row.change24h===null?'':row.change24h>=0?'positive':'negative');price.append(change);card.append(price);
  const metrics=el('dl',undefined,'trend-metrics');for(const [name,value]of [['Volume 24h',usd(row.volume24h)],['Likuiditas',usd(row.liquidity)],['5m / 1h',pct(row.change5m)+' / '+pct(row.change1h)],['Beli / jual 24h',(row.buys24h??'—')+' / '+(row.sells24h??'—')],['Kapitalisasi',usd(row.marketCap)],['FDV',usd(row.fdv)]]){const cell=el('div');cell.append(el('dt',name),el('dd',value));metrics.append(cell)}card.append(metrics);
  const age=row.poolCreatedAt?Math.max(0,Math.floor((data.retrievedAt-row.poolCreatedAt)/3600000)):null;card.append(el('p',mode==='new'?'POOL BARU · '+(age===null?'Waktu sumber menyusul':age<1?'<1 jam':age+' jam'):'TRENDING · Peringkat '+row.rank+' dari sumber','trend-reason'));
  const contract=el('code',row.address,'trend-address');contract.title=row.address;card.append(el('small','Kontrak · '+row.network),contract);
  const link=el('a','Telusuri pool ↗');link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);grid.append(card);
 }
 const more=section.querySelector('.trend-expand');more.hidden=data.rows.length<=3;more.textContent=expanded?'Ringkas ke 3 aset':'Jelajahi '+data.rows.length+' aset';updateStatus(data);
}
function updateStatus(data){const age=Math.max(0,Math.floor((Date.now()-data.retrievedAt)/1000));status.textContent='GeckoTerminal · '+data.rows.length+' aset · Diambil '+new Date(data.retrievedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB · Usia '+age+' detik'+(data.status==='snapshot'||age>300?' · Snapshot sumber':'')+(data.status==='snapshot'?' · Pembaruan terjadwal':'');}
async function load(){
 controller?.abort();const ctl=controller=new AbortController(),id=++generation,wanted=mode,saved=cache.get(wanted);if(saved)render(saved);else{grid.replaceChildren();section.querySelector('.trend-expand').hidden=true;status.textContent='Sinkronisasi '+(wanted==='new'?'pool baru':'trending')+' · GeckoTerminal…'}
 const timer=setTimeout(()=>ctl.abort(),15000);
 try{const response=await fetch('/api/trending-intelligence?mode='+wanted,{signal:ctl.signal});const data=await response.json();if(!response.ok||!['available','snapshot'].includes(data.status)||data.mode!==wanted||!Array.isArray(data.rows)||!data.rows.length)throw Error('SOURCE_REFRESH');if(id!==generation)return;cache.set(wanted,data);render(data)}catch{if(id!==generation)return;if(saved){updateStatus(saved);status.textContent+=' · Pembaruan sumber diperlukan'}else status.textContent='GeckoTerminal · Sinkronisasi memerlukan respons sumber · Pembaruan otomatis 120 detik'}finally{clearTimeout(timer)}
}
section.querySelectorAll('[data-trend]').forEach(button=>button.onclick=()=>{mode=button.dataset.trend;expanded=false;section.querySelectorAll('[data-trend]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));load()});
section.querySelector('.trend-expand').onclick=()=>{expanded=!expanded;const saved=cache.get(mode);if(saved)render(saved)};
const poll=setInterval(()=>{if(!document.hidden)load()},120000),ageTimer=setInterval(()=>{const saved=cache.get(mode);if(saved&&!status.textContent.includes('diperlukan'))updateStatus(saved)},15000);
window.addEventListener('pagehide',()=>{controller?.abort();clearInterval(poll);clearInterval(ageTimer)},{once:true});if(anchor)load();
