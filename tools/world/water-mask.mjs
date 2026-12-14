// Developer-side batch: rasterizes OpenFreeMap (OpenMapTiles schema, © OpenStreetMap
// contributors, ODbL) water polygons into the coarse habitat mask that places Kaiku.
// Same source as the online basemap, pinned to one planet build so every player and a
// future server derive identical signals. Run: node tools/world/water-mask.mjs
import {writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const BUILD='20261122_124456_pt';
const ZOOM=13;
// Mask resolution: one spawn cell (0.002° × 0.004°) is 8 × 8 mask cells, about 28 m.
const STEP={lat:.00025,lng:.0005};
// Pilot regions padded to cover the surrounding lakes that are visible on the map.
const AREAS=[
 {id:'pirkanmaa-south',bounds:[23.30,61.40,24.00,61.62]},
 {id:'ruovesi',bounds:[23.65,61.92,24.10,62.14]}
];
const SKIP=new Set(['swimming_pool']);
const out=resolve(dirname(fileURLToPath(import.meta.url)),'../../world/game/water-mask.mjs');

// Minimal protobuf reader, enough for Mapbox Vector Tile 2.1 layers and features.
function reader(buf){
 let pos=0;
 const varint=()=>{let v=0,s=1,b;do{b=buf[pos++];v+=(b&127)*s;s*=128;}while(b>=128);return v;};
 return {
  get done(){return pos>=buf.length;},
  tag(){const t=varint();return [t>>>3,t&7];},
  varint,
  bytes(){const n=varint(),b=buf.subarray(pos,pos+n);pos+=n;return b;},
  skip(type){if(type===0)varint();else if(type===1)pos+=8;else if(type===2)pos+=varint();else if(type===5)pos+=4;else throw Error('wire type '+type);}
 };
}
const packed=b=>{const r=reader(b),out=[];while(!r.done)out.push(r.varint());return out;};
function decodeValue(b){const r=reader(b);while(!r.done){const [f,t]=r.tag();if(f===1)return new TextDecoder().decode(r.bytes());r.skip(t);}return null;}
function waterLayer(buf){
 const r=reader(buf);
 while(!r.done){
  const [f,t]=r.tag();
  if(f!==3){r.skip(t);continue;}
  const l=reader(r.bytes()),feats=[],keys=[],values=[];let name='',extent=4096;
  while(!l.done){
   const [lf,lt]=l.tag();
   if(lf===1)name=new TextDecoder().decode(l.bytes());
   else if(lf===2)feats.push(l.bytes());
   else if(lf===3)keys.push(new TextDecoder().decode(l.bytes()));
   else if(lf===4)values.push(decodeValue(l.bytes()));
   else if(lf===5)extent=l.varint();
   else l.skip(lt);
  }
  if(name!=='water')continue;
  return feats.map(fb=>{
   const fr=reader(fb);let tags=[],type=0,geom=[];
   while(!fr.done){const [ff,ft]=fr.tag();if(ff===2)tags=packed(fr.bytes());else if(ff===3)type=fr.varint();else if(ff===4)geom=packed(fr.bytes());else fr.skip(ft);}
   const props={};for(let i=0;i<tags.length;i+=2)props[keys[tags[i]]]=values[tags[i+1]];
   return {type,props,rings:rings(geom),extent};
  });
 }
 return [];
}
function rings(g){
 const out=[];let x=0,y=0,ring=null,i=0;
 const zz=n=>(n>>>1)^-(n&1);
 while(i<g.length){
  const cmd=g[i]&7,count=g[i++]>>>3;
  if(cmd===7){if(ring)out.push(ring);ring=null;continue;}
  for(let k=0;k<count;k++){
   x+=zz(g[i++]);y+=zz(g[i++]);
   if(cmd===1){if(ring)out.push(ring);ring=[[x,y]];}else ring.push([x,y]);
  }
 }
 if(ring)out.push(ring);
 return out;
}
const tileX=(lng,z)=>Math.floor((lng+180)/360*2**z);
const tileY=(lat,z)=>{const r=lat*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z);};
const lngOf=(x,z)=>x/2**z*360-180;
const latOf=(y,z)=>{const n=Math.PI-2*Math.PI*y/2**z;return 180/Math.PI*Math.atan(Math.sinh(n));};

