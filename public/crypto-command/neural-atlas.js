import {paintNodeRadiance} from './network-radiance.js';
import {COIN_LOGOS,coinImage} from './coin-branding.js';
import {NETWORK_CATALOG} from './network-catalog.js';

// Particle geometry is decorative. Only source-validated observations populate details.
let update;
export function renderNeuralAtlas(payload){
 if(!update)update=mount();
 update?.(payload);
}
function mount(){
 const anchor=document.querySelector('#blockchain-terminal');if(!anchor)return;
 const style=document.createElement('style');
 style.textContent=`
 .neural-atlas{margin:26px 0;border:1px solid #25485d;border-radius:16px;background:radial-gradient(ellipse at 65% 45%,#10304380,transparent 65%),#050e19;overflow:hidden}
 .neural-head{padding:24px 26px;border-bottom:1px solid #203b4e;display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap}
 .neural-head h2{font-size:25px;margin:4px 0;color:#edf6ff}.neural-head p{margin:0;color:#94afc5;font-size:14px}.neural-kicker{color:#43d9dd;font-size:12px;letter-spacing:2px}
 .neural-controls{display:flex;gap:7px;flex-wrap:wrap}.neural-atlas button{font-size:14px}.neural-atlas button[aria-pressed=true]{color:#73edee;border-color:#3c9bab;background:#123747}
 .neural-layout{display:grid;grid-template-columns:220px minmax(0,1fr)}.neural-directory{padding:18px 12px;border-right:1px solid #203b4e;max-height:650px;overflow:auto}.neural-directory button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;margin:4px 0;border-color:transparent;background:transparent;padding:7px 10px}.neural-directory i{width:7px;height:7px;border-radius:50%;flex-shrink:0}.neural-directory small{font-size:12px;color:#8ca4b9;margin-left:auto}
 .neural-stage{position:relative;min-width:0;height:650px}.neural-stage canvas{display:block;width:100%;height:100%;touch-action:pan-y;outline-offset:-5px}.neural-help{position:absolute;top:18px;left:22px;right:22px;color:#88a7bc;font-size:12px;pointer-events:none;letter-spacing:.6px}.neural-detail{position:absolute;bottom:20px;left:22px;right:22px;padding:15px 18px;border:1px solid #2a5064;border-radius:10px;background:#071421ed;pointer-events:none}.neural-detail b{color:#d9f4ff;font-size:16px}.neural-detail p{color:#91b6c8;font-size:14px;margin:5px 0 0}.neural-detail a{pointer-events:auto;color:#62dce9;font-size:14px;display:inline-block;margin-top:8px;text-decoration:underline}.neural-note{padding:12px 24px;border-top:1px solid #203b4e;font-size:13px;color:#8daabd;margin:0}
 @media(max-width:760px){.neural-layout{grid-template-columns:1fr}.neural-directory{display:flex;gap:3px;max-height:none;overflow:auto;border-right:0;border-bottom:1px solid #203b4e;padding:8px}.neural-directory button{width:auto;flex-shrink:0}.neural-directory small{display:none}.neural-stage{height:540px}.neural-head{padding:20px}.neural-help{left:14px;right:14px}.neural-detail{left:12px;right:12px;bottom:12px}.neural-note{padding:12px 16px}}
 `;document.head.append(style);
 const section=document.createElement('section');section.id='neural-atlas';section.className='neural-atlas';section.setAttribute('aria-label','Crypto Neural Atlas');
 section.innerHTML=`<header class="neural-head"><div><span class="neural-kicker">KRIPTOAMAN · NEURAL INTELLIGENCE</span><h2>Crypto Neural Atlas</h2><p>Eksplorasi 20 jaringan dalam ruang partikel 3D.</p></div><div class="neural-controls" aria-label="Bentuk atlas"><button type="button" data-shape="brain" aria-pressed="true">Neural</button><button type="button" data-shape="galaxy" aria-pressed="false">Galaksi</button><button type="button" data-shape="sphere" aria-pressed="false">Orbit</button><button type="button" data-action="zoom-out" aria-label="Perkecil atlas">−</button><button type="button" data-action="zoom-in" aria-label="Perbesar atlas">+</button><button type="button" data-action="pause" aria-pressed="false">Jeda</button></div></header><div class="neural-layout"><div class="neural-directory" aria-label="Pilih jaringan atlas"></div><div class="neural-stage"><canvas tabindex="0" role="img" aria-label="Atlas partikel 3D jaringan kripto. Gunakan tombol panah untuk memutar, plus dan minus untuk zoom, atau pilih jaringan dari daftar."></canvas><span class="neural-help">20 JARINGAN · GEOMETRI PARTIKEL MODEL ANALITIK · SERET UNTUK MEMUTAR</span><div class="neural-detail" aria-live="polite"><b></b><p></p><a target="_blank" rel="noopener noreferrer" hidden>Buka blok di explorer</a></div></div></div><p class="neural-note">Warna mengelompokkan jaringan. Partikel, posisi, dan pulsa adalah efek visual; detail blok mengikuti observasi sumber yang tersedia. Garis tidak menyatakan transfer lintas chain.</p>`;
 anchor.before(section);if(location.hash==='#neural-atlas')requestAnimationFrame(()=>section.scrollIntoView({block:'start',behavior:'instant'}));
 const canvas=section.querySelector('canvas'),ctx=canvas.getContext('2d');if(!ctx){section.remove();return;}
 const detail=section.querySelector('.neural-detail'),directory=section.querySelector('.neural-directory');
 let state={observations:{},networks:{},statuses:{}},selected='BTC',shape='brain',paused=false,angle=.25,tilt=.08,zoom=1,w=1,h=1,raf=0,last=0,time=0,visible=false,drag=null,moved=false,hits=[];
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');paused=reduced.matches;
 const pause=section.querySelector('[data-action=pause]');function pauseLabel(){pause.textContent=paused?'Lanjutkan':'Jeda';pause.setAttribute('aria-pressed',String(paused));}pauseLabel();
 let seed=22028;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const coords=(i,total,u,v,r,mode)=>{
  const a=u*Math.PI*2,z=v*2-1,s=Math.sqrt(1-z*z);
  if(mode==='sphere')return [Math.cos(a)*s*r,z*r,Math.sin(a)*s*r];
  if(mode==='galaxy'){const arm=i%4,theta=r*5+arm*Math.PI/2+u*.55;return[Math.cos(theta)*r*1.23,(v-.5)*.18*(1-r*.65),Math.sin(theta)*r*1.23];}
  const fold=1+.07*Math.sin(a*11+z*16)+.045*Math.cos(a*19-z*9),side=Math.cos(a)>=0?1:-1;
  return[(Math.cos(a)*s*.79+side*.11)*r*fold,z*.88*r*fold+(z<-.45?-.1:0),Math.sin(a)*s*.9*r*fold];
 };
 const logoImages=Object.fromEntries(NETWORK_CATALOG.map(n=>{const img=new Image();img.src=COIN_LOGOS[n.code];img.onload=()=>{if(visible)draw();};return[n.code,img];}));
 const count=matchMedia('(max-width:760px)').matches?1400:2600;
 const particles=Array.from({length:count},(_,i)=>{const u=random(),v=random(),r=.75+random()*.25;return{group:i%20,phase:random()*6.28,brain:coords(i,count,u,v,r,'brain'),galaxy:coords(i,count,u,v,random(),'galaxy'),sphere:coords(i,count,u,v,r,'sphere'),p:[0,0,0]};});
 const nodes=NETWORK_CATALOG.map((n,i)=>{const u=(i*.61803398875)%1,v=.12+.76*(i/19);return{...n,brain:coords(i,20,u,v,1.08,'brain'),galaxy:coords(i,20,.2,v,.35+(i/19)*.7,'galaxy'),sphere:coords(i,20,u,v,1.08,'sphere'),p:coords(i,20,u,v,1.08,'brain')};});
 for(const n of nodes){const b=document.createElement('button');b.type='button';b.dataset.code=n.code;b.setAttribute('aria-pressed',String(n.code===selected));const dot=document.createElement('i');dot.style.background=n.color;const label=document.createElement('span');label.textContent=n.code;const status=document.createElement('small');status.textContent='Menunggu';b.append(coinImage(n.code),label,status);b.onclick=()=>select(n.code);directory.append(b);}
 function select(code){selected=code;if(state.onSelect)state.onSelect(code);else renderDetails();draw();}
 function observation(code){const d=state.observations[code];return d&&Date.now()-Date.parse(d.observedAt)<(state.networks[code]?.maxAge||120000)?d:null;}
 function renderDetails(){
  for(const b of directory.children){b.setAttribute('aria-pressed',String(b.dataset.code===selected));const d=observation(b.dataset.code);b.querySelector('small').textContent=d?(d.status==='PARTIAL'?'Cakupan parsial':'Teramati'):'Menunggu';}
  const n=nodes.find(n=>n.code===selected),d=observation(selected),c=state.networks[selected];detail.querySelector('b').textContent=n.name+' · '+n.family;
  detail.querySelector('p').textContent=d?`${c.unit} ${Number(d.height).toLocaleString('id-ID')} · ${d.status==='PARTIAL'?'Header / slot':Number(d.txCount).toLocaleString('id-ID')+' transaksi'} · ${d.source} · ${new Date(d.observedAt).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta'})} WIB`:'Konektor terdaftar · Sinkronisasi observasi sumber.';
  const link=detail.querySelector('a');link.hidden=!d;if(d)link.href=state.explorerUrl(selected,'block',selected==='SOL'||c.blockRef==='height'?d.height:d.blockHash);else link.removeAttribute('href');
 }
 function project(p){const x=p[0]*Math.cos(angle)+p[2]*Math.sin(angle),z=-p[0]*Math.sin(angle)+p[2]*Math.cos(angle),y=p[1]*Math.cos(tilt)-z*Math.sin(tilt),depth=p[1]*Math.sin(tilt)+z*Math.cos(tilt),scale=Math.min(w*.36,h*.33)*zoom*(3.7/(3.7-depth*.3));return{x:w/2+x*scale,y:h*.43-y*scale,z:depth};}
 function draw(){
  ctx.clearRect(0,0,w,h);hits=[];
  for(const p of particles){const target=p[shape];for(let j=0;j<3;j++)p.p[j]+=(target[j]-p.p[j])*.085;const q=project(p.p),color=nodes[p.group].color;ctx.globalAlpha=.24+(q.z+1.4)*.16;ctx.fillStyle=color;const size=(p.group===nodes.findIndex(n=>n.code===selected)?1.25:.65)+(q.z+1)*.25;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(.4,size),0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;
  for(const [i,n] of nodes.entries()){
   for(let j=0;j<3;j++)n.p[j]+=(n[shape][j]-n.p[j])*.085;
   const q=project(n.p),active=selected===n.code,d=observation(n.code),pulse=paused?0:Math.sin(time*.0018+i)*2;
   // Each trail belongs to one network's decorative cluster, never another chain.
   for(let k=0;k<3;k++){const target=project(particles[i+k*20].p);ctx.strokeStyle=n.color;ctx.globalAlpha=active?.38:.13;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(target.x,target.y);ctx.stroke();}
   ctx.globalAlpha=1;const glow=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,active?32:21);glow.addColorStop(0,n.color+'aa');glow.addColorStop(1,n.color+'00');ctx.fillStyle=glow;ctx.fillRect(q.x-34,q.y-34,68,68);
   ctx.strokeStyle=n.color;ctx.lineWidth=active?2:1;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(4,(active?10:6)+pulse),0,Math.PI*2);ctx.stroke();ctx.fillStyle=d?n.color:'#152738';ctx.beginPath();ctx.arc(q.x,q.y,3,0,Math.PI*2);ctx.fill();
   const show=w>650||active||i<3;if(show){const right=q.x>w/2,offset=right?20:-20,lx=q.x+offset,ly=q.y+(i%2?-20:20);ctx.globalAlpha=.7;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(lx,ly);ctx.lineTo(lx+(right?12:-12),ly);ctx.stroke();ctx.globalAlpha=1;ctx.font=active?'bold 14px ui-monospace,monospace':'12px ui-monospace,monospace';ctx.textAlign=right?'left':'right';ctx.fillStyle=active?'#ffffff':n.color;ctx.fillText(n.code,lx+(right?15:-15),ly+4);}
   paintNodeRadiance(ctx,{x:q.x,y:q.y,cx:w/2,cy:h*.43,color:n.color,time,index:i,scale:active?1:.7,depth:.6+(q.z+1)*.15});
   const logo=logoImages[n.code];if(logo?.complete&&logo.naturalWidth){ctx.save();ctx.beginPath();ctx.arc(q.x,q.y,active?11:8,0,Math.PI*2);ctx.clip();ctx.drawImage(logo,q.x-(active?11:8),q.y-(active?11:8),active?22:16,active?22:16);ctx.restore();}
   hits.push({code:n.code,x:q.x,y:q.y,z:q.z});
  }
 }
 function resize(){const b=canvas.getBoundingClientRect();w=b.width;h=b.height;const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);draw();}
 function loop(t){raf=0;if(!visible||document.hidden)return;if(t-last>33){if(!paused&&!drag){angle+=.002;time=t;}draw();last=t;}raf=requestAnimationFrame(loop);}
 function start(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(loop);}
 new ResizeObserver(resize).observe(canvas);new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){resize();start();}else{cancelAnimationFrame(raf);raf=0;}},{rootMargin:'100px'}).observe(section);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else start();});
 section.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{shape=b.dataset.shape;section.querySelectorAll('[data-shape]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();});
 function setZoom(delta){zoom=Math.max(.6,Math.min(1.7,zoom+delta));draw();}
 section.querySelector('[data-action=zoom-in]').onclick=()=>setZoom(.15);section.querySelector('[data-action=zoom-out]').onclick=()=>setZoom(-.15);pause.onclick=()=>{paused=!paused;pauseLabel();draw();};
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};moved=false;canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;angle+=dx*.006;tilt=Math.max(-1,Math.min(1,tilt+dy*.004));drag={x:e.clientX,y:e.clientY};draw();};
 canvas.onpointerup=e=>{if(!moved){const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;const hit=hits.filter(n=>Math.hypot(n.x-x,n.y-y)<24).sort((a,b)=>b.z-a.z)[0];if(hit)select(hit.code);}drag=null;};canvas.onpointercancel=()=>{drag=null;};
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-',' '].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')angle-=.12;if(e.key==='ArrowRight')angle+=.12;if(e.key==='ArrowUp')tilt=Math.min(1,tilt+.1);if(e.key==='ArrowDown')tilt=Math.max(-1,tilt-.1);if(e.key==='+')setZoom(.15);if(e.key==='-')setZoom(-.15);if(e.key===' '){paused=!paused;pauseLabel();}draw();}};
 window.addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});
 resize();return payload=>{state=payload;if(payload.selected)selected=payload.selected;renderDetails();if(visible)draw();};
}
