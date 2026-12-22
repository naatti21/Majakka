// Majakka 1.1: skies, Gloom rifts, journeys, daily orders, encounter modes and saved records.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {initial,reduce,validate,logOf} from '../world/player.mjs';
import {occurrencesIn} from '../world/game/ecology.mjs';
import {skyAt,SKIES,SKY_MS} from '../world/game/sky.mjs';
import {lightAt,paintFor,PALETTES} from '../world/game/blue-hour.mjs';
import {rift,riftsIn,parseRift,openDuel,forecast,playTurn,replay,RIFT_TIERS,INTENTS,TURNS,BURST_AT} from '../world/game/rifts.mjs';
import {routesFor,readiness,rewardFor,ROUTES,DAY_MS} from '../world/game/journeys.mjs';
import {ordersFor} from '../world/game/orders.mjs';
import {ordersView,statsOf,duelPerks} from '../world/game/progress.mjs';
import {SPECIES,SPECIES_IDS,ELEMENTS,affinity} from '../world/game/species.mjs';
import {MODES,windows,callFor,glimmer} from '../world/game/encounter.mjs';
import {GAME,MISSIONS,CHAPTERS,TALENTS} from '../world/game/config.mjs';

const now=Date.UTC(2026,11,12,18,0,0),view=[23.73,61.49,23.79,61.51];
// A player with a few Kaiku, caught through the real rules.
function keeper(count=4,at=now){
 let s=initial();
 for(const o of occurrencesIn(view,at).slice(0,count)){s=reduce(s,{kind:'StartEncounter',id:o.id,near:true},at);s=reduce(s,{kind:'FinishEncounter',id:o.id,hits:3},at);}
 return s;
}
const strong=(s,xp=60000)=>{s=structuredClone(s);for(const k of s.game.kaiku)k.xp=xp;return s;};
// Plays the duel the way the screen offers it: always the best forecast.
function solve(o,s,ids){
 const team=ids.map(id=>s.game.kaiku.find(k=>k.id===id)).map(k=>({element:SPECIES[k.species].element,stats:statsOf(k)})),moves=[];
 let d=openDuel(o,team,duelPerks(s.game));
 while(!d.result){let best=null;for(let i=0;i<team.length;i++)for(const m of ['flare','pierce','veil','burst']){const f=forecast(d,i,m);if(f?.ready){const v=f.hit-2*f.hurt-f.heal;if(!best||v>best.v)best={v,i,m};}}moves.push([best.i,best.m]);d=playTurn(d,best.i,best.m);}
 return {moves,result:d.result};
}

test('the sky is shared for two hours, varies, and aurora needs a dark sky',()=>{
 const seen=new Set();
 for(let i=0;i<400;i++){const t=now+i*SKY_MS,k=skyAt(61.5,23.76,t);seen.add(k.id);
  assert.equal(skyAt(61.6,23.9,t+SKY_MS/2).id,k.id);assert(k.endsAt>t&&k.endsAt-t<=SKY_MS);
  if(k.id==='aurora')assert(['night'].includes(lightAt(Math.floor(t/SKY_MS)*SKY_MS+SKY_MS/2,22)));}
 assert.deepEqual([...seen].sort(),Object.keys(SKIES).sort());
 for(let i=0;i<200;i++)assert.notEqual(skyAt(5,23,Date.UTC(2026,6,1)+i*SKY_MS).id,'snow','no snow at the equator');
});

test('every species can be met, and the legendary only under an aurora',()=>{
 const seen=new Map();
 for(let i=0;i<800;i++)for(const o of occurrencesIn(view,now+i*GAME.spawn.windowMs*3)){seen.set(o.species,(seen.get(o.species)??0)+1);if(o.species==='AURORHIND')assert.equal(o.sky,'aurora');}
 assert.deepEqual([...seen.keys()].sort(),[...SPECIES_IDS].sort());
 assert(seen.get('AURORHIND')<seen.get('FLINTAIL')/20);
 for(const sp of Object.values(SPECIES))assert(sp.rounds.length===GAME.encounter.rounds&&sp.rounds.every(m=>MODES[m]));
 assert.equal(new Set(Object.values(SPECIES).map(s=>s.rounds.join())).size>=6,true,'encounters differ between species');
});