async function fetchTile(z,x,y){
 for(let attempt=0;;attempt++){
  const res=await fetch(`https://tiles.openfreemap.org/planet/${BUILD}/${z}/${x}/${y}.pbf`);
  if(res.ok)return new Uint8Array(await res.arrayBuffer());
  if(res.status===204||res.status===404)return new Uint8Array();
  if(attempt>=3)throw Error(`tile ${z}/${x}/${y}: HTTP ${res.status}`);
  await new Promise(r=>setTimeout(r,1000*2**attempt));
 }
}

// Run-length encode rows: alternating land/water run lengths in base 36, rows split by ';'.
function encode(mask,cols,rows){
 const lines=[];
 for(let r=0;r<rows;r++){
  const runs=[];let cur=0,n=0;
  for(let c=0;c<cols;c++){const v=mask[r*cols+c];if(v===cur)n++;else{runs.push(n);cur=v;n=1;}}
  runs.push(n);
  lines.push(runs.map(v=>v.toString(36)).join(','));
 }
 return lines.join(';');
}

const regions=[];
for(const area of AREAS){
 const [w,s,e,n]=area.bounds;
 const row0=Math.floor(s/STEP.lat),col0=Math.floor(w/STEP.lng);
 const rows=Math.ceil(n/STEP.lat)-row0,cols=Math.ceil(e/STEP.lng)-col0;
 const mask=new Uint8Array(rows*cols);
 const [x0,x1,y0,y1]=[tileX(w,ZOOM),tileX(e,ZOOM),tileY(n,ZOOM),tileY(s,ZOOM)];
 let features=0;
 for(let tx=x0;tx<=x1;tx++)for(let ty=y0;ty<=y1;ty++){
  const west=lngOf(tx,ZOOM),east=lngOf(tx+1,ZOOM),north=latOf(ty,ZOOM),south=latOf(ty+1,ZOOM);
  for(const f of waterLayer(await fetchTile(ZOOM,tx,ty))){
   if(f.type!==3||SKIP.has(f.props.class))continue;
   features++;
   // Tile pixel -> geographic. Latitude through Web Mercator, exact within the tile.
   const geo=f.rings.map(ring=>ring.map(([px,py])=>[lngOf(tx+px/f.extent,ZOOM),latOf(ty+py/f.extent,ZOOM)]));
   // Even-odd scanline fill per feature, limited to this tile so buffered edges never double count.
   const rA=Math.max(0,Math.ceil(south/STEP.lat-.5)-row0),rB=Math.min(rows-1,Math.floor(north/STEP.lat-.5)-row0);
   for(let r=rA;r<=rB;r++){
    const lat=(row0+r+.5)*STEP.lat,xs=[];
    for(const ring of geo)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
     const [ax,ay]=ring[i],[bx,by]=ring[j];
     if((ay>lat)!==(by>lat))xs.push(ax+(lat-ay)/(by-ay)*(bx-ax));
    }
    xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2){
     const a=Math.max(xs[k],west),b=Math.min(xs[k+1],east);
     const cA=Math.max(0,Math.ceil(a/STEP.lng-.5)-col0),cB=Math.min(cols-1,Math.floor(b/STEP.lng-.5)-col0);
     for(let c=cA;c<=cB;c++)mask[r*cols+c]=1;
    }
   }
  }
 }
 const water=mask.reduce((a,v)=>a+v,0);
 console.log(`${area.id}: ${cols}×${rows} cells, ${features} water features, ${(100*water/mask.length).toFixed(1)}% water`);
 regions.push({id:area.id,row0,col0,rows,cols,runs:encode(mask,cols,rows)});
}

await writeFile(out,`// Generated by tools/world/water-mask.mjs. Do not edit by hand.
// Water polygons from OpenFreeMap ${BUILD} (OpenMapTiles), © OpenStreetMap contributors, ODbL.
export const WATER_MASK=Object.freeze({source:'openfreemap:${BUILD}:z${ZOOM}',step:${JSON.stringify(STEP)},regions:${JSON.stringify(regions)}});
`);
console.log('Wrote '+out);
