// Habitat lookup for Kaiku placement. Pure and synchronous, so the shared ecology stays a
// function of world version, cell and time window only (the mask is part of the build).
import {WATER_MASK} from './water-mask.mjs';

const {step}=WATER_MASK;
// About 55 m: a land spot this close to water (or water this close to land) is shore.
export const SHORE_CELLS=2;
const decoded=new Map();
function grid(region){
 let g=decoded.get(region.id);
 if(g)return g;
 g=new Uint8Array(region.rows*region.cols);
 region.runs.split(';').forEach((line,r)=>{
  let c=0,v=0;
  for(const s of line.split(',')){const n=parseInt(s,36);if(v)g.fill(1,r*region.cols+c,r*region.cols+c+n);c+=n;v^=1;}
 });
 decoded.set(region.id,g);
 return g;
}
function locate(lat,lng){
 const row=Math.floor(lat/step.lat),col=Math.floor(lng/step.lng);
 for(const region of WATER_MASK.regions){
  const r=row-region.row0,c=col-region.col0;
  if(r>=0&&r<region.rows&&c>=0&&c<region.cols)return {region,r,c};
 }
 return null;
}
// 'water', 'shore-land', 'shore-water', 'land', or null outside the mapped habitat regions.
export function habitatAt(lat,lng){
 const hit=locate(lat,lng);
 if(!hit)return null;
 const {region,r,c}=hit,g=grid(region),here=g[r*region.cols+c];
 for(let dr=-SHORE_CELLS;dr<=SHORE_CELLS;dr++)for(let dc=-SHORE_CELLS;dc<=SHORE_CELLS;dc++){
  const rr=r+dr,cc=c+dc;
  if(rr<0||cc<0||rr>=region.rows||cc>=region.cols)continue;
  if(g[rr*region.cols+cc]!==here)return here?'shore-water':'shore-land';
 }
 return here?'water':'land';
}
export const isWater=h=>h==='water'||h==='shore-water';
export const isShore=h=>h==='shore-land'||h==='shore-water';
// Which spots a species may occupy. Unknown terrain (null) accepts everyone.
export function fits(habitat,h){
 if(h===null)return true;
 if(habitat==='air')return true;
 if(habitat==='water')return isWater(h);
 return !isWater(h);
}
