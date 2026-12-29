// Decorative brand-colored node emission; never a transaction or health signal.
export function paintNodeRadiance(ctx,{x,y,cx,cy,color,time,index=0,scale=1,depth=1}){
 const base=Math.atan2(y-cy,x-cx),reach=24*scale;
 ctx.save();ctx.globalCompositeOperation='lighter';
 const halo=ctx.createRadialGradient(x,y,2,x,y,reach);halo.addColorStop(0,color+'75');halo.addColorStop(.35,color+'35');halo.addColorStop(1,color+'00');ctx.fillStyle=halo;ctx.globalAlpha=.65*depth;ctx.fillRect(x-reach,y-reach,reach*2,reach*2);
 for(let j=0;j<12;j++){
  const u=((time*.00018+j/12+index*.071)%1+1)%1,a=base+Math.sin(j*2.399+index)*.85;
  const r=(10+u*(24+(j%3)*7))*scale,tail=3.5*scale,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
  ctx.globalAlpha=Math.sin(u*Math.PI)*.8*depth;ctx.strokeStyle=color;ctx.lineWidth=(j%3===0?1.6:.9)*Math.min(scale,1.3);ctx.beginPath();ctx.moveTo(px-Math.cos(a)*tail,py-Math.sin(a)*tail);ctx.lineTo(px,py);ctx.stroke();
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,(j%4===0?1.65:.9)*Math.min(scale,1.3),0,Math.PI*2);ctx.fill();
 }

 // Staggered beacon columns and local arcs belong to this node only.
 // Their cadence and size are decorative, independent of observed traffic.
 const normal={x:Math.cos(base),y:Math.sin(base)},side={x:-normal.y,y:normal.x};
 for(let k=0;k<5;k++){
  const progress=((time*.00012+index*.083+k/5)%1+1)%1;
  const distance=(12+progress*48)*scale,spread=(1-progress)*4*scale;
  const bx=x+normal.x*distance,by=y+normal.y*distance;
  ctx.globalAlpha=(1-progress)*.65*depth;ctx.strokeStyle=color;ctx.lineWidth=1.1;
  ctx.beginPath();ctx.moveTo(bx+side.x*spread,by+side.y*spread);
  ctx.lineTo(bx+normal.x*3*scale,by+normal.y*3*scale);
  ctx.lineTo(bx-side.x*spread,by-side.y*spread);ctx.stroke();
 }
 const direction=index%2?1:-1,span=(28+index%4*5)*scale;
 const end={x:x+side.x*span*direction+normal.x*12*scale,y:y+side.y*span*direction+normal.y*12*scale};
 const control={x:x+side.x*span*.45*direction+normal.x*52*scale,y:y+side.y*span*.45*direction+normal.y*52*scale};
 function point(t){const v=1-t;return{x:v*v*x+2*v*t*control.x+t*t*end.x,y:v*v*y+2*v*t*control.y+t*t*end.y};}
 ctx.globalAlpha=.28*depth;ctx.strokeStyle=color;ctx.lineWidth=.8;ctx.beginPath();
 for(let j=0;j<=28;j++){const p=point(j/28);j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}ctx.stroke();
 const head=((time*.00016+index*.137)%1+1)%1;
 for(let k=0;k<8;k++){const t=(head-k*.016+1)%1,p=point(t);ctx.globalAlpha=(1-k/8)*.85*depth;ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,(k===0?1.7:1.1)*Math.min(scale,1.2),0,Math.PI*2);ctx.fill();}
 ctx.restore();
}
