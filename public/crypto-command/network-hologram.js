// Decorative 3D projection of validated observation state. No network requests.
const palette=['#36e6ec','#a695ff','#ff70cb','#ffc568','#57edb3'];
export function renderNetworkHologram(root,state){
 if(root.hologram){root.hologram.state=state;return;}
 const stage=document.createElement('div');stage.className='network-hologram';
 stage.innerHTML=`<div class="holo-stage"><canvas role="img" aria-label="Node holografik jaringan blockchain. Pilih jaringan melalui tombol di bawah."></canvas></div><div class="holo-controls"><button type="button" data-action="reset">Reset sudut</button><button type="button" data-action="pause" aria-pressed="false">Jeda visual</button><button type="button" data-action="left" aria-label="Putar kiri">↶</button><button type="button" data-action="right" aria-label="Putar kanan">↷</button><label>Zoom <input type="range" min="75" max="135" value="100" aria-label="Zoom node holografik"></label></div><p class="flow-caption">Node dan jalur menggambarkan hubungan observasi. Cahaya mengikuti ketersediaan data; posisi dan geraknya merupakan model visual.</p>`;
 root.querySelector('.flow-map').before(stage);
 const css=document.createElement('style');css.textContent=`.holo-stage{height:290px;position:relative;background:radial-gradient(ellipse at 50% 55%,#15344880,transparent 65%);border-bottom:1px solid #28536555}.holo-stage canvas{width:100%;height:100%;display:block;touch-action:pan-y}.holo-controls{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:10px 0}.holo-controls button{padding:6px 9px;font-size:11px}.holo-controls label{display:flex;align-items:center;gap:6px;font-size:11px;color:#a8c4d6}.holo-controls input{width:90px;accent-color:#4cebd4;min-width:0}@media(max-width:500px){.holo-stage{height:250px}.holo-controls{gap:4px}.holo-controls button{padding:6px;font-size:10px}}`;
 stage.prepend(css);
 const canvas=stage.querySelector('canvas'),ctx=canvas.getContext('2d');if(!ctx){stage.remove();return;}
 const model=root.hologram={state};let angle=.35,zoom=1,paused=false,visible=true,phase=0,last=0,hits=[],width=1,height=1;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 function project(x,y,z){const a=x*Math.cos(angle)-z*Math.sin(angle),b=x*Math.sin(angle)+z*Math.cos(angle),s=width/610*zoom;return {x:width/2+a*s,y:height*.52+(y+b*.32)*s,s};}
 function line(points,color,alpha=1,lineWidth=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=lineWidth;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.globalAlpha=1;}
 function ring(x,y,z,r,color,alpha){const points=[];for(let i=0;i<=48;i++){let t=i*Math.PI/24;points.push(project(x+Math.cos(t)*r,y,z+Math.sin(t)*r));}line(points,color,alpha);}
 function cube(x,y,z,size,color,alpha){const corners=[];for(let i=0;i<8;i++)corners.push(project(x+(i&1?1:-1)*size,y+(i&2?1:-1)*size,z+(i&4?1:-1)*size));for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit))line([corners[i],corners[i|bit]],color,alpha,1.3);}
 function paint(){ctx.clearRect(0,0,width,height);hits=[];const {codes,valid,selected,networks}=model.state;
  for(let z=-220;z<=220;z+=44)line([project(-290,64,z),project(290,64,z)],'#245b76',.16);
  for(let x=-264;x<=264;x+=44)line([project(x,64,-220),project(x,64,220)],'#245b76',.16);
  for(let row=0;row<5;row++)for(let col=0;col<21;col++){let x=(col-10)*27,z=(row-3)*25+145,y=68+Math.sin(col*.32+row*.5+phase)*12,p=project(x,y,z);ctx.globalAlpha=.07+(Math.sin(col*.2+phase)+1)*.055;ctx.fillStyle=palette[row%5];ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.5,p.s*.9),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
  ring(0,10,0,38,'#59f6df',.8);ring(0,15,0,53,'#59f6df',.32);cube(0,-9,0,16,'#8effed',.9);
  const center=project(0,-42,0);ctx.font='600 11px system-ui';ctx.fillStyle='#b8fff3';ctx.textAlign='center';ctx.fillText(selected+' · CORE',center.x,center.y);
  codes.forEach((code,i)=>{const t=i*Math.PI*2/codes.length,r=i%2?235:175,x=Math.cos(t)*r,z=Math.sin(t)*r,y=-24-(i%3)*14,active=!!valid[code],chosen=code===selected,color=networks[code]?.color||palette[i%5],alpha=active?.58:.18;
   const path=[];for(let j=0;j<=28;j++){const u=j/28;path.push(project(x*u,y*u-25*Math.sin(u*Math.PI),z*u));}line(path,color,chosen?.95:alpha,chosen?1.5:.8);
   if(active){const end=valid[code].partial?.5:1,u=(phase*.12+i*.137)%end,p=project(x*u,y*u-25*Math.sin(u*Math.PI),z*u);ctx.shadowColor=color;ctx.shadowBlur=2;ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
   ring(x,y+16,z,19,color,chosen?.9:alpha);cube(x,y,z,9,color,chosen?.95:active?.48:.24);const p=project(x,y-17,z);if(chosen||width>=520){ctx.fillStyle=chosen?'#ffffff':active?'#bac5d2':'#8390a0';ctx.font=(chosen?'600 ':'')+(chosen?'12px':'10px')+' ui-monospace,monospace';ctx.fillText(code,p.x,p.y);}hits.push({code,...project(x,y,z)});
  });
 }
 function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);paint();}
 const observer=new ResizeObserver(resize);observer.observe(canvas);new IntersectionObserver(([e])=>visible=e.isIntersecting,{rootMargin:'80px'}).observe(stage);
 stage.querySelectorAll('button').forEach(b=>b.onclick=()=>{switch(b.dataset.action){case 'pause':paused=!paused;b.setAttribute('aria-pressed',String(paused));b.textContent=paused?'Lanjutkan visual':'Jeda visual';break;case 'reset':angle=.35;zoom=1;stage.querySelector('input').value=100;break;case 'left':angle-=.3;break;case 'right':angle+=.3;}paint();});
 stage.querySelector('input').oninput=e=>{zoom=Number(e.target.value)/100;paint();};
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const best=hits.reduce((a,b)=>Math.hypot(b.x-x,b.y-y)<Math.hypot(a.x-x,a.y-y)?b:a,{x:Infinity,y:Infinity});if(best.code&&Math.hypot(best.x-x,best.y-y)<24)model.state.onSelect(best.code);};
 function tick(t){if(!root.isConnected)return;if(visible&&!document.hidden&&t-last>50){if(!paused&&!reduce.matches&&document.querySelector('#motion')?.getAttribute('aria-pressed')!=='true'){phase+=.045;angle+=.0008;}paint();last=t;}requestAnimationFrame(tick);}resize();requestAnimationFrame(tick);
}

