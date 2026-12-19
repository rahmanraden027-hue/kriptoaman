import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import { scaleLinear, line as d3line, area as d3area, curveMonotoneX, max } from 'd3';

export function mountIntelligence(root, { navigate, endpoint = '/api/intelligence-chain' } = {}) {
const chains={ETH:{name:'Ethereum',unit:'ETH',color:'#8ca8ff',height:19842731,tps:27,latency:142,tx:1482,base:180,amount:28.64},BTC:{name:'Bitcoin',unit:'BTC',color:'#f9a94d',height:928412,tps:7,latency:215,tx:1284,base:95,amount:1.26},SOL:{name:'Solana',unit:'SOL',color:'#8ce9b2',height:392841220,tps:3421,latency:95,tx:3421,base:450,amount:1842}};
const fmt=n=>Number(n).toLocaleString('en-US'), money=n=>n.toLocaleString('en-US',{maximumFractionDigits:4});
const shapes={activity:'<path d="M2 12h4l3-8 4 16 3-8h6"/>',box:'<path d="M12 2 22 7.5v9L12 22 2 16.5v-9L12 2Zm0 10L2 7.5M12 12l10-4.5M12 12v10"/>','layers-3':'<path d="m12 2 10 5-10 5-10-5 10-5Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',network:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>','shield-check':'<path d="m12 2 9 4v6c0 5-5 9-9 10-4-1-9-5-9-10V6l9-4Z"/><path d="m8 12 3 3 5-6"/>',cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',play:'<path d="m8 5 12 7-12 7Z"/>',pause:'<path d="M9 5v14M15 5v14"/>','rotate-ccw':'<path d="M3 12a9 9 0 1 1 3 6.7M3 4v8h8"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',radio:'<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16m16-16a11 11 0 0 1 0 16"/>','scan-line':'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M3 12h18"/>',wallet:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M21 10h-7v4h7M4 5l12-2"/>','maximize-2':'<path d="M14 3h7v7m0-7-8 8M10 21H3v-7m0 7 8-8"/>','minimize-2':'<path d="M21 3l-8 8m0-7v7h7M3 21l8-8m0 7v-7H4"/>'};
const icon=n=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[n]||shapes.network)+'</svg>';
const state={chain:'ETH',view:'flow',mode:'demo',status:'SAMPLE DATA',snapshot:null,history:[],paused:matchMedia('(prefers-reduced-motion: reduce)').matches,selected:0,tick:0,zoom:1};
let data,scene,renderer,camera,controls,graph,animationId=0,clock=0,last=0,flowPoints,flowPositions,flowColors,grid,clusters=[],routes=[],pickMeshes=[],ticker,observer,intersection,webgl=false,visible=true,disposed=false,request,controller;
function rand(seed){let n=seed>>>0;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;}}
const types=[{label:'Transaction cluster',key:'TX',color:'#5aeaff',kind:'flow'},{label:'Wallet cluster',key:'WAL',color:'#ab8aff',kind:'wallet'},{label:'Block validation',key:'BLK',color:'#ffc75d',kind:'block'},{label:'Network peer',key:'P2P',color:'#54edb1',kind:'peer'},{label:'Risk signal',key:'RSK',color:'#ff7284',kind:'risk'}];
function sample(){
 const c=chains[state.chain],r=rand(state.chain.charCodeAt(0)*79+12);
 return Array.from({length:16},(_,i)=>{const t=types[i%5];return {id:i,type:t,code:c.unit+'-'+t.key+'-'+String(i+1).padStart(2,'0'),tx:Math.floor(24+r()*c.base),value:Math.round((r()*.8+.03)*c.amount*1000)/1000,latency:Math.floor(50+r()*240),risk:Math.floor(r()*90),hash:'0x'+Math.floor(r()*0xfffffff).toString(16)+'…'+Math.floor(r()*0xffff).toString(16).padStart(4,'0')};});
}

