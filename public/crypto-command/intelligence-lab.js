import {CHAIN_SOURCES} from './chain-sources.js';
import {coinImage} from './coin-branding.js';

// An integrated view of the already validated read-only market and chain feeds.
// No provider fetch, wallet access, fabricated transaction clusters or AI inference.
const CODES=['BTC','ETH','SOL','BNB','XRP','TRX','USDT','USDC'];
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const time=(v)=>new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
const fmt=n=>integer(n)?n.toLocaleString('id-ID'):'—';
const compact=id=>id.slice(0,10)+'…'+id.slice(-8);
const price=n=>Number.isFinite(n)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n<1?6:2}).format(n):'—';
// One visual source per configured asset/network. Missing sources never emit a data path.
export function flowSourceNodes(chains,rows){
 const byChain=new Map(chains.map(d=>[d.network,d])),byMarket=new Map(rows.map(d=>[d.code,d]));
 return [...CODES.map(code=>{const d=byMarket.get(code);return {key:'market:'+code,group:'market',code,color:'#51d7dc',status:d?'ready':'pending',value:d?price(d.price):'—',detail:d?'Kraken Spot · '+time(d.observedAt):'Menunggu observasi Kraken Spot'};}),
 ...Object.entries(CHAIN_SOURCES).map(([code,c])=>{const d=byChain.get(code);return {key:'chain:'+code,group:'chain',code,color:c.color,status:d?(d.status==='PARTIAL'?'partial':'ready'):'pending',value:d?fmt(d.height):'—',detail:d?c.unit+' · '+d.source+' · '+time(d.observedAt)+(d.status==='PARTIAL'?' · Header / slot':' · '+fmt(d.txCount)+' transaksi'):'Menunggu observasi '+c.name};})];
}
export function flowLinks(sources){
 const active=sources.filter(n=>n.status!=='pending');
 const links=active.map(n=>({from:n.key,to:n.group,color:n.status==='partial'?'#ebc86e':n.color}));
 for(const group of ['market','chain'])if(active.some(n=>n.group===group))links.push({from:group,to:'validate',color:group==='market'?'#51d7dc':'#a695ff'});
 if(active.length)links.push({from:'validate',to:'coverage',color:'#a695ff'},{from:'coverage',to:'output',color:'#51d7dc'});
 return links;
}
export function freshObservation(raw,network,now=Date.now()){
 const c=Object.hasOwn(CHAIN_SOURCES,network)?CHAIN_SOURCES[network]:null;
 if(!c||raw?.network!==network||!['OBSERVED','PARTIAL'].includes(raw.status)||!integer(raw.height)||!c.providers.some(p=>p.source===raw.source&&p.url===raw.sourceUrl))return null;
 const at=Date.parse(raw.observedAt);if(!Number.isFinite(at)||at>now+30000||now-at>=(c.maxAge||120000))return null;
 if((c.evm&&raw.chainId!==c.chainId)||(c.native&&raw.chainIdentity!==c.identity)||!Number.isFinite(raw.responseMs)||raw.responseMs<0||raw.responseMs>30000)return null;
 if(raw.status==='PARTIAL'){
  const slot=network==='SOL'&&raw.coverage==='finalized-slot-only'&&raw.blockHash===null;
  const header=c.partialCoverage==='header-only'&&raw.coverage==='header-only'&&typeof raw.blockHash==='string'&&c.hash.test(raw.blockHash);
  if((!slot&&!header)||raw.txCount!==null||!Array.isArray(raw.ids)||raw.ids.length)return null;
 }else if(!integer(raw.txCount)||typeof raw.blockHash!=='string'||!c.hash.test(raw.blockHash)||!Array.isArray(raw.ids)||raw.ids.length!==Math.min(raw.txCount,16)||new Set(raw.ids).size!==raw.ids.length||raw.ids.some(id=>typeof id!=='string'||!c.tx.test(id)))return null;
 return {...raw,ids:[...raw.ids],ageSeconds:Math.floor(Math.max(0,now-at)/1000)};
}
export function labMarketRows(data,now=Date.now()){
 if(data?.source!=='Kraken Spot')return [];
 const seen=new Set();return (Array.isArray(data.tickers)?data.tickers:[]).filter(t=>{
  if(!CODES.includes(t?.code)||seen.has(t.code)||t.source!=='Kraken Spot'||!Number.isFinite(t.price)||t.price<=0||!Number.isFinite(t.observedAt)||t.observedAt>now+60000||now-t.observedAt>180000)return false;
  seen.add(t.code);return true;
 });
}
export function labState(observations={},market=null,now=Date.now()){
 const chains=Object.keys(CHAIN_SOURCES).map(n=>freshObservation(observations[n],n,now)).filter(Boolean);
 const rows=labMarketRows(market,now),complete=chains.filter(x=>x.status==='OBSERVED').length;
 return {sol:chains.find(x=>x.network==='SOL')||null,chains:chains.length,complete,headers:chains.length-complete,totalChains:Object.keys(CHAIN_SOURCES).length,marketCount:rows.length,marketAt:rows.length?Math.max(...rows.map(x=>x.observedAt)):null,chainAt:chains.length?Math.max(...chains.map(x=>Date.parse(x.observedAt))):null,sources:flowSourceNodes(chains,rows),aiConnected:false};
}
const node=(kind,label,value,status,detail)=>({kind,label,value,status,detail});
export function pipelineNodes(s){
 const available=s.marketCount+s.chains>0;
 return [node('market','Market input',s.marketCount+'/8 aset',s.marketCount===8?'ready':s.marketCount?'partial':'pending',s.marketAt?'Kraken Spot · '+time(s.marketAt):'Menunggu observasi Kraken Spot'),
  node('chain','On-chain input',s.chains+'/'+s.totalChains+' jaringan',s.chains===s.totalChains?'ready':s.chains?'partial':'pending',s.chainAt?'Observasi terbaru · '+time(s.chainAt):'Menunggu observasi jaringan'),
  node('validate','Validasi sumber',available?'Data teramati':'Menunggu sumber',available?'ready':'pending','Hanya observasi yang lolos identitas, bentuk data, dan batas usia sumber.'),
  node('coverage','Kualitas data',s.complete+' lengkap · '+s.headers+' header',s.chains===s.totalChains&&s.headers===0?'ready':available?'partial':'pending','Header atau slot tidak dianggap sebagai data transaksi lengkap.'),
  node('output','Observasi',available?'Tersedia ditinjau':'Menunggu sumber',available?'ready':'pending','Tinjauan berbasis sumber; bukan rekomendasi perdagangan atau keputusan AI.'),
  node('ai','KRAI-R AI','Tahap integrasi','pending','Peta alur analitik; inferensi AI belum terhubung pada panel ini.')];
}

