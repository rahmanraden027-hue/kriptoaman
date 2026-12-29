import {paintNodeRadiance} from './network-radiance.js';
import {COIN_LOGOS} from './coin-branding.js';
const logoImages={};if(typeof Image!=='undefined')for(const [n,url]of Object.entries(COIN_LOGOS)){const img=new Image();img.src=url;logoImages[n]=img;}
// Decorative geometry is kept separate from source-backed block/transaction targets.
const TAU=Math.PI*2;
// Slow, staggered visual pulses; never a network-health or transaction-rate signal.
export function glowPulse(time,phase=0){return .5+.5*Math.sin(time*.0018+phase);}
export function spherePoint(i,count){const y=1-2*(i+.5)/count,a=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-y*y);return{x:Math.cos(a)*r,y,z:Math.sin(a)*r};}
export function curvePoint(a,b,t,lift=.18){const s=1-t;return{x:s*a.x+t*b.x,y:s*a.y+t*b.y+Math.sin(t*Math.PI)*lift,z:s*a.z+t*b.z+Math.sin(t*Math.PI)*lift};}
export function paintObservatory({ctx,width,height,zoom,project,time,networks,observations,origins,samplePosition,selected,selectedTx,quality='balanced'}){
 const cx=width/2,cy=height/2,r=Math.min(width*.34,height*.39)*zoom,hits=[],count=quality==='dense'?1800:850;
 const glow=ctx.createRadialGradient(cx,cy,r*.06,cx,cy,r*1.4);glow.addColorStop(0,'#14547345');glow.addColorStop(.62,'#05395125');glow.addColorStop(1,'#020a1200');ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
 // Fine spherical shell, depth sorted so the rear hemisphere stays subtle.
 const points=Array.from({length:count},(_,i)=>({p:project(spherePoint(i,count)),i})).sort((a,b)=>a.p.z-b.p.z);
 for(const {p,i} of points){const front=(p.z+1)/2;const twinkle=glowPulse(time,i*2.399963);ctx.globalAlpha=(.14+front*.52)*(.45+twinkle*.55);ctx.fillStyle=i%17===0?'#eac274':i%7===0?'#8e96ec':'#53cce1';ctx.beginPath();ctx.arc(p.x,p.y,(i%17===0?1.45:.65)+front*.35+(i%17===0?twinkle*.65:0),0,TAU);ctx.fill();if(i%43===0&&twinkle>.72){ctx.globalAlpha=(twinkle-.72)*1.8;ctx.strokeStyle='#a8fff3';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(p.x-3,p.y);ctx.lineTo(p.x+3,p.y);ctx.moveTo(p.x,p.y-3);ctx.lineTo(p.x,p.y+3);ctx.stroke();}}
 ctx.globalAlpha=1;
 // Breathing natural core sits behind the existing shell, labels and coin logos.
 const corePulse=glowPulse(time),coreRadius=r*(.22+corePulse*.035),core=ctx.createRadialGradient(cx,cy,0,cx,cy,coreRadius);
 core.addColorStop(0,'#b8fff84d');core.addColorStop(.2,'#57ecd02b');core.addColorStop(1,'#35d9bf00');ctx.globalAlpha=.55+corePulse*.3;ctx.fillStyle=core;ctx.fillRect(cx-coreRadius,cy-coreRadius,coreRadius*2,coreRadius*2);ctx.globalAlpha=1;
 // Geographic-free meridians and parallel bands.
 for(let k=0;k<9;k++){ctx.beginPath();for(let j=0;j<=80;j++){const a=j/80*TAU,lon=k/9*Math.PI,p=project({x:Math.cos(a)*Math.cos(lon),y:Math.sin(a),z:Math.cos(a)*Math.sin(lon)});j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}ctx.strokeStyle='#40a5c01b';ctx.lineWidth=.6;ctx.stroke();}
 // Layered polar fibers wrap the sphere; these carry no blockchain semantics.
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let lane=0;lane<44;lane++){
  const offset=lane/44*TAU;ctx.beginPath();
  for(let j=0;j<=64;j++){const a=j/64*TAU,p=project({x:Math.cos(a)*Math.cos(offset)*(1.01+Math.sin(a*3+offset)*.04),y:Math.sin(a)*.96,z:Math.cos(a)*Math.sin(offset)});j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}
  ctx.strokeStyle=lane%3===0?'#71e6ec32':lane%3===1?'#8d96fa20':'#e9be6420';ctx.lineWidth=lane%8===0?.9:.45;ctx.stroke();
  const a=(time*.00012+offset*2)%TAU,p=project({x:Math.cos(a)*Math.cos(offset)*1.02,y:Math.sin(a)*.96,z:Math.cos(a)*Math.sin(offset)});ctx.fillStyle=lane%3===0?'#9eeeff':'#d9bded';ctx.beginPath();ctx.arc(p.x,p.y,1.15,0,TAU);ctx.fill();
 }
 ctx.restore();
 // Swept luminous filaments are visual texture, never transaction links.
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let band=0;band<3;band++)for(let lane=0;lane<7;lane++){
  const color=['#30d8f0','#9b91fa','#dfb965'][band];ctx.beginPath();
  for(let j=0;j<=96;j++){const a=j/96*TAU,phase=band*2.1+lane*.035,p=project({x:Math.cos(a)*(1.04+lane*.012),y:Math.sin(a)*.3+Math.sin(a*2+phase)*.19,z:Math.sin(a)*(1.02+lane*.012)});j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}
  ctx.strokeStyle=color+'23';ctx.lineWidth=lane===3?1.1:.5;ctx.stroke();
  for(let j=0;j<3;j++){const a=(time*.00016*(band%2?-1:1)+j*TAU/3+lane*.09+band)%TAU,p=project({x:Math.cos(a)*(1.04+lane*.012),y:Math.sin(a)*.3+Math.sin(a*2+band*2.1+lane*.035)*.19,z:Math.sin(a)*(1.02+lane*.012)});ctx.fillStyle=color;ctx.globalAlpha=.35+j*.2;ctx.beginPath();ctx.arc(p.x,p.y,j===2?1.7:1,0,TAU);ctx.fill();}ctx.globalAlpha=1;
 }
 ctx.restore();
 // Dashed inter-network edges are visual atlas relationships, not transfers.
 const chainCodes=Object.keys(networks);ctx.save();ctx.setLineDash([2,7]);ctx.strokeStyle='#5acbdc35';ctx.lineWidth=.6;for(let i=0;i<chainCodes.length;i++){const a=project(origins[chainCodes[i]]),b=project(origins[chainCodes[(i+3)%chainCodes.length]]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(cx,cy,b.x,b.y);ctx.stroke();}ctx.restore();
 // Only these selectable paths encode actual observed relationships.
 for(const n of Object.keys(networks).sort((a,b)=>project(origins[a]).z-project(origins[b]).z)){
  const d=observations[n],config=networks[n],hub=project(origins[n]),color=config.color;
  for(const [i,id] of (d?.ids??[]).slice(0,n===selected?16:2).entries()){
   const end=samplePosition(n,id,i),active=id===selectedTx,points=[];ctx.beginPath();
   for(let j=0;j<=24;j++){const p=project(curvePoint(origins[n],end,j/24,.16+(i%3)*.06));points.push(p);j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}
   ctx.strokeStyle=color+(active?'ee':n===selected?'83':'40');ctx.lineWidth=active?1.7:.8;ctx.stroke();
   const pulse=project(curvePoint(origins[n],end,(time*.00022+i*.117)%1,.16+(i%3)*.06));ctx.fillStyle=color;ctx.beginPath();ctx.arc(pulse.x,pulse.y,active?2.4:1.4,0,TAU);ctx.fill();
   // Comet tails follow the same source-backed block-to-sample curve.
   for(let trail=1;trail<=7;trail++){const t=((time*.00022+i*.117-trail*.014)%1+1)%1,p=project(curvePoint(origins[n],end,t,.16+(i%3)*.06));ctx.globalAlpha=(1-trail/8)*.65;ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,(1-trail/9)*2.2,0,TAU);ctx.fill()}ctx.globalAlpha=1;
   const p=points.at(-1);ctx.shadowColor=color;ctx.shadowBlur=active?12:3;ctx.beginPath();ctx.arc(p.x,p.y,active?4:2.4,0,TAU);ctx.fill();ctx.shadowBlur=0;hits.push({network:n,id,x:p.x,y:p.y});
  }
  const phase=chainCodes.indexOf(n)*2.399963,pulse=glowPulse(time,phase),haloRadius=25+pulse*12;
  const halo=ctx.createRadialGradient(hub.x,hub.y,0,hub.x,hub.y,haloRadius);halo.addColorStop(0,color+'b0');halo.addColorStop(.32,color+'50');halo.addColorStop(1,color+'00');ctx.globalAlpha=.55+pulse*.45;ctx.fillStyle=halo;ctx.fillRect(hub.x-haloRadius,hub.y-haloRadius,haloRadius*2,haloRadius*2);ctx.globalAlpha=1;
  // Expanding rings are a decorative beacon around each coin, not activity counts.
  for(let ring=0;ring<2;ring++){const progress=((time/4000+phase/TAU+ring*.5)%1+1)%1;ctx.globalAlpha=(1-progress)*(.18+pulse*.2);ctx.strokeStyle=color;ctx.lineWidth=n===selected?1.25:.8;ctx.beginPath();ctx.arc(hub.x,hub.y,15+progress*22,0,TAU);ctx.stroke();}ctx.globalAlpha=1;
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(hub.x,hub.y,n===selected?7:5,0,TAU);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.arc(hub.x,hub.y,n===selected?13:10,0,TAU);ctx.stroke();
  paintNodeRadiance(ctx,{x:hub.x,y:hub.y,cx,cy,color:config.color,time,index:chainCodes.indexOf(n),scale:n===selected?1.08:.82,depth:.55+(hub.z+1)*.2});
  const logo=logoImages[n],radius=n===selected?18:13;ctx.save();ctx.fillStyle="#071321";ctx.beginPath();ctx.arc(hub.x,hub.y,radius+2,0,TAU);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.stroke();ctx.beginPath();ctx.arc(hub.x,hub.y,radius,0,TAU);ctx.clip();if(logo?.complete&&logo.naturalWidth)ctx.drawImage(logo,hub.x-radius,hub.y-radius,radius*2,radius*2);ctx.restore();
  if(n===selected){ctx.font=(n===selected?'700 12px':'600 10px')+' system-ui';ctx.textAlign='center';ctx.fillStyle='#e2f4ff';ctx.fillText(n,hub.x,hub.y-19);}
  if(n===selected){ctx.font='10px ui-monospace,monospace';ctx.fillStyle=color;ctx.fillText(d?config.unit+' '+d.height.toLocaleString('id-ID'):'Data sumber belum tersedia',Math.max(105,Math.min(width-105,hub.x)),Math.max(40,Math.min(height-45,hub.y+29)));}hits.push({network:n,id:null,x:hub.x,y:hub.y});
 }
 ctx.textAlign='center';ctx.font='9px ui-monospace,monospace';ctx.fillStyle='#8aaec3';ctx.fillText('PARTICLE FIELD / VISUAL LAYER',cx,Math.max(50,cy-r-19));
 return hits;
}