root.innerHTML=`<header class="top"><div class="identity"><img src="/brand/kriptoaman-mark-premium.webp" alt="KriptoAman" /><div><strong>KRIPTOAMAN</strong><span>BLOCKCHAIN INTELLIGENCE</span></div></div><div class="top-center"><span class="subtle">3D DATA COMMAND CENTER</span></div><div class="top-actions"><a class="home-link" id="home-link" href="/">← Beranda</a><div class="mode-switch" aria-label="Sumber data"><button id="demo-mode" aria-pressed="true">Demo</button><button id="live-mode" aria-pressed="false">On-chain</button></div><div class="demo" id="data-label"><span class="amber-dot"></span>SAMPLE DATA</div></div></header>
<div class="shell"><aside class="sidebar"><span class="section-label">NETWORK</span><div class="network-list" id="network-list"></div><span class="section-label views-label">VISUALIZATION</span><div class="views" id="views"></div><div class="side-bottom"><span class="mini-line"></span><div class="side-status">${icon('shield-check')} <div><b>Read-only</b><small id="side-status">Simulated telemetry</small></div></div></div></aside>
<main><section class="summary" id="summary"></section><div class="workspace"><section class="graph-panel"><div class="panel-head"><div><span class="eyebrow"><span class="cyan-dot"></span> DATA TOPOLOGY</span><h1 id="scene-title">Transaction flow</h1></div><button class="square" id="expand" aria-label="Perbesar visualisasi" title="Perbesar visualisasi">${icon('maximize-2')}</button></div><div class="scene" id="scene"><div class="grid-hud"></div><div id="canvas-host"></div><div class="scene-layer"><div class="anchor left"><span id="anchor-left">WALLET · TRANSACTIONS</span><div class="anchor-line purple"></div><span class="tiny" id="wallet-count">—</span></div><div class="anchor right"><span id="anchor-right">VALIDATION · PEERS</span><div class="anchor-line gold"></div><span class="tiny" id="validator-count">—</span></div></div><div class="node-tooltip" id="node-tip" hidden></div><div class="scene-foot"><div class="scene-label" id="renderer-label">INITIALIZING 3D</div><div class="controls"><button class="square" id="pause" title="Jeda animasi" aria-label="Jeda animasi"></button><button class="square" id="minus" aria-label="Perkecil" title="Perkecil">${icon('minus')}</button><button class="square" id="plus" aria-label="Perbesar" title="Perbesar">${icon('plus')}</button><button class="square" id="reset" aria-label="Reset kamera" title="Reset kamera">${icon('rotate-ccw')}</button></div></div></div><div class="graph-footer"><div class="legend" id="legend"><span><i style="--sw:#5aeaff"></i>Transaction</span><span><i style="--sw:#ab8aff"></i>Wallet</span><span><i style="--sw:#ffc75d"></i>Validation</span><span><i style="--sw:#54edb1"></i>Peer</span><span><i style="--sw:#ff7284"></i>Risk</span></div><span class="interaction-hint">Drag to orbit · Click node</span></div></section>
<aside class="inspector"><div class="panel-head"><div><span class="eyebrow">NODE INSPECTOR</span><h2>Selected node</h2></div>${icon('scan-line')}</div><div id="detail"></div><div class="list-head"><span>EXPLORE NODES</span><span id="node-count">16 NODES</span></div><div id="node-list"></div></aside></div>
<section class="charts"><article class="chart-panel"><div class="chart-heading"><div><span class="eyebrow">ACTIVITY</span><h2>Transaction flow</h2></div><span class="chart-number" id="chart-value"></span></div><div id="flow-chart" class="chart"></div></article><article class="chart-panel"><div class="chart-heading"><div><span class="eyebrow">CHAIN</span><h2>Block timeline</h2></div>${icon('layers-3')}</div><div class="block-timeline" id="timeline"></div></article><article class="chart-panel"><div class="chart-heading"><div><span class="eyebrow">KRAI-R · CONCEPT</span><h2>Risk signals</h2></div>${icon('shield-check')}</div><div id="risk-chart" class="chart"></div></article></section>
<footer><span id="footer-state"><span class="amber-dot"></span> Simulasi desain · Tidak terhubung ke blockchain live</span><span>PT Kripto Aman Indonesia</span></footer></main></div>`;
function refreshIcons(){}
const by=id=>root.querySelector("#"+id);
function nav(){
 by('network-list').innerHTML=Object.entries(chains).map(([k,c])=>`<button class="network-button${k===state.chain?' active':''}" data-chain="${k}" aria-pressed="${k===state.chain}"><span class="coin" style="--coin:${c.color}">${k==='ETH'?'◆':k==='BTC'?'₿':'≋'}</span><div><b>${k}</b><small>${c.name}</small></div><i></i></button>`).join('');
 by('views').innerHTML=[['flow','activity','Transaction flow'],['topology','network','Network topology'],['risk','shield-check','Risk analysis']].map(([key,ico,title])=>`<button data-view="${key}" aria-pressed="${state.view===key}" class="${state.view===key?'active':''}">${icon(ico)}<span>${title}</span></button>`).join('');
 by('scene-title').textContent=(state.mode==='live'?{flow:'Observed transaction IDs',topology:'Block membership',risk:'Risk data unavailable'}:{flow:'Transaction flow',topology:'Network topology',risk:'Risk analysis'})[state.view];refreshIcons();
}
function stats(){
 const c=chains[state.chain];const n=state.tick;
 if(state.mode==='live'){
 const v=state.snapshot;
 const metrics=[['box',state.chain==='SOL'?'Finalized slot':'Observed block',v?fmt(v.height):'—','#5aeaff'],['activity','Transactions in block',v?fmt(v.txCount):'—','#5aeaff'],['radio','TPS','—','#54edb1'],['cpu','Provider response',v?fmt(v.responseMs)+' ms':'—','#ffc75d']];
 by('summary').innerHTML=metrics.map(([i,k,value,col])=>`<article class="metric"><div class="metric-icon" style="--metric:${col}">${icon(i)}</div><div><span>${k}</span><strong>${value}</strong></div></article>`).join('');
 by('wallet-count').textContent=data.length+' observed IDs';by('validator-count').textContent=v?'Block inclusion · schematic':'No verified observation';
 by('node-count').textContent=data.length+' IDs';return;
 }
 by('node-count').textContent=data.length+' NODES';
 by('summary').innerHTML=[['box','Sample block height',fmt(c.height+Math.floor(n/4)),'#5aeaff'],['activity','Sample transactions',fmt(c.tx+n*7),'#5aeaff'],['radio','Simulated TPS',fmt(c.tps+Math.round(Math.sin(n*.6)*Math.min(c.tps*.13,36))),'#54edb1'],['cpu','Simulated latency',c.latency+Math.round(Math.sin(n*.4)*8)+' ms','#ffc75d']].map(([ico,k,v,col])=>`<article class="metric"><div class="metric-icon" style="--metric:${col}">${icon(ico)}</div><div><span>${k}</span><strong>${v}</strong></div></article>`).join('');
 by('wallet-count').textContent=data.filter(d=>d.type.kind==='wallet').length+' sample clusters';by('validator-count').textContent=data.filter(d=>d.type.kind==='block').length+' sample clusters';
 refreshIcons();
}
function selectNode(id){
 state.selected=id;const n=data[id];const c=chains[state.chain];
 if(!n){by('detail').innerHTML='<p class="inspector-empty">No transaction ID available. The schematic globe remains visible; no synthetic telemetry is substituted.</p>';by('node-list').innerHTML='';updateMode();return;}
 if(state.mode==='live'){
 by('detail').innerHTML=`<div class="selected-card" style="--selected:#5aeaff"><div class="selected-icon">${icon('network')}</div><div><b>Observed transaction ID</b><span>${n.code}</span></div></div><div class="details"><div><span>Network</span><b>${c.name}</b></div><div><span>Block / slot</span><b>${fmt(state.snapshot.height)}</b></div><div><span>Sampled ID</span><b class="mono full-hash">${n.fullHash}</b></div><div><span>Wallet flow</span><b>Not measured</b></div><div><span>Risk score</span><b>—</b></div></div>`;
 by('node-list').innerHTML=data.map(d=>`<button class="node-row${d.id===id?' selected':''}" data-node="${d.id}" aria-pressed="${d.id===id}"><i style="--sw:#5aeaff"></i><div><b>${d.code}</b><small>${d.hash}</small></div></button>`).join('');
 for(const m of pickMeshes)m.scale.setScalar(m.userData.id===id?1.7:1);updateMode();return;
 }
 by('detail').innerHTML=`<div class="selected-card" style="--selected:${n.type.color}"><div class="selected-icon">${icon(n.type.kind==='wallet'?'wallet':n.type.kind==='block'?'box':'network')}</div><div><b>${n.type.label}</b><span>${n.code}</span></div></div><div class="details"><div><span>Network</span><b>${c.name}</b></div><div><span>Sample transactions</span><b>${fmt(n.tx)}</b></div><div><span>Sample value</span><b>${money(n.value)} ${c.unit}</b></div><div><span>Latency example</span><b>${n.latency} ms</b></div><div><span>Risk example</span><b style="color:${n.risk>=70?'#ff7284':n.risk>=40?'#ffc75d':'#54edb1'}">${n.risk}/100</b></div><div><span>Example hash</span><b class="mono">${n.hash}</b></div></div>`;
 by('node-list').innerHTML=data.map(d=>`<button class="node-row${d.id===id?' selected':''}" data-node="${d.id}" aria-pressed="${d.id===id}"><i style="--sw:${d.type.color}"></i><div><b>${d.code}</b><small>${d.type.label}</small></div><span>${d.tx}</span></button>`).join('');
 for(let m of pickMeshes){m.scale.setScalar(m.userData.id===id?1.7:1);m.material.opacity=m.userData.id===id?1:.9;}
 refreshIcons();updateMode();
}
function pauseUI(){let b=by('pause');b.innerHTML=icon(state.paused?'play':'pause');b.setAttribute('aria-label',state.paused?'Lanjutkan animasi':'Jeda animasi');b.title=b.getAttribute('aria-label');refreshIcons()}
function updateMode(){if(!webgl)return;for(let item of routes){const visible=state.view==='flow'||(state.view==='topology'&&item.kind!=='risk')||(state.view==='risk'&&item.kind==='risk');item.line.material.opacity=visible?(state.view==='risk'?.48:.27):.025;}for(const m of pickMeshes){m.material.opacity=state.view==='risk'&&m.userData.kind!=='risk'&&m.userData.id!==state.selected ? .22 : .95;}if(flowPoints)flowPoints.visible=state.mode==='demo'&&state.view!=='topology';}
function setChain(k){state.chain=k;state.tick=0;state.snapshot=null;state.history=[];if(state.mode==='live'){data=[];state.status='CHECKING';modeLabel();renderData();void loadLive();}else{data=sample();renderData();}}
function renderData(){nav();stats();if(webgl)rebuildGraph();selectNode(0);charts();}
function modeLabel(){
 by('demo-mode').setAttribute('aria-pressed',String(state.mode==='demo'));by('live-mode').setAttribute('aria-pressed',String(state.mode==='live'));
 by('data-label').textContent=state.mode==='demo'?'SAMPLE DATA':state.status;
 by('side-status').textContent=state.mode==='demo'?'Simulated telemetry':'Observed provider data';
 by('legend').innerHTML=state.mode==='demo'?'<span><i style="--sw:#5aeaff"></i>Transaction</span><span><i style="--sw:#ab8aff"></i>Wallet</span><span><i style="--sw:#ffc75d"></i>Validation</span><span><i style="--sw:#54edb1"></i>Peer</span><span><i style="--sw:#ff7284"></i>Risk</span>':'<span><i style="--sw:#5aeaff"></i>Observed transaction ID</span><span><i style="--sw:#ffc75d"></i>Schematic block core</span>';
 by('anchor-left').textContent=state.mode==='demo'?'WALLET · TRANSACTIONS':'OBSERVED TRANSACTION IDs';
 by('anchor-right').textContent=state.mode==='demo'?'VALIDATION · PEERS':'BLOCK MEMBERSHIP';
 const footer=by('footer-state');
 if(footer)footer.textContent=state.mode==='demo'?'Simulasi desain · Tidak terhubung ke blockchain live':state.snapshot?'Read-only · '+state.snapshot.source+' · '+new Date(state.snapshot.observedAt).toLocaleString()+' · visual topology is schematic':'Read-only · No observation available';
 }
