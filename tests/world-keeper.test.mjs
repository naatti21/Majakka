// Majakka 1.2: guards, battles for beacons, talent trees, gear, districts and the next step.
import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,reduce,validate,logOf} from '../world/player.mjs';
import {TREES,TALENTS,TALENT,ABILITIES,ROW_POINTS,talentLock,treePoints,spentPoints} from '../world/game/talents.mjs';
import {SLOTS,STATS,RARITIES,BAG,TEMPER_MAX,rollItem,statsOfItem,scoreOf,temperCost,salvage,validItem} from '../world/game/gear.mjs';
import {GUARDS,guardOf,danger} from '../world/game/guards.mjs';
import {openDuel,forecast,playTurn,abilityValue,duelist,TIMING,INTENTS} from '../world/game/rifts.mjs';
import {STARTERS,duelPerks,statsOf,teamOf,level,talentPoints,effectsOf,kaikuLevel} from '../world/game/progress.mjs';
import {GAME,xpForLevel} from '../world/game/config.mjs';
import {nextStep,betterGear,canSpend} from '../world/game/quest.mjs';
import {ELEMENTS,SPECIES} from '../world/game/species.mjs';
import {icon,TALENT_ICON} from '../world/game/icons.mjs';

const now=Date.UTC(2026,11,24,18),place=(i,grade='place')=>({id:'osm:node/'+i,name:'Beacon '+i,type:'Commons',mode:'field',grade,location:{lat:61.4981+i*.0001,lng:23.7601}});
const start=(species='FLINTAIL')=>reduce(initial(),{kind:'Starter',species},now);
const nodeWhere=(ok,grade)=>{for(let i=1;i<5000;i++){const n=place(i,grade);n.location={lat:61.4981,lng:23.7601+(i%9)*.0002};if(ok(guardOf(n)))return n;}throw Error('no such guard');};
const easy=()=>nodeWhere(g=>g.level===1);
const rich=(s,{shards=0,xp=0}={})=>{s=structuredClone(s);s.game.shards=shards;s.game.xp=xp;return s;};
function fight(s,node,{timing=1,lose=false}={}){
 const ids=s.game.kaiku.slice(0,3).map(k=>k.id),moves=[];let d=openDuel(guardOf(node),teamOf(s.game,ids).map(k=>duelist(k,statsOf(k))),duelPerks(s.game));
 while(!d.result){let best=null;for(let i=0;i<ids.length;i++)for(const m of ['flare','pierce','veil','burst']){const f=forecast(d,i,m);if(!f?.ready)continue;const v=(f.hit-2*f.hurt-f.heal)*(lose?-1:1);if(!best||v>best.v)best={v,i,m};}
  moves.push([best.i,best.m,timing]);d=playTurn(d,best.i,best.m,timing);}
 return {team:ids,moves,result:d.result};
}
const free=(s,node,o)=>{const {team,moves}=fight(s,node,o);return reduce(s,{kind:'Free',node,team,moves},now);};

test('talent trees: three full trees, every arrow points up its own tree',()=>{
 assert.equal(TREES.length,3);
 for(const tree of TREES){
  const mine=TALENTS.filter(t=>t.tree===tree.id),spots=mine.map(t=>t.col+':'+t.row);
  assert.equal(new Set(spots).size,mine.length,'no two talents share a place');
  assert.equal(mine.filter(t=>t.keystone).length,1);assert.equal(mine.filter(t=>t.ability).length,1);
  for(const t of mine){
   assert(t.max>=1&&t.text&&TALENT_ICON[t.id],t.id);assert.match(icon(TALENT_ICON[t.id]),/^<svg/);
   if(t.needs){const up=TALENT[t.needs];assert.equal(up.tree,t.tree);assert(up.row<t.row);assert.equal(up.col,t.col);}
   if(t.ability)assert(ABILITIES[t.ability]);
   // The row above always has enough ranks to open the next one.
   assert(mine.filter(x=>x.row<t.row).reduce((n,x)=>n+x.max,0)>=t.row*ROW_POINTS);
  }
 }
 for(const id of ['tracking','bonding','weaving','veilcraft'])assert(TALENT[id],'saved ranks of 1.1 still mean something');
});

