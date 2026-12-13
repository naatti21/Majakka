// 3D world layer: Kaiku creature rigs and the anchoring contract from PR #20.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';

const threePath=new URL('../world/node_modules/three/build/three.module.js',import.meta.url);
const source=name=>readFile(new URL('../world/'+name,import.meta.url),'utf8');

test('3D layer never animates map marker elements',async()=>{
 for(const f of ['game/world3d.mjs','game/creatures.mjs','map.mjs'])assert.doesNotMatch(await source(f),/getElement\(\)\.style\.transform|\.style\.transform\s*=/);
 const css=await source('game/game.css');
 assert.match(css,/\.w3d \.kaiku:not\(\.answered\)>\*\{visibility:hidden\}/,'3D mode hides the flat art but keeps a still tap target');
});

test('3D layer pauses while an encounter is open and respects reduced motion',async()=>{
 const s=await source('game/world3d.mjs');
 assert.match(s,/querySelector\('\.encounter'\)/);
 assert.match(s,/prefers-reduced-motion/);
});

test('Kaiku rigs bake into instanced parts that animate in place',{skip:!existsSync(threePath)&&'world/node_modules not installed'},async()=>{
 const THREE=await import(threePath.href);
 const {buildCreature}=await import('../world/game/creatures.mjs');
 for(const id of ['FLINTAIL','MOSSWAKE']){
  const c=buildCreature(THREE,id);
  assert(c.parts.length>=4,id+' has animated parts');
  assert(c.parts.every(p=>p.parent<c.parts.indexOf(p)),'parents come before children');
  assert(c.parts.flatMap(p=>p.meshes).length<=24,'draw calls stay bounded per species');
  const m=new THREE.Matrix4();
  for(const p of c.parts){
   assert(p.rest.elements.every(Number.isFinite));
   for(const m2 of p.meshes)assert(m2.geometry.attributes.position.count>0);
   if(!p.anim)continue;
   for(const t of [0,1.7,4.2]){p.anim(t,m,.3);const pos=new THREE.Vector3().setFromMatrixPosition(m);assert.equal(pos.length(),0,id+' '+p.name+' must not translate');}
  }
 }
});
