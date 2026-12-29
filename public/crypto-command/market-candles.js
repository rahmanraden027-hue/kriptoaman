// Illustrative OHLC geometry, bound to the existing asset model; never presented as market history.
export function modelCandles(price,code,minutes=60,count=72){
 let seed=[...code].reduce((n,c)=>n*31+c.charCodeAt(0),minutes)>>>0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 let close=price*.97;const end=Math.floor(Date.now()/(minutes*60000))*minutes*60000;
 const rows=Array.from({length:count},(_,i)=>{const open=close;close=open*(1+(rand()-.46)*.014);return{time:end-(count-i)*minutes*60000,open,close,high:Math.max(open,close)*(1+rand()*.005),low:Math.min(open,close)*(1-rand()*.005)};});
 const factor=price/rows.at(-1).close;return rows.map(r=>({...r,open:r.open*factor,close:r.close*factor,high:r.high*factor,low:r.low*factor}));
}
export function ema(rows,period){let prev=rows[0]?.close??0;return rows.map(r=>(prev=r.close*2/(period+1)+prev*(1-2/(period+1))));}
function mount(){
 const root=document.querySelector('.focus-panel');if(!root)return;
 root.id='market-structure';const line=root.querySelector('.line-chart');
 const controls=document.createElement('div');controls.className='candle-controls';controls.innerHTML='<div aria-label="Jenis grafik"><button data-chart="candles" aria-pressed="true">Candle</button><button data-chart="line" aria-pressed="false">Garis</button></div><div aria-label="Rentang waktu candle"><button data-minutes="15" aria-pressed="false">15M</button><button data-minutes="60" aria-pressed="true">1H</button><button data-minutes="240" aria-pressed="false">4H</button><button data-minutes="1440" aria-pressed="false">1D</button></div>';
 const wrap=document.createElement('div');wrap.className='market-candle-wrap';wrap.innerHTML='<img class="candle-watermark" src="/brand/kriptoaman-mark-premium.webp" alt="" aria-hidden="true"><canvas id="market-candles" role="img" tabindex="0" aria-label="Candlestick model analitik dengan EMA 20 dan EMA 50"></canvas><div class="candle-readout" aria-live="polite"></div>';
 const legend=document.createElement('p');legend.className='candle-legend';legend.innerHTML='<span>● Naik</span><span>● Turun</span><span>● EMA 20</span><span>● EMA 50</span><small>OHLC · Model Analitik</small>';
 line.before(controls,legend,wrap);line.setAttribute('hidden','');
 const canvas=wrap.querySelector('canvas'),ctx=canvas.getContext('2d'),readout=wrap.querySelector('.candle-readout');
 let minutes=60,rows=[],current={code:'BTC',price:49653.74},hover=-1,width=0,height=0;
 const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:n<1?6:2});
 function draw(){if(!ctx||!width||!rows.length)return;ctx.clearRect(0,0,width,height);const pad={left:8,right:64,top:22,bottom:32},cw=width-pad.left-pad.right,ch=height-pad.top-pad.bottom;
  const low=Math.min(...rows.map(r=>r.low)),high=Math.max(...rows.map(r=>r.high)),range=(high-low)||1,lo=low-range*.07,hi=high+range*.07;
  const y=p=>pad.top+(hi-p)/(hi-lo)*ch,x=i=>pad.left+(i+.5)/rows.length*cw,bw=Math.max(1,cw/rows.length*.65);
  ctx.font='11px ui-monospace,monospace';ctx.textAlign='left';
  for(let i=0;i<5;i++){const py=pad.top+i*ch/4;ctx.strokeStyle='#24425660';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(pad.left,py);ctx.lineTo(width-pad.right,py);ctx.stroke();ctx.fillStyle='#8fa9bc';ctx.fillText(format(hi-i*(hi-lo)/4),width-pad.right+6,py+4);}
  for(let i=0;i<rows.length;i++){const r=rows[i],px=x(i);ctx.fillStyle=ctx.strokeStyle=r.close>=r.open?'#27dfb3':'#f27396';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,y(r.high));ctx.lineTo(px,y(r.low));ctx.stroke();ctx.fillRect(px-bw/2,y(Math.max(r.open,r.close)),bw,Math.max(1,Math.abs(y(r.open)-y(r.close))));}
  for(const [period,color]of [[20,'#36d9f3'],[50,'#eaca71']]){ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ema(rows,period).forEach((p,i)=>i?ctx.lineTo(x(i),y(p)):ctx.moveTo(x(i),y(p)));ctx.stroke();}
  ctx.textAlign='center';ctx.fillStyle='#8fa9bc';const ticks=Math.max(2,Math.min(4,Math.floor(cw/105)));for(let k=0;k<ticks;k++){const i=Math.round(k*(rows.length-1)/(ticks-1)),date=new Date(rows[i].time),options=minutes>=240?{day:'2-digit',month:'2-digit'}:{hour:'2-digit',minute:'2-digit'};ctx.fillText(date.toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...options}),Math.max(28,Math.min(width-pad.right-22,x(i))),height-10);}
  const selected=rows[Math.max(0,hover<0?rows.length-1:hover)];readout.textContent=current.code+' · O '+format(selected.open)+'  H '+format(selected.high)+'  L '+format(selected.low)+'  C '+format(selected.close);
  if(hover>=0){ctx.setLineDash([3,4]);ctx.strokeStyle='#b1cddc80';ctx.beginPath();ctx.moveTo(x(hover),pad.top);ctx.lineTo(x(hover),height-pad.bottom);ctx.stroke();ctx.setLineDash([]);}
 }
 function resize(){const b=wrap.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);width=b.width;height=300;canvas.width=Math.round(width*d);canvas.height=height*d;ctx?.setTransform(d,0,0,d,0,0);draw();}
 function update(asset){current=asset;rows=modelCandles(asset.price,asset.code,minutes);hover=-1;draw();}
 controls.querySelectorAll('[data-chart]').forEach(b=>b.onclick=()=>{const candles=b.dataset.chart==='candles';wrap.hidden=legend.hidden=!candles;line.toggleAttribute('hidden',candles);controls.querySelectorAll('[data-chart]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(candles)resize();});
 controls.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{minutes=Number(b.dataset.minutes);controls.querySelectorAll('[data-minutes]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));update(current);});
 canvas.onpointermove=e=>{const b=canvas.getBoundingClientRect();hover=Math.max(0,Math.min(rows.length-1,Math.floor((e.clientX-b.left-8)/(width-72)*rows.length)));draw();};canvas.onpointerleave=()=>{hover=-1;draw();};canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();hover=Math.max(0,Math.min(rows.length-1,(hover<0?rows.length-1:hover)+(e.key==='ArrowLeft'?-1:1)));draw();}};
 document.addEventListener('kriptoaman:focus-asset',e=>update(e.detail));new ResizeObserver(resize).observe(wrap);
 update(current);resize();
}
if(typeof document!=='undefined')mount();
