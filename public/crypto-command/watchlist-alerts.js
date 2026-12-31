// Device-local alerts; consumes the existing source-backed market event only.
export const CODES = ['BTC','ETH','SOL','BNB','XRP','USDT','USDC','TRX'];
export function freshTicker(t, now=Date.now()) {
 return !!t && CODES.includes(t.code) && t.source==='Kraken Spot' && t.quote==='USD' && Number.isFinite(t.price) && t.price>0 && Number.isFinite(t.observedAt) && now-t.observedAt<=180000 && t.observedAt<=now;
}
export function crossed(previous, current, target) {
 return [previous,current,target].every(Number.isFinite) && target>0 && ((previous<target&&current>=target)||(previous>target&&current<=target));
}
export function evaluate(rules, previous, tickers, watched, now=Date.now()) {
 const events=[];
 for(const t of tickers) {
  const rule=rules[t.code],old=previous[t.code];
  if(!watched.includes(t.code)||!freshTicker(t,now)||!freshTicker(old,now)||t.observedAt<=old.observedAt)continue;
  if(crossed(old.price,t.price,rule?.target))events.push({code:t.code,price:t.price,target:rule.target,observedAt:t.observedAt,source:t.source});
 }
 return events;
}
function mount(){
 const host=document.querySelector('.dashboard-grid');if(!host)return;
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
 let rules=read('ka-price-alerts-v1',{});if(!rules||typeof rules!=='object'||Array.isArray(rules))rules={};
 let previous={},tickers=[],events=[],selected='BTC';
 const watched=()=>{const v=read('ka-visual-watch-v1',[]);return Array.isArray(v)?v.map(x=>String(x).toUpperCase()).filter(x=>CODES.includes(x)):[]};
 const root=document.createElement('section');root.id='watchlist-alerts';root.className='panel';
 root.innerHTML='<div class="panel-title"><h2>Pantauan & Notifikasi</h2><span class="tag">KRAKEN SPOT</span></div><p class="subtle">Peringatan harga saat halaman aktif · Tersimpan pada perangkat ini</p><div class="alert-watchlist"></div><form><label>Aset pantauan <select name="asset" aria-label="Aset pantauan"></select></label> <label>Target harga USD <input name="target" type="number" min="0" step="any" required placeholder="Harga target"></label> <button type="submit">Simpan target</button> <button type="button" data-clear>Hapus target</button></form><p data-feedback role="status"></p><div data-analysis></div><h3>Aktivitas peringatan</h3><div data-events aria-live="polite"></div>';
 host.after(root);
 const style=document.createElement('style');style.textContent='#watchlist-alerts{margin-top:16px}#watchlist-alerts form{display:flex;flex-wrap:wrap;gap:12px;align-items:end}#watchlist-alerts label{display:grid;gap:5px;font-size:12px;color:var(--muted)}#watchlist-alerts input,#watchlist-alerts select{max-width:100%;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--text)}.alert-watchlist{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}#watchlist-alerts [data-analysis]{border-top:1px solid var(--line);padding:14px 0;font-size:13px}#watchlist-alerts [data-events] button{display:block;margin:8px 0;text-align:left}#watchlist-alerts [data-feedback]{font-size:12px;color:var(--gold)}';root.append(style);
 const form=root.querySelector('form'),select=form.elements.asset,input=form.elements.target,feedback=root.querySelector('[data-feedback]');
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:8}):'—';
 const clock=n=>new Date(n).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
 function choose(code){selected=code;select.value=code;input.value=Number.isFinite(rules[code]?.target)?rules[code].target:'';renderAnalysis();}
 function renderAnalysis(){
  const box=root.querySelector('[data-analysis]');box.replaceChildren();
  const heading=document.createElement('h3');heading.textContent='Detail '+selected+' / USD';box.append(heading);
  const t=tickers.find(t=>t.code===selected&&freshTicker(t));
  const info=document.createElement('p');info.textContent=t?'Harga $'+fmt(t.price)+' · Perubahan sejak 00.00 UTC '+(Number.isFinite(t.changeToday)?fmt(t.changeToday)+'%':'—')+' · Volume 24 jam '+(Number.isFinite(t.volume24h)?fmt(t.volume24h)+' '+t.code:'—'):'Menunggu observasi harga terbaru';box.append(info);
  const source=document.createElement('small');source.textContent=t?'Kraken Spot · Diambil '+clock(t.observedAt):'Peringatan diproses setelah dua observasi segar berurutan.';box.append(source);
  const target=document.createElement('p');target.textContent=Number.isFinite(rules[selected]?.target)?'Target: $'+fmt(rules[selected].target):'Target harga belum ditetapkan';box.append(target);
  const button=document.createElement('button');button.type='button';button.textContent='Buka grafik & candle';button.onclick=()=>{const asset=document.querySelector('[data-focus="'+selected.toLowerCase()+'"]');if(asset)asset.click();else document.dispatchEvent(new CustomEvent('kriptoaman:focus-asset',{detail:{code:selected}}));const panel=document.querySelector('.focus-panel');for(let p=panel?.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;panel?.scrollIntoView({behavior:'smooth',block:'start'});};box.append(button);
 }
 function render(){
  const codes=watched(),list=root.querySelector('.alert-watchlist');list.replaceChildren();select.replaceChildren();
  for(const code of codes){const option=document.createElement('option');option.value=code;option.textContent=code;select.append(option);const b=document.createElement('button');b.type='button';b.textContent=code;b.onclick=()=>choose(code);list.append(b);}
  if(!codes.length)list.textContent='Tekan bintang pada tabel pasar untuk menambahkan aset.';
  for(const el of form.elements)el.disabled=!codes.length;
  if(!codes.includes(selected))selected=codes[0]||'BTC';choose(selected);
  const log=root.querySelector('[data-events]');log.replaceChildren();if(!events.length)log.textContent='Belum ada target yang dilintasi pada sesi ini.';
  for(const e of events){const b=document.createElement('button');b.type='button';b.textContent=e.code+' melintasi $'+fmt(e.target)+' · Harga $'+fmt(e.price)+' · '+clock(e.observedAt);b.onclick=()=>{choose(e.code);root.querySelector('[data-analysis]').scrollIntoView({block:'center'});};log.append(b);}
 }
 form.onsubmit=e=>{e.preventDefault();const code=select.value,target=Number(input.value);if(!watched().includes(code)||!Number.isFinite(target)||target<=0)return;rules[code]={target};const saved=write('ka-price-alerts-v1',rules);feedback.textContent=saved?'Target tersimpan. Peringatan aktif ketika harga melintasi target.':'Target aktif pada sesi ini; penyimpanan perangkat tidak tersedia.';renderAnalysis();};
 root.querySelector('[data-clear]').onclick=()=>{delete rules[selected];write('ka-price-alerts-v1',rules);feedback.textContent='Target dihapus.';choose(selected);};
 function receive(data){tickers=Array.isArray(data?.tickers)?data.tickers:[];const next=evaluate(rules,previous,tickers,watched());events=[...next.reverse(),...events].slice(0,30);previous=Object.fromEntries(tickers.filter(t=>freshTicker(t)).map(t=>[t.code,t]));render();}
 document.addEventListener('kriptoaman:market-data',e=>receive(e.detail));
 document.addEventListener('click',e=>{if(e.target.closest('[data-watch],#watch'))queueMicrotask(render);});
 window.addEventListener('storage',e=>{if(e.key==='ka-visual-watch-v1')render();});
 const timer=setInterval(renderAnalysis,10000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
 receive(window.kriptoamanMarketState);
}
if(typeof document!=='undefined')mount();