function setMode(mode){if(state.mode===mode)return;controller?.abort();state.mode=mode;state.tick=0;state.snapshot=null;state.history=[];state.status=mode==='live'?'CHECKING':'SAMPLE DATA';data=mode==='demo'?sample():[];modeLabel();renderData();if(mode==='live')void loadLive();}
function sanitize(payload,chain){
 if(payload?.network!==chain||!Number.isSafeInteger(payload.height)||payload.height<0||!Number.isSafeInteger(payload.txCount)||payload.txCount<0||!Number.isFinite(payload.responseMs)||payload.responseMs<0||typeof payload.observedAt!=='string'||!Number.isFinite(Date.parse(payload.observedAt))||!Array.isArray(payload.ids))throw Error('Invalid observation');
 const sources={ETH:'PublicNode Ethereum',BTC:'Mempool.space Bitcoin',SOL:'Solana mainnet RPC'};
 const ids=payload.ids.filter(x=>typeof x==='string'&&/^[a-zA-Z0-9]{20,100}$/.test(x)).slice(0,16);
 return {network:chain,height:payload.height,txCount:payload.txCount,responseMs:Math.round(payload.responseMs),observedAt:payload.observedAt,source:sources[chain],ids};
 }
 async function loadLive(){
 if(disposed||state.mode!=='live'||document.hidden)return;
 controller?.abort();const active=new AbortController();controller=active;const chain=state.chain;let timeout=setTimeout(()=>active.abort(),12000);
 try{
 const res=await fetch(endpoint+'?network='+chain,{method:'GET',credentials:'omit',headers:{Accept:'application/json'},signal:active.signal,cache:'no-store'});
 if(!res.ok)throw Error('Observation unavailable');const payload=sanitize(await res.json(),chain);
 if(disposed||controller!==active||state.mode!=='live'||chain!==state.chain)return;
 state.snapshot=payload;state.status=Date.now()-Date.parse(payload.observedAt)>120000?'DELAYED':'OBSERVED';
 if(!state.history.some(v=>v.height===payload.height))state.history=[...state.history,payload].slice(-16);
 data=payload.ids.map((tx,i)=>({id:i,type:types[0],code:chain+'-TX-'+String(i+1).padStart(2,'0'),hash:tx.slice(0,10)+'…'+tx.slice(-6),fullHash:tx}));
 modeLabel();renderData();
 }catch{
 if(disposed||controller!==active||state.mode!=='live'||chain!==state.chain)return;
 state.status=state.snapshot?'DELAYED':'UNAVAILABLE';modeLabel();if(!state.snapshot){data=[];renderData();}
 }finally{clearTimeout(timeout);}
 }