test('basemap light follows the night rule and never touches game layers',()=>{
 assert.deepEqual([3,7,12,19,22].map(h=>lightAt(Date.UTC(2026,5,1,h),0)),['night','dawn','day','dusk','night']);
 for(const light of Object.keys(PALETTES)){
  for(const id of ['links','fields','signals','candidates'])assert.deepEqual(paintFor({id,type:'line',source:id},light),{});
  assert.equal(paintFor({id:'water',type:'fill','source-layer':'water'},light)['fill-color'],PALETTES[light].water);
 }
});

test('encounter rounds are seeded: same seed, same challenge',()=>{
 for(const seed of [1,99,123456]){
  assert.deepEqual(windows(seed,3),windows(seed,3));
  for(let r=0;r<3;r++){const call=callFor(seed,r);assert.deepEqual(callFor(seed,r),call);assert(call.length>=3);
   for(const t of [0,1.3,7])for(const v of Object.values(glimmer(seed,r,t,14)))assert(Number.isFinite(v));}
 }
});

test('rifts are shared, stay on land, and a storm raises the tier',()=>{
 let found=0;
 for(let w=0;w<60;w++){const t=now+w*SKY_MS;for(const o of riftsIn(view,t)){found++;assert.deepEqual(parseRift(o.id),o);assert(o.tier>=1&&o.tier<=3&&ELEMENTS.includes(o.aspect));assert(o.expiresAt>t);if(o.storm)assert(o.tier>=2);}}
 assert(found>100);assert.equal(parseRift('gloom:other-world:1:1:1'),null);assert.deepEqual(riftsIn([-180,-80,180,80],now),[]);
});

test('duel: a forecast is exactly what happens, answers beat guesses, tired Kaiku hit less',()=>{
 const o={tier:1,aspect:'Verda',seed:7},team=[{element:'Aera',stats:{sense:20,grace:20,resonance:20}},{element:'Unda',stats:{sense:20,grace:20,resonance:20}}];
 let d=openDuel(o,team);assert.equal(d.intents.length,TURNS);
 for(let i=2;i<TURNS;i++)assert(!(d.intents[i]===d.intents[i-1]&&d.intents[i]===d.intents[i-2]));
 const right=INTENTS[d.intents[0]].counter;
 for(const m of ['flare','pierce','veil']){const f=forecast(d,0,m),n=playTurn(d,0,m);assert.equal(n.hp,Math.min(d.maxHp,d.hp-f.hit+f.heal));assert.equal(n.light,d.light-f.hurt);assert.equal(f.counter,m===right);if(m!==right)assert(f.hit<forecast(d,0,right).hit);}
 assert(affinity('Aera','Verda')>1&&affinity('Verda','Aera')<1);
 assert(forecast(d,0,right).hit>forecast(d,1,right).hit);
 const n=playTurn(d,0,right),c=INTENTS[n.intents[1]].counter;assert(forecast(n,0,c).hit<forecast({...n,last:null},0,c).hit);
 assert.throws(()=>playTurn(d,0,'burst'),/charged/);assert.equal(forecast({...d,burst:BURST_AT},0,'burst').ready,true);
 assert.throws(()=>playTurn(d,5,'veil'),/not possible/);
});

