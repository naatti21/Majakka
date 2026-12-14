import test from 'node:test';
import assert from 'node:assert/strict';
import {occurrence,occurrencesIn,windowOf,cellOf} from '../world/game/ecology.mjs';
import {habitatAt,isWater,isShore,fits} from '../world/game/terrain.mjs';
import {SPECIES} from '../world/game/species.mjs';
import {GAME} from '../world/game/config.mjs';

const start=Date.UTC(2026,11,14,12);
// Central Tampere between Näsijärvi and Pyhäjärvi, split into views under the cell cap.
const views=[];
for(let x=23.70;x<23.84;x+=.04)for(let y=61.47;y<61.55;y+=.02)views.push([x,y,x+.04,y+.02]);
function sample(windows=36){
 const out=[];
 for(let w=0;w<windows;w++)for(const v of views)out.push(...occurrencesIn(v,start+w*GAME.spawn.windowMs));
 return out;
}

test('habitat mask knows the Tampere lakes, the shore and the city', ()=>{
 assert.equal(habitatAt(61.535,23.74),'water','open Näsijärvi');
 assert.equal(habitatAt(61.475,23.75),'water','open Pyhäjärvi');
 assert.equal(habitatAt(61.4979,23.7609),'land','Keskustori');
 assert.equal(habitatAt(10,10),null,'outside the mapped regions');
 assert(isWater('shore-water')&&!isWater('shore-land')&&isShore('shore-land'));
});

test('every species declares where it can live', ()=>{
 for(const s of Object.values(SPECIES))assert(['land','air','water'].includes(s.habitat),s.id);
 assert(fits('land',null)&&fits('air','water')&&!fits('land','shore-water')&&!fits('water','land'));
});

test('land Kaiku never stand on water; winged ones may hover there', ()=>{
 const list=sample();
 assert(list.length>1000);
 for(const o of list){
  const h=habitatAt(o.location.lat,o.location.lng);
  assert(fits(SPECIES[o.species].habitat,h),`${o.species} on ${h} at ${o.id}`);
 }
 assert(list.some(o=>o.species==='VEILMOTH'&&isWater(habitatAt(o.location.lat,o.location.lng))),'winged Kaiku may cross lakes');
});

test('lakes stay sparse and shores are the liveliest place', ()=>{
 const counts={open:[0,0],shore:[0,0],land:[0,0]};
 for(let w=0;w<36;w++)for(const v of views){
  const [r0,c0]=cellOf(v[1],v[0]),[r1,c1]=cellOf(v[3],v[2]),win=windowOf(start+w*GAME.spawn.windowMs);
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
   const hs=[.25,.5,.75].flatMap(a=>[.25,.5,.75].map(b=>habitatAt((r+a)*GAME.spawn.cellLat,(c+b)*GAME.spawn.cellLng)));
   const kind=hs.every(isWater)?'open':hs.some(isShore)?'shore':hs.every(h=>h==='land')?'land':null;
   if(!kind)continue;
   counts[kind][0]++;if(occurrence(r,c,win))counts[kind][1]++;
  }
 }
 const rate=k=>counts[k][1]/counts[k][0];
 assert(counts.open[0]>500&&counts.shore[0]>500&&counts.land[0]>500,JSON.stringify(counts));
 assert(rate('open')<rate('land')/3,'open water is much quieter than land');
 assert(rate('shore')>rate('land'),'shores are busier than inland');
});

test('terrain only moves the signal: identity, timing and stats stay derived from the cell', ()=>{
 const o=sample(1)[0];
 const [,,row,col,win]=o.id.split(':');
 assert.deepEqual(occurrence(+row,+col,+win),o);
 assert.equal(o.expiresAt,(+win+1)*GAME.spawn.windowMs);
 const [r,c]=cellOf(o.location.lat,o.location.lng);
 assert.deepEqual([r,c],[+row,+col],'spot stays inside its own cell');
});
