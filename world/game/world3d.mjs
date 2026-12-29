// Majakka 3D world: lighthouses, threads of light, fields, Kaiku, the Gloom and the Keeper.
//
// It is drawn on its own transparent canvas right above the map, with its own renderer. The
// streets below are a still picture until the camera moves, so an idle screen costs a few
// dozen draw calls instead of a full map redraw. While the camera moves, MapLibre calls
// `render` with its matrix and both canvases are painted in the same frame.
// Everything that repeats is instanced (see bake.mjs). Nothing here moves an object away from
// its map anchor: animation only rotates or scales parts in place.
import {buildCreature,CREATURE_IDS} from './creatures.mjs';
import {sculptedModels} from './models.mjs';
import {bake,lean,lookUniforms,mapLook} from './bake.mjs';
import {buildKeeper,partsOf} from './keeper3d.mjs';

// Great places tower over the street, wayside lights are small lanterns.
const SIZE={great:.98,place:.76,wayside:.52};
const TOWER_PX=100,KAIKU_PX=58,MAX_KAIKU=48,EARTH=40075016.686;

// Overview (14) to close-up (17.5). Keep the same proportions for
// creatures, their halos and shadows, and for towers and lantern anchors.
export function modelScales(zoom,latitude){
 const mpp=EARTH*Math.cos(latitude*Math.PI/180)/(512*2**zoom);
 const t=Math.max(0,Math.min(1,(zoom-14)/3.5));
 const towerScale=Math.min(14,TOWER_PX*(.62+.28*t)*mpp/48);
 const kScale=Math.min(400,KAIKU_PX*(.54+.36*t)*mpp);
 return {mpp,towerScale,kScale};
}
// Sharpness steps down when frames take too long and never flips back and forth.
export const QUALITY=Object.freeze([2,1.6,1.25,1]);
export function governor(onChange,step=0){
 let slow=0,seen=0,fast=0;
 return {
  // ms: time since the previous drawn frame. Long gaps (hidden tab, idle) say nothing.
  frame(ms){if(ms>250)return;seen++;if(ms>24)slow++;if(ms<13)fast++;
   if(seen<90)return;const bad=slow/seen;seen=slow=fast=0;
   if(bad>.5&&step<QUALITY.length-1)onChange(++step);},
  get step(){return step;}
 };
}

