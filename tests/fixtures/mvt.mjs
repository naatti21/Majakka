// A tiny Mapbox Vector Tile writer for tests: hand-made map tiles, no recorded provider data.
const varint=v=>{const o=[];do{let b=v%128;v=Math.floor(v/128);if(v)b|=128;o.push(b);}while(v);return o;};
export const len=(f,b)=>[...varint(f*8+2),...varint(b.length),...b];
export const num=(f,v)=>[...varint(f*8),...varint(v)];
export const str=s=>[...new TextEncoder().encode(s)];
export const zz=v=>v<0?-v*2-1:v*2;
export const pack=list=>list.flatMap(varint);
export const layer=(name,features,keys=[],values=[])=>len(3,[...num(15,2),...len(1,str(name)),...features.flatMap(f=>len(2,f)),...keys.flatMap(k=>len(3,str(k))),...values.flatMap(v=>len(4,v)),...num(5,4096)]);
// Points and lines with string properties, coordinates in tile units.
export function simpleLayer(name,items){
 const keys=[],values=[],at=(list,v)=>{let i=list.indexOf(v);if(i<0)i=list.push(v)-1;return i;};
 const features=items.map(({id,type,props,points})=>{
  let x=0,y=0;const step=([a,b])=>{const d=[zz(a-x),zz(b-y)];x=a;y=b;return d;};
  const geometry=type===1?[9,...step(points[0])]:[9,...step(points[0]),(points.length-1)*8+2,...points.slice(1).flatMap(step)];
  return [...num(1,id),...len(2,pack(Object.entries(props).flatMap(([k,v])=>[at(keys,k),at(values,v)]))),...num(3,type),...len(4,pack(geometry))];
 });
 return layer(name,features,keys,values.map(v=>len(1,str(v))));
}
// A small park district: footpaths every 90 m or so, three named places.
// Ids differ per tile, as they do in a real map.
export const district=(tileX=0,tileY=0)=>new Uint8Array([
 ...simpleLayer('transportation',Array.from({length:12},(_,i)=>({id:i*10+2,type:2,props:{class:'path',subclass:'footway'},points:[[100,200+i*330],[4000,200+i*330]]}))),
 ...simpleLayer('poi',[['Test Lookout','attraction','viewpoint',1000,1000],['Test Museum','museum','museum',2600,1500],['Test Library','library','library',1800,2900]]
  .map(([name,cls,subclass,x,y],i)=>({id:(9e5+(tileX%100)*1e3+(tileY%100)*10+i)*10+1,type:1,props:{class:cls,subclass,name},points:[[x,y]]})))]);
