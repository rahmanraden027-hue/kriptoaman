// Source-backed read-only observations. The spatial layout is illustrative, never geography or value flow.
export const NETWORKS=Object.freeze({
 BTC:{name:'Bitcoin',source:'Mempool.space Bitcoin',url:'https://mempool.space',color:'#f2bd68',unit:'Blok',hash:/^[a-f0-9]{64}$/i,tx:/^[a-f0-9]{64}$/i},
 ETH:{name:'Ethereum',source:'PublicNode Ethereum',url:'https://ethereum-rpc.publicnode.com',color:'#91b3ff',unit:'Blok',hash:/^0x[a-f0-9]{64}$/i,tx:/^0x[a-f0-9]{64}$/i},
 SOL:{name:'Solana',source:'Solana mainnet RPC',url:'https://api.mainnet-beta.solana.com',color:'#48e0c1',unit:'Slot finalized',hash:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/,tx:/^[1-9A-HJ-NP-Za-km-z]{64,88}$/}
});
export function normalizeObservation(raw,network,now=Date.now()){
 const config=Object.hasOwn(NETWORKS,network)?NETWORKS[network]:null;
 if(!config||raw?.status!=='OBSERVED'||raw.network!==network||raw.source!==config.source)throw new Error('Untrusted observation');
 const observed=typeof raw.observedAt==='string'?Date.parse(raw.observedAt):NaN;
 if(!Number.isFinite(observed)||observed>now+30000||now-observed>=120000)throw new Error('Observation expired');
 if(!Number.isSafeInteger(raw.height)||raw.height<0||!Number.isSafeInteger(raw.txCount)||raw.txCount<0)throw new Error('Invalid block metadata');
 if(typeof raw.blockHash!=='string'||!config.hash.test(raw.blockHash)||!Array.isArray(raw.ids)||raw.ids.length!==Math.min(raw.txCount,16)||new Set(raw.ids).size!==raw.ids.length||raw.ids.some(id=>typeof id!=='string'||!config.tx.test(id)))throw new Error('Invalid observation IDs');
 if(!Number.isFinite(raw.responseMs)||raw.responseMs<0||raw.responseMs>30000)throw new Error('Invalid source response time');
 return {network,height:raw.height,blockHash:raw.blockHash,txCount:raw.txCount,ids:[...raw.ids],observedAt:new Date(observed).toISOString(),responseMs:raw.responseMs,source:config.source,status:'OBSERVED'};
}
export function explorerUrl(network,kind,id){
 const c=Object.hasOwn(NETWORKS,network)?NETWORKS[network]:null;if(!c||!['block','tx'].includes(kind))return null;
 if(kind==='tx'&&(typeof id!=='string'||!c.tx.test(id)))return null;
 if(kind==='block'&&!(network==='SOL'?Number.isSafeInteger(id)&&id>=0:typeof id==='string'&&c.hash.test(id)))return null;
 if(network==='BTC')return 'https://mempool.space/'+kind+'/'+encodeURIComponent(id);
 if(network==='ETH')return 'https://etherscan.io/'+kind+'/'+encodeURIComponent(id);
 return 'https://explorer.solana.com/'+kind+'/'+encodeURIComponent(id)+'?cluster=mainnet-beta';
}
function mount(){
const $=s=>document.querySelector(s),canvas=$('#live-globe'),ctx=canvas.getContext('2d');
const codes=Object.keys(NETWORKS),states=Object.fromEntries(codes.map(n=>[n,{snapshot:null,state:'WAITING',lastSuccess:null}]));
let mode=false,selected='BTC',selectedTx=null,inFlight=false,lastStart=0,width=0,height=0,angle=.15,tilt=-.16,zoom=1,drag=false,dragged=false,pointer=null,hitTargets=[],raf=0,lastFrame=0;
const short=id=>id.length>24?id.slice(0,12)+'…'+id.slice(-9):id;
const fmt=n=>n.toLocaleString('id-ID'),time=iso=>new Date(iso).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
const label={WAITING:'Belum diperiksa',CHECKING:'Memeriksa',OBSERVED:'Teramati',UNAVAILABLE:'Belum tersedia',STALE:'Kedaluwarsa'};
function current(network){const s=states[network];if(!s.snapshot||s.state!=='OBSERVED')return null;try{return normalizeObservation(s.snapshot,network)}catch{s.state='STALE';return null}}
function statusClass(network){return current(network)?'observed':states[network].state==='CHECKING'?'checking':'unavailable'}
function render(){
 const successes=codes.filter(n=>current(n)).length;$('#live-summary').textContent=successes+' / 3 jaringan teramati';$('#live-panel-summary').textContent='Observasi sumber: '+successes+' dari 3 jaringan. Pembaruan otomatis setiap 60 detik saat mode live aktif.';
 for(const n of codes){const c=NETWORKS[n],d=current(n),card=$('#live-card-'+n);card.className='live-chain-card '+statusClass(n)+(n===selected?' selected':'');card.setAttribute('aria-pressed',String(n===selected));card.querySelector('.live-card-state').textContent=label[states[n].state];card.querySelector('.live-card-height').textContent=d?fmt(d.height):'—';card.querySelector('.live-card-time').textContent=d?'Observasi '+time(d.observedAt):states[n].lastSuccess?'Terakhir berhasil '+time(states[n].lastSuccess):'Menunggu respons sumber';}
 const d=current(selected),c=NETWORKS[selected];$('#live-detail-title').textContent=c.name+' · '+c.unit;$('#live-state').textContent=label[states[selected].state];$('#live-state').className='live-state '+statusClass(selected);$('#live-height-label').textContent=c.unit;$('#live-height').textContent=d?fmt(d.height):'—';$('#live-tx-count').textContent=d?fmt(d.txCount):'—';$('#live-response').textContent=d?fmt(d.responseMs)+' ms':'—';$('#live-observed').textContent=d?time(d.observedAt):'Belum ada observasi baru';$('#live-age').textContent=d?Math.max(0,Math.floor((Date.now()-Date.parse(d.observedAt))/1000))+' detik':'—';$('#live-source').textContent=c.source;$('#live-source').href=c.url;$('#live-finality').textContent=selected==='SOL'?'Slot finalized dari provider':selected==='ETH'?'Blok latest dari provider; belum ditandai finalized':'Blok tip yang dilaporkan provider';
 if(selectedTx&&!d?.ids.includes(selectedTx))selectedTx=null;
 $('#live-id-label').textContent=selectedTx?'ID transaksi terpilih':'Hash blok teramati';$('#live-full-id').textContent=selectedTx||(d?.blockHash??'—');
 const link=d?explorerUrl(selected,selectedTx?'tx':'block',selectedTx||(selected==='SOL'?d.height:d.blockHash)):null;$('#live-explorer').hidden=!link;if(link)$('#live-explorer').href=link;
 const list=$('#live-transactions');list.replaceChildren();$('#live-sample-count').textContent=d?d.ids.length+' ID ditampilkan dari '+fmt(d.txCount)+' transaksi dalam satu blok.':'ID transaksi belum tersedia.';
 for(const [i,id] of (d?.ids??[]).entries()){const b=document.createElement('button');b.type='button';b.textContent=String(i+1).padStart(2,'0')+' · '+short(id);b.title=id;b.setAttribute('aria-pressed',String(id===selectedTx));b.onclick=()=>{selectedTx=id;render();draw()};list.append(b)}
 $('#live-refresh').disabled=inFlight||Date.now()-lastStart<30000;$('#live-refresh').textContent=inFlight?'Memeriksa sumber…':Date.now()-lastStart<30000?'Jeda pembaruan':'Perbarui observasi';
 if(mode){$('#globe-description').textContent='Observasi on-chain nyata · '+successes+'/3 jaringan teramati. Posisi dan gerak partikel ilustratif.';$('#globe-help').textContent='Pilih node atau jaringan · Seret untuk memutar · Hanya relasi blok–transaksi teramati';}
}
async function refresh(){
 if(inFlight||Date.now()-lastStart<30000||document.hidden)return;inFlight=true;lastStart=Date.now();codes.forEach(n=>{states[n].state='CHECKING';states[n].snapshot=null});selectedTx=null;render();draw();
 await Promise.allSettled(codes.map(async n=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);try{const r=await fetch('/api/intelligence-chain?network='+n,{method:'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});if(!r.ok)throw new Error('Observation unavailable');const d=normalizeObservation(await r.json(),n);states[n]={snapshot:d,state:'OBSERVED',lastSuccess:d.observedAt}}catch{states[n]={...states[n],snapshot:null,state:'UNAVAILABLE'}}finally{clearTimeout(timer);render();draw()}}));inFlight=false;render();
}
function setMode(active){mode=active;canvas.style.visibility=active?'visible':'hidden';$('#live-mode').setAttribute('aria-pressed',String(active));$('#live-panel-mode').textContent=active?'MODE LIVE AKTIF':'MODE CONTOH AKTIF';$('#live-panel-mode').className=active?'live-indicator':'live-indicator sample';if(active){$('#sector-globe').style.visibility='hidden';$('#globe').style.visibility='hidden';$('.globe-caption').style.visibility='hidden';$('#sector-mode').setAttribute('aria-pressed','false');$('#orbit-mode').setAttribute('aria-pressed','false');$('#live-mode-hint').textContent='Globe menunjukkan sampel transaksi dari blok yang teramati. Panel pasar, portofolio, risiko, dan terminal di bawah tetap data contoh.';render();resize();if(!lastStart)void refresh()}else{$('.globe-caption').style.visibility='';$('#live-mode-hint').textContent='Globe berada dalam mode contoh. Observasi on-chain terakhir tetap dapat dilihat pada panel ini.';$('#globe-description').textContent='Hubungan ilustratif antar aset dalam dataset contoh.'}}
$('#live-mode').onclick=()=>setMode(true);$('#sector-mode').addEventListener('click',()=>setMode(false));$('#orbit-mode').addEventListener('click',()=>setMode(false));$('#live-activate').onclick=()=>setMode(true);$('#live-refresh').onclick=()=>void refresh();
for(const n of codes)$('#live-card-'+n).onclick=()=>{selected=n;selectedTx=null;render();draw()};
function project(p){const x=p.x*Math.cos(angle)+p.z*Math.sin(angle),z=-p.x*Math.sin(angle)+p.z*Math.cos(angle),y=p.y*Math.cos(tilt)-z*Math.sin(tilt),depth=p.y*Math.sin(tilt)+z*Math.cos(tilt);const r=Math.min(width*.34,height*.39)*zoom;return{x:width/2+x*r,y:height/2-y*r,z:depth}}
const origins={BTC:{x:-.73,y:.27,z:.4},ETH:{x:.64,y:.48,z:.35},SOL:{x:.1,y:-.72,z:.5}};
function samplePosition(network,id,index){const center=origins[network];let seed=0;for(const c of id)seed=(seed*31+c.charCodeAt(0))>>>0;const a=(seed%6283)/1000,spread=.2+(index%4)*.045;return{x:center.x+Math.cos(a)*spread,y:center.y+Math.sin(a)*spread,z:center.z+Math.sin(a*1.6)*.19}}
function draw(){if(!ctx||!mode)return;ctx.clearRect(0,0,width,height);const r=Math.min(width*.34,height*.39)*zoom;ctx.strokeStyle='#2e7a9250';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(width/2,height/2,r,0,Math.PI*2);ctx.stroke();for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(width/2,height/2,r,r*(.25+j*.25),j*.6,0,Math.PI*2);ctx.strokeStyle='#38647b35';ctx.stroke()}
 hitTargets=[];for(const n of codes){const d=current(n),hub=project(origins[n]),c=NETWORKS[n],color=d?c.color:'#a1946d';for(const [i,id] of (d?.ids??[]).entries()){const a=project(samplePosition(n,id,i));ctx.beginPath();ctx.moveTo(hub.x,hub.y);ctx.lineTo(a.x,a.y);ctx.strokeStyle=n===selected?'#3ba9c37a':'#39728d40';ctx.stroke();ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=id===selectedTx?10:3;ctx.beginPath();ctx.arc(a.x,a.y,id===selectedTx?4:2.4,0,Math.PI*2);ctx.fill();hitTargets.push({network:n,id,x:a.x,y:a.y})}ctx.shadowBlur=0;ctx.fillStyle=color;ctx.beginPath();ctx.arc(hub.x,hub.y,n===selected?8:6,0,Math.PI*2);ctx.fill();ctx.strokeStyle=color;ctx.beginPath();ctx.arc(hub.x,hub.y,n===selected?14:10,0,Math.PI*2);ctx.stroke();ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle='#d7e8f5';ctx.fillText(n,hub.x,hub.y-23);ctx.font='9px ui-monospace,monospace';ctx.fillStyle=d?color:'#b4a77c';ctx.fillText(d?c.unit+' '+fmt(d.height):label[states[n].state],hub.x,hub.y+29);hitTargets.push({network:n,id:null,x:hub.x,y:hub.y})}
 ctx.textAlign='center';ctx.fillStyle='#6f9eb2';ctx.font='8px ui-monospace,monospace';ctx.fillText('BLOCK → TRANSACTION SAMPLES · NO CROSS-CHAIN FLOWS',width/2,height-13)}
function resize(){const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);width=b.width;height=b.height;canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);ctx?.setTransform(d,0,0,d,0,0);draw()}
new ResizeObserver(resize).observe(canvas);canvas.onpointerdown=e=>{drag=true;dragged=false;pointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];if(Math.abs(dx)+Math.abs(dy)>2)dragged=true;angle+=dx*.006;tilt=Math.max(-.8,Math.min(.8,tilt+dy*.004));pointer=[e.clientX,e.clientY];draw()};canvas.onpointerup=e=>{if(!dragged){const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;const target=[...hitTargets].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(target&&Math.hypot(target.x-x,target.y-y)<18){selected=target.network;selectedTx=target.id;render();draw()}}drag=false;pointer=null};canvas.onpointercancel=()=>{drag=false;pointer=null};canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.1:.1;draw()}};
$('#globe-zoom-in').addEventListener('click',()=>{zoom=Math.min(1.3,zoom+.1);draw()});$('#globe-zoom-out').addEventListener('click',()=>{zoom=Math.max(.7,zoom-.1);draw()});
function tick(t){if(mode&&!drag&&typeof paused!=='undefined'&&!paused&&t-lastFrame>40){angle+=.0018;draw();lastFrame=t}raf=requestAnimationFrame(tick)}
raf=requestAnimationFrame(tick);const interval=setInterval(()=>{render();if(mode&&!document.hidden&&!inFlight&&Date.now()-lastStart>=60000)void refresh()},10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else{raf=requestAnimationFrame(tick);render();if(mode&&Date.now()-lastStart>=60000)void refresh()}});window.addEventListener('pagehide',()=>{clearInterval(interval);cancelAnimationFrame(raf)},{once:true});
render();resize();setMode(true);
}
if(typeof document!=='undefined'&&document.querySelector('#live-observations'))mount();
