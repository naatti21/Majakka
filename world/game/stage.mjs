// Kaiku stage: one small WebGL renderer that serves two jobs. It paints a still portrait of
// each species once (cards, atlas, lists) and shows the living creature during an encounter.
// Without WebGL everything falls back to a lettered orb, so the game stays playable.
import {SPECIES} from './species.mjs';
import {buildKeeper} from './keeper3d.mjs';
import {sculptedModels} from './models.mjs';
const SIZE=224;
let T,build,renderer,scene,camera,key,rim,sculpted=null,starting=false,live=null,failed=false;
const rigs=new Map(),cache=new Map();
// Options are for tests: THREE, a renderer stand-in, sculptedModels options and the wait.
export async function initStage({three,makeRenderer,models={},wait=4000}={}){
 starting=true;
 try{
  const [{THREE},{buildCreature}]=await Promise.all([three?{THREE:three}:import('../three.mjs'),import('./creatures.mjs')]);
  T=THREE;build=buildCreature;
  renderer=makeRenderer?makeRenderer():new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setSize(SIZE,SIZE,false);
  scene=new T.Scene();camera=new T.PerspectiveCamera(30,1,.1,30);
  scene.add(new T.HemisphereLight(0xe2f2ff,0x1b2a3a,1.7));
  key=new T.DirectionalLight(0xfff0d6,2.8);key.position.set(-3,5,4);scene.add(key);
  rim=new T.DirectionalLight(0xffffff,3.4);rim.position.set(3,3,-5);scene.add(rim);
  // Sculpted GLB Kaiku (game/models) take the close-up too. Portraits wait up to 4 s for them.
  // No portraits while models load, so a procedural stand-in is never cached for a GLB
  // species; a model that arrives after the wait drops its species' cached portraits.
  sculpted=sculptedModels(T,scene,{...models,onReady:()=>{for(const k of [...cache.keys()])if(sculpted.has(k.split(':')[0]))cache.delete(k);}});
  let timer;await Promise.race([sculpted.ready,new Promise(r=>{timer=setTimeout(r,wait);})]);clearTimeout(timer);
 }catch{failed=true;}
 starting=false;
 return !failed;
}
function rig(id){
 if(sculpted?.has(id))return sculptedRig(id);
 if(rigs.has(id))return rigs.get(id);
 const c=build(T,id),group=new T.Group();
 const objects=c.parts.map(p=>{const g=new T.Group();for(const m of p.meshes)g.add(new T.Mesh(m.geometry,m.material));g.matrixAutoUpdate=false;group.add(g);return g;});
 const box=new T.Box3(),r={c,group,objects,world:c.parts.map(()=>new T.Matrix4())};
 pose(r,1.3);group.updateMatrixWorld(true);box.setFromObject(group);
 r.center=box.getCenter(new T.Vector3());r.radius=box.getSize(new T.Vector3()).length()/2;
 rigs.set(id,r);return r;
}
let tmp,anim;
function pose(r,t){
 tmp??=new T.Matrix4();anim??=new T.Matrix4();
 r.c.parts.forEach((p,i)=>{
  if(p.anim)p.anim(t,anim,0);else anim.identity();
  if(p.parent<0)tmp.copy(p.rest);else tmp.multiplyMatrices(r.world[p.parent],p.rest);
  r.world[i].multiplyMatrices(tmp,anim);r.objects[i].matrix.copy(r.world[i]);
 });
}
// A sculpted species is posed by its own Idle clip; yaw turns it a little further to a
// three-quarter view, which reads the muzzle, ruff and tail better than a front view.
const origin={x:0,y:0,z:0};let lastT=null;
function sculptedRig(id){const len=sculpted.lengthOf(id);return {sculpted:id,center:{y:.5},radius:Math.hypot(len,1)/2};}
function draw(r,{t,yaw,zoom=1,color}){
 for(const x of rigs.values())scene.remove(x.group);
 const dt=lastT===null?0:Math.max(0,Math.min(.1,t-lastT));lastT=t;
 if(r.sculpted){sculpted.place([{species:r.sculpted,pos:origin,hash:(yaw+.15)*180/Math.PI,scale:1}],dt,false);}
 else{sculpted?.place([],0,true);scene.add(r.group);pose(r,t);r.group.rotation.y=yaw;}
 rim.color.set(color);
 const d=r.radius*(r.sculpted?3.7:3.75)/zoom;
 camera.position.set(0,r.center.y+d*(r.sculpted?.24:.16),d);camera.lookAt(0,r.center.y*(r.sculpted?.9:1),0);
 renderer.render(scene,camera);
}
// Returns an image URL, or null while no renderer is available.
export function portrait(id,{silhouette=false}={}){
 const k=id+(silhouette?':dark':'');
 if(cache.has(k))return cache.get(k);
 if(failed||!renderer||live||starting)return null;
 try{
  draw(rig(id),{t:1.3,yaw:.62,zoom:1.12,color:SPECIES[id].color});
  const c=document.createElement('canvas');c.width=c.height=SIZE;const x=c.getContext('2d');
  x.drawImage(renderer.domElement,0,0,SIZE,SIZE);
  if(silhouette){x.globalCompositeOperation='source-in';x.fillStyle='#34506a';x.fillRect(0,0,SIZE,SIZE);}
  const url=c.toDataURL('image/webp',.86);cache.set(k,url);return url;
 }catch{return null;}
}
// The Keeper in the colour of the worn cloak, or null without a renderer.
export function keeperPortrait(cloak){
 const k='keeper:'+cloak;if(cache.has(k))return cache.get(k);if(failed||!renderer||live)return null;
 try{
  for(const x of rigs.values())scene.remove(x.group);sculpted?.place([],0,true);
  const g=buildKeeper(T,{cloak});g.rotation.y=.35;scene.add(g);renderer.setSize(400,480,false);camera.aspect=400/480;camera.updateProjectionMatrix();
  rim.color.set('#ffb765');camera.position.set(0,.72,2.35);camera.lookAt(0,.52,0);renderer.render(scene,camera);const url=renderer.domElement.toDataURL('image/webp',.9);
  scene.remove(g);g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});renderer.setSize(SIZE,SIZE,false);camera.aspect=1;camera.updateProjectionMatrix();cache.set(k,url);return url;
 }catch{return null;}
}
// A picture for any species: 3D portrait, else a lettered orb in the species colour.
export function picture(id,className='portrait',options){
 const sp=SPECIES[id],url=portrait(id,options);
 const el=document.createElement(url?'img':'div');
 el.className=className;el.style.setProperty('--tint',options?.silhouette?'#34506a':sp.color);
 if(url){el.src=url;el.alt=options?.silhouette?'Unknown Kaiku':sp.name;}else{el.classList.add('orbed');el.textContent=options?.silhouette?'?':sp.name[0];}
 return el;
}
// Lend the renderer to a larger scene (battle3d.mjs). Portraits already painted stay cached.
export function borrow(){
 if(failed||!renderer||live)return null;live={};
 return {THREE:T,build,renderer,release(){renderer.domElement.remove();renderer.domElement.className='';renderer.setPixelRatio(1);renderer.setSize(SIZE,SIZE,false);live=null;}};
}
// Living creature in an encounter. Returns null when there is no renderer.
export function openStage(host,id){
 if(failed||!renderer)return null;
 const ratio=Math.min(2,devicePixelRatio||1),size=Math.round((host.clientWidth||200)*ratio);
 let r;try{r=rig(id);}catch{return null;}
 const canvas=renderer.domElement;renderer.setSize(size,size,false);canvas.className='enc-live';host.append(canvas);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const state={yaw:.5,zoom:1,shake:0};let raf=0,yaw=.5,zoom=1,last=0;live=state;
 (function loop(now){
  raf=requestAnimationFrame(loop);
  if(now-last<30)return;last=now;
  yaw+=(state.yaw-yaw)*.12;zoom+=(state.zoom-zoom)*.1;state.shake*=.9;
  draw(r,{t:reduced?1.3:now/1000,yaw:yaw+Math.sin(now/40)*state.shake*.25,zoom,color:SPECIES[id].color});
 })(performance.now());
 return {
  set(next){Object.assign(state,next);},
  close(){cancelAnimationFrame(raf);canvas.remove();renderer.setSize(SIZE,SIZE,false);live=null;}
 };
}
// Test hook: which model a species gets and what one stage frame leaves in the scene.
export const stageForTests={starting:()=>starting,cached:()=>[...cache.keys()],rig:id=>rig(id),draw:(id,o={})=>draw(rig(id),{t:1,yaw:0,...o}),scene:()=>scene};