function updateTick(){if(state.mode!=='demo'||state.paused||document.hidden)return;state.tick++;stats();charts();}
data=sample();nav();stats();selectNode(0);pauseUI();refreshIcons();
const onRootClick=e=>{if(e.target.closest('#home-link')&&navigate){e.preventDefault();navigate('/');return;}let b=e.target.closest('button');if(!b)return;if(b.id==='demo-mode'||b.id==='live-mode'){setMode(b.id==='demo-mode'?'demo':'live');return;}if(b.dataset.chain){if(b.dataset.chain!==state.chain)setChain(b.dataset.chain);return;}if(b.dataset.view){state.view=b.dataset.view;nav();updateMode();return;}if(b.dataset.node!==undefined){selectNode(Number(b.dataset.node));return;}if(b.id==='pause'){state.paused=!state.paused;pauseUI();}else if(b.id==='reset'){controls?.reset();}else if(b.id==='plus'||b.id==='minus'){if(camera){let factor=b.id==='plus'?.82:1.22;camera.position.multiplyScalar(factor);camera.position.setLength(Math.max(3.9,Math.min(13,camera.position.length())));controls.update();}}else if(b.id==='expand'){let panel=b.closest('.graph-panel');let expanded=panel.classList.toggle('expanded');b.innerHTML=icon(expanded?'minimize-2':'maximize-2');b.setAttribute('aria-label',expanded?'Tutup tampilan besar':'Perbesar visualisasi');refreshIcons();resize();}};root.addEventListener('click',onRootClick);
const onKeydown=e=>{if(e.key==='Escape'){root.querySelector('.graph-panel').classList.remove('expanded');by('expand').innerHTML=icon('maximize-2');refreshIcons();resize();}};window.addEventListener('keydown',onKeydown);
function sphere(r,phi,theta){return new THREE.Vector3().setFromSphericalCoords(r,phi,theta);}
function line(points,color,alpha){return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,blending:THREE.AdditiveBlending}));}
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.13,'rgba(255,255,255,.95)');g.addColorStop(.32,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
let glow;
function dots(positions,colors,size,opacity=1){const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));if(colors)geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const mat=new THREE.PointsMaterial({size,vertexColors:!!colors,color:0xffffff,map:glow,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});return new THREE.Points(geom,mat);}
function disposeGraph(){if(!graph)return;scene.remove(graph);graph.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});}
function rebuildGraph(){
 disposeGraph();graph=new THREE.Group();scene.add(graph);routes=[];pickMeshes=[];clusters=[];
 const r=rand(91+state.chain.charCodeAt(0)),cyan=new THREE.Color('#46d9f5'),violet=new THREE.Color('#9376ff'),gold=new THREE.Color('#ffc75d');
 // Globe is a schematic topology, not geography. Cyan wireframe + gold core are preserved.
 const globe=new THREE.Group();graph.add(globe);const radius=1.43;
 const sphereMesh=new THREE.Mesh(new THREE.SphereGeometry(radius,64,32),new THREE.MeshBasicMaterial({color:0x0b3245,transparent:true,opacity:.10,depthWrite:false}));globe.add(sphereMesh);
 for(let i=1;i<16;i++){const pts=[];let a=i*Math.PI/16;for(let j=0;j<=96;j++)pts.push(sphere(radius,a,j/96*Math.PI*2));globe.add(line(pts,0x36bcdf,.27));}
 for(let i=0;i<28;i++){const pts=[];for(let j=0;j<=64;j++)pts.push(sphere(radius,j/64*Math.PI,i/28*Math.PI*2));globe.add(line(pts,0x36bcdf,.17));}
 const sp=[],sc=[];const count=4400;
 for(let i=0;i<count;i++){let a=Math.acos(2*r()-1),t=r()*Math.PI*2;let p=sphere(radius+(i%7===0?.035:0),a,t);let pattern=Math.sin(t*3+a*4)+.55*Math.cos(t*7-a*5);if(pattern<-.55&&r()>.25)continue;sp.push(p.x,p.y,p.z);let col=(i%23===0?gold:cyan).clone().multiplyScalar(.80+r()*.45);sc.push(col.r,col.g,col.b);}
 globe.add(dots(sp,sc,.052,1));
 globe.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.30,2),new THREE.MeshBasicMaterial({color:0xffc75d,wireframe:true,transparent:true,opacity:.92,depthWrite:false})));
 const core=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffc75d,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));core.scale.set(.9,.9,1);globe.add(core);
 for(let i=0;i<4;i++){let pts=[];for(let j=0;j<=110;j++){let a=j/110*Math.PI*2;let p=new THREE.Vector3(Math.cos(a)*(1.66+i*.13),Math.sin(a)*(1.66+i*.13),0);p.applyEuler(new THREE.Euler(.48+i*.44,.55+i*.52,.21*i));pts.push(p);}globe.add(line(pts,i%2?0x9877ff:0x44d9fa,.33));}
 let orbP=[],orbC=[];for(let i=0;i<1050;i++){let a=r()*Math.PI*2,rad=1.58+r()*.47;let p=new THREE.Vector3(Math.cos(a)*rad,Math.sin(a)*rad,(r()-.5)*.28);p.applyEuler(new THREE.Euler(.72+(i%3)*.68,.45+i%3*.35,.1));orbP.push(p.x,p.y,p.z);let c=(i%5===0?gold:i%2?violet:cyan);orbC.push(c.r,c.g,c.b);}globe.add(dots(orbP,orbC,.056,1));
 const left=data.filter(d=>state.mode==='live'?d.id%2===0:d.type.kind==='wallet'||d.type.kind==='flow'),right=data.filter(d=>!left.includes(d));const anchors=data.map((d,i)=>{let side=left.includes(d)?-1:1;const list=side<0?left:right,idx=list.indexOf(d);let y=(idx/Math.max(1,list.length-1)-.5)*2.4;let z=(r()-.5)*.7;let x=side*(2.7+(idx%2)*.38);return new THREE.Vector3(x,y,z);});
 data.forEach((d,i)=>{const p=anchors[i],col=new THREE.Color(d.type.color),cluP=[],cluC=[];for(let k=0;k<130;k++){let angle=r()*Math.PI*2,rr=Math.sqrt(r())*.23;cluP.push(p.x+Math.cos(angle)*rr,p.y+Math.sin(angle)*rr,p.z+(r()-.5)*.36);cluC.push(col.r,col.g,col.b);}const cluster=dots(cluP,cluC,.058,1);graph.add(cluster);clusters.push(cluster);
 const mesh=new THREE.Mesh(d.type.kind==='block'?new THREE.BoxGeometry(.105,.105,.105):new THREE.IcosahedronGeometry(.073,1),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.92}));mesh.position.copy(p);mesh.userData={id:i,kind:d.type.kind};graph.add(mesh);pickMeshes.push(mesh);const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:col,transparent:true,opacity:.61,depthWrite:false,blending:THREE.AdditiveBlending}));spr.position.copy(p);spr.scale.set(.30,.30,1);graph.add(spr);
 for(let j=0;j<9;j++){const end=sphere(1.40,Math.acos(2*r()-1),r()*Math.PI*2),curve=new THREE.CubicBezierCurve3(p,end.clone().multiplyScalar(.92).lerp(p,.62).add(new THREE.Vector3(0,(r()-.5)*.85,(r()-.5)*.4)),end.clone().multiplyScalar(1.17),end);const l=line(curve.getPoints(34),col,.19);graph.add(l);routes.push({curve,line:l,color:col,kind:d.type.kind,offset:r()});}
 });
 let innerRoutes=60;for(let i=0;i<innerRoutes;i++){let a=sphere(radius,Math.acos(2*r()-1),r()*Math.PI*2),b=sphere(radius,Math.acos(2*r()-1),r()*Math.PI*2),curve=new THREE.QuadraticBezierCurve3(a,a.clone().add(b).multiplyScalar(.62),b),col=i%8===0?gold:i%3===0?violet:cyan;const l=line(curve.getPoints(28),col,.12);globe.add(l);}
 flowPositions=new Float32Array(routes.length*2*3);flowColors=new Float32Array(routes.length*2*3);for(let i=0;i<routes.length*2;i++){const c=routes[Math.floor(i/2)].color;flowColors.set([c.r,c.g,c.b],i*3);const route=routes[Math.floor(i/2)], p=route.curve.getPoint((route.offset+(i%2)*.46)%1);flowPositions.set([p.x,p.y,p.z],i*3);}
 flowPoints=dots(flowPositions,flowColors,.064,.92);graph.add(flowPoints);
 graph.rotation.y=.10;updateMode();
}
const point=new THREE.Vector3();
function animate(now){if(disposed)return;animationId=requestAnimationFrame(animate);if(!visible||document.hidden||!webgl)return;const dt=Math.min(.05,(now-last)/1000);if(now-last<30)return;last=now;controls.update();if(!state.paused){clock+=dt;graph.rotation.y+=dt*.065;for(let i=0;i<routes.length*2;i++){let rt=routes[Math.floor(i/2)],t=(clock*(.13+(Math.floor(i/2)%5)*.02)+rt.offset+(i%2)*.46)%1;rt.curve.getPoint(t,point);flowPoints.geometry.attributes.position.setXYZ(i,point.x,point.y,point.z);}flowPoints.geometry.attributes.position.needsUpdate=true;}renderer.render(scene,camera);}
function resize(){if(!webgl)return;let h=by('canvas-host'),w=h.clientWidth,ht=h.clientHeight;if(!w||!ht)return;camera.aspect=w/ht;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(w,ht,false);if(w<630){camera.fov=58;}else camera.fov=37;camera.updateProjectionMatrix();renderer.render(scene,camera);}
function fallback(){webgl=false;by('renderer-label').textContent='2D FALLBACK · SAMPLE DATA';let h=by('canvas-host');h.innerHTML='<div class="fallback-orbit"><img src="/brand/kriptoaman-mark-premium.webp" alt="KriptoAman"/><span>3D unavailable · node list remains interactive</span></div>';}
try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0x060c17,0);renderer.domElement.setAttribute('aria-label','Interactive schematic blockchain network globe');renderer.domElement.setAttribute('role','img');by('canvas-host').appendChild(renderer.domElement);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(40,1,.1,60);camera.position.set(0,0.30,6.4);glow=glowTexture();controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=3.9;controls.maxDistance=13;controls.saveState();webgl=true;rebuildGraph();resize();selectNode(0);by('renderer-label').textContent='WEBGL 3D · ILLUSTRATIVE TOPOLOGY';
 observer=new ResizeObserver(resize);observer.observe(by('canvas-host'));intersection=new IntersectionObserver(e=>visible=e[0].isIntersecting);intersection.observe(by('canvas-host'));
 let down=null;const ray=new THREE.Raycaster();const v=new THREE.Vector2();renderer.domElement.addEventListener('pointerdown',e=>down={x:e.clientX,y:e.clientY});renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7)return;const rect=renderer.domElement.getBoundingClientRect();v.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(v,camera);const a=ray.intersectObjects(pickMeshes);if(a.length)selectNode(a[0].object.userData.id);});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(disposed)return;cancelAnimationFrame(animationId);fallback();});animationId=requestAnimationFrame(animate);
}catch(e){console.warn('WebGL fallback',e.message);fallback();}
function charts(){
 if(state.mode==='live'){
 const history=state.history;const cur=state.snapshot;
 by('chart-value').textContent=cur?fmt(cur.txCount)+' tx':'—';
 if(history.length>1){const vals=history.map(v=>v.txCount),x=scaleLinear().domain([0,vals.length-1]).range([0,300]),y=scaleLinear().domain([0,Math.max(1,max(vals))*1.15]).range([80,10]);const d=d3line().x((v,i)=>x(i)).y(y)(vals);by('flow-chart').innerHTML=`<svg viewBox="0 0 300 100" aria-label="Observed transaction count per block"><path d="${d}" fill="none" stroke="#5aeaff" stroke-width="2"/><text x="0" y="97">BLOCK OBSERVATIONS</text></svg>`;}else by('flow-chart').innerHTML='<div class="chart-empty">Waiting for another observed block</div>';
 by('timeline').innerHTML=history.length?history.slice(-5).map((v,i)=>`<div class="block ${i===Math.min(history.length,5)-1?'latest':''}"><div>${icon('box')}</div><b>#${String(v.height).slice(-7)}</b><span>${fmt(v.txCount)} tx</span></div>`).join(''):'<div class="chart-empty">No block observation</div>';
 by('risk-chart').innerHTML='<div class="chart-empty">Risk signals require a verified intelligence source. No estimated score.</div>';return;
 }
 const c=chains[state.chain],r=rand(221+state.tick+state.chain.charCodeAt(0));
 const vals=Array.from({length:32},(_,i)=>c.base*.4+Math.sin(i*.29)*c.base*.22+r()*c.base*.31+i*c.base*.014);
 const x=scaleLinear().domain([0,vals.length-1]).range([0,300]), y=scaleLinear().domain([0,max(vals)*1.12]).range([80,13]),points=vals.map((v,i)=>[x(i),y(v)]),d=d3line().x((v,i)=>x(i)).y(y).curve(curveMonotoneX)(vals),a=d3area().x((v,i)=>x(i)).y0(80).y1(y).curve(curveMonotoneX)(vals);
 by('chart-value').textContent=fmt(Math.round(vals.at(-1)))+' tx';
 by('flow-chart').innerHTML=`<svg viewBox="0 0 300 100" role="img" aria-label="Simulated transaction trend" preserveAspectRatio="none"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#24dbe9" stop-opacity=".24"/><stop offset="1" stop-color="#24dbe9" stop-opacity="0"/></linearGradient></defs>${[20,40,60,80].map(t=>`<path d="M0 ${t}H300" stroke="#243244" stroke-dasharray="3 4"/>`).join('')}<path d="${a}" fill="url(#area)"/><path d="${d}" fill="none" stroke="#5aeaff" stroke-width="1.8" vector-effect="non-scaling-stroke"/><circle cx="300" cy="${points.at(-1)[1]}" r="2.5" fill="#5aeaff"/><text x="0" y="96">T−30</text><text x="300" y="96" text-anchor="end">NOW</text></svg>`;
 let h=c.height+Math.floor(state.tick/4);by('timeline').innerHTML=Array.from({length:5},(_,i)=>`<div class="block ${i===4?'latest':''}"><div>${icon('box')}</div><b>#${String(h-4+i).slice(-5)}</b><span>${Math.round(c.tx*(.8+r()*.4))} tx</span></div>`).join('');
 let risk=Array.from({length:24},(_,i)=>Math.round(16+r()*38+Math.exp(-((i-17)**2)/30)*40));by('risk-chart').innerHTML=`<svg viewBox="0 0 300 100" role="img" aria-label="Sample risk distribution" preserveAspectRatio="none">${[20,40,60,80].map(t=>`<path d="M0 ${t}H300" stroke="#243244" stroke-dasharray="3 4"/>`).join('')}${risk.map((a,i)=>`<rect x="${i*12.5+1}" y="${80-a*.72}" width="9" height="${a*.72}" rx="1" fill="${a>=70?'#ff7284':a>=40?'#ffc75d':'#54edb1'}"/>`).join('')}<text x="0" y="96">LOW</text><text x="300" y="96" text-anchor="end">HIGH SAMPLE</text></svg>`;refreshIcons();
}
charts();ticker=setInterval(updateTick,2500);request=setInterval(()=>{if(state.mode==='live'&&!state.paused&&!document.hidden)void loadLive();},30000);
 return ()=>{disposed=true;controller?.abort();clearInterval(ticker);clearInterval(request);cancelAnimationFrame(animationId);observer?.disconnect();intersection?.disconnect();window.removeEventListener('keydown',onKeydown);root.removeEventListener('click',onRootClick);controls?.dispose();disposeGraph();glow?.dispose();renderer?.dispose();renderer?.forceContextLoss();root.replaceChildren();};
}
