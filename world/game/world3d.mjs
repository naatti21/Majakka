// Majakka 3D world layer: lighthouse Nodes, light links between their lanterns,
// Resonance fields spanning three lanterns, and instanced Kaiku creatures.
// One MapLibre custom layer and one Three.js scene. Models shrink with the camera
// at overview zooms. The separate map tap targets keep their original size.
// Nothing here moves an object away from its map anchor: animation only rotates
// or scales parts in place.
import {buildCreature,CREATURE_IDS} from './creatures.mjs';

// Great places tower over the street, wayside lights are small lanterns.
const SIZE={great:.94,place:.76,wayside:.52};
const TOWER_PX=96,KAIKU_PX=46,MAX_KAIKU=48,EARTH=40075016.686;

// Overview (14) to close-up (17.5). Keep the same proportions for
// creatures, their halos and shadows, and for towers and lantern anchors.
export function modelScales(zoom,latitude){
 const mpp=EARTH*Math.cos(latitude*Math.PI/180)/(512*2**zoom);
 const t=Math.max(0,Math.min(1,(zoom-14)/3.5));
 const towerScale=Math.min(14,TOWER_PX*(.62+.28*t)*mpp/48);
 const kScale=Math.min(400,KAIKU_PX*(.54+.36*t)*mpp);
 return {mpp,towerScale,kScale};
}

