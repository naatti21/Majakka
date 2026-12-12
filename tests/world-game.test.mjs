import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initial,reduce,validate,logOf} from '../world/player.mjs';
import {occurrence,occurrencesIn,windowOf,solarHour,cellOf} from '../world/game/ecology.mjs';
import {level,talentPoints,charges,linkRange,linkCheck,kaikuLevel,resonanceArc} from '../world/game/progress.mjs';
import {GAME,xpForLevel,levelOf} from '../world/game/config.mjs';
import {SPECIES,stats} from '../world/game/species.mjs';

const now=Date.UTC(2026,11,12,10,0,0);
const landmarks=JSON.parse(await readFile(new URL('../world/game/landmarks.json',import.meta.url))).records;
const tampere=landmarks.filter(n=>n.region==='tampere');
const node=id=>landmarks.find(n=>n.name===id);
const view=[23.73,61.49,23.79,61.51];
function firstSignal(t=now){const o=occurrencesIn(view,t)[0];assert(o,'expected a Kaiku signal in central Tampere');return o;}

test('shared ecology is deterministic per cell and window, independent of the viewer',()=>{
 const a=occurrencesIn(view,now),b=occurrencesIn([23.74,61.495,23.78,61.505],now);
 assert(a.length>20&&a.length<400);
 for(const o of b)assert.deepEqual(a.find(x=>x.id===o.id),o);
 assert.deepEqual(occurrencesIn(view,now+1000),a);
 const later=occurrencesIn(view,now+GAME.spawn.windowMs);
 assert.notDeepEqual(later.map(o=>o.id),a.map(o=>o.id));
 for(const o of a){
  const [r,c]=cellOf(o.location.lat,o.location.lng);
  assert.deepEqual(occurrence(r,c,windowOf(now)),o);
  assert(SPECIES[o.species]&&o.quality>=0&&o.quality<16&&o.level>=1&&o.level<=5);
 }
 assert.deepEqual(occurrencesIn([-180,-85,180,85],now),[],'huge viewports never enumerate the world');
 assert.equal(Math.round(solarHour(Date.UTC(2026,0,1,12),90)),18);
});

test('species identity and stats are stable and include the approved Flintail line',()=>{
 assert.equal(SPECIES.FLINTAIL.subtype,'Trailborn');assert.equal(SPECIES.FLINTAIL.element,'Aera');
 assert.deepEqual(stats('FLINTAIL',0),{sense:12,grace:14,resonance:10});
 assert(stats('FLINTAIL',5,5,2).grace>stats('FLINTAIL',5,5,1).grace);
});

test('schema 1 pilot records migrate without losing wallet or field notes',()=>{
 const old={schema:1,wallet:{balance:11,earned:[],lastChannelAtMs:null},studies:['x'],visits:[],lastMove:0};
 const s=validate(old);assert.equal(s.schema,2);assert.equal(s.wallet.balance,11);assert.deepEqual(s.studies,['x']);
 assert.equal(s.game.xp,0);
});

test('first session: awaken, bond a Kaiku, link, close a field, level up and pick a talent',()=>{
 let s=initial();
 const [a,b,c]=['Museokeskus Vapriikki','Tampereen tuomiokirkko','Muumimuseo'].map(node);
 for(const n of [a,b,c]){s=reduce(s,{kind:'Awaken',node:n},now);}
 assert.equal(s.wallet.balance,2);assert(s.game.missions.includes('awaken'));
 assert.throws(()=>reduce(s,{kind:'Awaken',node:a},now),/Already/);
 const o=firstSignal();
 s=reduce(s,{kind:'StartEncounter',id:o.id,near:false},now);
 assert.equal(charges(s.game,now).count,GAME.remoteCharges-1);
 assert.throws(()=>reduce(s,{kind:'StartEncounter',id:o.id},now),/already/);
 s=reduce(s,{kind:'FinishEncounter',id:o.id,hits:3},now);
 assert.equal(s.game.kaiku.length,1);assert.equal(s.game.companion,s.game.kaiku[0].id);
 assert(logOf(s).some(e=>e.perfect));
 s=reduce(s,{kind:'Link',a:a.id,b:b.id},now);assert.equal(s.wallet.balance,0);
 assert.throws(()=>reduce(s,{kind:'Link',a:b.id,b:c.id},now),/Lumen/);
 s=reduce(s,{kind:'Channel'},now);assert.equal(s.wallet.balance,4);
 s=reduce(s,{kind:'Link',a:b.id,b:c.id},now);
 s=reduce(s,{kind:'Link',a:c.id,b:a.id},now);
 assert.equal(Object.keys(s.game.fields).length,1);assert(logOf(s).some(e=>e.field));
 assert(level(s.game)>=3,'a full first loop reaches level 3');
 assert(s.game.kaiku[0].xp>0,'companion grows with the player');
 assert(talentPoints(s.game)>=2);
 s=reduce(s,{kind:'Talent',id:'weaving'},now);assert.equal(linkRange(s.game),GAME.linkRangeKm+1);
 assert(s.game.missions.includes('talent'));
 s=reduce(s,{kind:'Respec'},now);assert.equal(linkRange(s.game),GAME.linkRangeKm);
 assert.doesNotThrow(()=>validate(structuredClone(s)));
});