test('a talent opens by points in its tree and by the talent above it',()=>{
 let s=rich(start(),{xp:xpForLevel(12)});const learn=id=>{s=reduce(s,{kind:'Talent',id},now);};
 assert.equal(talentPoints(s.game),11);
 assert.throws(()=>learn('sunlance'),/2 more points in Flame/);
 learn('gloomcraft');learn('gloomcraft');
 assert.throws(()=>learn('riposte'),/Gloomcraft at full rank/);assert.throws(()=>learn('mend'),/Hearth/);
 learn('sunlance');learn('gloomcraft');learn('riposte');assert.throws(()=>learn('gloomcraft'),/maximum/);
 assert.deepEqual(duelPerks(s.game).abilities,['sunlance']);assert(duelPerks(s.game).damage>1.24);
 assert.equal(treePoints(s.game.talents,'flame'),spentPoints(s.game.talents));
 s=reduce(s,{kind:'Respec'},now);assert.equal(talentPoints(s.game),11);assert.deepEqual(duelPerks(s.game).abilities,[]);
 assert.throws(()=>reduce(start(),{kind:'Talent',id:'gloomcraft'},now));
 assert.throws(()=>learn('nope'));
});

test('every talent can be reached with points alone',()=>{
 let ranks=Object.fromEntries(TALENTS.map(t=>[t.id,0]));
 for(let moved=true;moved;){moved=false;for(const t of TALENTS)if(!talentLock(ranks,t.id)){ranks={...ranks,[t.id]:ranks[t.id]+1};moved=true;}}
 for(const t of TALENTS)assert.equal(ranks[t.id],t.max,t.id);
});

test('gear is rolled the same from the same seed and always reads well',()=>{
 const seen=[0,0,0,0,0],slots=new Set();
 for(let i=0;i<4000;i++){const x=rollItem(i*7919,1+i%20);assert.deepEqual(rollItem(i*7919,1+i%20),x);seen[x.rarity]++;slots.add(x.slot);assert(validItem({...x,id:'gear-1'}));
  for(const [k,v] of Object.entries(statsOfItem(x)))assert(!/undefined|NaN/.test(STATS[k].text(v)));}
 assert.equal(slots.size,Object.keys(SLOTS).length);for(let i=1;i<5;i++)assert(seen[i]<seen[i-1]&&seen[i]>0,seen.join());
 assert.equal(rollItem(5,3,{least:3}).rarity>=3,true);
 const a={...rollItem(1,5,{least:2}),temper:0},b={...a,temper:2};assert(scoreOf(b)>scoreOf(a)&&temperCost(b)>temperCost(a)&&salvage(b)>salvage(a));
 for(const bad of [{...a,id:'x',slot:'hat'},{...a,id:'x',rarity:9},{...a,id:'x',temper:TEMPER_MAX+1},{...a,id:'x',stats:{gold:3}},{...a}])assert.equal(validItem(bad),false);
});

test('guards are shared, fair near home and stronger at great beacons',()=>{
 const all=Array.from({length:3000},(_,i)=>guardOf(place(i,i%4?'place':'great')));
 for(const [i,g] of all.entries()){assert.deepEqual(guardOf(place(i,i%4?'place':'great')),g);assert(GUARDS[g.kind]&&ELEMENTS.includes(g.aspect)&&g.hp>0&&g.hit>0);assert.equal(g.boss,i%4===0);if(g.boss)assert(g.level>=5);}
 assert.equal(new Set(all.map(g=>g.kind)).size,5);assert(all.filter(g=>g.level<=2).length>400,'a new Keeper finds work close by');
 assert.equal(guardOf({...place(1),grade:'wayside'}),null);
 const by=l=>all.find(g=>!g.boss&&g.level===l&&g.kind==='murk');assert(by(5).hp>by(2).hp&&by(5).hit>by(2).hit&&by(5).xp>by(2).xp);
 assert.deepEqual([1,2,3,5,6,9].map(l=>danger({level:l},1)),['fair','fair','hard','hard','deadly','deadly']);
});

test('the first Kaiku is chosen once',()=>{
 for(const id of STARTERS){const s=start(id);assert.equal(s.game.kaiku[0].species,id);assert.equal(s.game.companion,s.game.kaiku[0].id);assert(SPECIES[id]);}
 assert.throws(()=>start('AURORHIND'),/already chosen/);assert.throws(()=>reduce(start(),{kind:'Starter',species:'FLINTAIL'},now),/already chosen/);
});