export function worldLayer(THREE,glMap,buildBeacon){
 const scene=new THREE.Scene(),camera=new THREE.Camera(),projection=new THREE.Matrix4(),lift=new THREE.Matrix4().makeRotationX(Math.PI/2);
 const ambient=new THREE.HemisphereLight(0xdff4ff,0x22343a,1.9);scene.add(ambient);
 const sun=new THREE.DirectionalLight(0xfff0d6,2.6);sun.position.set(-30,60,35);scene.add(sun);
 const rim=new THREE.DirectionalLight(0x9fdcff,1.7);rim.position.set(25,30,-60);scene.add(rim);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let renderer,canvas,map,origin=null,raf=0,last=0,drawn=0,disposed=false,matrix=null,ratio=1,size='';
 let data={towers:[],links:[],fields:[],kaiku:[],rifts:[],target:null,keeper:null};

 // ---- textures and materials ---------------------------------------------------------
 const radial=stops=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
  for(const [o,col] of stops)g.addColorStop(o,col);x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
 const shadowTex=radial([[0,'rgba(0,0,0,.6)'],[.55,'rgba(0,0,0,.3)'],[1,'rgba(0,0,0,0)']]);
 const ringTex=radial([[0,'rgba(255,255,255,0)'],[.62,'rgba(255,255,255,0)'],[.78,'rgba(255,255,255,.9)'],[.86,'rgba(255,255,255,.25)'],[1,'rgba(255,255,255,0)']]);
 const poolTex=radial([[0,'rgba(255,255,255,.75)'],[.35,'rgba(255,255,255,.3)'],[1,'rgba(255,255,255,0)']]);
 // Light only: it brightens the map below and never touches the canvas's own alpha.
 const add={transparent:true,depthWrite:false,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor},time={value:0};
 const flat=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const inst='mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=modelMatrix*instanceMatrix;\n#endif\n';

 // ---- instanced batches: fill them each frame, draw each once -------------------------
 const batches=[];
 function batch(geometry,material,max,{order=0,tint=false}={}){
  const m=new THREE.InstancedMesh(geometry,material,max);m.count=0;m.frustumCulled=false;m.renderOrder=order;
  if(tint)m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3).fill(1),3);
  scene.add(m);const b={mesh:m,n:0,max,put(matrix,color){if(b.n>=max)return;m.setMatrixAt(b.n,matrix);if(color)m.setColorAt(b.n,color);b.n++;}};batches.push(b);return b;
 }
 const shadows=batch(flat,new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),120,{order:1});
 const pools=batch(flat,new THREE.MeshBasicMaterial({map:poolTex,...add}),100,{order:2,tint:true});
 const rings=batch(flat,new THREE.MeshBasicMaterial({map:ringTex,...add}),140,{order:2,tint:true});
 const beamMat=new THREE.ShaderMaterial({uniforms:{uColor:{value:new THREE.Color(0xffe2a8)}},...add,side:THREE.DoubleSide,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;${inst}gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`,
  fragmentShader:'uniform vec3 uColor;varying vec2 vUv;void main(){float a=pow(vUv.y,2.2)*.42;gl_FragColor=vec4(uColor*a,a);}'});
 // Lantern beam: open cone with its apex at the lantern, sweeping like a real lighthouse.
 const beams=batch(new THREE.ConeGeometry(15,120,20,1,true).translate(0,-60,0).rotateZ(Math.PI/2),beamMat,56,{order:3});
 const crowns=batch(new THREE.TorusGeometry(1,.035,6,40).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:0xffdf9a,opacity:.9,...add}),56,{order:3});
 // The Gloom itself: one churning dark body with a coloured glow inside, for guards and rifts.
 const gloom=batch(new THREE.IcosahedronGeometry(1,3),new THREE.ShaderMaterial({uniforms:{uTime:time},
  vertexShader:`uniform float uTime;varying float vRim;varying float vN;varying vec3 vC;void main(){vec3 p=position;float n=sin(p.x*4.+uTime*1.1)*sin(p.y*5.-uTime*.9)*sin(p.z*4.5+uTime*.7);n+=.45*sin(p.x*9.-uTime*1.7+p.y*7.);p*=1.+.2*n;vN=n;vRim=normalize(position).y;vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\n${inst}gl_Position=projectionMatrix*viewMatrix*M*vec4(p,1.);}`,
  fragmentShader:'varying float vRim;varying float vN;varying vec3 vC;void main(){float v=smoothstep(.45,1.05,vN);float g=smoothstep(-1.,1.,vRim);vec3 c=mix(vec3(.008,.004,.025),vec3(.05,.022,.12),g);c+=vC*v*.8;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'}),70,{tint:true});
 const shards=batch(new THREE.OctahedronGeometry(.13,0).scale(.6,1.6,.6),new THREE.MeshStandardMaterial({color:0x1b1636,roughness:.3,metalness:.4,flatShading:true}),120);
 const arrow=batch(new THREE.ConeGeometry(.3,.52,4).rotateX(Math.PI),new THREE.MeshBasicMaterial({color:0xffd46b,toneMapped:false}),1,{order:6});
 const lampGeo=new THREE.IcosahedronGeometry(1,1),lampOff=new THREE.MeshStandardMaterial({color:0x2c3438,roughness:.35,metalness:.1});

 // ---- lighthouses ---------------------------------------------------------------------
 const kinds=new Map();
 function kind(type){
  if(kinds.has(type))return kinds.get(type);
  let model;try{model=buildBeacon(THREE,type,'low',true);}catch{return kind('relay');}
  const box=new THREE.Box3().setFromObject(model.group);model.group.position.y=-box.min.y;
  const all=partsOf(model.group),lamp=all.filter(p=>p.material.isMeshBasicMaterial),body=all.filter(p=>!p.material.isMeshBasicMaterial);
  const lampY=lamp.length?lamp.reduce((s,p)=>s+p.matrix.elements[13],0)/lamp.length:(box.max.y-box.min.y)*.75;
  const k={height:box.max.y-box.min.y,lampY,radius:Math.max(box.max.x-box.min.x,box.max.z-box.min.z)/2,model,
   body:bake(THREE,body,true).map(b=>batch(b.geometry,b.material,40)),lit:lamp.length?bake(THREE,lamp,true).map(b=>batch(b.geometry,b.material,40)):[batch(lampGeo,new THREE.MeshBasicMaterial({color:0xffdbab}),40)]};
  k.off=k.lit.map(b=>batch(b.mesh.geometry,lampOff,40));
  kinds.set(type,k);return k;
 }

 // ---- threads and fields --------------------------------------------------------------
 const threadVert=`attribute float rep;varying vec2 vUv;varying float vRep;void main(){vUv=uv;vRep=rep;${inst}gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`;
 const coreGeo=new THREE.CylinderGeometry(1,1,1,8,1,true),reps=new THREE.InstancedBufferAttribute(new Float32Array(160).fill(4),1);coreGeo.setAttribute('rep',reps);
 const cores=batch(coreGeo,new THREE.ShaderMaterial({uniforms:{uTime:time},...add,vertexShader:threadVert,
  fragmentShader:'uniform float uTime;varying vec2 vUv;varying float vRep;void main(){float f=fract(vUv.y*vRep-uTime*.35);float p=smoothstep(.0,.08,f)*smoothstep(.3,.08,f);float a=.22+.6*p;gl_FragColor=vec4(vec3(1.,.8,.45)*a,a);}'}),160,{order:5});
 const sleeves=batch(coreGeo,new THREE.MeshBasicMaterial({color:0xffc56a,opacity:.07,...add,side:THREE.DoubleSide}),160,{order:4});
 const MAX_FIELDS=60,fieldGeo=new THREE.BufferGeometry(),fieldPos=new THREE.BufferAttribute(new Float32Array(MAX_FIELDS*9),3);
 fieldGeo.setAttribute('position',fieldPos);fieldGeo.setAttribute('bary',new THREE.BufferAttribute(Float32Array.from({length:MAX_FIELDS*9},(_,i)=>i%9%4===0?1:0),3));fieldGeo.setDrawRange(0,0);
 const fieldMesh=new THREE.Mesh(fieldGeo,new THREE.ShaderMaterial({uniforms:{uTime:time},...add,side:THREE.DoubleSide,
  vertexShader:'attribute vec3 bary;varying vec3 vB;void main(){vB=bary;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uTime;varying vec3 vB;void main(){float e=1.-min(vB.x,min(vB.y,vB.z))*3.;float band=.5+.5*sin((vB.x-vB.y)*28.+uTime*.8);float a=.1+.05*band+.45*pow(e,7.);gl_FragColor=vec4(vec3(1.,.8,.45)*a,a);}'}));
 fieldMesh.frustumCulled=false;fieldMesh.renderOrder=3;scene.add(fieldMesh);

 // ---- the dark over the city ----------------------------------------------------------
 // One ground plane with a small light map: lit beacons, threads and fields cut holes in it.
 const LM=256,lightCanvas=document.createElement('canvas');lightCanvas.width=lightCanvas.height=LM;
 const lx=lightCanvas.getContext('2d'),lightTex=new THREE.CanvasTexture(lightCanvas);lightTex.flipY=false;
 const noise=(()=>{const n=128,d=new Uint8Array(n*n*4),r=i=>{const s=Math.sin(i*127.1)*43758.5453;return s-Math.floor(s);};
  const at=(x,y,f)=>{const X=Math.floor(x*f),Y=Math.floor(y*f),u=x*f-X,v=y*f-Y,s=t=>t*t*(3-2*t),h=(a,b)=>r(((a%f)+f)%f+((b%f)+f)%f*57+f*131);return (h(X,Y)*(1-s(u))+h(X+1,Y)*s(u))*(1-s(v))+(h(X,Y+1)*(1-s(u))+h(X+1,Y+1)*s(u))*s(v);};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=at(x/n,y/n,4)*.5+at(x/n,y/n,9)*.3+at(x/n,y/n,21)*.2,i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v*255;d[i+3]=255;}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;})();
 const veilMat=new THREE.ShaderMaterial({uniforms:{uTime:time,uLight:{value:lightTex},uNoise:{value:noise},uHalf:{value:1},uDark:{value:new THREE.Color(0x0d0720)},uDeep:{value:.66},uWarm:{value:.16}},
  // Not in the transparent list: drawn first (renderOrder -5 among opaque objects), so the
  // Gloom darkens the map under the models and never the lighthouses and Kaiku themselves.
  transparent:false,depthWrite:false,depthTest:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  vertexShader:'varying vec2 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D uLight,uNoise;uniform float uTime,uHalf,uDeep,uWarm;uniform vec3 uDark;varying vec2 vP;
   void main(){vec2 uv=vP/(2.*uHalf)+.5;vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.));
    float n=texture2D(uNoise,vP/900.+vec2(uTime*.004,uTime*.0025)).r*.6+texture2D(uNoise,vP/380.-vec2(uTime*.006,uTime*-.003)).r*.4;
    float l=texture2D(uLight,uv).r*e.x*e.y;float open=smoothstep(.16,.62,l+(n-.5)*.34);
    float edge=open*(1.-open)*4.;float dark=(1.-open)*(uDeep+(n-.5)*.34);
    vec3 warm=vec3(1.,.55,.18)*(edge*.028+open*l*uWarm);
    gl_FragColor=vec4(uDark*dark+warm,clamp(dark,0.,1.));
    #include <colorspace_fragment>
   }`});
 const veil=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),veilMat);veil.frustumCulled=false;veil.renderOrder=-5;scene.add(veil);
 let half=0,lightKey='';const born=new Map();
 // A beacon lit a moment ago opens its circle of light over a second and a half.
 const opened=t=>{const b=born.get(t.id);if(!b)return 1;const u=(performance.now()-b)/1600;if(u>=1){born.delete(t.id);lightKey='';return 1;}return 1-(1-u)**3;};
 function paintLight(mpp){
  const next=Math.max(900,mpp*900),k=JSON.stringify([data.towers.filter(t=>t.awakened).map(t=>[t.id,t.level,born.has(t.id)?Math.round(opened(t)*40):1]),data.links.length,data.fields.length,origin.x,Math.round(Math.log2(next)*6)]);
  if(k===lightKey)return;lightKey=k;half=next;veilMat.uniforms.uHalf.value=half;
  const px=m=>m/(2*half)*LM,at=p=>[px(p.x)+LM/2,px(p.z)+LM/2];
  lx.globalCompositeOperation='source-over';lx.fillStyle='#000';lx.fillRect(0,0,LM,LM);lx.globalCompositeOperation='lighter';
  for(const t of data.towers){if(!t.awakened)continue;const [x,y]=at(t.pos),r=px(Math.max(mpp*62,(t.grade==='great'?330:230)*(1+.25*((t.level??1)-1))))*Math.max(.02,opened(t)),g=lx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'#fff');g.addColorStop(.45,'#c0c0c0');g.addColorStop(1,'#000');lx.fillStyle=g;lx.fillRect(x-r,y-r,2*r,2*r);}
  lx.strokeStyle='#909090';lx.lineCap='round';lx.lineWidth=Math.max(2,px(Math.max(120,mpp*26)));lx.fillStyle='#8a8a8a';
  for(const [a,b] of data.links){lx.beginPath();lx.moveTo(...at(posOf(a)));lx.lineTo(...at(posOf(b)));lx.stroke();}
  for(const f of data.fields){lx.beginPath();f.forEach((p,i)=>lx[i?'lineTo':'moveTo'](...at(posOf(p))));lx.fill();}
  lightTex.needsUpdate=true;
 }

 // ---- Kaiku ---------------------------------------------------------------------------
 const rigs=new Map(),small=lean(THREE,.7);
 // Sculpted GLB models replace the procedural rig for the species that have one.
 const sculpted=sculptedModels(THREE,scene,{onReady:()=>soon(),look:m=>mapLook(THREE,m)});let lastTm=0;const shown=[];
 function rig(species){
  if(rigs.has(species))return rigs.get(species);
  const c=buildCreature(small,species),draws=[];
  c.parts.forEach((p,i)=>{for(const b of bake(THREE,p.meshes,true))draws.push({part:i,b:batch(b.geometry,b.material,MAX_KAIKU)});for(const m of p.meshes)m.geometry.dispose();});
  const r={c,draws,world:c.parts.map(()=>new THREE.Matrix4())};rigs.set(species,r);return r;
 }
 let keeper=null;
 const m1=new THREE.Matrix4(),m2=new THREE.Matrix4(),base=new THREE.Matrix4(),q=new THREE.Quaternion(),id=new THREE.Quaternion(),v=new THREE.Vector3(),w=new THREE.Vector3(),s=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),color=new THREE.Color();
 const put=(b,pos,y,scale,rot=id,c)=>b.put(m1.compose(w.copy(pos).setY(y),rot,typeof scale==='number'?s.setScalar(scale):scale),c);
 const disc=(b,pos,y,d,c)=>b.put(m1.compose(w.copy(pos).setY(y),id,s.set(d,1,d)),color.set(c));

 // ---- placement -----------------------------------------------------------------------
 const posOf=loc=>{const p=glMap.MercatorCoordinate.fromLngLat([loc.lng,loc.lat]),k=origin.meterInMercatorCoordinateUnits();return new THREE.Vector3((p.x-origin.x)/k,0,(p.y-origin.y)/k);};
 const keyOf=loc=>loc.lat.toFixed(6)+','+loc.lng.toFixed(6);
 let lamps=new Map();
 function place(){
  if(!map)return;
  const c=map.getCenter();origin=glMap.MercatorCoordinate.fromLngLat([c.lng,c.lat]);lamps=new Map();
  for(const t of data.towers){t.pos=posOf(t.location);t.kind=kind(String(t.type||'relay').toLowerCase());t.size=SIZE[t.grade]??.88;t.phase=(hashOf(t.id)%628)/100;lamps.set(keyOf(t.location),t);}
  for(const r of data.rifts){r.pos=posOf(r.location);r.phase=(hashOf(r.id)%628)/100;}
  for(const k of data.kaiku){k.pos=posOf(k.location);k.hash=k.seed??hashOf(k.id);if(!sculpted.has(k.species))rig(k.species);}
  if(data.target)data.target.pos=posOf(data.target);
  if(data.keeper)data.keeper.pos=posOf(data.keeper);
  lightKey='';soon();
 }
 function lantern(loc,scale){const t=lamps.get(keyOf(loc));return t?t.pos.clone().setY(t.kind.lampY*scale*t.size):posOf(loc).setY(kind('relay').lampY*scale*.8);}

 function fill(tm){
  const {mpp,towerScale,kScale}=modelScales(map.getZoom(),map.getCenter().lat),still=reduced;time.value=still?1:tm;
  for(const b of batches)b.n=0;
  paintLight(mpp);veil.scale.set(mpp*9000,1,mpp*9000);
  for(const t of data.towers){
   const k=t.kind,z=towerScale*t.size,r=k.radius*z;
   for(const b of k.body)put(b,t.pos,0,z);for(const b of t.awakened?k.lit:k.off)put(b,t.pos,0,z);
   disc(shadows,t.pos,.2,r*3.4,'#fff');
   if(t.awakened){
    const lv=t.level??1,turn=still?t.phase:tm*.55+t.phase,reach=z*(1+.28*(lv-1));disc(pools,t.pos,.3,r*(6+lv*1.4),'#a07838');
    for(const a of [0,Math.PI])put(beams,t.pos,k.lampY*z,reach,q.setFromAxisAngle(up,turn+a));
    for(let i=1;i<lv;i++)put(crowns,t.pos,(k.lampY+(i-1)*k.height*.09)*z,r*(.72+i*.34));
   }else if(t.guard){
    // The guard sits where the light should be. Its colour is the element, its size the level.
    const g=r*(.62+Math.min(12,t.guard.level)*.035+(t.guard.boss?.25:0));put(gloom,t.pos,k.lampY*z,s.set(g,g*1.08,g),q.setFromAxisAngle(up,t.phase),color.set(t.guard.color));
   }
   if(t.bright&&!t.awakened)disc(rings,t.pos,.4,r*4.6,'#ffd46b');
   if(t.guarded)disc(rings,t.pos,.5,r*4.2,'#7fe3ef');
  }
  for(const f of data.rifts){
   const z=kScale*(1.15+f.tier*.22),n=3+f.tier*2,turn=still?f.phase:tm*.5+f.phase;
   put(gloom,f.pos,.82*z,s.set(.42*z,.5*z,.42*z),q.setFromAxisAngle(up,f.phase),color.set(f.color));
   disc(shadows,f.pos,.2,2*z,'#fff');disc(pools,f.pos,.3,2.4*z,f.color);disc(rings,f.pos,.4,1.7*z,f.color);
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2+turn;v.set(f.pos.x+Math.cos(a)*.72*z,0,f.pos.z+Math.sin(a)*.72*z);put(shards,v,(.78+Math.sin(i*2.3)*.22)*z,z,q.setFromEuler(new THREE.Euler(i,i*2+turn,i*.7)));}
  }
  data.links.slice(0,160).forEach(([a,b],i)=>{
   const A=lantern(a,towerScale),B=lantern(b,towerScale),d=B.clone().sub(A),len=d.length();q.setFromUnitVectors(up,d.normalize());A.add(B).multiplyScalar(.5);
   for(const [x,r] of [[cores,mpp*1.5],[sleeves,mpp*5]])x.put(m1.compose(A,q,s.set(r,len,r)));reps.setX(i,Math.max(1,len/(mpp*140)));
  });reps.needsUpdate=true;
  const fields=data.fields.slice(0,MAX_FIELDS);fields.forEach((f,i)=>f.forEach((p,j)=>{const L=lantern(p,towerScale);fieldPos.setXYZ(i*3+j,L.x,L.y*.97,L.z);}));fieldPos.needsUpdate=true;fieldGeo.setDrawRange(0,fields.length*3);
  // Kaiku: one instance per signal, parts animated with a per-signal phase.
  shown.length=0;
  for(const k of data.kaiku.slice(0,MAX_KAIKU)){
   if(k.pos&&sculpted.has(k.species)){const z=kScale*(.9+(k.level??1)*.04),foot=z*sculpted.lengthOf(k.species)*.95;
    shown.push({species:k.species,pos:k.pos,hash:k.hash,scale:z});disc(shadows,k.pos,z*.004,foot,'#fff');disc(rings,k.pos,z*.006,foot*(k.luminous?1.75:1.25),k.luminous?'#ffd46b':k.color||'#7fe3ef');continue;}
   const r=rigs.get(k.species)??rig(k.species);if(!r||!k.pos)continue;
   const ph=(k.hash%997)/97,z=kScale*(r.c.scale??1)*(.9+(k.level??1)*.04);
   q.setFromAxisAngle(up,(k.hash%360)*Math.PI/180);base.compose(k.pos,q,s.setScalar(z));
   r.c.parts.forEach((p,i)=>{if(p.anim&&!still)p.anim(tm,m2,ph);else m2.identity();m1.multiplyMatrices(p.parent<0?base:r.world[p.parent],p.rest);r.world[i].multiplyMatrices(m1,m2);});
   for(const d of r.draws)d.b.put(r.world[d.part]);
   const foot=z*r.c.length*.95;disc(shadows,k.pos,z*.004,foot,'#fff');disc(rings,k.pos,z*.006,foot*(k.luminous?1.75:1.25),k.luminous?'#ffd46b':k.color||'#7fe3ef');
  }
  sculpted.place(shown,Math.min(.1,Math.max(0,tm-lastTm)),still);lastTm=tm;
  if(data.keeper?.pos){
   keeper??=bake(THREE,partsOf(buildKeeper(THREE,{cloak:data.keeper.cloak})),true).map(b=>batch(b.geometry,b.material,1));
   const z=kScale*1.75;for(const b of keeper)put(b,data.keeper.pos,0,z,q.setFromAxisAngle(up,.35+(still?0:Math.sin(tm*.7)*.12)));
   disc(shadows,data.keeper.pos,.2,z*.75,'#fff');disc(pools,data.keeper.pos,.3,z*2.2,'#c08a3c');
  }
  // The one thing to do next wears an arrow and a breathing ring.
  if(data.target?.pos){
   const t=lamps.get(keyOf(data.target)),y=t?t.kind.height*towerScale*t.size*1.06:kScale*1.5,b=still?0:Math.sin(tm*3.2),z=mpp*30;
   put(arrow,data.target.pos,y+z*(.55+.16*b),z,q.setFromAxisAngle(up,still?0:tm*1.4));disc(rings,data.target.pos,.6,mpp*(96+10*b),'#ffd46b');
  }
  for(const b of batches){b.mesh.count=b.n;b.mesh.visible=b.n>0;if(b.n){b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true;}}
 }

 function draw(){
  if(!origin||!renderer||!matrix||disposed)return;
  const c=map.getCanvas(),W=c.clientWidth,H=c.clientHeight;if(size!==W+'x'+H+'@'+ratio){size=W+'x'+H+'@'+ratio;renderer.setPixelRatio(ratio);renderer.setSize(W,H);}
  fill(performance.now()/1000);
  const k=origin.meterInMercatorCoordinateUnits();
  projection.makeTranslation(origin.x,origin.y,0).scale(s.set(k,-k,k)).multiply(lift);
  camera.projectionMatrix.fromArray(matrix).multiply(projection);
  // Eye position for the rim light: the point the projection sends to infinity.
  eye.set(0,0,1,0).applyMatrix4(inverse.copy(camera.projectionMatrix).invert());if(Math.abs(eye.w)>1e-12&&lookUniforms.uCam.value)lookUniforms.uCam.value.set(eye.x/eye.w,eye.y/eye.w,eye.z/eye.w);
  renderer.render(scene,camera);drawn=performance.now();
 }
 const eye=new THREE.Vector4(),inverse=new THREE.Matrix4();
 let wanted=true;const soon=()=>{wanted=true;};
 const animated=()=>!reduced&&(data.kaiku.length||data.towers.length||data.rifts.length);
 const quality=governor(step=>{const r=Math.min(devicePixelRatio||1,QUALITY[step]);ratio=r;map?.setPixelRatio?.(r);});
 function loop(now){
  raf=requestAnimationFrame(loop);
  // Pause while a full-screen encounter covers the map: its timing needs the frame budget.
  if(!map||document.hidden||document.querySelector('.encounter')){last=0;return;}
  if(!animated()&&!wanted)return;
  // The slowest step rests every other frame, so taps and panels stay quick on weak phones.
  if(quality.step===QUALITY.length-1&&!map.isMoving()&&now-last<30)return;
  if(last)quality.frame(now-last);last=now;wanted=false;
  if(now-drawn>4||drawn>now)if(!map.isMoving()||performance.now()-drawn>40)draw();
 }

 const layer={id:'world-3d',type:'custom',renderingMode:'3d',
  onAdd(m){
   map=m;disposed=false;
   if(!renderer){
    canvas=document.createElement('canvas');canvas.className='world3d';canvas.setAttribute('aria-hidden','true');
    renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
    ratio=Math.min(devicePixelRatio||1,QUALITY[quality.step]);m.getCanvas().after(canvas);
   }
   cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);place();
  },
  // Daylight is brighter and dims the additive glow; dusk and dawn warm the key light.
  setLight(name){
   const [sky,key,col,beam,deep,warm]={night:[1.9,2.6,0xfff0d6,1,.62,.016],dawn:[2.1,2.9,0xffd0b0,.8,.66,.012],day:[2.7,3.4,0xfff8e8,.55,.7,.004],dusk:[1.9,2.8,0xffb48e,.9,.64,.014]}[name]??[1.9,2.6,0xfff0d6,1,.62,.016];
   lookUniforms.uRim.value=name==='day'?.45:.85;ambient.intensity=sky;sun.intensity=key;sun.color.setHex(col);beamMat.uniforms.uColor.value.setHex(0xffe2a8).multiplyScalar(beam);veilMat.uniforms.uDeep.value=deep;veilMat.uniforms.uWarm.value=warm;soon();
  },
  setScene(next){
   const dark=new Set(data.towers.filter(t=>!t.awakened).map(t=>t.id));for(const t of next.towers??[])if(t.awakened&&dark.has(t.id)&&!reduced)born.set(t.id,performance.now()+(document.querySelector('.encounter')?300:0));
  data={...data,towers:(next.towers??[]).map(t=>({...t})),links:next.links??[],fields:next.fields??[],kaiku:(next.kaiku??[]).filter(k=>CREATURE_IDS.includes(k.species)).map(k=>({...k})),rifts:(next.rifts??[]).map(r=>({...r})),target:next.target?{...next.target}:null};
   place();
  },
  // The figure at the player's own spot. The position stays in this scene and is never kept.
  setKeeper(k){const had=data.keeper;if(k&&had&&keeper&&had.cloak!==k.cloak){for(const b of keeper){scene.remove(b.mesh);b.mesh.geometry.dispose();batches.splice(batches.indexOf(b),1);}keeper=null;}
   data.keeper=k?{...k}:null;if(data.keeper&&origin)data.keeper.pos=posOf(k);soon();},
  render(gl,args){matrix=args.defaultProjectionData.mainMatrix;draw();},
  // A style change removes the layer and adds it back: keep the models, stop the loop.
  onRemove(){cancelAnimationFrame(raf);matrix=null;},
  dispose(){
   disposed=true;cancelAnimationFrame(raf);sculpted.dispose();for(const k of kinds.values())k.model.dispose();
   for(const b of batches){b.mesh.geometry.dispose();b.mesh.material.map?.dispose();b.mesh.material.dispose();b.mesh.dispose();}
   for(const t of [lightTex,noise,shadowTex,ringTex,poolTex])t.dispose();veil.geometry.dispose();veilMat.dispose();fieldGeo.dispose();fieldMesh.material.dispose();
   renderer?.dispose();renderer?.forceContextLoss();canvas?.remove();renderer=canvas=map=null;
  },
  stats:()=>renderer&&({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,ratio,step:quality.step})
 };
 return layer;
}

function hashOf(text){let h=2166136261;for(let i=0;i<String(text).length;i++){h^=String(text).charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
