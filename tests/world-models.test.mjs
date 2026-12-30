// Sculpted Kaiku models: every listed GLB exists, is a known species and stays phone-sized.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {SPECIES} from '../world/game/species.mjs';

const dir=new URL('../world/game/models/',import.meta.url);
test('models.json lists only known species and existing small GLB files',async()=>{
 const list=JSON.parse(await readFile(new URL('models.json',dir),'utf8'));
 assert.equal(typeof list,'object');
 for(const [id,m] of Object.entries(list)){
  assert(SPECIES[id],'unknown species '+id);
  assert.match(m.file,/^[\w.-]+\.glb$/);
  const {size}=await stat(new URL(m.file,dir));
  assert(size<1.5*1024*1024,m.file+' is over the 1.5 MB phone budget');
 }
});
test('the index page maps three for the glTF loader to the same build as three.mjs',async()=>{
 const html=await readFile(new URL('../world/index.html',import.meta.url),'utf8'),three=await readFile(new URL('../world/three.mjs',import.meta.url),'utf8');
 assert.match(html,/type="importmap"|m\.type="importmap"/);
 for(const base of ['https://unpkg.com/three@0.178.0/','./node_modules/three/']){assert(html.includes(base));assert(three.includes(base+'build/three.module.js'));}
});

// The model lifecycle with an injected loader: no network, no browser.
const threePath=new URL('../world/node_modules/three/build/three.module.js',import.meta.url);
import {existsSync} from 'node:fs';
test('sculpted models load, replace the species, pool, hide extras, fail soft and dispose',{skip:!existsSync(threePath)&&'world/node_modules not installed'},async()=>{
 const THREE=await import(threePath.href);
 const {sculptedModels,MAX_PER_SPECIES}=await import('../world/game/models.mjs');
 const scene=new THREE.Scene(),loaded=[];let ready=0;
 const gltf=()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.BoxGeometry(2,4,6),new THREE.MeshStandardMaterial()));
  const track=new THREE.NumberKeyframeTrack('.rotation[y]',[0,1],[0,1]);return {scene:g,animations:[new THREE.AnimationClip('Idle',1,[track])]};};
 const models=sculptedModels(THREE,scene,{base:'http://test/world/',onReady:()=>ready++,
  list:async()=>({FLINTAIL:{file:'flintail.glb',height:1},MOSSWAKE:{file:'broken.glb'},VEILMOTH:{file:'../evil.js'}}),
  tools:async()=>({clone:o=>o.clone(true),load:async u=>{loaded.push(u);if(u.endsWith('broken.glb'))throw Error('404');return gltf();}})});
 await models.ready;
 assert.equal(ready,1);
 assert.deepEqual(loaded.sort(),['http://test/world/game/models/broken.glb','http://test/world/game/models/flintail.glb']);
 assert(models.has('FLINTAIL'));assert(!models.has('MOSSWAKE'),'a failed load keeps the procedural model');assert(!models.has('VEILMOTH'),'only plain .glb names are loaded');
 assert(Math.abs(models.lengthOf('FLINTAIL')-1.5)<1e-9,'normalised to one unit tall: depth 6/4');
 const at=i=>({species:'FLINTAIL',pos:new THREE.Vector3(i,0,0),hash:i*7,scale:2});
 const many=Array.from({length:MAX_PER_SPECIES},(_,i)=>at(i));
 models.place(many,.016,false);
 const objects=scene.children;assert.equal(objects.length,MAX_PER_SPECIES,'every listed Kaiku up to the map limit is drawn');
 assert(objects.every(o=>o.visible));assert.equal(objects[3].position.x,3);assert.equal(objects[3].scale.x,2);
 const box=new THREE.Box3().setFromObject(objects[0]);assert(Math.abs(box.min.y)<1e-9&&Math.abs(box.max.y-2)<1e-9,'feet on the ground, scaled height');
 models.place([at(0)],.016,false);
 assert.equal(objects.filter(o=>o.visible).length,1,'unused pool members hide');
 models.dispose();assert.equal(scene.children.length,0);assert(!models.has('FLINTAIL'));
});