const instances=new WeakMap();
export function renderIntelligenceLab({panel,observations,explorerUrl,now=Date.now()}){
 if(!panel)return;
 let instance=instances.get(panel);if(!instance){instance=mount(panel,explorerUrl);instances.set(panel,instance);}
 instance.update(observations,now);
}
function mount(parent,explorerUrl){
 const root=document.createElement('section');root.id='intelligence-lab';root.className='ka-lab';root.setAttribute('aria-label','KriptoAman Intelligence Lab');
 if(!document.querySelector('link[data-ka-lab]')){const css=document.createElement('link');css.rel='stylesheet';css.href='/crypto-command/intelligence-lab.css';css.dataset.kaLab='1';document.head.append(css);}
 root.innerHTML=`<header class="kal-header"><div class="kal-brand"><img src="/brand/kriptoaman-mark-premium.webp" alt="" width="42" height="42"><div><h2>Intelligence Lab</h2><span>KriptoAman · Source Intelligence</span></div></div><div class="kal-tabs" role="group" aria-label="Modul Intelligence Lab"><button type="button" data-lab-tab="solana" aria-pressed="true">Solana Pulse</button><button type="button" data-lab-tab="flow" aria-pressed="false">KRAI-R Flow</button></div></header>
 <div data-lab-pane="solana"><div class="kal-kpis"><div><small>Slot finalized</small><strong data-kal="slot">—</strong></div><div><small>Transaksi / slot</small><strong data-kal="transactions">—</strong></div><div><small>ID teramati</small><strong data-kal="samples">—</strong></div><div><small>Respons sumber</small><strong data-kal="latency">—</strong></div></div>
 <div class="kal-split"><div class="kal-visual"><div class="kal-visual-head"><strong>Solana Pulse</strong><span class="kal-status" data-kal="solStatus">Sinkronisasi</span></div><div class="kal-sphere"><canvas aria-label="Visualisasi spasial slot Solana dan ID transaksi yang teramati"></canvas><div class="kal-core"><span data-kal="solLogo"></span><b data-kal="coreSlot">—</b><small>FINALIZED SLOT</small></div></div><div class="kal-visual-toolbar"><span>Model spasial · Observasi sumber</span><div><button type="button" data-kal-action="pause" aria-pressed="false">Jeda</button><button type="button" data-kal-action="reset">Reset</button></div></div></div>
 <div class="kal-inspector"><h3>Node Inspector</h3><dl><div><dt>Sumber</dt><dd data-kal="source">—</dd></div><div><dt>Waktu observasi</dt><dd data-kal="observed">—</dd></div><div><dt>Usia observasi</dt><dd data-kal="age">—</dd></div><div><dt data-kal="idLabel">Hash blok</dt><dd><code data-kal="selectedId">—</code></dd></div></dl><a class="kal-link" data-kal="explorer" target="_blank" rel="noopener noreferrer" hidden>Buka explorer</a><p data-kal="solNote" class="kal-note"></p><div class="kal-ids" data-kal="ids" role="group" aria-label="ID transaksi Solana teramati"></div></div></div></div>
 <div data-lab-pane="flow" hidden><div class="kal-flow-head"><div><h3>KRAI-R Flow</h3><span>Alur observasi · Validasi sumber · Tinjauan</span></div><span class="kal-status" data-kal="flowStatus">Sinkronisasi</span></div><div class="kal-flow-visual kal-layered-flow"><canvas class="kal-fibers" aria-hidden="true"></canvas><div class="kal-source-deck"><div class="kal-source-block"><h4>Kraken Spot</h4><div class="kal-source-grid" data-kal-sources="market"></div></div><div class="kal-source-block"><h4>Blockchain</h4><div class="kal-source-grid" data-kal-sources="chain"></div></div></div><div class="kal-inputs" data-kal-group="input"></div><div class="kal-connector" aria-hidden="true"></div><div data-kal-group="validate"></div><div class="kal-connector" aria-hidden="true"></div><div data-kal-group="coverage"></div><div class="kal-connector" aria-hidden="true"></div><div data-kal-group="output"></div><div class="kal-ai-row" data-kal-group="ai"></div></div><div class="kal-flow-key"><span><i></i>Data lengkap / harga</span><span><i></i>Header / slot</span><span><i></i>Menunggu sumber</span></div><div class="kal-flow-inspect"><div><small>Processing node</small><strong data-kal="nodeLabel">Market input</strong></div><div><b data-kal="nodeValue">—</b><span data-kal="nodeDetail">—</span></div></div><p class="kal-note">Peta proses dari data teramati. Tidak menjalankan transaksi, scoring risiko, atau inferensi AI.</p></div>`;
 parent.append(root);
 const $=s=>root.querySelector(s),field=(key)=>$('[data-kal="'+key+'"]'),set=(key,value)=>{const e=field(key);if(e&&e.textContent!==String(value))e.textContent=value;};
 field('solLogo').append(coinImage('SOL'));
 const canvas=$('canvas'),ctx=canvas.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let tab='solana',paused=reduced.matches,angle=.4,lastFrame=0,raf=0,inView=false,observations={},market=window.kriptoamanMarketState||null,state=labState(),selectedId=null,selectedNode='market',idsKey='',targets=[],flowFrame=0;
 const pauseButton=$('[data-kal-action="pause"]');
 const updatePause=()=>{pauseButton.textContent=paused?'Lanjutkan':'Jeda';pauseButton.setAttribute('aria-pressed',String(paused));};updatePause();
 for(const button of root.querySelectorAll('[data-lab-tab]'))button.onclick=()=>{tab=button.dataset.labTab;root.querySelectorAll('[data-lab-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));root.querySelectorAll('[data-lab-pane]').forEach(p=>p.hidden=p.dataset.labPane!==tab);draw();schedule();queueFlow();};
 pauseButton.onclick=()=>{paused=!paused;updatePause();schedule();draw();};$('[data-kal-action="reset"]').onclick=()=>{angle=.4;draw();};
 function status(key,text,kind){set(key,text);field(key).dataset.state=kind;}
 function selectId(id){if(!state.sol?.ids.includes(id))return;selectedId=id;renderSol();draw();}
 function renderSol(){const d=state.sol,full=d?.status==='OBSERVED';if(!d?.ids.includes(selectedId))selectedId=null;
  set('slot',fmt(d?.height));set('coreSlot',fmt(d?.height));set('transactions',fmt(d?.txCount));set('samples',full?fmt(d.ids.length):'—');set('latency',d?Math.round(d.responseMs)+' ms':'—');set('source',d?d.source:'—');set('observed',d?time(d.observedAt):'—');set('age',d?d.ageSeconds+' detik':'—');
  status('solStatus',d?(full?'Blok & transaksi':'Slot finalized'):'Menunggu sumber',d?(full?'ready':'partial'):'pending');
  set('idLabel',selectedId?'ID transaksi':'Hash blok');set('selectedId',selectedId||d?.blockHash||'—');
  const href=d?explorerUrl('SOL',selectedId?'tx':'block',selectedId||d.height):null;const link=field('explorer');link.hidden=!href;if(href)link.href=href;else link.removeAttribute('href');
  set('solNote',!d?'Observasi terkini belum tersedia.':full?d.ids.length+' ID dari '+fmt(d.txCount)+' transaksi pada slot teramati.':'Data finalized slot tersedia; detail transaksi belum tersedia dari sumber.');
  const ids=d?.ids||[],key=ids.join('|');if(key!==idsKey){idsKey=key;field('ids').replaceChildren(...ids.map(id=>{const b=document.createElement('button');b.type='button';b.textContent=compact(id);b.title=id;b.dataset.txid=id;b.onclick=()=>selectId(id);return b;}));}
  for(const b of field('ids').children)b.setAttribute('aria-pressed',String(b.dataset.txid===selectedId));
 }
 const groups={market:'input',chain:'input',validate:'validate',coverage:'coverage',output:'output',ai:'ai'};
 const flowVisual=$('.kal-layered-flow'),flowCanvas=$('.kal-fibers'),flowCtx=flowCanvas.getContext('2d');
 function queueFlow(){if(flowFrame||tab!=='flow')return;flowFrame=requestAnimationFrame(()=>{flowFrame=0;paintFlow();});}
 function paintFlow(){
  if(!flowCtx||tab!=='flow'||document.hidden||getComputedStyle(flowCanvas).display==='none')return;
  const box=flowVisual.getBoundingClientRect(),w=box.width,h=box.height;if(w<10||h<10)return;
  const dpr=Math.min(devicePixelRatio||1,2);if(flowCanvas.width!==Math.round(w*dpr)||flowCanvas.height!==Math.round(h*dpr)){flowCanvas.width=Math.round(w*dpr);flowCanvas.height=Math.round(h*dpr);}
  flowCtx.setTransform(dpr,0,0,dpr,0,0);flowCtx.clearRect(0,0,w,h);
  const el=id=>id.includes(':')?root.querySelector('[data-kal-source="'+id+'"]'):root.querySelector('[data-kal-node="'+id+'"]');
  function anchor(e,side){const r=e.getBoundingClientRect();return {x:(side==='out'?r.right:r.left)-box.left,y:r.top+r.height/2-box.top};}
  const links=flowLinks(state.sources);
  for(const l of links){const source=el(l.from),target=el(l.to);if(!source||!target)continue;
   const a=anchor(source,'out'),b=anchor(target,'in');if(b.x-a.x<3)continue;
   const dx=b.x-a.x,c1=a.x+dx*.62,c2=b.x-dx*.62,selected=selectedNode===l.from||selectedNode===l.to,main=!l.from.includes(':');
   const path=()=>{flowCtx.beginPath();flowCtx.moveTo(a.x,a.y);flowCtx.bezierCurveTo(c1,a.y,c2,b.y,b.x,b.y);};
   path();flowCtx.strokeStyle=l.color;flowCtx.globalAlpha=selected?.28:main?.22:.11;flowCtx.lineWidth=selected?7:main?5:3.5;flowCtx.stroke();
   path();flowCtx.globalAlpha=selected?.98:main?.84:.48;flowCtx.lineWidth=selected?2:main?1.8:1;flowCtx.stroke();
   flowCtx.globalAlpha=selected?.98:.7;const t=.45,u=1-t,px=u*u*u*a.x+3*u*u*t*c1+3*u*t*t*c2+t*t*t*b.x,py=u*u*u*a.y+3*u*u*t*a.y+3*u*t*t*b.y+t*t*t*b.y;flowCtx.fillStyle=l.color;flowCtx.beginPath();flowCtx.arc(px,py,main?2.6:1.7,0,Math.PI*2);flowCtx.fill();
  }flowCtx.globalAlpha=1;
 }
 function renderFlow(){
  const nodes=pipelineNodes(state);
  for(const n of state.sources){
   let b=root.querySelector('[data-kal-source="'+n.key+'"]');
   if(!b){b=document.createElement('button');b.type='button';b.className='kal-source-node';b.dataset.kalSource=n.key;b.innerHTML='<i></i><b></b><small></small>';b.style.setProperty('--source-color',n.color);root.querySelector('[data-kal-sources="'+n.group+'"]').append(b);b.onclick=()=>{selectedNode=n.key;renderFlow();};}
   b.dataset.state=n.status;if(b.querySelector('b').textContent!==n.code)b.querySelector('b').textContent=n.code;if(b.querySelector('small').textContent!==n.value)b.querySelector('small').textContent=n.value;
   const name=n.code+' · '+n.value+' · '+n.detail;b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(n.key===selectedNode));
  }
  for(const n of nodes){let b=root.querySelector('[data-kal-node="'+n.kind+'"]');if(!b){b=document.createElement('button');b.type='button';b.className='kal-flow-node';b.dataset.kalNode=n.kind;b.innerHTML='<span class="kal-node-dot"></span><small></small><strong></strong>';root.querySelector('[data-kal-group="'+groups[n.kind]+'"]').append(b);b.onclick=()=>{selectedNode=n.kind;renderFlow();};}b.dataset.state=n.status;if(b.querySelector('small').textContent!==n.label)b.querySelector('small').textContent=n.label;if(b.querySelector('strong').textContent!==n.value)b.querySelector('strong').textContent=n.value;b.setAttribute('aria-pressed',String(n.kind===selectedNode));}
  const src=state.sources.find(x=>x.key===selectedNode),n=nodes.find(x=>x.kind===selectedNode)||nodes[0];set('nodeLabel',src?src.code+' · '+(src.group==='market'?'Market':'Blockchain'):n.label);set('nodeValue',src?src.value:n.value);set('nodeDetail',src?src.detail:n.detail);
  const available=state.marketCount+state.chains>0;root.dataset.flowState=available?'observed':'pending';status('flowStatus',available?'Data teramati':'Menunggu sumber',available?'ready':'pending');queueFlow();
 }
 function draw(){if(!ctx||tab!=='solana'||!inView)return;const rect=canvas.getBoundingClientRect();if(rect.width<10||rect.height<10)return;const dpr=Math.min(devicePixelRatio||1,2),w=rect.width,h=rect.height;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const cx=w/2,cy=h/2,r=Math.min(w*.42,h*.38);targets=[];
  const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.6);glow.addColorStop(0,'rgba(48,218,211,.19)');glow.addColorStop(.62,'rgba(42,65,117,.13)');glow.addColorStop(1,'rgba(4,12,26,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  // Pure wireframe geometry: no artificial transaction particles, volume or geography.
  const sr=r*.86,tilt=-.24,project=(lat,lon)=>{const p=lon+angle,x=Math.cos(lat)*Math.sin(p),yy=Math.sin(lat),z=Math.cos(lat)*Math.cos(p);return {x:cx+x*sr,y:cy+(yy*Math.cos(tilt)-z*Math.sin(tilt))*sr,z:yy*Math.sin(tilt)+z*Math.cos(tilt)};};
  const surface=ctx.createRadialGradient(cx-sr*.26,cy-sr*.3,0,cx,cy,sr);surface.addColorStop(0,'#0b3853a6');surface.addColorStop(.75,'#0a293c74');surface.addColorStop(1,'#0a182b10');ctx.beginPath();ctx.arc(cx,cy,sr,0,Math.PI*2);ctx.fillStyle=surface;ctx.fill();
  function wire(points){for(const front of [false,true]){ctx.beginPath();let drawing=false;for(const p of points){if((p.z>=0)!==front){drawing=false;continue;}if(drawing)ctx.lineTo(p.x,p.y);else{ctx.moveTo(p.x,p.y);drawing=true;}}ctx.strokeStyle=front?'#61e5e52f':'#5689b516';ctx.lineWidth=front?.85:.6;ctx.stroke();}}
  for(let j=-3;j<=3;j++){const lat=j*Math.PI/8;wire(Array.from({length:65},(_,i)=>project(lat,i/64*Math.PI*2)));}
  for(let j=0;j<12;j++){const lon=j*Math.PI/6;wire(Array.from({length:33},(_,i)=>project(-Math.PI/2+i*Math.PI/32,lon)));}
  ctx.beginPath();ctx.arc(cx,cy,sr,0,Math.PI*2);ctx.strokeStyle='#4ddfdc7a';ctx.lineWidth=1.4;ctx.shadowBlur=10;ctx.shadowColor='#31c9dc';ctx.stroke();ctx.shadowBlur=0;
  // Geometry is an explicitly labelled model, never network topology or value movement.
  for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(cx,cy,r*(.7+i*.12),r*(.30+i*.095),angle*.33+i*Math.PI/4.8,0,Math.PI*2);ctx.strokeStyle=i%2?'rgba(165,138,255,.36)':'rgba(80,215,220,.35)';ctx.lineWidth=1.2;ctx.stroke();}
  for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(cx,cy,r*(.46+i*.28),0,Math.PI*2);ctx.setLineDash(i===2?[3,7]:[]);ctx.strokeStyle='rgba(95,200,225,.22)';ctx.lineWidth=1;ctx.stroke();}ctx.setLineDash([]);
  const ids=state.sol?.status==='OBSERVED'?state.sol.ids:[];ids.forEach((id,i)=>{const a=angle+i*2*Math.PI/Math.max(ids.length,1),spread=.77+(i%3)*.10,x=cx+Math.cos(a)*r*spread,y=cy+Math.sin(a)*r*spread*.68;const active=id===selectedId;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r*.36,cy+Math.sin(a)*r*.26);ctx.lineTo(x,y);ctx.strokeStyle=active?'rgba(235,200,110,.9)':'rgba(72,224,193,.26)';ctx.stroke();ctx.beginPath();ctx.arc(x,y,active?6:3.8,0,Math.PI*2);ctx.fillStyle=active?'#ebc86e':'#48e0c1';ctx.shadowBlur=11;ctx.shadowColor=ctx.fillStyle;ctx.fill();ctx.shadowBlur=0;targets.push({x,y,id});});
 }
 function tick(t){raf=0;if(paused||!inView||tab!=='solana'||document.hidden)return;if(t-lastFrame>=40){angle=(angle+.012)%(Math.PI*2);lastFrame=t;draw();}schedule();}
 function schedule(){if(raf){cancelAnimationFrame(raf);raf=0;}if(!paused&&inView&&tab==='solana'&&!document.hidden)raf=requestAnimationFrame(tick);}
 canvas.addEventListener('click',e=>{const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;const nearest=[...targets].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(nearest&&Math.hypot(nearest.x-x,nearest.y-y)<22)selectId(nearest.id);});
 const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting||false;draw();schedule();}):null;if(io)io.observe(root);else inView=true;
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(draw):null;ro?.observe(canvas);const flowResize=typeof ResizeObserver==='function'?new ResizeObserver(queueFlow):null;flowResize?.observe(flowVisual);
 const onMarket=e=>{market=e.detail;update(observations);};document.addEventListener('kriptoaman:market-data',onMarket);
 const visibility=()=>{draw();schedule();queueFlow();};document.addEventListener('visibilitychange',visibility);
 const onReduce=e=>{if(e.matches){paused=true;updatePause();schedule();draw();}};reduced.addEventListener('change',onReduce);
 window.addEventListener('pagehide',()=>{if(raf)cancelAnimationFrame(raf);io?.disconnect();ro?.disconnect();flowResize?.disconnect();if(flowFrame)cancelAnimationFrame(flowFrame);document.removeEventListener('kriptoaman:market-data',onMarket);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',onReduce);},{once:true});
 function update(value,now=Date.now()){observations=value||{};state=labState(observations,market,now);renderSol();renderFlow();draw();}
 return {update};
}
