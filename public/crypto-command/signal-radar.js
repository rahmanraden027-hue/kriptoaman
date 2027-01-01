import { COIN_LOGOS, coinImage } from './coin-branding.js';
// Additive read-only visual: consumes the existing market event, no new provider calls.
export const RADAR_CODES = ['BTC','ETH','SOL','BNB','XRP','TRX','USDT','USDC'];
export function radarRows(data, now=Date.now()) {
 const seen=new Set();
 return (Array.isArray(data?.tickers)?data.tickers:[]).filter(t=>{
  if(!RADAR_CODES.includes(t.code)||seen.has(t.code)||!Number.isFinite(t.price)||t.price<=0||!Number.isFinite(t.changeToday)||!Number.isFinite(t.observedAt)||now-t.observedAt>180000||t.observedAt>now+60000)return false;
  seen.add(t.code);return true;
 }).map(t=>({...t,regime:t.changeToday>.1?'Menguat':t.changeToday<-.1?'Melemah':'Stabil'}));
}
const percent=n=>(n>0?'+':'')+n.toFixed(2)+'%';
function mount(){
 const anchor=document.querySelector('.dashboard-grid');if(!anchor||document.querySelector('#signal-radar'))return;
 const panel=document.createElement('section');panel.id='signal-radar';panel.className='signal-radar';panel.setAttribute('aria-label','KriptoAman Signal Radar');
 panel.innerHTML=`<header class="sr-head"><div class="sr-brand"><img src="/brand/kriptoaman-mark-premium.webp" alt="Logo KriptoAman" width="42" height="42"><div><p>KRIPTOAMAN / MARKET INTELLIGENCE</p><h2>KriptoAman Signal Radar<span>01 / MARKET SCAN</span></h2></div></div><button class="sr-pause" aria-pressed="false">Jeda visual</button></header>
 <div class="sr-kpis"><div><small>ASET TERAMATI</small><strong data-stat="count">—</strong></div><div><small>MENGUAT</small><strong data-stat="up">—</strong></div><div><small>STABIL</small><strong data-stat="flat">—</strong></div><div><small>MELEMAH</small><strong data-stat="down">—</strong></div></div>
 <div class="sr-body"><div class="sr-orbit"><svg viewBox="0 0 600 480" role="group" aria-label="Radar perubahan harga hari ini UTC"><defs><radialGradient id="sr-glow"><stop stop-color="#15ddc5" stop-opacity=".16"/><stop offset="1" stop-color="#15ddc5" stop-opacity="0"/></radialGradient></defs><circle cx="300" cy="240" r="215" fill="url(#sr-glow)"/><g class="sr-grid"></g><g class="sr-sweep"><path d="M300 240 L300 53 A187 187 0 0 1 456 137 Z" fill="#22dbc20b"/><line x1="300" y1="240" x2="300" y2="53" stroke="#32e8ce" stroke-opacity=".5"/></g><g class="sr-paths"></g><circle cx="300" cy="240" r="43" fill="#06282d" stroke="#40dfc3" stroke-opacity=".65"/><circle cx="300" cy="240" r="36" fill="none" stroke="#31d3bb" stroke-opacity=".18"/><image href="/brand/kriptoaman-mark-premium.webp" x="277" y="208" width="46" height="52" aria-label="Logo KriptoAman"/><text x="300" y="271" text-anchor="middle" class="sr-core-sub">INTELLIGENCE</text></svg><div class="sr-orbit-caption"><span>RADIAL MARKET SCANNER</span><span>HARI INI · UTC</span></div></div>
 <div class="sr-signals"><div class="sr-list-head"><span>PERGERAKAN ASET</span><span>USD</span></div><div class="sr-list" aria-label="Pergerakan aset teramati"></div><div class="sr-detail" aria-live="polite">Pilih aset untuk melihat rentang harga 24 jam.</div></div></div>
 <footer class="sr-footer"><span class="sr-source" role="status">Kraken Spot · Sinkronisasi sumber</span><span>ALUR VISUAL · AKSES BACA</span></footer>`;
 anchor.before(panel);
 const svgNS='http://www.w3.org/2000/svg',make=(tag,attrs)=>{const n=document.createElementNS(svgNS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
 const grid=panel.querySelector('.sr-grid');
 for(const r of [72,113,154,187])grid.append(make('circle',{cx:300,cy:240,r,fill:'none',stroke:'#315264','stroke-opacity':'.45','stroke-dasharray':r===187?'2 8':'none'}));
 for(let i=0;i<48;i++){const a=i*Math.PI/24;grid.append(make('line',{x1:300+Math.cos(a)*193,y1:240+Math.sin(a)*193,x2:300+Math.cos(a)*(i%6===0?202:197),y2:240+Math.sin(a)*(i%6===0?202:197),stroke:'#577686','stroke-opacity':'.55'}));}
 for(let i=0;i<8;i++){const a=i*Math.PI/4;grid.append(make('line',{x1:300+Math.cos(a)*48,y1:240+Math.sin(a)*48,x2:300+Math.cos(a)*186,y2:240+Math.sin(a)*186,stroke:'#29404e','stroke-opacity':'.4'}));}
 let data=window.kriptoamanMarketState||null,selected='BTC',rows=[],paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const price=n=>n.toLocaleString('en-US',{maximumFractionDigits:n<1?6:2});
 function detail(){const t=rows.find(x=>x.code===selected);const box=panel.querySelector('.sr-detail');if(!t){box.textContent='Pilih aset untuk melihat rentang harga 24 jam.';return;}
  box.replaceChildren();const name=document.createElement('b');name.textContent=t.code+' / USD';const range=document.createElement('span');range.textContent=Number.isFinite(t.low24h)&&Number.isFinite(t.high24h)?'Rentang 24 jam: '+price(t.low24h)+' — '+price(t.high24h)+' USD':'Harga: '+price(t.price)+' USD';const volume=document.createElement('small');volume.textContent=Number.isFinite(t.volume24h)?'Volume 24 jam: '+price(t.volume24h)+' '+t.code:'Kraken Spot';box.append(name,range,volume);
 }
 function choose(code){selected=code;panel.querySelectorAll('[data-radar-code],[data-radar-node]').forEach(n=>n.setAttribute('aria-pressed',String((n.dataset.radarCode||n.dataset.radarNode)===code)));panel.querySelectorAll('[data-flow-code]').forEach(n=>n.classList.toggle('sr-flow-selected',n.dataset.flowCode===code));detail();}
 function render(){rows=radarRows(data);panel.dataset.state=rows.length?'current':'pending';
  const stats={count:rows.length,up:rows.filter(t=>t.regime==='Menguat').length,flat:rows.filter(t=>t.regime==='Stabil').length,down:rows.filter(t=>t.regime==='Melemah').length};
  for(const [k,v]of Object.entries(stats))panel.querySelector('[data-stat="'+k+'"]').textContent=rows.length?String(v).padStart(2,'0'):'—';
  const paths=panel.querySelector('.sr-paths');paths.replaceChildren();const list=panel.querySelector('.sr-list');list.replaceChildren();
  const byCode=new Map(rows.map(t=>[t.code,t]));
  RADAR_CODES.forEach((code,i)=>{const t=byCode.get(code),a=-Math.PI/2+i*Math.PI/4,x=300+Math.cos(a)*169,y=240+Math.sin(a)*169,color=!t?'#566b7c':t.regime==='Menguat'?'#43d9ad':t.regime==='Melemah'?'#f48499':'#ebc86e';
   if(t){const d=`M300 240 Q${300+Math.cos(a+.45)*100} ${240+Math.sin(a+.45)*100} ${x} ${y}`;
    paths.append(make('path',{d,fill:'none',stroke:color,'stroke-opacity':'.12','stroke-width':9,class:'sr-flow-glow'}));
    paths.append(make('path',{d,fill:'none',stroke:color,'stroke-opacity':'.65','stroke-width':1.8}));
    const stream=make('path',{d,fill:'none',stroke:color,'stroke-width':2.6,'stroke-dasharray':'3 24',class:'sr-data-stream','data-flow-code':code});paths.append(stream);
    for(let j=0;j<3;j++){const dot=make('circle',{r:j===0?3:1.7,fill:color,class:'sr-flow-dot'});dot.append(make('animateMotion',{dur:(4+i*.23)+'s',begin:(-j*(4+i*.23)/3)+'s',repeatCount:'indefinite',path:d}));paths.append(dot);}
   }
   const node=make('g',{class:'sr-token-node','data-radar-node':code,role:'button',tabindex:'0','aria-label':code+' · '+(t?percent(t.changeToday):'Sinkronisasi'),'aria-pressed':String(code===selected)});
   node.append(make('circle',{cx:x,cy:y,r:23,fill:'#071b2b',stroke:color,'stroke-width':1.4,'stroke-opacity':'.65',class:'sr-token-halo'}));
   const icon=make('image',{href:COIN_LOGOS[code],x:x-15,y:y-15,width:30,height:30,'aria-hidden':'true'});icon.addEventListener('error',()=>icon.remove(),{once:true});node.append(icon);
   const label=make('text',{x:300+Math.cos(a)*213,y:245+Math.sin(a)*213,'text-anchor':'middle',fill:color,class:'sr-node-label'});label.textContent=code;node.append(label);
   node.onclick=()=>choose(code);node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(code);}};paths.append(node);
  });
  for(const t of [...rows].sort((a,b)=>Math.abs(b.changeToday)-Math.abs(a.changeToday))){const b=document.createElement('button');b.type='button';b.dataset.radarCode=t.code;b.dataset.regime=t.regime;b.setAttribute('aria-pressed',String(t.code===selected));const coin=document.createElement('b');coin.className='sr-token-name';coin.append(coinImage(t.code),document.createTextNode(t.code));const p=document.createElement('span');p.textContent=price(t.price);const change=document.createElement('strong');change.textContent=percent(t.changeToday);b.append(coin,p,change);b.onclick=()=>choose(t.code);list.append(b);}
  if(!rows.length){const msg=document.createElement('p');msg.className='sr-empty';msg.textContent='Sinkronisasi data pasar';list.append(msg);}
  panel.querySelector('.sr-source').textContent=rows.length?'Kraken Spot · '+new Date(Math.max(...rows.map(t=>t.observedAt))).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB · '+rows.length+'/8 aset':'Kraken Spot · Sinkronisasi sumber';
  choose(selected);applyPause();
 }
 function applyPause(){panel.classList.toggle('sr-paused',paused||document.hidden);panel.querySelector('.sr-pause').textContent=paused?'Lanjutkan visual':'Jeda visual';panel.querySelector('.sr-pause').setAttribute('aria-pressed',String(paused));panel.querySelectorAll('animateMotion').forEach(n=>{if(paused||document.hidden)n.remove();});}
 panel.querySelector('.sr-pause').onclick=()=>{paused=!paused;render();};
 const onData=e=>{data=e.detail;render();};document.addEventListener('kriptoaman:market-data',onData);document.addEventListener('visibilitychange',()=>render());
 const timer=setInterval(render,15000);window.addEventListener('pagehide',()=>{clearInterval(timer);document.removeEventListener('kriptoaman:market-data',onData);},{once:true});render();
}
if(typeof document!=='undefined')mount();
