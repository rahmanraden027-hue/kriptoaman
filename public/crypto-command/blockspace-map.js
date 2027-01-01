// Source-backed treemap: one tile per transaction in a recent observed Bitcoin block.
const HASH=/^[a-f0-9]{64}$/;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btc=n=>(n/1e8).toLocaleString('en-US',{minimumFractionDigits:8,maximumFractionDigits:8})+' BTC';
const fmt=n=>n.toLocaleString('id-ID');
function mount(inspector){
 if(document.querySelector('#bitcoin-blockspace'))return;
 const style=el('link');style.rel='stylesheet';style.href='/crypto-command/blockspace-map.css';document.head.append(style);
 const section=el('section',undefined,'bs-workspace');section.id='bitcoin-blockspace';section.setAttribute('aria-label','Bitcoin Blockspace Atlas');
 section.innerHTML=`<div class="bs-heading"><div><p class="eyebrow">KRIPTOAMAN · BLOCKSPACE ATLAS</p><h3>Bitcoin Transaction Mosaic</h3><p>Setiap kotak adalah satu transaksi dari blok yang dipilih.</p></div><button type="button" id="bs-refresh">Perbarui blok</button></div><div class="bs-blocks" id="bs-blocks" role="group" aria-label="Pilih blok Bitcoin terbaru"></div><p id="bs-status" class="bs-status" role="status" aria-live="polite">Membaca blok Bitcoin terbaru…</p><div id="bs-content" hidden><div id="bs-metrics" class="bs-metrics"></div><div class="bs-layout"><div class="bs-map-panel"><div class="bs-map-head"><b id="bs-map-title">Peta transaksi</b><span>Luas = vB · Warna = sat/vB</span></div><div class="bs-map-toolbar" role="group" aria-label="Kontrol zoom mosaik"><button type="button" id="bs-fit">Pas ke layar</button><button type="button" id="bs-zoom-out" aria-label="Perkecil mosaik">−</button><output id="bs-zoom-label" aria-live="polite">100%</output><button type="button" id="bs-zoom-in" aria-label="Perbesar mosaik">+</button><span id="bs-age"></span></div><p class="bs-gesture-note">Perbesar lalu geser peta · Sentuh kotak untuk ringkasan transaksi.</p><div class="bs-map-shell"><div class="bs-map-viewport" tabindex="0" role="region" aria-label="Mosaik transaksi yang dapat digeser"><div class="bs-canvas-stage"><canvas id="bs-map" role="img" aria-label="Treemap transaksi Bitcoin; pilih transaksi melalui peta atau daftar di bawahnya"></canvas></div></div><div id="bs-popup" class="bs-popup" role="region" aria-label="Ringkasan transaksi pada mosaik" hidden></div></div><div class="bs-legend"><span><i style="background:#3b82df"></i>&lt;1</span><span><i style="background:#28cbbd"></i>1–5</span><span><i style="background:#e8bd61"></i>5–20</span><span><i style="background:#b28af2"></i>≥20 sat/vB</span></div><label class="bs-select-label" for="bs-select">Pilih dari 40 transaksi terbesar menurut vB</label><select id="bs-select"></select></div><aside class="bs-tx-detail" aria-label="Detail transaksi pada peta"><h4>Transaksi terpilih</h4><div id="bs-detail"></div></aside></div><p id="bs-source" class="bs-source"></p><details class="visual-information bs-analysis-scope"><summary>Cakupan peta transaksi</summary><p class="bs-note">Satu kotak mewakili satu transaksi dalam blok teramati. Luas menunjukkan vB; warna menunjukkan biaya per vB. Nilai BTC tersedia pada kartu detail.</p></details></div>`;
 inspector.querySelector('#ti-status').after(section);
 const q=s=>section.querySelector(s),canvas=q('canvas'),ctx=canvas.getContext('2d');let state=null,selected=null,rects=[],busy=false,started=0,requestId=0,ctl=null,mapZoom=1;
 function closePopup(){q('#bs-popup').hidden=true;}
 function zoom(value,fit=false){
  const viewport=q('.bs-map-viewport'),previous=mapZoom;mapZoom=Math.max(1,Math.min(4,value));
  q('.bs-canvas-stage').style.width=(mapZoom*100)+'%';q('#bs-zoom-label').textContent=Math.round(mapZoom*100)+'%';
  q('#bs-zoom-out').disabled=mapZoom===1;q('#bs-zoom-in').disabled=mapZoom===4;
  viewport.scrollLeft=fit?0:(viewport.scrollLeft+viewport.clientWidth/2)*mapZoom/previous-viewport.clientWidth/2;
  viewport.scrollTop=fit?0:(viewport.scrollTop+viewport.clientHeight/2)*mapZoom/previous-viewport.clientHeight/2;closePopup();
 }
 q('#bs-fit').onclick=()=>zoom(1,true);q('#bs-zoom-in').onclick=()=>zoom(mapZoom+.5);q('#bs-zoom-out').onclick=()=>zoom(mapZoom-.5);zoom(1,true);
 function age(){q('#bs-age').textContent=state?'Snapshot '+Math.max(0,Math.floor((Date.now()-state.retrievedAt)/1000))+' detik lalu':'Sinkronisasi sumber';}
 const ageTimer=setInterval(age,15000);age();
 function showPopup(t,point){
  const popup=q('#bs-popup');popup.replaceChildren();const header=el('div',undefined,'bs-popup-heading'),title=el('b','Transaksi Bitcoin'),close=el('button','×');close.type='button';close.setAttribute('aria-label','Tutup ringkasan transaksi');close.onclick=closePopup;header.append(title,close);popup.append(header,el('p',t.txid.slice(0,14)+'…'+t.txid.slice(-10),'bs-popup-hash'));
  const dl=el('dl');for(const [name,value]of [['Nilai output',btc(t.outputSats)],['Biaya',btc(t.feeSats)],['Fee rate',t.feeRate.toFixed(2)+' sat/vB'],['Ukuran',fmt(t.virtualBytes)+' vB']])dl.append(el('dt',name),el('dd',value));popup.append(dl);
  const open=el('button','Buka Inspector');open.type='button';open.className='bs-popup-open';open.onclick=()=>{closePopup();document.dispatchEvent(new CustomEvent('kriptoaman:inspect-bitcoin',{detail:{txid:t.txid}}));};popup.append(open);popup.hidden=false;
  const shell=q('.bs-map-shell'),box=shell.getBoundingClientRect(),x=point.clientX-box.left,y=point.clientY-box.top;
  popup.style.left=Math.max(8,Math.min(x+12,shell.clientWidth-popup.offsetWidth-8))+'px';
  const preferred=y+12;popup.style.top=Math.max(8,Math.min(preferred+popup.offsetHeight>shell.clientHeight?y-popup.offsetHeight-12:preferred,shell.clientHeight-popup.offsetHeight-8))+'px';
 }
 q('.bs-map-viewport').addEventListener('scroll',closePopup,{passive:true});section.addEventListener('keydown',e=>{if(e.key==='Escape')closePopup();});
 const color=t=>{const f=t.feeRate;if(f<1)return 'hsl('+Math.round(218-f*18)+' 72% '+Math.round(46+f*8)+'%)';if(f<5)return 'hsl('+Math.round(188-(f-1)*6)+' 66% '+Math.round(48+(f-1)*2)+'%)';if(f<20)return 'hsl('+Math.round(47-(f-5)*.7)+' 76% 62%)';return '#b28af2';};
 function partition(items,x,y,w,h){
  if(items.length===1){rects.push({t:items[0],x,y,w,h});return;}
  const total=items.reduce((s,t)=>s+t.virtualBytes,0);let acc=0,k=0;while(k<items.length-1&&acc<total/2){acc+=items[k].virtualBytes;k++;}k=Math.max(1,k);const share=acc/total;
  if(w>=h){partition(items.slice(0,k),x,y,w*share,h);partition(items.slice(k),x+w*share,y,w*(1-share),h);}else{partition(items.slice(0,k),x,y,w,h*share);partition(items.slice(k),x,y+h*share,w,h*(1-share));}
 }
 function draw(){
  if(!state||!ctx)return;const width=1000,height=780,dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);ctx.fillStyle='#020d16';ctx.fillRect(0,0,width,height);rects=[];
  partition([...state.transactions].sort((a,b)=>b.virtualBytes-a.virtualBytes),4,4,width-8,height-8);
  for(const r of rects){const tone=color(r.t);ctx.fillStyle=tone;if(r.w>24&&r.h>20){const glass=ctx.createLinearGradient(r.x,r.y,r.x+r.w,r.y+r.h);glass.addColorStop(0,tone);glass.addColorStop(1,'#092137');ctx.fillStyle=glass;}ctx.globalAlpha=.88;ctx.fillRect(r.x+.6,r.y+.6,Math.max(.4,r.w-1.2),Math.max(.4,r.h-1.2));ctx.globalAlpha=1;if(r.w>24&&r.h>20){ctx.strokeStyle='#d8faff4d';ctx.lineWidth=.8;ctx.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);}if(r.w>100&&r.h>48){ctx.fillStyle='#effcff';ctx.font='14px ui-monospace,monospace';ctx.fillText(r.t.feeRate.toFixed(1)+' sat/vB',r.x+7,r.y+22);}}
  const active=rects.find(r=>r.t.txid===selected?.txid);if(active){ctx.strokeStyle='#f7dfa0';ctx.lineWidth=3;ctx.strokeRect(active.x+1.5,active.y+1.5,Math.max(1,active.w-3),Math.max(1,active.h-3));}
 }
 function select(t,point){
  selected=t;draw();const box=q('#bs-detail');box.replaceChildren();box.append(el('span',t.coinbase?'COINBASE · DALAM BLOK':'TRANSAKSI · DALAM BLOK','bs-detail-badge'));
  const dl=el('dl');for(const [label,value]of [['Hash',t.txid],['Nilai output',btc(t.outputSats)],['Biaya',btc(t.feeSats)],['Fee rate',t.feeRate.toFixed(2)+' sat/vB'],['Ukuran virtual',fmt(t.virtualBytes)+' vB'],['Blok',String(state.block.height)]])dl.append(el('dt',label),el('dd',value));box.append(dl);
  const b=el('button','Buka di Transaction Inspector');b.type='button';b.onclick=()=>document.dispatchEvent(new CustomEvent('kriptoaman:inspect-bitcoin',{detail:{txid:t.txid}}));box.append(b);
  const a=el('a','Verifikasi di explorer ↗');a.href='https://mempool.space/tx/'+t.txid;a.target='_blank';a.rel='noopener noreferrer';box.append(a);
  const option=[...q('#bs-select').options].find(o=>o.value===t.txid);if(option)q('#bs-select').value=t.txid;else q('#bs-select').selectedIndex=-1;
  if(point)showPopup(t,point);else closePopup();
 }
 canvas.onclick=e=>{if(!state)return;const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*1000/b.width,y=(e.clientY-b.top)*780/b.height;const r=rects.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);if(r)select(r.t,e);};
 function render(data){
  state=data;zoom(1,true);age();section.dataset.state='available';q('#bs-content').hidden=false;q('#bs-blocks').replaceChildren();
  for(const block of [...data.blocks].reverse()){const b=el('button',undefined,'bs-block');b.type='button';b.setAttribute('aria-pressed',String(block.hash===data.block.hash));b.append(el('span','BLOK TERAMATI'),el('strong',fmt(block.height)),el('small',fmt(block.transactionCount)+' transaksi'),el('small',(block.weight/4000000*100).toFixed(1)+'% kapasitas bobot'),el('time',new Date(block.timestamp*1000).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'})+' WIB'));b.onclick=()=>load(block.hash);q('#bs-blocks').append(b);}
  q('#bs-metrics').replaceChildren();for(const [label,value]of [['Transaksi dalam peta',fmt(data.transactions.length)],['Total biaya blok',btc(data.totalFeeSats)],['Bobot blok',fmt(data.block.weight)+' WU']]){const card=el('div');card.append(el('small',label),el('strong',value));q('#bs-metrics').append(card);}
  q('#bs-map-title').textContent='Blok '+fmt(data.block.height)+' · '+fmt(data.transactions.length)+' transaksi';
  const sorted=[...data.transactions].sort((a,b)=>b.virtualBytes-a.virtualBytes);q('#bs-select').replaceChildren();for(const t of sorted.slice(0,40)){const o=el('option',t.txid.slice(0,12)+'… · '+fmt(t.virtualBytes)+' vB');o.value=t.txid;q('#bs-select').append(o);}q('#bs-select').onchange=()=>{const t=data.transactions.find(t=>t.txid===q('#bs-select').value);if(t)select(t);};
  const t=data.transactions.find(t=>t.txid===selected?.txid)||sorted.find(t=>!t.coinbase)||sorted[0];select(t);
  q('#bs-status').textContent='Snapshot blok tersedia · Pilih kotak untuk melihat transaksi nyata.';
  q('#bs-source').textContent=data.source+' · Diambil '+new Date(data.retrievedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
 }
 async function load(hash){
  if(busy)return;busy=true;started=Date.now();const id=++requestId;ctl=new AbortController();const active=ctl,timer=setTimeout(()=>active.abort(),18000);q('#bs-refresh').disabled=true;q('#bs-status').textContent='Membaca blok dan ringkasan transaksi dari sumber…';
  try{const r=await fetch('/api/bitcoin-blockspace'+(hash?'?block='+hash:''),{signal:active.signal});const d=await r.json();if(id!==requestId)return;if(!r.ok||d.status!=='available'||!HASH.test(d.block?.hash)||!Array.isArray(d.transactions)||!d.transactions.length)throw Error();render(d);}catch{if(id===requestId)q('#bs-status').textContent=state?'Snapshot tersimpan aktif · Pembaruan memerlukan respons sumber.':'Sinkronisasi blok memerlukan respons sumber · Pilih Perbarui blok.';}finally{clearTimeout(timer);busy=false;q('#bs-refresh').disabled=false;}
 }
 q('#bs-refresh').onclick=()=>{if(Date.now()-started<15000){q('#bs-status').textContent='Pembaruan berikutnya tersedia setelah 15 detik.';return;}load();};
 window.addEventListener('pagehide',()=>{ctl?.abort();clearInterval(ageTimer);},{once:true});load();
}
const existing=document.querySelector('#transaction-inspector');if(existing)mount(existing);else{const observer=new MutationObserver(()=>{const n=document.querySelector('#transaction-inspector');if(n){observer.disconnect();mount(n);}});observer.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});}