test('a rift win must be proven by its moves',()=>{
 const o=riftsIn(view,now)[0];assert(o);const s=strong(keeper()),ids=s.game.kaiku.slice(0,3).map(k=>k.id),{moves,result}=solve(o,s,ids);
 assert.equal(result,'won');
 for(const bad of [[],moves.slice(0,-1),[...moves,[0,'veil']],[[0,'burst']],[[9,'veil']],null])assert.throws(()=>reduce(s,{kind:'FinishRift',id:o.id,team:ids,moves:bad},now));
 assert.throws(()=>reduce(s,{kind:'FinishRift',id:o.id,team:[ids[0],ids[0]],moves},now),/one to three/);
 assert.throws(()=>reduce(s,{kind:'FinishRift',id:o.id,team:ids,moves},o.expiresAt),/closed/);
 const w=reduce(s,{kind:'FinishRift',id:o.id,team:ids,moves},now);
 assert(w.game.shards>=RIFT_TIERS[o.tier].shards);assert.equal(w.game.cleared,1);assert(w.game.missions.includes('rift'));assert(logOf(w).some(e=>e.rift));
 assert.throws(()=>reduce(w,{kind:'FinishRift',id:o.id,team:ids,moves},now),/already cleared/);
 const weak=keeper(1),id=[weak.game.kaiku[0].id],lost=[];let d=openDuel(o,[{element:SPECIES[weak.game.kaiku[0].species].element,stats:statsOf(weak.game.kaiku[0])}],duelPerks(weak.game));
 while(!d.result){const m=['flare','pierce','veil'].find(x=>!forecast(d,0,x).counter);lost.push([0,m]);d=playTurn(d,0,m);}
 const l=reduce(weak,{kind:'FinishRift',id:o.id,team:id,moves:lost},now);assert.equal(l.game.rifts[o.id].won,false);assert.equal(l.game.kaiku.length,1,'losing costs nothing');
 assert.equal(replay(o,[],{},[]).result,null);
});

test('journeys: three daily routes, busy Kaiku stay busy, rewards on return',()=>{
 const routes=routesFor(now);assert.deepEqual(routes.map(r=>r.ms),[1800000,10800000,28800000]);assert.deepEqual(routesFor(now+1000),routes);
 assert(new Set(Array.from({length:30},(_,i)=>routesFor(now+i*DAY_MS)[0].id)).size>1);
 let s=keeper(5);const [comp,a,b,c]=s.game.kaiku.map(k=>k.id),go=(st,route,kaiku)=>reduce(st,{kind:'Depart',route,kaiku},now);
 assert.equal(s.game.companion,comp);assert.throws(()=>go(s,routes[0].id,[comp]),/free/);
 assert.throws(()=>go(s,ROUTES.find(r=>!routes.includes(r)).id,[a]),/not open/);
 s=go(s,routes[0].id,[a,b]);const j=s.game.journeys[0];
 assert.throws(()=>go(s,routes[1].id,[a]),/free/);assert.throws(()=>go(s,routes[0].id,[c]),/already/);
 for(const kind of ['Companion','Release'])assert.throws(()=>reduce(s,{kind,id:a},now),/journey/);
 assert.throws(()=>reduce(s,{kind:'Return',id:j.id},now+routes[0].ms-1),/still/);
 const home=reduce(s,{kind:'Return',id:j.id},now+routes[0].ms);
 assert(home.game.shards>s.game.shards&&home.game.journeys.length===0&&home.game.missions.includes('journey'));
 const r=routes[1],k=(e,v)=>({species:SPECIES_IDS.find(i=>SPECIES[i].element===e),stats:{sense:v,grace:v,resonance:v}});
 assert.equal(readiness(r,[k(r.element,1)]),.5);assert.equal(readiness(r,[k(r.element,500)]),1.5);assert(rewardFor(r,1.5).shards>rewardFor(r,.5).shards);
});

test('an order pays once and starts again the next day',()=>{
 const day=Array.from({length:60},(_,i)=>now+i*DAY_MS).find(t=>ordersFor(t).some(x=>x.id==='bond2'));
 assert.deepEqual(ordersFor(day).map(o=>o.group),['kaiku','gloom','keeper']);
 let s=keeper(1,day);const view1=ordersView(s.game,day).find(o=>o.id==='bond2');assert.equal(view1.count,1);assert.equal(view1.done,false);
 s=keeper(3,day);assert.equal(ordersView(s.game,day).find(o=>o.id==='bond2').done,true);
 assert.equal(s.game.daily.done.filter(x=>x==='bond2').length,1);assert(s.game.shards>=1);
 assert(ordersView(s.game,day+DAY_MS).every(o=>o.count===0&&!o.done));
});

