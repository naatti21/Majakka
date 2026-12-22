// Feeds the beacon engine with public map tiles for the area the camera shows. It asks the
// same provider the visible map already uses, and never sends a GPS position.
import {readTile} from './mvt.mjs';
import {generateBeacons,tilesFor,weekOf,LAYERS,TILE_ZOOM} from './beacon-engine.mjs';
const PLANET='https://tiles.openfreemap.org/planet',KEEP=60;
// One worker for all tiles. Browsers without module workers run the same rules in place.
function engine(){
 let worker=null,serial=0;const jobs=new Map();
 const here=(x,y,week,buffer)=>generateBeacons(x,y,readTile(new Uint8Array(buffer),LAYERS),week);
 try{
  worker=new Worker(new URL('./beacon-worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{const j=jobs.get(data.id);jobs.delete(data.id);data.error?j?.reject(Error(data.error)):j?.resolve(data.beacons);};
  worker.onerror=()=>{worker=null;for(const j of jobs.values())j.retry();jobs.clear();};
 }catch{worker=null;}
 return (x,y,week,buffer)=>worker?new Promise((resolve,reject)=>{
  const id=++serial;jobs.set(id,{resolve,reject,retry(){try{resolve(here(x,y,week,buffer));}catch(e){reject(e);}}});worker.postMessage({id,x,y,week,buffer});
 }):here(x,y,week,buffer);
}
export function beaconSource(fetcher=(...a)=>fetch(...a)){
 const run=engine();
 let template,week=-1;const cache=new Map(),pending=new Map();
 async function planet(){
  if(template)return template;
  const r=await fetcher(PLANET,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Map tiles unavailable.');
  const t=(await r.json()).tiles?.[0];if(!/^https:\/\/tiles\.openfreemap\.org\/.+\{z\}.+\{x\}.+\{y\}/.test(t??''))throw Error('Unexpected tile source.');
  return template=t;
 }
 async function tile(x,y,w){
  const url=(await planet()).replace('{z}',TILE_ZOOM).replace('{x}',x).replace('{y}',y),r=await fetcher(url,{signal:AbortSignal.timeout(12000)});
  if(r.status===404||r.status===204)return [];
  if(!r.ok)throw Error('Map tile unavailable.');
  return run(x,y,w,await r.arrayBuffer());
 }
 // Resolves with every beacon known for the view. `partial` says that some tile did not load.
 return async function load(bounds,now=Date.now()){
  const w=weekOf(now);if(w!==week){week=w;cache.clear();}
  const want=tilesFor(bounds),out=[];let partial=false;
  // One tile at a time: the phone stays responsive and the provider sees few parallel requests.
  for(const [x,y] of want){
   const k=w+':'+x+':'+y;   // a request that crosses the week change must not fill the new week
   if(!cache.has(k)){
    if(!pending.has(k))pending.set(k,tile(x,y,w).finally(()=>pending.delete(k)));
    try{cache.set(k,await pending.get(k));if(cache.size>KEEP)cache.delete(cache.keys().next().value);}catch{partial=true;continue;}
   }
   out.push(...cache.get(k));
  }
  return {beacons:out,partial,tooWide:!want.length};
 };
}
// One list for the map: the engine's version of a landmark wins, because it stands on a safe
// path. Every landmark without one stays as it is, and a generated double within 70 m goes.
const near=(a,b)=>Math.hypot((a.lat-b.lat)*111195,(a.lng-b.lng)*111195*Math.cos(a.lat*Math.PI/180))<70;
export function withBeacons(catalog,landmarks,field){
 const ids=new Set(field.map(b=>b.id)),listed=new Set(catalog.map(r=>r.id));
 const fixed=[...catalog,...landmarks.filter(l=>!ids.has(l.id)&&!listed.has(l.id))];
 return [...fixed,...field.filter(b=>!listed.has(b.id)&&!fixed.some(r=>r.location&&near(r.location,b.location)))];
}
export function stillKnown(before,found,now){
 const ids=new Set(found.map(b=>b.id));
 return [...found,...before.filter(b=>!ids.has(b.id)&&(!b.until||now<b.until))];
}
