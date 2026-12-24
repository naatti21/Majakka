// The opening picture: a dark shore city, one lighthouse that catches fire and sweeps it.
// Drawn in code on one small canvas; it stops for good when the player starts.
export function openingArt(canvas){
 const x=canvas.getContext('2d'),W=canvas.width,H=canvas.height,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let raf=0,t0=0,on=true,last=0;
 const r=(i,k=1)=>{const s=Math.sin(i*91.7+k*47.3)*43758.5453;return s-Math.floor(s);};
 const houses=[0,1,2].map(l=>Array.from({length:26},(_,i)=>({x:(i+r(i,l)*.6)*W/24-20,w:24+r(i,l+3)*34,h:(26+r(i,l+7)*70)*(1-.18*l),roof:r(i,l+9)>.45,lit:Array.from({length:4},(_,k)=>r(i*4+k,l+20))})));
 function frame(now){
  if(!on)return;raf=requestAnimationFrame(frame);if(now-last<33)return;last=now;t0||=now;const t=reduced?4:(now-t0)/1000,fire=Math.max(0,Math.min(1,(t-.7)/1.6)),a=-.35+Math.sin(t*.45)*.75,lx=W*.68,ly=118;
  const sky=x.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#120b26');sky.addColorStop(.55,'#2b1b4b');sky.addColorStop(1,'#573061');x.fillStyle=sky;x.fillRect(0,0,W,H);
  for(let i=0;i<60;i++){x.globalAlpha=.25+.5*r(i,2)*(.7+.3*Math.sin(t*2+i));x.fillStyle='#e9ddff';x.fillRect(r(i)*W,r(i,5)*190,2,2);}x.globalAlpha=1;
  for(const s of [0,Math.PI]){const g=x.createLinearGradient(lx,ly,lx+Math.cos(a+s)*620,ly+Math.sin(a+s)*620);g.addColorStop(0,`rgba(255,220,150,${.75*fire})`);g.addColorStop(1,'rgba(255,190,110,0)');x.fillStyle=g;x.beginPath();x.moveTo(lx,ly);x.lineTo(lx+Math.cos(a+s-.13)*700,ly+Math.sin(a+s-.13)*700);x.lineTo(lx+Math.cos(a+s+.13)*700,ly+Math.sin(a+s+.13)*700);x.fill();}
  houses.forEach((row,l)=>{const base=H-150+l*46;for(const h of row){const near=Math.max(0,1-Math.abs(h.x-lx)/(90+fire*620)),warm=fire*near;
    x.fillStyle=['#2a1d47','#21163a','#170f2b'][l];x.beginPath();x.moveTo(h.x,H);x.lineTo(h.x,base-h.h);if(h.roof)x.lineTo(h.x+h.w/2,base-h.h-h.w*.45);x.lineTo(h.x+h.w,base-h.h);x.lineTo(h.x+h.w,H);x.fill();
    h.lit.forEach((v,k)=>{if(v>.3+warm*.1&&warm<=.05)return;x.fillStyle=`rgba(255,205,120,${.1+warm*.9})`;x.fillRect(h.x+6+(k%2)*(h.w-20),base-h.h+10+Math.floor(k/2)*18,6,9);});}});
  // rock and tower
  x.fillStyle='#0f0a1e';x.beginPath();x.moveTo(lx-190,H);x.quadraticCurveTo(lx-90,H-130,lx-40,H-128);x.lineTo(lx+44,H-128);x.quadraticCurveTo(lx+110,H-110,lx+200,H);x.fill();
  const body=x.createLinearGradient(lx-34,0,lx+34,0);body.addColorStop(0,'#fff0d8');body.addColorStop(.45,'#d7bfae');body.addColorStop(1,'#6d5470');x.fillStyle=body;x.beginPath();x.moveTo(lx-20,ly+26);x.lineTo(lx+20,ly+26);x.lineTo(lx+36,H-126);x.lineTo(lx-36,H-126);x.fill();
  x.fillStyle='#b8443c';for(const [y,h] of [[ly+62,34],[ly+134,38]]){const w=y=>20+(y-ly-26)/(H-126-ly-26)*16;x.beginPath();x.moveTo(lx-w(y),y);x.lineTo(lx+w(y),y);x.lineTo(lx+w(y+h),y+h);x.lineTo(lx-w(y+h),y+h);x.fill();}
  x.fillStyle='#2b1d33';x.fillRect(lx-28,ly+18,56,9);x.fillRect(lx-19,ly-20,4,40);x.fillRect(lx+15,ly-20,4,40);x.beginPath();x.moveTo(lx-26,ly-18);x.lineTo(lx,ly-48);x.lineTo(lx+26,ly-18);x.fill();
  const glow=x.createRadialGradient(lx,ly,0,lx,ly,40+130*fire);glow.addColorStop(0,`rgba(255,250,225,${.25+.75*fire})`);glow.addColorStop(.18,`rgba(255,214,130,${.8*fire})`);glow.addColorStop(1,'rgba(255,180,90,0)');x.fillStyle=glow;x.fillRect(lx-180,ly-180,360,360);
  // the Gloom draws back
  for(let i=0;i<14;i++){const gx=(r(i)*W+t*9*(i%2?1:-1)+W*2)%W,gy=H-60+r(i,3)*60-150*r(i,6),near=Math.abs(gx-lx)<60+fire*340;const g=x.createRadialGradient(gx,gy,0,gx,gy,130);g.addColorStop(0,`rgba(13,7,32,${near?.75*(1-fire):.7})`);g.addColorStop(1,'rgba(13,7,32,0)');x.fillStyle=g;x.fillRect(gx-130,gy-130,260,260);}
 }
 raf=requestAnimationFrame(frame);
 return {stop(){on=false;cancelAnimationFrame(raf);}};
}