test('Flintail GLB has a skinned, moving, seamless Idle within the map triangle budget',
 {skip:!existsSync(threePath)&&'world/node_modules not installed'},async()=>{
 const {GLTFLoader}=await import('../world/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
 const {FLINTAIL:m}=JSON.parse(await readFile(new URL('models.json',dir),'utf8'));
 const bytes=await readFile(new URL(m.file,dir));
 const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
 let triangles=0;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  assert(o.isSkinnedMesh && o.skeleton.bones.length>1);
  triangles+=o.geometry.index.count/3;
 });
 assert(triangles>0 && triangles<15000);
 const clip=animations.find(a=>a.name===m.clip);
 assert(clip?.duration>0 && clip.tracks.length>0);
 for(const track of clip.tracks){
  const n=track.getValueSize(),v=track.values;
  assert(scene.getObjectByName(track.name.split('.')[0])?.isBone);
  assert(v.every(Number.isFinite));
  assert(v.slice(-n).every((x,i)=>Math.abs(x-v[i])<1e-5));
  assert(v.some((x,i)=>Math.abs(x-v[i%n])>.001));
 }
});

// The Kaiku stage (encounter close-up and card portraits) uses the same models.
test('the stage draws a loaded GLB, falls back to the procedural rig and never shows both',{skip:!existsSync(threePath)&&'world/node_modules not installed'},async()=>{
 const THREE=await import(threePath.href);
 const stage=await import('../world/game/stage.mjs?glb');
 const gltf=()=>{const g=new THREE.Group();g.name='glb';g.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,3),new THREE.MeshStandardMaterial()));return {scene:g,animations:[]};};
 const fake=()=>({setSize(){},render(){},setPixelRatio(){},domElement:{}});
 assert.equal(await stage.initStage({three:THREE,makeRenderer:fake,models:{base:'http://test/world/',
  list:async()=>({FLINTAIL:{file:'flintail.glb'},MOSSWAKE:{file:'broken.glb'}}),
  tools:async()=>({clone:o=>o.clone(true),load:async u=>{if(u.endsWith('broken.glb'))throw Error('404');return gltf();}})}}),true);
 const {rig,draw,scene}=stage.stageForTests;
 assert.equal(rig('FLINTAIL').sculpted,'FLINTAIL','a loaded GLB takes the stage');
 assert(!rig('MOSSWAKE').sculpted,'a failed load keeps the procedural rig');
 const glbShown=()=>scene().children.filter(o=>o.visible&&o.getObjectByName('glb')).length;
 const procShown=id=>scene().children.includes(rig(id).group);
 draw('FLINTAIL');assert.equal(glbShown(),1);
 draw('MOSSWAKE');assert.equal(glbShown(),0,'switching to a procedural Kaiku hides the GLB');assert(procShown('MOSSWAKE'));
 draw('FLINTAIL');assert.equal(glbShown(),1);assert(!procShown('MOSSWAKE'),'and back again removes the procedural rig');
});
test('the stage stops waiting for models after its timeout',{skip:!existsSync(threePath)&&'world/node_modules not installed'},async()=>{
 const THREE=await import(threePath.href);
 const stage=await import('../world/game/stage.mjs?slow');
 const t0=Date.now(),boot=stage.initStage({three:THREE,makeRenderer:()=>({setSize(){},render(){},domElement:{}}),wait:60,models:{base:'http://test/world/',
  list:async()=>({FLINTAIL:{file:'flintail.glb'}}),tools:()=>new Promise(()=>{})}});
 assert.equal(stage.stageForTests.starting(),true,'no portraits are painted while models load');
 assert.equal(await boot,true);assert.equal(stage.stageForTests.starting(),false);
 assert(Date.now()-t0<1000,'portraits do not wait for a model that never arrives');
 assert(!stage.stageForTests.rig('FLINTAIL').sculpted,'until then the procedural rig is used');
});