test('winning the battle lights the beacon, pays and trains; losing costs nothing',()=>{
 const s=start(),n=easy(),before=s.wallet.balance,w=free(s,n);
 assert(w.game.nodes[n.id]);assert.equal(w.wallet.balance,before,'no Lumen spent');assert.equal(w.game.freed,1);
 assert(w.game.xp>=guardOf(n).xp);assert.equal(w.game.gear.length,1);assert(kaikuLevel(w.game.kaiku[0])>=1&&w.game.kaiku[0].xp>0);assert(logOf(w).some(e=>e.item));
 assert.throws(()=>free(w,n),/already lit/);
 const {team,moves}=fight(s,n);
 for(const bad of [[],moves.slice(0,-1),[...moves,[0,'veil',1]],[[0,'burst',1]],[[0,'veil',7]],[['keeper','sunlance']],null])assert.throws(()=>reduce(s,{kind:'Free',node:n,team,moves:bad},now));
 assert.throws(()=>reduce(s,{kind:'Free',node:n,team:['someone'],moves},now),/one to three/);
 assert.throws(()=>reduce(s,{kind:'Free',node:{...n,grade:'wayside'},team,moves},now),/on the spot/);
 const hard=nodeWhere(g=>g.level>=8,'great'),f=fight(s,hard,{lose:true});assert.equal(f.result,'lost');
 const l=reduce(s,{kind:'Free',node:hard,team:f.team,moves:f.moves},now);assert.equal(l.game.nodes[hard.id],undefined);assert.equal(l.game.kaiku.length,1);assert.equal(l.game.gear.length,0);
 assert.throws(()=>JSON.parse(JSON.stringify(w)).game.nodes[n.id].accuracy.x);assert.doesNotThrow(()=>validate(structuredClone(w)));
});

test('timing changes only the blow, and abilities work once without a turn',()=>{
 const team=[{element:'Aera',stats:{sense:20,grace:20,resonance:20}},{element:'Unda',stats:{sense:20,grace:20,resonance:20}}],foe={hp:900,hit:20,aspect:'Lumo',seed:4};
 const d=openDuel(foe,team,{abilities:['sunlance','mend','hush']}),m=INTENTS[d.intents[0]].counter,f=forecast(d,0,m);
 assert.deepEqual([0,1,2].map(t=>d.hp-playTurn(d,0,m,t).hp),TIMING.map(x=>Math.round(f.hit*x)));
 assert.throws(()=>playTurn(d,0,m,3),/timing/);
 const s=playTurn(d,'keeper','sunlance');assert.equal(s.turn,d.turn);assert.equal(d.hp-s.hp,abilityValue(d,'sunlance'));assert.throws(()=>playTurn(s,'keeper','sunlance'),/spent/);
 const hurt={...d,light:5};assert.equal(playTurn(hurt,'keeper','mend').light,5+abilityValue(d,'mend'));
 const h=playTurn(d,'keeper','hush'),wrong=['flare','pierce','veil'].find(x=>x!==m);assert(forecast(d,0,wrong).hurt+forecast(d,0,wrong).heal>=0);assert.equal(forecast(h,0,wrong).hurt,0);
 assert.throws(()=>playTurn(openDuel(foe,team),'keeper','mend'),/not learned/);
 const boss=openDuel({...foe,boss:true},team),lash={...boss,intents:boss.intents.map(()=>'lash')};
 assert(forecast({...lash,hp:300},0,'flare').hurt>forecast(lash,0,'flare').hurt,'a boss rages below half');
 const last=openDuel(foe,team,{secondwind:1}),dying=playTurn({...last,light:1,intents:last.intents.map(()=>'lash')},0,'flare');assert.equal(dying.light,1);assert.equal(dying.result,null);
});

test('gear is worn, tempered with shards and broken down',()=>{
 let s=rich(free(start(),easy()),{shards:40});const i=s.game.gear[0],plain=effectsOf(s.game);
 assert.equal(betterGear(s.game).id,i.id);
 s=reduce(s,{kind:'Wear',id:i.id},now);assert.equal(s.game.worn[i.slot],i.id);assert.notDeepEqual(effectsOf(s.game),plain);assert.equal(betterGear(s.game),null);
 assert.throws(()=>reduce(s,{kind:'Salvage',id:i.id},now),/Take it off/);
 const cost=temperCost(i),had=s.game.shards;s=reduce(s,{kind:'Temper',id:i.id},now);assert.equal(s.game.shards,had-cost);assert.equal(s.game.gear[0].temper,1);
 for(let k=1;k<TEMPER_MAX;k++)s=reduce(s,{kind:'Temper',id:i.id},now);assert.throws(()=>reduce(s,{kind:'Temper',id:i.id},now),/further/);
 assert.throws(()=>reduce(rich(free(start(),easy())),{kind:'Temper',id:i.id},now),/shards/);
 s=reduce(s,{kind:'Wear',id:i.id},now);assert.deepEqual(s.game.worn,{});s=reduce(s,{kind:'Salvage',id:i.id},now);assert.equal(s.game.gear.length,0);
 for(const kind of ['Wear','Temper','Salvage'])assert.throws(()=>reduce(s,{kind,id:'gear-99'},now),/not in your bag/);
});

