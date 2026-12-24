import {playerRange} from './game/player-range.mjs';
import {palette} from './game/blue-hour.mjs';
// WebGL-free view of the same sourced street extract, nodes and private GPS fix.
export function flatMap(host,onMove,onPick,status,onKaiku=()=>{},onRift=()=>{}){
 host.replaceChildren();
 const canvas=document.createElement('canvas');canvas.className='flat';host.append(canvas);
 const range=playerRange(host);
 const ctx=canvas.getContext('2d');
 let x=23.761,y=61.499,span=.015,features=[],nodes=[],start,targets=[],game={nodes:[],links:[],fields:[],kaiku:[],rifts:[]};
 function draw(){
  const w=canvas.width=host.clientWidth,h=canvas.height=host.clientHeight;
  const dy=span*Math.cos(y*Math.PI/180)*h/w;
  const project=([lng,lat])=>[(lng-x)/span*w+w/2,(y-lat)/dy*h+h/2];
  ctx.fillStyle=palette.land;ctx.fillRect(0,0,w,h);
  for(const f of features){
   const line=f.geometry.type==='LineString',pts=line?f.geometry.coordinates:f.geometry.coordinates[0];
   ctx.beginPath();pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project(p)));
   if(line){ctx.strokeStyle=palette.road;ctx.stroke();}else{ctx.fillStyle=palette[f.properties.kind];ctx.fill();}
  }
  targets=[];
  ctx.fillStyle='#7fe3ef29';
  for(const f of game.fields){ctx.beginPath();f.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project([p.lng,p.lat])));ctx.fill();}
  ctx.strokeStyle='#c9fbff';
  for(const l of game.links){ctx.beginPath();l.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project([p.lng,p.lat])));ctx.stroke();}
  for(const n of game.nodes){const [px,py]=project([n.location.lng,n.location.lat]);targets.push({px,py,id:n.id});
   ctx.fillStyle=n.awakened?'#ffd98a':'#6f8a8c';ctx.beginPath();ctx.arc(px,py,8,0,Math.PI*2);ctx.fill();}
  if(span<.03)for(const k of game.kaiku){const [px,py]=project([k.location.lng,k.location.lat]);targets.push({px,py,id:k.id,kaiku:true});
   ctx.fillStyle=k.answered?'#55606a':k.color;ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fill();}
  if(span<.08)for(const r of (game.rifts??[]).filter(r=>!r.won)){const [px,py]=project([r.location.lng,r.location.lat]);targets.push({px,py,id:r.id,rift:true});
   ctx.fillStyle='#0b0918';ctx.strokeStyle=r.color;ctx.lineWidth=3;ctx.beginPath();ctx.arc(px,py,9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.lineWidth=1;}
  for(const n of nodes.filter(n=>n.location)){
   const [px,py]=project([n.location.lng,n.location.lat]);targets.push({px,py,id:n.id});
   ctx.fillStyle='#efc479';ctx.beginPath();ctx.arc(px,py,7,0,Math.PI*2);ctx.fill();
  }
  range.paint(project);
 }
 function moved(){draw();const height=span*Math.cos(y*Math.PI/180)*canvas.height/canvas.width;
  onMove([x-span/2,y-height/2,x+span/2,y+height/2]);}
 canvas.onpointerdown=e=>{start=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
 canvas.onpointerup=e=>{
  if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
  if(Math.hypot(dx,dy)>5){x-=dx*span/canvas.width;y=Math.max(-80,Math.min(80,y+dy*span*Math.cos(y*Math.PI/180)/canvas.width));moved();}
  else{const r=canvas.getBoundingClientRect();const pin=targets.find(p=>Math.hypot(p.px-e.clientX+r.left,p.py-e.clientY+r.top)<24);if(pin)(pin.rift?onRift:pin.kaiku?onKaiku:onPick)(pin.id);}
 };
 canvas.onwheel=e=>{e.preventDefault();span=Math.max(.003,Math.min(360,span*(e.deltaY>0?1.3:.77)));moved();};
 const observer=new ResizeObserver(moved);observer.observe(host);
 status('2D local map · central Tampere streets');
 fetch('./data/tampere-streets.geojson').then(r=>r.json()).then(f=>{features=f.features;draw();}).catch(()=>status('2D view · street data unavailable'));
 return {center(lng,lat){x=lng;y=lat;moved();},fly(lng,lat){x=lng;y=lat;moved();},setNodes(v){nodes=v;draw();},setGame(g){game=g;draw();},gps(v){range.set(v);draw();},dispose(){range.set(null);observer.disconnect();}};
}
