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
