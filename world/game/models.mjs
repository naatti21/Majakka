// Sculpted Kaiku models (glTF/GLB) for the map. A species listed in game/models/models.json
// is drawn from its model file with its own idle animation; every other species keeps the
// procedural model from creatures.mjs. Nothing loads when the list is empty.
//
// models.json: {"FLINTAIL":{"file":"flintail.glb","height":1,"yaw":0,"clip":"Idle"}}
//   height: model height in creature units (1 = the procedural creature's height)
//   yaw:    degrees that turn the model to face +z
//   clip:   animation name to loop; the first animation when left out
// As many as the map shows in total (world3d MAX_KAIKU), so no listed Kaiku goes undrawn.
export const MAX_PER_SPECIES=48;
const defaultTools=async()=>{
 const [{GLTFLoader},{clone}]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/utils/SkeletonUtils.js')]);
 const loader=new GLTFLoader();return {load:u=>loader.loadAsync(u),clone};
};
const defaultList=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json();};

// tools/list are injectable for tests: tools() -> {load(url)->gltf, clone(object)}.
export function sculptedModels(THREE,scene,{url='./game/models/models.json',onReady=()=>{},look=m=>m,tools=defaultTools,list:readList=defaultList,base=globalThis.location?.href??'http://localhost/'}={}){
 const species=new Map();let disposed=false;
 const tasks=(async()=>{
  let list;try{list=await readList(url);}catch{return;}
  const entries=Object.entries(list??{}).filter(([,m])=>typeof m?.file==='string'&&/^[\w.-]+\.glb$/.test(m.file));
  if(!entries.length||disposed)return;
  let kit;try{kit=await tools();}catch(e){console.warn('Kaiku model loader unavailable: '+e.message);return;}
  const {clone}=kit;
  await Promise.all(entries.map(async([id,m])=>{
   try{
    const gltf=await kit.load(new URL(m.file,new URL(url,base)).href);if(disposed)return;
    const box=new THREE.Box3().setFromObject(gltf.scene),size=box.getSize(new THREE.Vector3());
    // Normalise once: feet on the ground, centred, facing +z, one creature unit tall.
    const holder=new THREE.Group(),k=(m.height??1)/(size.y||1);
    gltf.scene.position.set(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);
    const inner=new THREE.Group();inner.add(gltf.scene);inner.scale.setScalar(k);inner.rotation.y=(m.yaw??0)*Math.PI/180;holder.add(inner);
    // Same rim light and ground shading as the procedural Kaiku, and markings that glow at night.
    gltf.scene.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=false;for(const mat of [o.material].flat()){if(mat.emissive?.getHex())mat.emissiveIntensity=Math.max(mat.emissiveIntensity,4);look(mat);}}});
    const clip=gltf.animations.find(a=>a.name===m.clip)??gltf.animations[0]??null;
    species.set(id,{proto:holder,clip,clone,pool:[],length:(Math.max(size.x,size.z)*k)||1});
   }catch(e){console.warn('Kaiku model '+id+' unavailable: '+e.message);}
  }));
  if(!disposed&&species.size)onReady();
 })();
 const v=new THREE.Vector3(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
 return {
  ready:tasks,
  has:id=>species.has(id),
  lengthOf:id=>species.get(id)?.length??1,
  // list: [{species,pos,hash,scale}] for the species that have a model; dt in seconds.
  place(list,dt,still){
   const used=new Map();
   for(const k of list){
    const s=species.get(k.species);if(!s)continue;
    const i=used.get(k.species)??0;if(i>=MAX_PER_SPECIES)continue;used.set(k.species,i+1);
    let c=s.pool[i];
    if(!c){const object=s.clone(s.proto);scene.add(object);const mixer=s.clip?new THREE.AnimationMixer(object):null;
     if(mixer){const a=mixer.clipAction(s.clip);a.play();a.time=Math.random()*s.clip.duration;}c=s.pool[i]={object,mixer};}
    c.object.visible=true;c.object.position.copy(v.copy(k.pos));c.object.quaternion.copy(q.setFromAxisAngle(up,(k.hash%360)*Math.PI/180));c.object.scale.setScalar(k.scale);
    if(c.mixer&&!still)c.mixer.update(dt);
   }
   for(const [id,s] of species)for(let i=used.get(id)??0;i<s.pool.length;i++)s.pool[i].object.visible=false;
  },
  dispose(){
   disposed=true;
   for(const s of species.values())for(const c of s.pool){scene.remove(c.object);c.mixer?.stopAllAction();}
   for(const s of species.values())s.proto.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [o.material].flat()){for(const t of Object.values(m))if(t?.isTexture)t.dispose();m.dispose();}}});
   species.clear();
  }
 };
}