test('a full bag never blocks a drop and never eats what is worn',()=>{
 let s=free(start(),easy());const worn=s.game.gear[0];s=reduce(s,{kind:'Wear',id:worn.id},now);s=structuredClone(s);
 while(s.game.gear.length<BAG)s.game.gear.push({id:'gear-t'+s.game.gear.length,...rollItem(s.game.gear.length,9)});
 const n=nodeWhere(g=>g.level===1&&!s.game.nodes[g.id.slice(6)]),w=free(s,n);
 assert.equal(w.game.gear.length,BAG);assert(w.game.gear.some(i=>i.id===worn.id));assert(w.game.shards>s.game.shards);
});

test('a district pays at three, six and nine beacons',()=>{
 let s=start();const steps=[];
 for(let i=1;i<=GAME.districtSteps.at(-1);i++){
  s=structuredClone(s);s.wallet.balance=8;const had=s.game.gear.length;
  s=reduce(s,{kind:'Awaken',node:{...place(i),location:{lat:61.4981,lng:23.7601+i*.0002}}},now);
  const d=logOf(s).filter(e=>e.district).map(e=>e.district);if(d.length){steps.push([i,...d]);assert(s.game.gear.length>had);}
 }
 assert.deepEqual(steps,GAME.districtSteps.map((n,i)=>[n,i+1]));
 s=structuredClone(s);s.wallet.balance=8;s=reduce(s,{kind:'Awaken',node:{...place(99),location:{lat:61.4981,lng:23.7625}}},now);assert(!logOf(s).some(e=>e.district),'each reward once');
});

test('the next step always tells one thing to do',()=>{
 const view={now,beacons:[],signals:[],lumen:8};
 assert.equal(nextStep(initial().game,view).kind,'starter');
 const s=start(),near=easy(),far=nodeWhere(g=>g.level>=9,'great'),b=n=>({id:n.id,name:n.name,guard:guardOf(n),location:n.location,away:0});
 const first=nextStep(s.game,{...view,beacons:[b(far),b(near)]});assert.equal(first.kind,'free');assert.equal(first.target.id,near.id,'the fair fight comes first');
 const w=free(s,near);assert.equal(nextStep(w.game,view).kind,'gear');
 const worn=reduce(w,{kind:'Wear',id:w.game.gear[0].id},now),spend=rich(worn,{xp:xpForLevel(3)});assert(canSpend(spend.game));assert.equal(nextStep(spend.game,view).kind,'talent');
 const done=rich(worn);assert.equal(nextStep(done.game,{...view,signals:[{id:'k',name:'Rilltide',near:true}]}).kind,'kaiku');
 assert.equal(nextStep(done.game,{...view,beacons:[b(far)]}).kind,'stronger');assert.equal(nextStep(done.game,view).kind,'move');
 for(const st of [nextStep(done.game,view),first])assert(st.title&&st.text&&st.icon&&typeof st.go==='string');
});

test('a 1.1 save opens in 1.2 with everything it had',()=>{
 const s=free(start(),easy()),old=structuredClone(s);
 for(const k of ['gear','worn','freed','districts'])delete old.game[k];
 for(const t of TALENTS)if(!['tracking','bonding','weaving','veilcraft'].includes(t.id))delete old.game.talents[t.id];
 const kept=structuredClone(old),m=validate(old);assert.deepEqual(old,kept);
 assert.equal(m.schema,3);assert.deepEqual(m.game.kaiku,old.game.kaiku);assert.deepEqual(m.game.nodes,old.game.nodes);assert.equal(level(m.game),level(old.game));assert.deepEqual(m.game.gear,[]);
 assert.throws(()=>validate({...m,game:{...m.game,gear:[{id:'x'}]}}));assert.throws(()=>validate({...m,game:{...m.game,worn:{lantern:'gear-5'}}}));
});
