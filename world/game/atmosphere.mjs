// The shared sky over the map: aurora, mist, snow or storm as one light overlay. Bands and
// fog are CSS; flakes and rain are a small capped canvas that sleeps when nothing shows.
export function atmosphere(host){
 const root=document.createElement('div');root.className='sky';root.setAttribute('aria-hidden','true');
 root.innerHTML='<i class="band a"></i><i class="band b"></i><i class="band c"></i><i class="fog a"></i><i class="fog b"></i><canvas></canvas><i class="flash"></i>';
 host.append(root);
 const canvas=root.querySelector('canvas'),x=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let kind=null,raf=0,last=0,drops=[],w=0,h=0;
 const size=()=>{w=canvas.width=Math.ceil(host.clientWidth/1.5);h=canvas.height=Math.ceil(host.clientHeight/1.5);};
 const seed=()=>{const snow=kind==='snow',n=Math.round(Math.min(110,w*h/(snow?2300:3000)));drops=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,z:.35+Math.random()*.65,p:Math.random()*6.3}));};
 function frame(now){
  raf=requestAnimationFrame(frame);
  if(document.hidden||now-last<33||document.querySelector('.encounter'))return;
  const dt=Math.min(.1,(now-last)/1000);last=now;x.clearRect(0,0,w,h);
  if(kind==='snow'){x.fillStyle='#eaf6ff';for(const d of drops){d.y+=26*d.z*dt;d.x+=(9*Math.sin(now/1500+d.p)-5)*dt;if(d.y>h){d.y=-3;d.x=Math.random()*w;}x.globalAlpha=.25+.55*d.z;x.beginPath();x.arc(d.x,d.y,1.7*d.z,0,7);x.fill();}}
  else{x.strokeStyle='#b9dcff';x.lineWidth=.9;for(const d of drops){d.y+=430*d.z*dt;d.x-=90*d.z*dt;if(d.y>h){d.y=-12;d.x=Math.random()*(w+80);}x.globalAlpha=.12+.3*d.z;x.beginPath();x.moveTo(d.x,d.y);x.lineTo(d.x+3*d.z,d.y-14*d.z);x.stroke();}}
  x.globalAlpha=1;
 }
 new ResizeObserver(()=>{size();if(drops.length)seed();}).observe(host);
 return {
  set(id){
   if(id===kind)return;kind=id;root.dataset.sky=id;cancelAnimationFrame(raf);raf=0;drops=[];x.clearRect(0,0,canvas.width,canvas.height);
   if((id==='snow'||id==='storm')&&!reduced){size();seed();raf=requestAnimationFrame(frame);}
  }
 };
}
