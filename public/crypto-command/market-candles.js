export function validateCandles(data){if(!Array.isArray(data))return [];return data.filter(r=>[r.time,r.open,r.high,r.low,r.close].every(Number.isFinite)&&r.open>0&&r.close>0&&r.low>0&&r.high>=Math.max(r.open,r.close,r.low)&&r.low<=Math.min(r.open,r.close));}
export function ema(rows,period){let prev=rows[0]?.close??0;return rows.map(r=>(prev=r.close*2/(period+1)+prev*(1-2/(period+1))));}
export function volumeStats(rows){const values=rows.map(r=>Number.isFinite(r.volume)&&r.volume>=0?r.volume:null);return {values,count:values.filter(v=>v!==null).length,max:Math.max(0,...values.filter(v=>v!==null))};}
// Reserve room for actual formatted labels, including large and fractional quotes.
export function priceAxisPadding(labels,measure,width){const needed=Math.ceil(Math.max(0,...labels.map(measure)))+16;return Math.min(Math.max(0,width-40),Math.max(64,needed));}
function mount(){
 const root=document.querySelector('.focus-panel');if(!root)return;
 root.id='market-structure';const line=root.querySelector('.line-chart');
 const controls=document.createElement('div');controls.className='candle-controls';controls.innerHTML='<div aria-label="Jenis grafik"><button data-chart="candles" aria-pressed="true">Candle</button><button data-chart="line" aria-pressed="false">Garis</button></div><div aria-label="Rentang waktu candle"><button data-minutes="15" aria-pressed="false">15M</button><button data-minutes="60" aria-pressed="true">1H</button><button data-minutes="240" aria-pressed="false">4H</button><button data-minutes="1440" aria-pressed="false">1D</button><button type="button" class="candle-expand" aria-pressed="false">Layar penuh</button></div>';
 const wrap=document.createElement('div');wrap.className='market-candle-wrap';wrap.innerHTML='<img class="candle-watermark" src="/brand/kriptoaman-mark-premium.webp" alt="" aria-hidden="true"><canvas id="market-candles" role="img" tabindex="0" aria-label="Candlestick Kraken Spot dengan EMA 20 dan EMA 50"></canvas><div class="candle-readout" aria-live="polite"></div><div class="candle-volume-head"><span>Volume</span><output class="candle-volume-value">—</output></div><canvas id="market-volume" role="img" aria-label="Volume per candle"></canvas>';
 const legend=document.createElement('p');legend.className='candle-legend';legend.innerHTML='<span>● Naik</span><span>● Turun</span><span>● EMA 20</span><span>● EMA 50</span><small>OHLC · Kraken Spot</small>';
 line.before(controls,legend,wrap);line.setAttribute('hidden','');
 const canvas=wrap.querySelector('#market-candles'),ctx=canvas.getContext('2d'),readout=wrap.querySelector('.candle-readout'),volumeCanvas=wrap.querySelector('#market-volume'),volumeCtx=volumeCanvas.getContext('2d'),volumeValue=wrap.querySelector('.candle-volume-value'),expand=controls.querySelector('.candle-expand');
 let expanded=false,savedOverflow='',previousFocus=null;
 let minutes=60,rows=[],current={code:'BTC'},hover=-1,width=0,height=0,chart='candles',axisRight=64,requestId=0,busy=false,lastStart=0,controller;
 const source=document.createElement('p');source.className='subtle market-source';source.setAttribute('aria-live','polite');source.textContent='Kraken Spot · Sinkronisasi…';wrap.after(source);
 const format=n=>n.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:n<1?6:2});
 function drawVolume(){if(!volumeCtx||!width)return;const h=84;volumeCtx.clearRect(0,0,width,h);const stats=volumeStats(rows),selected=rows[Math.max(0,hover<0?rows.length-1:hover)],v=selected?.volume;volumeValue.textContent=Number.isFinite(v)&&v>=0?format(v)+' '+current.code:'—';volumeCanvas.setAttribute('aria-label','Volume '+current.code+' per candle · '+stats.count+' data');if(!stats.count)return;const span=Math.max(1,width-8-axisRight)/rows.length,bw=Math.max(1,span*.65);for(let i=0;i<rows.length;i++){const value=stats.values[i];if(value===null)continue;const bar=stats.max?value/stats.max*58:0;volumeCtx.fillStyle=rows[i].close>=rows[i].open?'#27dfb388':'#f2739688';volumeCtx.fillRect(8+(i+.5)*span-bw/2,h-12-bar,bw,bar);}volumeCtx.strokeStyle='#24425660';volumeCtx.beginPath();volumeCtx.moveTo(8,h-11);volumeCtx.lineTo(width-axisRight,h-11);volumeCtx.stroke();}

 function draw(){if(!ctx||!width)return;ctx.clearRect(0,0,width,height);if(!rows.length){axisRight=64;drawVolume();readout.textContent='';ctx.fillStyle='#9fb6c9';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText(busy?'Sinkronisasi candle…':'Sinkronisasi candle',width/2,height/2);return;}
  const low=Math.min(...rows.map(r=>r.low)),high=Math.max(...rows.map(r=>r.high)),range=(high-low)||1,lo=low-range*.07,hi=high+range*.07;
  const labels=Array.from({length:5},(_,i)=>format(hi-i*(hi-lo)/4));ctx.font='11px ui-monospace,monospace';axisRight=priceAxisPadding(labels,label=>ctx.measureText(label).width,width);
  const selected=rows[Math.max(0,hover<0?rows.length-1:hover)];readout.textContent=current.code+' · O '+format(selected.open)+'  H '+format(selected.high)+'  L '+format(selected.low)+'  C '+format(selected.close);
  const pad={left:8,right:axisRight,top:Math.max(22,readout.offsetHeight+10),bottom:32},cw=Math.max(1,width-pad.left-pad.right),ch=Math.max(1,height-pad.top-pad.bottom);drawVolume();
  const y=p=>pad.top+(hi-p)/(hi-lo)*ch,x=i=>pad.left+(i+.5)/rows.length*cw,bw=Math.max(1,cw/rows.length*.65);
  ctx.font='11px ui-monospace,monospace';ctx.textAlign='right';
  for(let i=0;i<5;i++){const py=pad.top+i*ch/4;ctx.strokeStyle='#24425660';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(pad.left,py);ctx.lineTo(width-pad.right,py);ctx.stroke();ctx.fillStyle='#8fa9bc';ctx.fillText(labels[i],width-8,py+4);}
  if(chart==='line'){ctx.strokeStyle='#36d9f3';ctx.lineWidth=1.7;ctx.beginPath();rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r.close)):ctx.moveTo(x(i),y(r.close)));ctx.stroke();}
  if(chart==='candles')for(let i=0;i<rows.length;i++){const r=rows[i],px=x(i);ctx.fillStyle=ctx.strokeStyle=r.close>=r.open?'#27dfb3':'#f27396';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,y(r.high));ctx.lineTo(px,y(r.low));ctx.stroke();ctx.fillRect(px-bw/2,y(Math.max(r.open,r.close)),bw,Math.max(1,Math.abs(y(r.open)-y(r.close))));}
  for(const [period,color]of [[20,'#36d9f3'],[50,'#eaca71']]){ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ema(rows,period).forEach((p,i)=>i?ctx.lineTo(x(i),y(p)):ctx.moveTo(x(i),y(p)));ctx.stroke();}
  ctx.textAlign='center';ctx.fillStyle='#8fa9bc';const ticks=Math.max(2,Math.min(4,Math.floor(cw/105)));for(let k=0;k<ticks;k++){const i=Math.round(k*(rows.length-1)/(ticks-1)),date=new Date(rows[i].time),options=minutes>=240?{day:'2-digit',month:'2-digit'}:{hour:'2-digit',minute:'2-digit'};ctx.fillText(date.toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...options}),Math.max(28,Math.min(width-pad.right-22,x(i))),height-10);}

  if(hover>=0){ctx.setLineDash([3,4]);ctx.strokeStyle='#b1cddc80';ctx.beginPath();ctx.moveTo(x(hover),pad.top);ctx.lineTo(x(hover),height-pad.bottom);ctx.stroke();ctx.setLineDash([]);}
 }
 function resize(){const d=Math.min(devicePixelRatio||1,2);width=wrap.clientWidth;if(!width)return;height=expanded?Math.max(280,Math.min(650,Math.round(innerHeight*.52))):300;canvas.style.height=height+'px';volumeCanvas.width=Math.round(width*d);volumeCanvas.height=84*d;volumeCtx?.setTransform(d,0,0,d,0,0);canvas.width=Math.round(width*d);canvas.height=height*d;ctx?.setTransform(d,0,0,d,0,0);draw();}


 function setExpanded(value){if(value===expanded)return;expanded=value;root.classList.toggle('candle-expanded',value);expand.textContent=value?'Tutup layar penuh':'Layar penuh';expand.setAttribute('aria-pressed',String(value));if(value){previousFocus=document.activeElement;savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Grafik '+current.code);expand.focus();}else{document.body.style.overflow=savedOverflow;root.removeAttribute('role');root.removeAttribute('aria-modal');root.removeAttribute('aria-label');previousFocus?.focus();}resize();}
 expand.onclick=async()=>{if(expanded){if(document.fullscreenElement===root)await document.exitFullscreen().catch(()=>{});setExpanded(false);return;}setExpanded(true);try{await root.requestFullscreen?.();}catch{/* Expanded chart remains available when native fullscreen is unsupported. */}};
 document.addEventListener('fullscreenchange',()=>{if(expanded&&!document.fullscreenElement)setExpanded(false);resize();});
 document.addEventListener('keydown',e=>{if(!expanded)return;if(e.key==='Escape'){setExpanded(false);}if(e.key==='Tab'){const nodes=[...root.querySelectorAll('button:not([disabled]),a[href],canvas[tabindex]')].filter(n=>n.getClientRects().length),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
 window.addEventListener('resize',resize);
 const intervals={15:'15m',60:'1h',240:'4h',1440:'1d'};
 const clock=t=>new Date(t).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false});
 async function update(asset=current,force=false){
  const changed=asset.code!==current.code;current=asset;if(busy&&!force&&!changed)return;if(!force&&!changed&&Date.now()-lastStart<15000)return;
  controller?.abort();controller=new AbortController();const id=++requestId;busy=true;lastStart=Date.now();rows=[];hover=-1;source.textContent='Memeriksa Kraken Spot · '+current.code+' · '+intervals[minutes];draw();
  try{const r=await fetch('/api/intelligence-market?asset='+encodeURIComponent(current.code)+'&interval='+intervals[minutes],{signal:controller.signal,cache:'no-store'});const data=await r.json();if(id!==requestId)return;if(!r.ok)throw Error('source');
   const normalized=validateCandles(data.candles);rows=normalized;document.dispatchEvent(new CustomEvent('kriptoaman:market-data',{detail:data}));
   const latest=rows.at(-1);source.textContent=data.source+' · '+data.pair+' · '+intervals[minutes]+' · '+clock(data.retrievedAt)+' WIB'+(latest?' · '+rows.length+' candle · '+(latest.closed?'ditutup':'berjalan'):' · Sinkronisasi');
   legend.querySelector('small').textContent='OHLC · '+data.quote;canvas.setAttribute('aria-label','Grafik '+data.pair+' dari Kraken Spot; interval '+intervals[minutes]);
  }catch(e){if(id!==requestId||e.name==='AbortError')return;rows=[];source.textContent='Kraken Spot · Sinkronisasi';document.dispatchEvent(new CustomEvent('kriptoaman:market-data',{detail:{tickers:[],retrievedAt:Date.now(),status:'unavailable'}}));}
  finally{if(id===requestId){busy=false;draw();}}
 }
 controls.querySelectorAll('[data-chart]').forEach(b=>b.onclick=()=>{chart=b.dataset.chart;controls.querySelectorAll('[data-chart]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();});
 controls.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{minutes=Number(b.dataset.minutes);controls.querySelectorAll('[data-minutes]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));void update(current,true);});
 canvas.onpointermove=e=>{const b=canvas.getBoundingClientRect();hover=Math.max(0,Math.min(rows.length-1,Math.floor((e.clientX-b.left-8)/Math.max(1,width-8-axisRight)*rows.length)));draw();};canvas.onpointerleave=()=>{hover=-1;draw();};canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();hover=Math.max(0,Math.min(rows.length-1,(hover<0?rows.length-1:hover)+(e.key==='ArrowLeft'?-1:1)));draw();}};
 document.addEventListener('kriptoaman:focus-asset',e=>void update(e.detail));new ResizeObserver(resize).observe(wrap);
 void update(current,true);resize();
 const timer=setInterval(()=>{if(!document.hidden)void update(current,true);},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastStart>60000)void update(current,true);});window.addEventListener('pagehide',()=>{clearInterval(timer);controller?.abort();},{once:true});
}
if(typeof document!=='undefined')mount();