test('raising a beacon costs shards and stops at the top',()=>{
 let s=initial();const node={id:'osm:node/1',name:'Hill',type:'Observer',mode:'field',grade:'great',location:{lat:61.5,lng:23.76}};
 s=reduce(s,{kind:'Awaken',node},now);assert.throws(()=>reduce(s,{kind:'Raise',node:node.id},now),/shards/);
 s.game.shards=GAME.raiseShards[2]+GAME.raiseShards[3];
 s=reduce(s,{kind:'Raise',node:node.id},now);s=reduce(s,{kind:'Raise',node:node.id},now);
 assert.equal(s.game.shards>=0,true);assert.equal(s.game.nodes[node.id].level,GAME.beaconMax);assert.throws(()=>reduce(s,{kind:'Raise',node:node.id},now),/full height/);
});

test('schema 2 records keep everything they had',()=>{
 let s=keeper(3);const old=structuredClone(s);old.schema=2;
 for(const key of ['shards','dex','styles','rifts','journeys','daily','tended','tends','cleared'])delete old.game[key];
 old.game.talents={tracking:1,bonding:0,weaving:0,veilcraft:0};for(const n of Object.values(old.game.nodes))delete n.level;
 const before=structuredClone(old),m=validate(old);
 assert.deepEqual(old,before,'the stored record itself is not changed');
 assert.equal(m.schema,3);assert.deepEqual(m.wallet,old.wallet);assert.deepEqual(m.game.kaiku,old.game.kaiku);assert.equal(m.game.xp,old.game.xp);assert.equal(m.game.talents.tracking,1);
 assert(TALENTS.every(t=>Number.isInteger(m.game.talents[t.id])));assert.equal(m.game.shards,0);
 assert.doesNotThrow(()=>validate(structuredClone(m)));
 for(const bad of [{shards:-1},{tends:'x'},{journeys:[{id:'j',route:'nope',start:1,kaiku:['a']}]}])assert.throws(()=>validate({...m,game:{...m.game,...bad}}),undefined,JSON.stringify(bad));
 assert.throws(()=>validate({...m,schema:4}),/preserved/);
});

test('missions belong to a chapter and have unique ids',()=>{
 assert.equal(new Set(MISSIONS.map(m=>m.id)).size,MISSIONS.length);assert(MISSIONS.length>=18&&CHAPTERS.length>=4);
});

const three=new URL('../world/node_modules/three/build/three.module.js',import.meta.url);
test('all nine Kaiku rigs stay within the draw budget and animate in place',{skip:!existsSync(three)&&'world/node_modules not installed'},async()=>{
 // One species paints a small texture on a canvas; its pixels do not matter here.
 globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true})})};
 const THREE=await import(three.href),{buildCreature,CREATURE_IDS}=await import('../world/game/creatures.mjs');
 assert.deepEqual([...CREATURE_IDS].sort(),[...SPECIES_IDS].sort());
 for(const id of CREATURE_IDS){
  const c=buildCreature(THREE,id),meshes=c.parts.flatMap(p=>p.meshes),m=new THREE.Matrix4();
  assert(c.parts.filter(p=>p.anim).length>=2&&meshes.length<=24,id+' '+meshes.length);
  const tris=meshes.reduce((s,x)=>s+(x.geometry.index?.count??x.geometry.attributes.position.count)/3,0);assert(tris<30000,id+' '+tris);
  for(const p of c.parts)if(p.anim)for(const t of [0,1.7,4.2]){p.anim(t,m,.3);assert(new THREE.Vector3().setFromMatrixPosition(m).length()<=(p.name==='hover'?.1:0),id+' '+p.name);assert(m.elements.every(Number.isFinite));}
 }
});
