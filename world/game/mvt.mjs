// Minimal Mapbox Vector Tile reader (spec 2.1), just enough for the beacon engine: feature
// id, string/number/boolean properties and decoded geometry in tile units. No dependency, so
// the same code runs in the game, in a test and later on a server.
const text=new TextDecoder();
function reader(buf){
 let p=0;const end=buf.length;
 const varint=()=>{let r=0,m=1,b;do{if(p>=end)throw Error('Truncated tile.');b=buf[p++];r+=(b&127)*m;m*=128;}while(b&128);return r;};
 return {more:()=>p<end,varint,
  field(){const k=varint();return [Math.floor(k/8),k&7];},
  bytes(){const n=varint();if(p+n>end)throw Error('Truncated tile.');const out=buf.subarray(p,p+n);p+=n;return out;},
  double(){const v=new DataView(buf.buffer,buf.byteOffset+p,8).getFloat64(0,true);p+=8;return v;},
  float(){const v=new DataView(buf.buffer,buf.byteOffset+p,4).getFloat32(0,true);p+=4;return v;},
  skip(w){if(w===0)varint();else if(w===1)p+=8;else if(w===2)this.bytes();else if(w===5)p+=4;else throw Error('Unknown tile field.');}};
}
const zig=n=>n%2?-(n+1)/2:n/2;
function value(buf){
 const r=reader(buf);let v=null;
 while(r.more()){const [f,w]=r.field();v=f===1?text.decode(r.bytes()):f===2?r.float():f===3?r.double():f===4||f===5?r.varint():f===6?zig(r.varint()):f===7?Boolean(r.varint()):(r.skip(w),v);}
 return v;
}
function geometry(buf){
 const r=reader(buf),parts=[];let x=0,y=0,part=null;
 while(r.more()){
  const c=r.varint(),id=c&7,n=c>>3;
  if(id===7){if(part)part.push([...part[0]]);continue;}
  for(let i=0;i<n;i++){x+=zig(r.varint());y+=zig(r.varint());if(id===1)parts.push(part=[]);part.push([x,y]);}
 }
 return parts;
}
// wanted: layer names to decode; everything else is skipped without work.
export function readTile(buf,wanted){
 const out={},r=reader(buf);
 while(r.more()){
  const [f,w]=r.field();if(f!==3){r.skip(w);continue;}
  const raw=r.bytes(),l=reader(raw),keys=[],values=[],features=[];let name='',extent=4096;
  while(l.more()){const [g,t]=l.field();if(g===1)name=text.decode(l.bytes());else if(g===2)features.push(l.bytes());else if(g===3)keys.push(text.decode(l.bytes()));else if(g===4)values.push(l.bytes());else if(g===5)extent=l.varint();else l.skip(t);}
  if(wanted&&!wanted.includes(name))continue;
  const cache=[],val=i=>cache[i]===undefined?(cache[i]=value(values[i])):cache[i];
  out[name]={extent,features:features.map(b=>{
   const q=reader(b),o={id:null,type:0,props:{},parts:[]};
   while(q.more()){const [g,t]=q.field();if(g===1)o.id=q.varint();else if(g===2){const m=reader(q.bytes());while(m.more()){const k=keys[m.varint()],v=val(m.varint());o.props[k]=v;}}else if(g===3)o.type=q.varint();else if(g===4)o.parts=geometry(q.bytes());else q.skip(t);}
   return o;})};
 }
 return out;
}