export function worldLayer(THREE,glMap,buildBeacon){
 const scene=new THREE.Scene(),camera=new THREE.Camera(),projection=new THREE.Matrix4();
 const ambient=new THREE.HemisphereLight(0xdff4ff,0x22343a,1.9);scene.add(ambient);
 const sun=new THREE.DirectionalLight(0xfff0d6,2.6);sun.position.set(-30,60,35);scene.add(sun);
 const rim=new THREE.DirectionalLight(0x9fdcff,1.7);rim.position.set(25,30,-60);scene.add(rim);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let renderer,map,origin=null,raf=0,last=0,disposed=false;
 let data={towers:[],links:[],fields:[],kaiku:[],rifts:[]};

 // ---- shared textures and materials ------------------------------------------------
 const radial=(stops)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
  for(const [o,col] of stops)g.addColorStop(o,col);x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
 const shadowTex=radial([[0,'rgba(0,0,0,.55)'],[.55,'rgba(0,0,0,.28)'],[1,'rgba(0,0,0,0)']]);
 const ringTex=radial([[0,'rgba(255,255,255,0)'],[.62,'rgba(255,255,255,0)'],[.78,'rgba(255,255,255,.9)'],[.86,'rgba(255,255,255,.25)'],[1,'rgba(255,255,255,0)']]);
 const poolTex=radial([[0,'rgba(255,255,255,.75)'],[.35,'rgba(255,255,255,.3)'],[1,'rgba(255,255,255,0)']]);
 const flat=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
 const ringMat=new THREE.MeshBasicMaterial({map:ringTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const poolMat=new THREE.MeshBasicMaterial({map:poolTex,color:0xffcf7a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55,toneMapped:false});
 const guardMat=new THREE.MeshBasicMaterial({map:ringTex,color:0x7fe3ef,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const brightMat=new THREE.MeshBasicMaterial({map:ringTex,color:0xffd46b,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const dormantLamp=new THREE.MeshStandardMaterial({color:0x2c3438,roughness:.35,metalness:.1});
 const time={value:0};
 const beamMat=new THREE.ShaderMaterial({uniforms:{uColor:{value:new THREE.Color(0xffe2a8)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 uColor;varying vec2 vUv;void main(){float a=pow(vUv.y,2.2)*.42;gl_FragColor=vec4(uColor*a,a);}'});
 // Lantern beam: open cone with its apex at the lantern, sweeping like a real lighthouse.
 const beamGeo=new THREE.ConeGeometry(15,120,24,1,true).translate(0,-60,0).rotateZ(Math.PI/2);
 const linkGeo=new THREE.CylinderGeometry(1,1,1,10,1,true);
 const linkVert='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 const linkCore=()=>new THREE.ShaderMaterial({uniforms:{uTime:time,uRep:{value:4},uColor:{value:new THREE.Color(0xd9fdff)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:linkVert,fragmentShader:'uniform float uTime,uRep;uniform vec3 uColor;varying vec2 vUv;void main(){float f=fract(vUv.y*uRep-uTime*.35);float p=smoothstep(.0,.08,f)*smoothstep(.3,.08,f);float a=.55+.45*p;gl_FragColor=vec4(uColor*a,a);}'});
 const linkGlow=new THREE.ShaderMaterial({uniforms:{uColor:{value:new THREE.Color(0x7fe3ef)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:linkVert,fragmentShader:'uniform vec3 uColor;varying vec2 vUv;void main(){float a=.16;gl_FragColor=vec4(uColor*a,a);}'});
 const fieldMat=new THREE.ShaderMaterial({uniforms:{uTime:time,uColor:{value:new THREE.Color(0x7fe3ef)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:'attribute vec3 bary;varying vec3 vB;void main(){vB=bary;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uTime;uniform vec3 uColor;varying vec3 vB;void main(){float e=1.-min(vB.x,min(vB.y,vB.z))*3.;float band=.5+.5*sin((vB.x-vB.y)*28.+uTime*.8);float a=.12+.06*band+.5*pow(e,7.);gl_FragColor=vec4(uColor*a,a);}'});

 // ---- lighthouses ------------------------------------------------------------------
 const protos=new Map();
 function proto(type){
  if(protos.has(type))return protos.get(type);
  let model;try{model=buildBeacon(THREE,type,'low',true);}catch{model=buildBeacon(THREE,'relay','low',true);}
  const lights=[];model.group.traverse(o=>{if(o.isLight)lights.push(o);});lights.forEach(l=>l.removeFromParent());
  const box=new THREE.Box3().setFromObject(model.group);
  model.group.position.y=-box.min.y;model.group.updateMatrixWorld(true);
  let lampY=0,n=0;model.group.traverse(o=>{if(o.isMesh&&o.material.isMeshBasicMaterial){lampY+=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).y;n++;}});
  const p={model,height:box.max.y-box.min.y,lampY:n?lampY/n:(box.max.y-box.min.y)*.75,radius:Math.max(box.max.x-box.min.x,box.max.z-box.min.z)/2};
  protos.set(type,p);return p;
 }
 const towers=new Map(),towerRoot=new THREE.Group();scene.add(towerRoot);
 function tower(t){
  const type=String(t.type||'relay').toLowerCase(),key=type+':'+(t.awakened?1:0)+':'+(t.guarded?1:0)+':'+(t.level??1)+':'+(t.grade??'')+(t.bright?'*':'');
  let o=towers.get(t.id);
  if(o&&o.key===key)return o;
  if(o){towerRoot.remove(o.group);towers.delete(t.id);}
  const p=proto(type),group=new THREE.Group(),body=p.model.group.clone();
  if(!t.awakened)body.traverse(m=>{if(m.isMesh&&m.material.isMeshBasicMaterial)m.material=dormantLamp;});
  group.add(body);
  const pool=new THREE.Mesh(flat,t.awakened?poolMat:shadowMat);pool.scale.setScalar(p.radius*(t.awakened?7:3.4));pool.position.y=.3;pool.renderOrder=1;group.add(pool);
  if(t.bright&&!t.awakened){const h=new THREE.Mesh(flat,brightMat);h.scale.setScalar(p.radius*4.6);h.position.y=.4;h.renderOrder=2;group.add(h);}
  let beams=null;
  if(t.awakened){beams=new THREE.Group();beams.position.y=p.lampY;for(const a of [0,Math.PI]){const b=new THREE.Mesh(beamGeo,beamMat);b.rotation.y=a;b.renderOrder=3;beams.add(b);}group.add(beams);}
  if(t.guarded){const g=new THREE.Mesh(flat,guardMat);g.scale.setScalar(p.radius*4.2);g.position.y=.5;g.renderOrder=2;group.add(g);}
  // A raised beacon wears one or two bright crowns and throws a longer light.
  const crowns=[];
  if(t.awakened&&t.level>1){
   for(let i=1;i<t.level;i++){const c=new THREE.Mesh(crownGeo,crownMat);c.scale.setScalar(p.radius*(.72+i*.34));c.position.y=p.lampY+(i===1?0:p.height*.09);c.renderOrder=3;group.add(c);crowns.push(c);}
   beams.scale.setScalar(1+.28*(t.level-1));pool.scale.multiplyScalar(1+.22*(t.level-1));
  }
  o={key,group,beams,crowns,lampY:p.lampY,size:SIZE[t.grade]??.88,phase:(hashOf(t.id)%628)/100};
  towers.set(t.id,o);towerRoot.add(group);return o;
 }

 const crownGeo=new THREE.TorusGeometry(1,.035,6,48).rotateX(Math.PI/2);
 const crownMat=new THREE.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});

 // ---- links and fields -------------------------------------------------------------
 const linkRoot=new THREE.Group();scene.add(linkRoot);
 let linkObjs=[],fieldObjs=[];
 function rebuildNetwork(){
  for(const l of linkObjs){linkRoot.remove(l.core,l.glow);l.core.material.dispose();}
  for(const f of fieldObjs){linkRoot.remove(f.mesh);f.mesh.geometry.dispose();}
  linkObjs=data.links.map(([a,b])=>{
   const core=new THREE.Mesh(linkGeo,linkCore()),glow=new THREE.Mesh(linkGeo,linkGlow);core.renderOrder=5;glow.renderOrder=4;
   linkRoot.add(glow,core);return {a,b,core,glow};
  });
  fieldObjs=data.fields.map(pts=>{
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));
   g.setAttribute('bary',new THREE.BufferAttribute(new Float32Array([1,0,0,0,1,0,0,0,1]),3));
   const mesh=new THREE.Mesh(g,fieldMat);mesh.frustumCulled=false;mesh.renderOrder=3;linkRoot.add(mesh);return {pts,mesh};
  });
 }

 // ---- Kaiku creatures --------------------------------------------------------------
 const rigs=new Map(),kaikuRoot=new THREE.Group();scene.add(kaikuRoot);
 const shadows=new THREE.InstancedMesh(flat,shadowMat,MAX_KAIKU),rings=new THREE.InstancedMesh(flat,ringMat,MAX_KAIKU);
 shadows.renderOrder=1;rings.renderOrder=2;rings.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAX_KAIKU*3),3);
 for(const m of [shadows,rings]){m.count=0;m.frustumCulled=false;kaikuRoot.add(m);}
 function rig(species){
  if(rigs.has(species))return rigs.get(species);
  const c=buildCreature(THREE,species);
  const draws=[];c.parts.forEach((p,i)=>{for(const m of p.meshes){const im=new THREE.InstancedMesh(m.geometry,m.material,MAX_KAIKU);im.count=0;im.frustumCulled=false;kaikuRoot.add(im);draws.push({part:i,mesh:im});}});
  const r={c,draws,world:c.parts.map(()=>new THREE.Matrix4())};rigs.set(species,r);return r;
 }
 const tmp=new THREE.Matrix4(),anim=new THREE.Matrix4(),base=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),s=new THREE.Vector3(),color=new THREE.Color();

 // ---- Gloom rifts ------------------------------------------------------------------
 const riftRoot=new THREE.Group(),riftGeo=new THREE.IcosahedronGeometry(1,5),shardGeo=new THREE.OctahedronGeometry(.13,0).scale(.6,1.6,.6);scene.add(riftRoot);
 const shardMat=new THREE.MeshStandardMaterial({color:0x1b1636,roughness:.3,metalness:.4,flatShading:true});
 const riftVert='uniform float uTime;varying float vRim;varying float vN;void main(){vec3 p=position;float n=sin(p.x*4.+uTime*1.1)*sin(p.y*5.-uTime*.9)*sin(p.z*4.5+uTime*.7);n+=.45*sin(p.x*9.-uTime*1.7+p.y*7.);p*=1.+.17*n;vN=n;vRim=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}';
 const riftFrag='uniform vec3 uColor;varying float vRim;varying float vN;void main(){float v=smoothstep(.12,.85,vN);float g=smoothstep(-1.,1.,vRim);vec3 c=mix(vec3(.035,.03,.09),vec3(.12,.085,.24),g);c=mix(c,uColor,v*.85);gl_FragColor=vec4(c,1.);}';
 const riftMats=new Map(),rifts=new Map();
 function riftMat(color){if(!riftMats.has(color))riftMats.set(color,{body:new THREE.ShaderMaterial({uniforms:{uTime:time,uColor:{value:new THREE.Color(color)}},vertexShader:riftVert,fragmentShader:riftFrag}),
  pool:new THREE.MeshBasicMaterial({map:poolTex,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.75,toneMapped:false}),ring:new THREE.MeshBasicMaterial({map:ringTex,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})});return riftMats.get(color);}
 function riftModel(r){
  let o=rifts.get(r.id);if(o)return o;
  const m=riftMat(r.color),group=new THREE.Group(),core=new THREE.Mesh(riftGeo,m.body),orbit=new THREE.Group();
  core.scale.set(.42,.5,.42);core.position.y=.82;group.add(core);
  const dark=new THREE.Mesh(flat,shadowMat);dark.scale.setScalar(2);dark.position.y=.004;dark.renderOrder=1;const pool=new THREE.Mesh(flat,m.pool);pool.scale.setScalar(2.4);pool.position.y=.006;pool.renderOrder=2;
  const ring=new THREE.Mesh(flat,m.ring);ring.scale.setScalar(1.7);ring.position.y=.01;ring.renderOrder=2;group.add(dark,pool,ring);
  for(let i=0;i<3+r.tier*2;i++){const a=i/(3+r.tier*2)*Math.PI*2,s=new THREE.Mesh(shardGeo,shardMat);s.position.set(Math.cos(a)*.72,Math.sin(i*2.3)*.22,Math.sin(a)*.72);s.rotation.set(i,i*2,i*.7);orbit.add(s);}
  orbit.position.y=.78;group.add(orbit);
  o={group,orbit,tier:r.tier,phase:(hashOf(r.id)%628)/100};rifts.set(r.id,o);riftRoot.add(group);return o;
 }

 // ---- placement --------------------------------------------------------------------
 const posOf=loc=>{const p=glMap.MercatorCoordinate.fromLngLat([loc.lng,loc.lat]),k=origin.meterInMercatorCoordinateUnits();return new THREE.Vector3((p.x-origin.x)/k,0,(p.y-origin.y)/k);};
 const keyOf=loc=>loc.lat.toFixed(6)+','+loc.lng.toFixed(6);
 function place(){
  if(!map)return;
  const c=map.getCenter();origin=glMap.MercatorCoordinate.fromLngLat([c.lng,c.lat]);
  const keep=new Set();
  for(const t of data.towers){const o=tower(t);o.group.position.copy(posOf(t.location));o.loc=keyOf(t.location);keep.add(t.id);}
  for(const [id,o] of towers)if(!keep.has(id)){towerRoot.remove(o.group);towers.delete(id);}
  const open=new Set();
  for(const r of data.rifts){riftModel(r).group.position.copy(posOf(r.location));open.add(r.id);}
  for(const [id,o] of rifts)if(!open.has(id)){riftRoot.remove(o.group);rifts.delete(id);}
  for(const k of data.kaiku)k.pos=posOf(k.location);
  for(const sp of new Set(data.kaiku.map(k=>k.species)))rig(sp);
  map.triggerRepaint();
 }
 function lantern(loc,scale){
  for(const o of towers.values())if(o.loc===keyOf(loc))return o.group.position.clone().setY(o.lampY*scale*o.size);
  return posOf(loc).setY(proto('relay').lampY*scale);
 }

 function frame(tm){
  const {mpp,towerScale,kScale}=modelScales(map.getZoom(),map.getCenter().lat);
  time.value=tm;
  for(const o of towers.values()){o.group.scale.setScalar(towerScale*o.size);if(o.beams)o.beams.rotation.y=reduced?o.phase:tm*.55+o.phase;}
  for(const o of rifts.values()){o.group.scale.setScalar(kScale*(1.15+o.tier*.22));o.orbit.rotation.y=reduced?o.phase:tm*.5+o.phase;}
  // Light links: a bright core with flowing pulses inside a soft glow sleeve.
  for(const l of linkObjs){
   const A=lantern(l.a,towerScale),B=lantern(l.b,towerScale),d=B.clone().sub(A),len=d.length();
   q.setFromUnitVectors(v.set(0,1,0),d.normalize());
   for(const [m,r] of [[l.core,mpp*2],[l.glow,mpp*7]]){m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.copy(q);m.scale.set(r,len,r);}
   l.core.material.uniforms.uRep.value=Math.max(1,len/(mpp*140));
  }
  for(const f of fieldObjs){
   const a=f.mesh.geometry.attributes.position;
   f.pts.forEach((p,i)=>{const L=lantern(p,towerScale);a.setXYZ(i,L.x,L.y*.97,L.z);});a.needsUpdate=true;
  }
  // Kaiku: one instance per signal, parts animated with a per-signal phase.
  const counts=new Map();let n=0;
  for(const k of data.kaiku){
   if(n>=MAX_KAIKU)break;
   const r=rigs.get(k.species);if(!r||!k.pos)continue;
   const i=counts.get(k.species)??0;counts.set(k.species,i+1);
   const seed=k.seed??hashOf(k.id),ph=(seed%997)/97,size=kScale*(r.c.scale??1)*(.9+(k.level??1)*.04);
   q.setFromAxisAngle(v.set(0,1,0),(seed%360)*Math.PI/180);
   base.compose(k.pos,q,s.setScalar(size));
   r.c.parts.forEach((p,pi)=>{
    if(p.anim&&!reduced)p.anim(tm,anim,ph);else anim.identity();
    tmp.multiplyMatrices(p.parent<0?base:r.world[p.parent],p.rest);r.world[pi].multiplyMatrices(tmp,anim);
   });
   for(const d of r.draws)d.mesh.setMatrixAt(i,r.world[d.part]);
   const foot=size*r.c.length*.95;
   shadows.setMatrixAt(n,tmp.compose(v.copy(k.pos).setY(size*.004),q,s.set(foot*.8,1,foot)));
   rings.setMatrixAt(n,tmp.compose(v.copy(k.pos).setY(size*.006),q,s.setScalar(foot*(k.luminous?1.75:1.25))));
   rings.setColorAt(n,color.set(k.luminous?'#ffd46b':k.color||'#7fe3ef'));
   n++;
  }
  for(const r of rigs.values())for(const d of r.draws){d.mesh.count=counts.get(r.c.id)??0;d.mesh.instanceMatrix.needsUpdate=true;}
  shadows.count=rings.count=n;shadows.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;if(rings.instanceColor)rings.instanceColor.needsUpdate=true;
 }
 const animated=()=>!reduced&&(data.kaiku.length||towers.size||rifts.size);
 function loop(now){
  raf=requestAnimationFrame(loop);
  // Pause while a full-screen encounter covers the map: its timing needs the frame budget.
  if(!map||document.hidden||!animated()||now-last<33||document.querySelector('.encounter'))return;
  last=now;map.triggerRepaint();
 }

 const layer={id:'world-3d',type:'custom',renderingMode:'3d',
  onAdd(m,gl){
   map=m;renderer=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl});renderer.autoClear=false;
   raf=requestAnimationFrame(loop);place();
  },
  // Daylight is brighter and dims the additive glow; dusk and dawn warm the key light.
  setLight(id){
   const [sky,key,color,beam]={night:[1.9,2.6,0xfff0d6,1],dawn:[2.1,2.9,0xffd0b0,.8],day:[2.7,3.4,0xfff8e8,.55],dusk:[1.9,2.8,0xffb48e,.9]}[id]??[1.9,2.6,0xfff0d6,1];
   ambient.intensity=sky;sun.intensity=key;sun.color.setHex(color);beamMat.uniforms.uColor.value.setHex(0xffe2a8).multiplyScalar(beam);map?.triggerRepaint();
  },
  setScene(next){
   const links=JSON.stringify(next.links)+JSON.stringify(next.fields)!==JSON.stringify(data.links)+JSON.stringify(data.fields);
   data={towers:next.towers??[],links:next.links??[],fields:next.fields??[],kaiku:(next.kaiku??[]).filter(k=>CREATURE_IDS.includes(k.species)),rifts:next.rifts??[]};
   if(links)rebuildNetwork();
   place();
  },
  render(gl,args){
   if(!origin||!renderer||disposed)return;
   frame(performance.now()/1000);
   const k=origin.meterInMercatorCoordinateUnits();
   projection.makeTranslation(origin.x,origin.y,0).scale(new THREE.Vector3(k,-k,k)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));
   camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(projection);
   renderer.resetState();renderer.clearDepth();renderer.render(scene,camera);
  },
  onRemove(){
   disposed=true;cancelAnimationFrame(raf);
   for(const p of protos.values())p.model.dispose();
   scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
   for(const r of rigs.values())for(const p of r.c.parts)for(const m of p.meshes){m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}
   for(const m of riftMats.values())for(const x of Object.values(m))x.dispose();
   for(const x of [riftGeo,shardGeo,shardMat,crownGeo,crownMat,brightMat,shadowTex,ringTex,poolTex,flat,beamGeo,linkGeo,beamMat,linkGlow,fieldMat,shadowMat,ringMat,poolMat,guardMat,dormantLamp])x.dispose();
   for(const l of linkObjs)l.core.material.dispose();for(const f of fieldObjs)f.mesh.geometry.dispose();
   renderer?.dispose();renderer=null;map=null;
  }
 };
 return layer;
}

function hashOf(text){let h=2166136261;for(let i=0;i<String(text).length;i++){h^=String(text).charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
