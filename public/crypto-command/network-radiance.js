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
 ctx.restore();
}
