// The one thing to do next. The map always shows a single clear step, its reward and a button
// that takes the player straight there. Pure: the screen passes in what is in view.
import {GAME} from './config.mjs';
import {level,talentPoints,charges,linkCheck,freeForJourney,litIn,squareOf,duelPerks} from './progress.mjs';
import {ROUTES,JOURNEY_SLOTS} from './journeys.mjs';
import {TALENTS,talentLock} from './talents.mjs';
import {SLOTS,scoreOf} from './gear.mjs';

// The best spare piece that beats what is worn in its slot.
export function betterGear(g){
 const worn=slot=>g.gear.find(i=>i.id===g.worn[slot]);
 return g.gear.filter(i=>g.worn[i.slot]!==i.id&&(!worn(i.slot)||scoreOf(i)>scoreOf(worn(i.slot))))
  .sort((a,b)=>Number(Boolean(worn(a.slot)))-Number(Boolean(worn(b.slot)))||scoreOf(b)-scoreOf(a))[0]??null;
}
export const canSpend=g=>talentPoints(g)>0&&TALENTS.some(t=>!talentLock(g.talents,t.id));
// Guard levels a Keeper can expect to beat: own level, a little help from the team size.
export const reachLevel=g=>level(g)+(g.kaiku.length>2?1:g.kaiku.length>1?0:-1);

// view: {now, beacons:[{id,name,guard,location,here}], signals:[{id,name,location,near}], lumen}
// beacons and signals are the open ones in view, closest to the middle of the map first.
export function nextStep(g,view){
 const {now}=view,lit=Object.keys(g.nodes).length,step=(kind,icon,title,text,go,target=null)=>({kind,icon,title,text,go,target});
 if(!g.kaiku.length)return step('starter','kaiku','Choose your first Kaiku','It will fight the Gloom beside you.','Choose');
 const gear=betterGear(g);
 if(gear)return step('gear','gear',`Put on the ${gear.name.toLowerCase()}`,`A better ${SLOTS[gear.slot].name.toLowerCase()} is waiting in your bag.`,'Look');
 if(canSpend(g)){const n=talentPoints(g);return step('talent','talent',n>1?`Spend ${n} talent points`:'Spend a talent point','Grow a tree: Flame, Hearth or Horizon.','Learn');}
 if(g.journeys.some(j=>now>=j.start+ROUTES.find(r=>r.id===j.route).ms))return step('journey','kaiku','Welcome your travellers home','A journey is over and its shards are waiting.','Open');
 const onSpot=view.beacons.find(b=>b.here);
 if(onSpot)return step('free','beacon',`Light ${onSpot.name}`,'You are standing right by it: lighting it is free.','Go',onSpot);
 const reach=reachLevel(g),fair=view.beacons.filter(b=>b.guard).sort((a,b)=>score(a,reach)-score(b,reach));
 const beacon=fair[0]&&(fair[0].guard.level<=reach+1||!lit)?fair[0]:null;
 const ears=charges(g,now).count,signal=view.signals.find(s=>s.near)??(ears?view.signals[0]:null);
 // A team first: one Kaiku for each of the first beacons, up to a full trio and a few spares.
 const wanting=g.kaiku.length<Math.min(6,1+lit)||!beacon;
 if(signal&&wanting)return step('kaiku','kaiku',`Meet the ${signal.name}`,g.kaiku.length<3?'Three Kaiku make a full team.':'A new friend for your team or a journey.','Go',signal);
 const pair=linkable(g);
 if(pair&&view.lumen>=GAME.linkCost&&Object.keys(g.links).length<lit-1&&lit>1&&!(beacon&&Object.keys(g.links).length>=lit*.6))return step('link','link',`Join ${pair[0].name} to ${pair[1].name}`,`A thread of light costs ${GAME.linkCost} Lumen. Three make a field.`,'Go',{...pair[0],with:pair[1].id});
 if(beacon){
  const n=litIn(g,squareOf(beacon.location)),goal=GAME.districtSteps.find(x=>x>n);
  return step('free','beacon',`Win back ${beacon.name}`,`${beacon.guard.name} · level ${beacon.guard.level}`+(goal?` · district ${n}/${goal}`:''),'Go',beacon);
 }
 if(freeForJourney(g).length&&g.journeys.length<JOURNEY_SLOTS)return step('journey','kaiku','Send a Kaiku travelling','They bring back shards while you rest.','Open');
 if(fair[0])return step('stronger','gear',`${fair[0].name} is still too strong`,'Meet Kaiku, clear rifts and temper your gear with shards.','Look');
 return step('move','map','Look further','Every beacon here is lit. Move the map to a darker place.','');
}
const score=(b,reach)=>(b.guard.level>reach+1?100+b.guard.level:Math.abs(reach-b.guard.level)*.6)+(b.away??0)*1.2;
function linkable(g){
 const ids=Object.keys(g.nodes),links=Object.values(g.links),deg=id=>links.filter(l=>l.a===id||l.b===id).length;
 let best=null;
 for(let i=0;i<ids.length&&i<40;i++)for(let j=i+1;j<ids.length&&j<40;j++){
  if(linkCheck(g,ids[i],ids[j]))continue;
  const A=g.nodes[ids[i]].location,B=g.nodes[ids[j]].location,d=Math.hypot((A.lng-B.lng)*.48,A.lat-B.lat)-(deg(ids[i])&&deg(ids[j])?.004:0);
  if(!best||d<best[0])best=[d,{id:ids[i],...g.nodes[ids[i]]},{id:ids[j],...g.nodes[ids[j]]}];
 }
 return best&&[best[1],best[2]];
}
export const strength=g=>Math.round(level(g)*10+duelPerks(g).damage*20-20+duelPerks(g).light+g.gear.filter(i=>g.worn[i.slot]===i.id).reduce((s,i)=>s+scoreOf(i),0));
