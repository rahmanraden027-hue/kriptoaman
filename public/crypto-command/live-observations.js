import {renderNeuralAtlas} from './neural-atlas.js';
import {CHAIN_SOURCES,CORE_CHAINS} from './chain-sources.js';
import {createBlockchainTerminal} from './blockchain-terminal.js';
import {renderNetworkActivity} from './network-activity.js';
import {coinImage} from './coin-branding.js';
import {paintObservatory,spherePoint} from './particle-observatory.js';
// Source-backed read-only observations. The spatial layout is illustrative, never geography or value flow.
export const NETWORKS=Object.freeze(Object.fromEntries(Object.entries(CHAIN_SOURCES).map(([n,c])=>[n,Object.freeze({...c,source:c.providers[0].source,url:c.providers[0].url})])));
export function normalizeObservation(raw,network,now=Date.now()){
 const config=Object.hasOwn(NETWORKS,network)?NETWORKS[network]:null;
 if(!config||!['OBSERVED','PARTIAL'].includes(raw?.status)||raw.network!==network||!config.providers.some(p=>p.source===raw.source&&(!raw.sourceUrl||p.url===raw.sourceUrl)))throw new Error('Untrusted observation');
 const observed=typeof raw.observedAt==='string'?Date.parse(raw.observedAt):NaN;
 if(!Number.isFinite(observed)||observed>now+30000||now-observed>=(config.maxAge||120000))throw new Error('Observation expired');
 if((config.evm&&raw.chainId!==config.chainId)||(config.native&&raw.chainIdentity!==config.identity))throw new Error('Wrong chain identity');
 const provider=config.providers.find(p=>p.source===raw.source);
 const partial=raw.status==='PARTIAL';
 if(partial){const sol=network==='SOL'&&raw.coverage==='finalized-slot-only'&&raw.blockHash===null;const header=config.partialCoverage==='header-only'&&raw.coverage==='header-only'&&typeof raw.blockHash==='string'&&config.hash.test(raw.blockHash);if((!sol&&!header)||raw.txCount!==null||!Array.isArray(raw.ids)||raw.ids.length!==0)throw new Error('Invalid partial observation');}
 if(!Number.isSafeInteger(raw.height)||raw.height<0||(!partial&&(!Number.isSafeInteger(raw.txCount)||raw.txCount<0)))throw new Error('Invalid block metadata');
 if(!partial&&(typeof raw.blockHash!=='string'||!config.hash.test(raw.blockHash)||!Array.isArray(raw.ids)||raw.ids.length!==Math.min(raw.txCount,16)||new Set(raw.ids).size!==raw.ids.length||raw.ids.some(id=>typeof id!=='string'||!config.tx.test(id))))throw new Error('Invalid observation IDs');
 if(!Number.isFinite(raw.responseMs)||raw.responseMs<0||raw.responseMs>30000)throw new Error('Invalid source response time');
 return {network,height:raw.height,blockHash:raw.blockHash,txCount:raw.txCount,ids:[...raw.ids],observedAt:new Date(observed).toISOString(),responseMs:raw.responseMs,source:provider.source,sourceUrl:provider.url,fallbackUsed:provider!==config.providers[0],...(config.evm?{chainId:config.chainId}:{}),...(config.native?{chainIdentity:config.identity}:{}),status:raw.status,coverage:partial?raw.coverage:'block-and-transactions'};
}
export function explorerUrl(network,kind,id){
 const c=Object.hasOwn(NETWORKS,network)?NETWORKS[network]:null;if(!c||!['block','tx'].includes(kind))return null;
 if(kind==='tx'&&(typeof id!=='string'||!c.tx.test(id)))return null;
 if(kind==='block'&&!((network==='SOL'||c.blockRef==='height')?Number.isSafeInteger(id)&&id>=0:typeof id==='string'&&c.hash.test(id)))return null;
 if(c.native)return (kind==='block'?c.blockUrl:c.txUrl).replace('{id}',encodeURIComponent(id));
 if(network==='BTC')return 'https://mempool.space/'+kind+'/'+encodeURIComponent(id);
 if(c.evm)return c.explorer+'/'+kind+'/'+encodeURIComponent(id);
 return 'https://explorer.solana.com/'+kind+'/'+encodeURIComponent(id)+'?cluster=mainnet-beta';
}
export function observationBlockRef(network,observation){const c=NETWORKS[network];return network==='SOL'||c?.blockRef==='height'?observation.height:observation.blockHash;}
// Retain only a still-valid observation, never extending the original timestamp.
export function observationAfterFailure(previous,network,retrySeconds,now=Date.now()){
 const limited=Number.isFinite(retrySeconds)&&retrySeconds>0;
 const retryAt=limited?now+Math.max(1,retrySeconds)*1000:0;
 let snapshot=null;try{snapshot=normalizeObservation(previous.snapshot,network,now)}catch{}
 return {...previous,snapshot,retryAt,state:snapshot?snapshot.status:limited?'RATE_LIMITED':'UNAVAILABLE'};
}
function mount(){
const $=s=>document.querySelector(s),canvas=$('#live-globe'),ctx=canvas.getContext('2d');
const updateTerminal=createBlockchainTerminal();
const stage=canvas.closest('.globe-stage'),toolbar=stage.querySelector('.globe-modes'),motion=stage.querySelector('#motion');
// Preserve the existing controls and listeners while giving the visual a clear canvas.
if(toolbar){stage.before(toolbar);if(motion)toolbar.append(motion);}
const selection=document.createElement('div');selection.id='globe-selection-info';selection.className='globe-selection-info';selection.setAttribute('role','status');selection.setAttribute('aria-live','polite');selection.hidden=true;stage.after(selection);canvas.setAttribute('aria-describedby',selection.id);let selectionKey='';

const codes=Object.keys(NETWORKS),allCodes=codes,states=Object.fromEntries(allCodes.map(n=>[n,{snapshot:null,state:'WAITING',lastSuccess:null}]));
let mode=false,selected='BTC',selectedTx=null,inFlight=false,lastStart=0,width=0,height=0,angle=.15,tilt=-.16,zoom=1,drag=false,dragged=false,pointer=null,hitTargets=[],raf=0,lastFrame=0,visualTime=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),quality=matchMedia('(max-width: 600px)').matches?'balanced':'dense';
const short=id=>id.length>24?id.slice(0,12)+'…'+id.slice(-9):id;
const fmt=n=>n.toLocaleString('id-ID'),time=iso=>new Date(iso).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
const label={PARTIAL:'Header / slot',RATE_LIMITED:'Kuota sumber',WAITING:'Pemeriksaan terjadwal',CHECKING:'Memeriksa',OBSERVED:'Teramati',UNAVAILABLE:'Sinkronisasi sumber',STALE:'Pembaruan observasi'};
function current(network){const s=states[network];if(!s.snapshot||!['OBSERVED','PARTIAL','CHECKING'].includes(s.state))return null;try{return normalizeObservation(s.snapshot,network)}catch{s.state=s.retryAt>Date.now()?'RATE_LIMITED':'STALE';s.snapshot=null;return null}}
function statusClass(network){const d=current(network);return d?(d.status==='PARTIAL'?'limited':'observed'):states[network].state==='CHECKING'?'checking':'unavailable'}
function chooseNetwork(n){if(!Object.hasOwn(NETWORKS,n))return;selected=n;selectedTx=null;render();draw();}
const globeLogos=document.createElement('div');globeLogos.className='globe-chain-logos';globeLogos.setAttribute('role','group');globeLogos.setAttribute('aria-label','Pilih logo jaringan globe');$('.globe-stage').after(globeLogos);
for(const n of codes){const b=document.createElement('button');b.type='button';b.dataset.network=n;b.setAttribute('aria-label','Globe '+NETWORKS[n].name);b.append(coinImage(n),document.createTextNode(n));b.onclick=()=>{chooseNetwork(n);setMode(true)};globeLogos.append(b)}
const cardGroup=$('.live-chain-cards');
for(const n of codes){if($('#live-card-'+n))continue;const card=document.createElement('button');card.type='button';card.id='live-card-'+n;card.className='live-chain-card';card.setAttribute('aria-pressed','false');card.innerHTML='<span class="live-chain-top"><b></b><span class="live-card-state"></span></span><span class="live-card-height">—</span><span class="live-unit"></span><span class="live-card-time"></span><span class="live-card-source"></span>';const title=card.querySelector('b');title.append(coinImage(n),document.createTextNode(NETWORKS[n].name+' · '+n));card.querySelector('.live-unit').textContent=NETWORKS[n].unit;cardGroup.append(card);}
const sync=document.createElement('p');sync.className='live-sync';sync.setAttribute('aria-live','off');$('.live-head').after(sync);
function render(){
 for(const n of allCodes)current(n);
 for(const b of globeLogos.children)b.setAttribute("aria-pressed",String(b.dataset.network===selected));
 renderNeuralAtlas({selected,onSelect:chooseNetwork,statuses:Object.fromEntries(allCodes.map(n=>[n,states[n].state])),networks:NETWORKS,observations:Object.fromEntries(allCodes.map(n=>[n,current(n)])),explorerUrl});
 updateTerminal({statuses:Object.fromEntries(allCodes.map(n=>[n,states[n].state])),networks:NETWORKS,observations:Object.fromEntries(allCodes.map(n=>[n,current(n)])),selected,onSelect:chooseNetwork,explorerUrl});
 renderNetworkActivity({networks:NETWORKS,observations:Object.fromEntries(codes.map(n=>[n,current(n)])),selected:codes.includes(selected)?selected:'BTC',onSelect:chooseNetwork,explorerUrl});
 const latest=codes.map(n=>current(n)?.observedAt).filter(Boolean).sort().at(-1);sync.textContent=latest?'OBSERVASI · '+time(latest)+' · PEMBARUAN 60 DETIK':'SINKRONISASI SUMBER';
 const successes=codes.filter(n=>current(n)).length;const complete=codes.filter(n=>current(n)?.status==='OBSERVED').length;$('#live-summary').textContent=successes+' / '+codes.length+' jaringan teramati · '+complete+' lengkap';$('#live-panel-summary').textContent=successes+'/'+codes.length+' jaringan · '+complete+' lengkap';
 for(const n of codes){const c=NETWORKS[n],d=current(n),card=$('#live-card-'+n);card.className='live-chain-card '+statusClass(n)+(n===selected?' selected':'');card.setAttribute('aria-pressed',String(n===selected));card.querySelector('.live-card-state').textContent=label[states[n].state];card.querySelector('.live-card-height').textContent=d?fmt(d.height):'—';card.querySelector('.live-card-source').textContent=d?d.source+(d.fallbackUsed?' · cadangan':''):c.source;card.querySelector('.live-card-time').textContent=d?time(d.observedAt):states[n].retryAt>Date.now()?'Pembaruan '+time(states[n].retryAt):states[n].lastSuccess?'Terakhir '+time(states[n].lastSuccess):'Sinkronisasi sumber';}
 const selectedObservation=current(selected),selectedConfig=NETWORKS[selected];
 const nextSelectionKey=[selected,selectedObservation?.height,states[selected].state].join(':');
 if(selectionKey!==nextSelectionKey){selectionKey=nextSelectionKey;const identity=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('span');name.textContent=selectedConfig.name+' · '+selected;detail.textContent=selectedObservation?selectedConfig.unit+' '+fmt(selectedObservation.height)+' · '+label[states[selected].state]:label[states[selected].state]+' · '+selectedConfig.unit;identity.append(name,detail);selection.replaceChildren(coinImage(selected),identity);selection.style.setProperty('--selected-chain',selectedConfig.color);}
 const d=selectedObservation,c=selectedConfig;$('#live-detail-title').textContent=c.name+' · '+c.unit;$('#live-state').textContent=label[states[selected].state];$('#live-state').className='live-state '+statusClass(selected);$('#live-height-label').textContent=c.unit;$('#live-height').textContent=d?fmt(d.height):'—';$('#live-count-label').textContent='Transaksi / '+c.unit.toLowerCase();$('#live-tx-count').textContent=d&&Number.isSafeInteger(d.txCount)?fmt(d.txCount):'—';$('#live-response').textContent=d?fmt(d.responseMs)+' ms':'—';$('#live-observed').textContent=d?time(d.observedAt):'Sinkronisasi sumber';$('#live-age').textContent=d?Math.max(0,Math.floor((Date.now()-Date.parse(d.observedAt))/1000))+' detik':'—';$('#live-source').textContent=d?d.source+(d.fallbackUsed?' · cadangan':''):c.source;$('#live-source').href=d?.sourceUrl||c.url;$('#live-finality').textContent=c.finality?c.finality:selected==='SOL'?'Finalized · Provider':c.evm?'Latest · Provider':'Tip blok';
 if(selectedTx&&!d?.ids.includes(selectedTx))selectedTx=null;
 $('#live-id-label').textContent=selectedTx?'ID transaksi terpilih':'Hash blok teramati';$('#live-full-id').textContent=selectedTx||(d?.blockHash??'—');
 const link=d?explorerUrl(selected,selectedTx?'tx':'block',selectedTx||(observationBlockRef(selected,d))):null;$('#live-explorer').hidden=!link;if(link)$('#live-explorer').href=link;
 const list=$('#live-transactions');list.replaceChildren();$('#live-sample-count').textContent=d?.status==='PARTIAL'?(selected==='SOL'?'Slot finalized · Header':c.unit+' · Header'):d?d.ids.length+' ID · '+fmt(d.txCount)+' transaksi/'+c.unit.toLowerCase():'Sinkronisasi transaksi';
 for(const [i,id] of (d?.ids??[]).entries()){const b=document.createElement('button');b.type='button';b.textContent=String(i+1).padStart(2,'0')+' · '+short(id);b.title=id;b.setAttribute('aria-pressed',String(id===selectedTx));b.onclick=()=>{selectedTx=id;render();draw()};list.append(b)}
 $('#live-refresh').disabled=inFlight||Date.now()-lastStart<30000;$('#live-refresh').textContent=inFlight?'Memeriksa sumber…':Date.now()-lastStart<30000?'Jeda pembaruan':'Perbarui observasi';
 if(mode){$('#globe-description').textContent='On-chain · '+successes+'/'+codes.length+' jaringan';$('#globe-help').textContent='Pilih jaringan · Seret globe';}
}
async function refresh(){
 if(inFlight||Date.now()-lastStart<30000||document.hidden)return;const queue=allCodes.filter(n=>!(states[n].retryAt>Date.now()));if(!queue.length)return;inFlight=true;lastStart=Date.now();queue.forEach(n=>{states[n].state='CHECKING'});selectedTx=null;render();draw();
 await Promise.allSettled(Array.from({length:3},async()=>{while(queue.length){const n=queue.shift();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);try{const r=await fetch('/api/intelligence-chain?network='+n,{method:'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});const payload=await r.json();if(!r.ok){const e=new Error('Observation unavailable');e.sourceCode=payload?.code;e.retrySeconds=Number(payload?.retryAfterSeconds);throw e}const d=normalizeObservation(payload,n);states[n]={snapshot:d,state:d.status,lastSuccess:d.observedAt,retryAt:0}}catch(e){states[n]=observationAfterFailure(states[n],n,['PROVIDER_HTTP_429','PROVIDER_RATE_LIMIT'].includes(e.sourceCode)?e.retrySeconds||300:0)}finally{clearTimeout(timer);render();draw()}}}));inFlight=false;render();
}
function setMode(active){mode=active;selection.hidden=!active;canvas.style.visibility=active?'visible':'hidden';$('#live-mode').setAttribute('aria-pressed',String(active));$('#live-panel-mode').textContent=active?'OBSERVASI ON-CHAIN':'MODEL ANALITIK';$('#live-panel-mode').className=active?'live-indicator':'live-indicator sample';if(active){$('#sector-globe').style.visibility='hidden';$('#globe').style.visibility='hidden';$('.globe-caption').style.visibility='hidden';$('#sector-mode').setAttribute('aria-pressed','false');$('#orbit-mode').setAttribute('aria-pressed','false');$('#live-mode-hint').textContent='On-chain · Model spasial';render();resize();if(!lastStart)void refresh()}else{$('.globe-caption').style.visibility='';$('#live-mode-hint').textContent='Model spasial · Observasi sumber';$('#globe-description').textContent='MODEL SPASIAL'}}
$('#live-mode').onclick=()=>setMode(true);$('#sector-mode').addEventListener('click',()=>setMode(false));$('#orbit-mode').addEventListener('click',()=>setMode(false));$('#live-activate').onclick=()=>{setMode(true);location.hash='overview';};$('#live-refresh').onclick=()=>void refresh();
for(const n of codes)$('#live-card-'+n).onclick=()=>{selected=n;selectedTx=null;render();draw()};
function project(p){const x=p.x*Math.cos(angle)+p.z*Math.sin(angle),z=-p.x*Math.sin(angle)+p.z*Math.cos(angle),y=p.y*Math.cos(tilt)-z*Math.sin(tilt),depth=p.y*Math.sin(tilt)+z*Math.cos(tilt);const r=Math.min(width*.34,height*.39)*zoom;return{x:width/2+x*r,y:height/2-y*r,z:depth}}
const origins=Object.fromEntries(codes.map((n,i)=>[n,spherePoint(i,codes.length)]));
function samplePosition(network,id,index){const center=origins[network];let seed=0;for(const c of id)seed=(seed*31+c.charCodeAt(0))>>>0;const a=(seed%6283)/1000,spread=.2+(index%4)*.045;return{x:center.x+Math.cos(a)*spread,y:center.y+Math.sin(a)*spread,z:center.z+Math.sin(a*1.6)*.19}}
function draw(){if(!ctx||!mode)return;ctx.clearRect(0,0,width,height);hitTargets=paintObservatory({ctx,width,height,zoom,project,time:visualTime,networks:NETWORKS,observations:Object.fromEntries(codes.map(n=>[n,current(n)])),origins,samplePosition,selected,selectedTx,quality});}
function resize(){const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);width=b.width;height=b.height;canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);ctx?.setTransform(d,0,0,d,0,0);draw()}
new ResizeObserver(resize).observe(canvas);canvas.onpointerdown=e=>{drag=true;dragged=false;pointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];if(Math.abs(dx)+Math.abs(dy)>2)dragged=true;angle+=dx*.006;tilt=Math.max(-.8,Math.min(.8,tilt+dy*.004));pointer=[e.clientX,e.clientY];draw()};canvas.onpointerup=e=>{if(!dragged){const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;const target=[...hitTargets].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(target&&Math.hypot(target.x-x,target.y-y)<18){selected=target.network;selectedTx=target.id;render();draw()}}drag=false;pointer=null};canvas.onpointercancel=()=>{drag=false;pointer=null};canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.1:.1;draw()}};
$('#globe-zoom-in').addEventListener('click',()=>{zoom=Math.min(1.3,zoom+.1);draw()});$('#globe-zoom-out').addEventListener('click',()=>{zoom=Math.max(.7,zoom-.1);draw()});
function tick(t){if(mode&&!drag&&!reduced.matches&&typeof paused!=='undefined'&&!paused&&t-lastFrame>40){angle+=.0018;visualTime+=Math.min(t-lastFrame,50);draw();lastFrame=t}else if(t-lastFrame>40){lastFrame=t}raf=requestAnimationFrame(tick)}
raf=requestAnimationFrame(tick);const interval=setInterval(()=>{render();if(mode&&!document.hidden&&!inFlight&&Date.now()-lastStart>=60000)void refresh()},10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else{raf=requestAnimationFrame(tick);render();if(mode&&Date.now()-lastStart>=60000)void refresh()}});window.addEventListener('pagehide',()=>{clearInterval(interval);cancelAnimationFrame(raf)},{once:true});
render();resize();setMode(true);
}
if(typeof document!=='undefined'&&document.querySelector('#live-observations'))mount();