test('failed resonance lets the signal flee; faded and forged signals are rejected',()=>{
 let s=initial();const o=firstSignal();
 s=reduce(s,{kind:'StartEncounter',id:o.id,near:true},now);
 assert.equal(charges(s.game,now).count,GAME.remoteCharges,'nearby encounters cost no charge');
 s=reduce(s,{kind:'FinishEncounter',id:o.id,hits:1},now);
 assert.equal(s.game.kaiku.length,0);assert.equal(s.game.encounters[o.id].state,'fled');
 assert.throws(()=>reduce(s,{kind:'StartEncounter',id:o.id,near:true},now));
 assert.throws(()=>reduce(initial(),{kind:'StartEncounter',id:o.id},o.expiresAt),/faded/);
 assert.throws(()=>reduce(initial(),{kind:'StartEncounter',id:'kaiku:x:1:1:1'},now));
});

test('remote listening charges run out and recharge',()=>{
 let s=initial();const list=occurrencesIn(view,now);
 for(const o of list.slice(0,GAME.remoteCharges))s=reduce(s,{kind:'StartEncounter',id:o.id},now);
 assert.throws(()=>reduce(s,{kind:'StartEncounter',id:list[GAME.remoteCharges].id},now),/charges/);
 assert.equal(charges(s.game,now+GAME.remoteRechargeMs).count,1);
});

test('links respect range and never cross; Nokia is too far from Tampere',()=>{
 let s=initial();s.wallet.balance=18;
 const nodes=['Museokeskus Vapriikki','Muumimuseo','Tampereen tuomiokirkko','Hatanpään kartano','Nokian kirkko'].map(node);
 for(const n of nodes)s=reduce(s,{kind:'Awaken',node:n},now);
 assert.match(linkCheck(s.game,nodes[0].id,nodes[4].id),/Too far/);
 s=reduce(s,{kind:'Link',a:nodes[0].id,b:nodes[1].id},now);
 assert.match(linkCheck(s.game,nodes[2].id,nodes[3].id),/cross/);
});

test('guardians add channel tribute; release, essence and evolution',()=>{
 let s=initial();const list=occurrencesIn(view,now);
 for(const o of list.slice(0,3)){s=reduce(s,{kind:'StartEncounter',id:o.id,near:true},now);s=reduce(s,{kind:'FinishEncounter',id:o.id,hits:2},now);}
 s=reduce(s,{kind:'Awaken',node:tampere[0]},now);
 const [first,second,third]=s.game.kaiku;
 assert.throws(()=>reduce(s,{kind:'Guardian',kaiku:first.id,node:tampere[0].id},now),/companion/);
 s=reduce(s,{kind:'Guardian',kaiku:second.id,node:tampere[0].id},now);
 s=reduce(s,{kind:'Channel'},now);assert.equal(s.wallet.balance,6-0+4+1);
 s=reduce(s,{kind:'Release',id:third.id},now);assert.equal(s.game.essence[third.species],GAME.essencePerRelease);
 s.game.essence[first.species]=GAME.evolveEssence;s.game.kaiku[0].xp=5000;
 assert(kaikuLevel(s.game.kaiku[0])>=GAME.evolveLevel);
 s=reduce(s,{kind:'Evolve',id:first.id},now);assert.equal(s.game.kaiku[0].form,2);
 assert(resonanceArc(s.game,'VEILMOTH')<resonanceArc(s.game,'MOSSWAKE'));
});

test('level curve',()=>{
 assert.equal(levelOf(0),1);assert.equal(levelOf(xpForLevel(2)),2);assert.equal(levelOf(xpForLevel(5)-1),4);
});
