// Majakka World Loop v1.2: pure, replay-safe player progression for the local pilot.
// Nodes, links and fields here are PERSONAL pilot state on this device. In the shared
// world a trusted server commits the same actions atomically (Gate 3).
import {spendLumen,grantEarnedLumen} from '../../game-rules/wallet.mjs';
import {distanceKm} from '../../game-rules/geo.mjs';
import {linkId} from '../../game-rules/identity.mjs';
import {fieldsClosedByLink} from '../../game-rules/field.mjs';
import {GAME,TALENTS,GIFTS,MISSIONS,levelOf,kaikuLevelOf} from './config.mjs';
import {occurrence,windowOf} from './ecology.mjs';
import {SPECIES,RARITY,stats} from './species.mjs';
import {SKIES} from './sky.mjs';
import {parseRift,replay,forecast,openDuel,playTurn,duelist,RIFT_TIERS,TEAM_SIZE} from './rifts.mjs';
import {ROUTES,routesFor,readiness,rewardFor,JOURNEY_TEAM,JOURNEY_SLOTS} from './journeys.mjs';
import {isBright} from './beacon-engine.mjs';
import {TALENT,talentLock,spentPoints} from './talents.mjs';
import {rollItem,statsOfItem,validItem,scoreOf,temperCost,salvage,SLOTS,BAG,TEMPER_MAX} from './gear.mjs';
import {guardOf} from './guards.mjs';
import {hash} from './random.mjs';
import {tileOf} from './beacon-engine.mjs';
import {ORDER_REWARD,ordersFor,todayOf} from './orders.mjs';

// Three calm, common companions of different elements.
export const STARTERS=Object.freeze(['FLINTAIL','MOSSWAKE','RILLTIDE']);
const TALENT_IDS=TALENTS.map(t=>t.id);
export function initialGame(){
 return {xp:0,talents:Object.fromEntries(TALENT_IDS.map(t=>[t,0])),kaiku:[],companion:null,guardians:{},
  essence:{},nodes:{},links:{},fields:{},encounters:{},charges:{count:GAME.remoteCharges,since:0},missions:[],serial:0,
  shards:0,dex:{},styles:[],rifts:{},journeys:[],daily:{day:0,counts:{},done:[]},cleared:0,tended:{},tends:0,
  // 1.2: gear, beacons won in battle and rewards already paid for each map square.
  gear:[],worn:{},freed:0,districts:{}};
}
// Saves from 1.1 have the same shape and only miss the newest systems and talents.
export function completeGame(g){
 if(!g||typeof g!=='object')return g;
 const base=initialGame(),n={...g};
 for(const k of ['gear','worn','freed','districts'])n[k]??=base[k];
 n.talents={...base.talents,...g.talents};
 return n;
}
// World Loop 1.0 saves keep everything and gain the 1.1 systems. Species already bonded and
// beacons already lit are entered into the new atlas and levels.
export function upgradeGame(g){
 const base=initialGame(),n={...base,...g,talents:{...base.talents,...g?.talents}};
 n.nodes=Object.fromEntries(Object.entries(g?.nodes??{}).map(([id,v])=>[id,{...v,level:v.level??1}]));
 n.dex={...n.dex};
 for(const k of g?.kaiku??[]){const d=n.dex[k.species]??{seen:0,bonded:0};n.dex[k.species]={seen:d.seen+1,bonded:d.bonded+1};}
 return n;
}
const isId=v=>typeof v==='string'&&v.length>0&&v.length<240;
const isCount=v=>Number.isSafeInteger(v)&&v>=0;
const isPlace=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lng)&&Math.abs(p.lng)<=180;
export function validateGame(g){
 const ok=g&&isCount(g.xp)&&isCount(g.serial)&&TALENT_IDS.every(t=>isCount(g.talents?.[t])&&g.talents[t]<=TALENT[t].max)&&
  Array.isArray(g.kaiku)&&g.kaiku.every(k=>isId(k.id)&&SPECIES[k.species]&&isCount(k.quality)&&k.quality<16&&isCount(k.base)&&isCount(k.xp)&&[1,2].includes(k.form))&&
  (g.companion===null||g.kaiku.some(k=>k.id===g.companion))&&
  Object.entries(g.guardians??{}).every(([n,k])=>g.nodes[n]&&g.kaiku.some(x=>x.id===k)&&k!==g.companion)&&
  Object.values(g.essence??{}).every(isCount)&&
  Object.values(g.nodes??{}).every(n=>isPlace(n.location)&&isCount(n.at)&&[1,2,3].includes(n.level)&&[undefined,true].includes(n.field)&&(n.until===undefined||isCount(n.until)))&&
  Object.values(g.links??{}).every(l=>g.nodes[l.a]&&g.nodes[l.b]&&l.status==='Committed')&&
  typeof g.fields==='object'&&typeof g.encounters==='object'&&isCount(g.charges?.count)&&isCount(g.charges?.since)&&
  Array.isArray(g.missions)&&g.missions.every(m=>MISSIONS.some(x=>x.id===m))&&
  isCount(g.shards)&&isCount(g.cleared)&&isCount(g.tends)&&g.tended&&Object.values(g.tended).every(isCount)&&Object.entries(g.dex??{}).every(([id,d])=>SPECIES[id]&&isCount(d.seen)&&isCount(d.bonded))&&
  Array.isArray(g.styles)&&g.styles.every(isId)&&g.rifts&&Object.values(g.rifts).every(r=>isCount(r.until)&&isCount(r.tries))&&
  Array.isArray(g.journeys)&&g.journeys.every(j=>isId(j.id)&&ROUTES.some(r=>r.id===j.route)&&isCount(j.start)&&Array.isArray(j.kaiku)&&
   j.kaiku.every(id=>g.kaiku.some(k=>k.id===id)&&id!==g.companion&&!Object.values(g.guardians).includes(id)))&&
  isCount(g.daily?.day)&&g.daily.counts&&Object.values(g.daily.counts).every(isCount)&&Array.isArray(g.daily.done)&&
  Array.isArray(g.gear)&&g.gear.length<=BAG+4&&g.gear.every(validItem)&&new Set(g.gear.map(i=>i.id)).size===g.gear.length&&g.worn&&Object.entries(g.worn).every(([slot,id])=>SLOTS[slot]&&g.gear.some(i=>i.id===id&&i.slot===slot))&&
  isCount(g.freed)&&g.districts&&Object.values(g.districts).every(isCount);
 if(!ok)throw Error('Unrecognized game record. Saved data was preserved.');
 return g;
}

export const level=g=>levelOf(g.xp);
export const talentPoints=g=>level(g)-1-spentPoints(g.talents);
export const wornItems=g=>Object.values(g.worn).map(id=>g.gear.find(i=>i.id===id)).filter(Boolean);
// Everything talents and gear add up to, in one flat list of numbers. Every rule reads this.
export function effectsOf(g){
 const e={},add=(k,v)=>{e[k]=(e[k]??0)+v;};
 for(const id of TALENT_IDS)if(g.talents[id])for(const [k,v] of Object.entries(TALENT[id].effect))add(k,v*g.talents[id]);
 for(const i of wornItems(g))for(const [k,v] of Object.entries(statsOfItem(i)))add(k,v);
 e.abilities=TALENT_IDS.filter(id=>TALENT[id].ability&&g.talents[id]).map(id=>TALENT[id].ability);
 return new Proxy(e,{get:(o,k)=>o[k]??0});
}
// Beacon gifts: levels of awakened beacons in one family, capped, times the family's step.
export const giftLevels=(g,family)=>Math.min(GAME.giftCap,Object.values(g.nodes).reduce((s,n)=>s+(n.type===family?n.level:0),0));
export const gift=(g,family)=>giftLevels(g,family)*GIFTS[family].per;
export const linkRange=g=>GAME.linkRangeKm+effectsOf(g).link*GAME.weavingRangeKm+gift(g,'Relay');
export const maxCharges=g=>GAME.remoteCharges+effectsOf(g).charges+Math.floor(gift(g,'Observer'));
export const resonanceArc=(g,speciesId,sky='clear')=>RARITY[SPECIES[speciesId].rarity].arc+effectsOf(g).arc+gift(g,'Prism')+(SKIES[sky]?.arc??0);
// How forgiving the echo, trace and approach rounds are (1 = a common Kaiku without talents).
export const encounterEase=(g,speciesId)=>RARITY[SPECIES[speciesId].rarity].ease*(1+effectsOf(g).ease/100);
export function duelPerks(g){
 const e=effectsOf(g),up=level(g)-1,fields=Math.min(5,Object.keys(g.fields).length);
 const perks={light:e.light+gift(g,'Commons')+up*GAME.levelLight,damage:1+(e.damage+up*GAME.levelDamage+e.network*fields)/100,abilities:e.abilities};
 for(const k of ['counter','guard','burst','weak','stats','rest','fuse','sun','mend','afterglow','harmony','spark','secondwind'])perks[k]=e[k];
 return perks;
}
export const statsOf=k=>stats(k.species,k.quality,kaikuLevel(k),k.form);
export const teamOf=(g,ids)=>ids.map(id=>g.kaiku.find(k=>k.id===id)).filter(Boolean);
export const journeyOf=(g,id)=>g.journeys.find(j=>j.kaiku.includes(id))??null;
export const freeForJourney=g=>g.kaiku.filter(k=>k.id!==g.companion&&!Object.values(g.guardians).includes(k.id)&&!journeyOf(g,k.id));
export const journeyBonus=g=>1+effectsOf(g).journey/100+gift(g,'Grove')/100;
export function ordersView(g,now){const d=todayOf(g,now);return ordersFor(now).map(o=>({...o,count:Math.min(o.goal,d.counts[o.event]??0),done:d.done.includes(o.id)}));}
export function charges(g,now){
 const max=maxCharges(g),c=g.charges;
 if(c.count>=max)return {count:max,next:null};
 const gained=Math.floor(Math.max(0,now-c.since)/GAME.remoteRechargeMs),count=Math.min(max,c.count+gained);
 return {count,next:count>=max?null:c.since+(gained+1)*GAME.remoteRechargeMs};
}
// A beacon on a walkable spot can be tended from the save alone; a wayside light until it moves.
const walkable=n=>['field','walkup'].includes(n.mode)?{field:true,...(n.until?{until:n.until}:{})}:{};
export const tendable=(n,now)=>Boolean(n?.field&&(!n.until||now<n.until));
export const tendRest=(g,id,now)=>Math.max(0,(g.tended[id]??-Infinity)+GAME.tendMs-now);
export const kaikuLevel=k=>kaikuLevelOf(k.xp)+k.base-1;
const km=(a,b)=>distanceKm({latitude:a.lat,longitude:a.lng},{latitude:b.lat,longitude:b.lng});
// Proper segment crossing on a local plane; shared endpoints are allowed.
function crosses(p1,p2,p3,p4){
 const o=(a,b,c)=>Math.sign((b.lng-a.lng)*(c.lat-a.lat)-(b.lat-a.lat)*(c.lng-a.lng));
 const same=(a,b)=>a.lat===b.lat&&a.lng===b.lng;
 if(same(p1,p3)||same(p1,p4)||same(p2,p3)||same(p2,p4))return false;
 return o(p1,p2,p3)*o(p1,p2,p4)<0&&o(p3,p4,p1)*o(p3,p4,p2)<0;
}

function award(s,amount,log){
 const g=s.game,e=effectsOf(g);amount=Math.round(amount*(1+e.xp/100));g.xp+=amount;
 const c=g.kaiku.find(k=>k.id===g.companion);
 if(c)c.xp+=Math.round(amount*GAME.companionShare*(1+e.companion/100));
 log.push({xp:amount});
}
function mission(s,id,log){
 const g=s.game;if(g.missions.includes(id))return;
 g.missions.push(id);award(s,GAME.xp.mission,log);log.push({mission:id});
 shards(s,MISSIONS.find(m=>m.id===id).shards??0,log);
}
function shards(s,n,log){if(n){s.game.shards+=n;log.push({shards:n});}}
// Missions that describe the saved world are checked after every action.
function checkMissions(s,log){for(const m of MISSIONS)if(m.test&&!s.game.missions.includes(m.id)&&m.test(s.game))mission(s,m.id,log);}
// One new item. A full bag turns the weakest spare piece into shards, so nothing blocks a drop.
function loot(s,source,level,log,least=0){
 const g=s.game;g.serial++;
 const item={id:'gear-'+g.serial,...rollItem(hash(source+':'+g.serial),level,{luck:effectsOf(g).find,least})};
 g.gear.push(item);log.push({item:item.id});
 if(g.gear.length>BAG){const spare=g.gear.filter(i=>g.worn[i.slot]!==i.id&&i!==item).sort((a,b)=>scoreOf(a)-scoreOf(b))[0];g.gear.splice(g.gear.indexOf(spare),1);shards(s,salvage(spare),log);}
}
// Beacons lit in the same public map square (zoom 14) count towards its three rewards.
export const squareOf=p=>tileOf(p.lat,p.lng).join(':');
export const litIn=(g,square)=>Object.values(g.nodes).reduce((n,x)=>n+(squareOf(x.location)===square?1:0),0);
function district(s,location,log){
 const g=s.game,square=squareOf(location),lit=litIn(g,square),had=g.districts[square]??0,step=GAME.districtSteps.filter(n=>lit>=n).length;
 for(let i=had+1;i<=step;i++){award(s,GAME.xp.district*i,log);shards(s,i*2,log);loot(s,'district:'+square,level(g)+i,log,i);log.push({district:i,sound:'field'});}
 if(step>had)g.districts[square]=step;
}
function light(s,n,now,lv,log){
 s.game.nodes[n.id]={location:{lat:n.location.lat,lng:n.location.lng},at:now,name:String(n.name??'').slice(0,120),type:n.type,level:lv,...walkable(n)};
 log.push({lit:n.id});
}
// The reducer plays the chosen moves again with the player's own Kaiku; the screen cannot claim a win.
function battle(s,foe,action){
 const g=s.game,ids=action.team,team=Array.isArray(ids)?teamOf(g,ids):[];
 if(!team.length||team.length!==ids.length||new Set(ids).size!==ids.length||ids.length>TEAM_SIZE)throw Error('Choose one to three of your Kaiku.');
 if(ids.some(id=>journeyOf(g,id)))throw Error('A Kaiku on a journey cannot join.');
 if(!Array.isArray(action.moves))throw Error('Invalid duel.');
 const fighters=team.map(k=>duelist(k,statsOf(k))),perks=duelPerks(g),d=replay(foe,fighters,perks,action.moves);
 if(!d.result)throw Error('The duel is not finished.');
 let counters=0,bursts=0,step=openDuel(foe,fighters,perks);
 for(const [slot,move,timing] of action.moves){if(move==='burst')bursts++;else if(slot!=='keeper'&&forecast(step,slot,move).counter)counters++;step=playTurn(step,slot,move,timing);}
 return {won:d.result==='won',team,elements:new Set(fighters.map(f=>f.element)).size,events:[['counter',counters],['burst',bursts]].filter(([,n])=>n)};
}
function train(s,team,xp){const more=1+effectsOf(s.game).drill/100;for(const k of team)k.xp+=Math.round(xp*GAME.battleShare*more);}
// Daily orders count events; a finished order pays at once.
function track(s,events,now,log){
 const g=s.game,d=structuredClone(todayOf(g,now)),orders=ordersFor(now);g.daily=d;
 for(const [event,n] of events)d.counts[event]=(d.counts[event]??0)+n;
 for(const o of orders){
  if(d.done.includes(o.id)||(d.counts[o.event]??0)<o.goal)continue;
  d.done.push(o.id);award(s,ORDER_REWARD.xp,log);shards(s,ORDER_REWARD.shards,log);log.push({order:o.title});
  if(orders.every(x=>d.done.includes(x.id))){shards(s,ORDER_REWARD.allShards,log);log.push({allOrders:true});}
 }
}
const parseOccurrence=id=>{const m=/^kaiku:[^:]+:(-?\d+):(-?\d+):(\d+)$/.exec(id??'');return m&&occurrence(+m[1],+m[2],+m[3]);};
export function linkCheck(g,a,b){
 if(!a||!b||a===b)return 'Choose two different Nodes.';
 const A=g.nodes[a],B=g.nodes[b];
 if(!A||!B)return 'Both Nodes must be awakened first.';
 if(g.links[linkId(a,b)])return 'These Nodes are already linked.';
 const d=km(A.location,B.location);
 if(d>linkRange(g))return `Too far: ${d.toFixed(1)} km, your range is ${linkRange(g)} km.`;
 for(const l of Object.values(g.links))if(crosses(A.location,B.location,g.nodes[l.a].location,g.nodes[l.b].location))return 'Threads cannot cross an existing link.';
 return null;
}

// Returns {state, log}. Throws with a player-facing reason on a rejected action.
export function reduceGame(state,action,now){
 const s=state,g=s.game,log=[];
 switch(action.kind){
 case 'Awaken':{
  const n=action.node;
  if(!isId(n?.id)||!isPlace(n.location)||!['walkup','landmark','field'].includes(n.mode))throw Error('This record cannot be awakened from the map.');
  if(g.nodes[n.id])throw Error('Already awakened.');
  if(n.until&&now>=n.until)throw Error('This light has already moved on.');
  // Standing by a beacon lights it for free. From afar it costs Lumen, and wayside lights stay out of reach.
  if(!action.onSite){
   if(n.grade==='wayside')throw Error('A wayside light can only be lit on the spot.');
   const pay=spendLumen(s.wallet,GAME.awakenCost);if(!pay.ok)throw Error(`Awakening needs ${GAME.awakenCost} Lumen.`);
   s.wallet=pay.wallet;
  }
  light(s,n,now,1,log);
  award(s,Math.round(GAME.xp.awaken*(n.grade==='great'?1.5:n.grade==='wayside'?.7:1)),log);mission(s,'awaken',log);if(action.onSite)mission(s,'onsite',log);district(s,n.location,log);log.push({sound:'attune'});break;
 }
 case 'Starter':{
  // The first Kaiku is a choice. It is offered once, to a Keeper who has none.
  if(g.kaiku.length||!STARTERS.includes(action.species))throw Error('Your first Kaiku has already chosen you.');
  g.serial++;const k={id:'kaiku-'+g.serial+'-starter',species:action.species,quality:9,base:1,xp:0,form:1,caught:now};
  g.kaiku.push(k);g.companion=k.id;g.dex[k.species]={seen:1,bonded:1};log.push({companion:k.id,sound:'collect'});break;
 }
 case 'Free':{
  // Beat the guard and the beacon is yours, wherever you play. On the spot the loot is better.
  const n=action.node;
  if(!isId(n?.id)||!isPlace(n.location)||!['walkup','landmark','field'].includes(n.mode))throw Error('This beacon cannot be reached from the map.');
  if(g.nodes[n.id])throw Error('This beacon is already lit.');
  const foe=guardOf(n);if(!foe)throw Error('No guard here. Light it on the spot.');
  const b=battle(s,foe,action);track(s,b.events,now,log);
  if(!b.won){log.push({freeLost:true,sound:'error'});break;}
  light(s,n,now,effectsOf(g).lighthouse?2:1,log);g.freed++;train(s,b.team,foe.xp);
  award(s,foe.xp,log);shards(s,foe.shards,log);loot(s,foe.id,foe.level,log,foe.boss?1+(action.onSite?1:0):action.onSite?1:0);
  mission(s,'awaken',log);if(action.onSite)mission(s,'onsite',log);if(foe.boss)mission(s,'boss',log);
  district(s,n.location,log);log.push({freed:n.id,sound:'field'});break;
 }
 case 'Wear':{
  const i=g.gear.find(x=>x.id===action.id);if(!i)throw Error('That piece is not in your bag.');
  if(g.worn[i.slot]===i.id)delete g.worn[i.slot];else g.worn[i.slot]=i.id;log.push({sound:'attune'});break;
 }
 case 'Temper':{
  const i=g.gear.find(x=>x.id===action.id);if(!i)throw Error('That piece is not in your bag.');
  if(i.temper>=TEMPER_MAX)throw Error('This piece cannot be tempered further.');
  const cost=temperCost(i);if(g.shards<cost)throw Error(`Tempering needs ${cost} shards.`);
  g.shards-=cost;i.temper++;log.push({tempered:i.id,sound:'clear'});break;
 }
 case 'Salvage':{
  const at=g.gear.findIndex(x=>x.id===action.id),i=g.gear[at];if(!i)throw Error('That piece is not in your bag.');
  if(g.worn[i.slot]===i.id)throw Error('Take it off first.');
  g.gear.splice(at,1);shards(s,salvage(i),log);break;
 }
 case 'Tend':{
  // player.mjs has already checked a fresh position beside the beacon. Only the time is kept.
  const id=action.node?.id;if(!g.nodes[id])throw Error('Light this beacon first.');
  const rest=tendRest(g,id,now);if(rest)throw Error('This beacon is still warm. Come back later.');
  // Remember the public spot, so the beacon can be tended later without a map connection.
  if(isPlace(action.node.location))Object.assign(g.nodes[id],{location:{lat:action.node.location.lat,lng:action.node.location.lng}},walkable(action.node));
  g.tended[id]=now;g.tends++;
  const r=grantEarnedLumen(s.wallet,1,now);s.wallet=r.wallet;
  award(s,GAME.xp.tend,log);log.push({tended:g.nodes[id].name,lumen:r.granted,sound:'attune'});if(isBright(id,now))shards(s,2,log);break;
 }
 case 'Raise':{
  const n=g.nodes[action.node];if(!n)throw Error('Awaken this Node first.');
  if(n.level>=GAME.beaconMax)throw Error('This beacon already burns at full height.');
  const cost=GAME.raiseShards[n.level+1];if(g.shards<cost)throw Error(`Raising needs ${cost} shards. Rifts, journeys and orders leave shards.`);
  g.shards-=cost;n.level++;award(s,GAME.xp.raise,log);log.push({raised:n.level,sound:'field'});break;
 }
 case 'Link':{
  const why=linkCheck(g,action.a,action.b);if(why)throw Error(why);
  const pay=spendLumen(s.wallet,GAME.linkCost);if(!pay.ok)throw Error(`A link needs ${GAME.linkCost} Lumen.`);
  s.wallet=pay.wallet;const [a,b]=[action.a,action.b].sort();
  g.links[linkId(a,b)]={a,b,status:'Committed',at:now};
  award(s,GAME.xp.link,log);mission(s,'link',log);log.push({sound:'weave'});
  for(const f of fieldsClosedByLink(g.links,a,b)){
   if(g.fields[f.id])continue;g.fields[f.id]={nodes:f.nodes,at:now};
   award(s,GAME.xp.field,log);mission(s,'field',log);log.push({field:f.id,sound:'field'});
  }
  break;
 }
 case 'StartEncounter':{
  // Remote listening spends a charge; GPS proximity is free. Each occurrence is attempted once.
  const o=parseOccurrence(action.id);
  if(!o||now>=o.expiresAt)throw Error('This signal has faded.');
  if(g.encounters[o.id])throw Error('You already answered this signal.');
  if(!action.near){
   const c=charges(g,now);if(c.count<1)throw Error('No remote listening charges. Walk closer or wait for a recharge.');
   g.charges={count:c.count-1,since:c.count>=maxCharges(g)?now:g.charges.since};
  }
  g.encounters[o.id]={state:'open',window:windowOf(now)};
  g.dex[o.species]={bonded:0,...g.dex[o.species],seen:(g.dex[o.species]?.seen??0)+1};break;
 }
 case 'FinishEncounter':{
  const o=parseOccurrence(action.id),e=g.encounters[action.id];
  if(!o||e?.state!=='open')throw Error('No open encounter.');
  const hits=action.hits;if(!Number.isSafeInteger(hits)||hits<0||hits>GAME.encounter.rounds)throw Error('Invalid encounter result.');
  // wins: which rounds succeeded, in order. The species decides what each round was.
  const wins=action.wins??Array.from({length:GAME.encounter.rounds},(_,i)=>i<hits);
  if(!Array.isArray(wins)||wins.length!==GAME.encounter.rounds||wins.filter(w=>w===true).length!==hits)throw Error('Invalid encounter result.');
  const modes=SPECIES[o.species].rounds.filter((_,i)=>wins[i]===true),events=modes.map(m=>['mode:'+m,1]);
  g.styles=[...new Set([...g.styles,...modes])];
  if(hits<GAME.encounter.needed){e.state='fled';award(s,GAME.xp.miss,log);log.push({fled:o.species,sound:'error'});track(s,events,now,log);break;}
  e.state='bonded';g.serial++;
  const k={id:'kaiku-'+g.serial+'-'+o.id.split(':').slice(2).join('-'),species:o.species,quality:o.quality,base:o.level+effectsOf(g).mentor,xp:0,form:1,caught:now};
  g.kaiku.push(k);if(!g.companion){g.companion=k.id;log.push({companion:k.id});}
  const perfect=hits===GAME.encounter.rounds,first=!g.dex[o.species]?.bonded;
  g.dex[o.species]={seen:1,...g.dex[o.species],bonded:(g.dex[o.species]?.bonded??0)+1};
  award(s,Math.round((GAME.xp.encounter+(perfect?GAME.xp.perfect:0))*(SKIES[o.sky]?.xp??1)*(1+gift(g,'Archive')/100)),log);
  if(first){award(s,GAME.xp.discovery,log);log.push({discovered:o.species});}
  mission(s,'bond',log);log.push({bonded:k.id,perfect,sound:'collect'});
  track(s,[['bond',1],...(perfect?[['perfect',1]]:[]),...events],now,log);break;
 }
 case 'FinishRift':{
  const o=parseRift(action.id);
  if(!o||now>=o.expiresAt)throw Error('This rift has already closed.');
  if(now<o.expiresAt-2*3600000)throw Error('This rift has not opened yet.');
  const had=g.rifts[o.id];if(had?.won)throw Error('You already cleared this rift.');
  const b=battle(s,o,action),won=b.won,tier=RIFT_TIERS[o.tier];
  g.rifts[o.id]={won,tries:(had?.tries??0)+1,until:o.expiresAt};
  if(won){
   g.cleared++;train(s,b.team,tier.xp);
   award(s,tier.xp,log);shards(s,tier.shards+(o.storm?2:0),log);log.push({rift:o.tier,sound:'field'});if(o.tier>1)loot(s,o.id,o.tier*4,log,o.tier-2);
   mission(s,'rift',log);if(b.elements>=3)mission(s,'team',log);if(o.tier===3)mission(s,'abyss',log);
  }else{if(!had)award(s,GAME.xp.miss,log);log.push({riftLost:true,sound:'error'});}
  track(s,[...(won?[['rift',1]]:[]),...b.events],now,log);break;
 }
 case 'Depart':{
  const r=routesFor(now).find(x=>x.id===action.route);if(!r)throw Error('That route is not open today.');
  if(g.journeys.length>=JOURNEY_SLOTS)throw Error('Two journeys are already under way.');
  if(g.journeys.some(j=>j.route===r.id))throw Error('Someone is already on that route.');
  const ids=action.kaiku,free=freeForJourney(g);
  if(!Array.isArray(ids)||!ids.length||ids.length>JOURNEY_TEAM||new Set(ids).size!==ids.length||!ids.every(id=>free.some(k=>k.id===id)))throw Error('Choose one to three free Kaiku.');
  g.serial++;g.journeys.push({id:'journey-'+g.serial,route:r.id,start:now,kaiku:[...ids]});log.push({departed:r.name,sound:'attune'});
  track(s,[['depart',1]],now,log);break;
 }
 case 'Return':{
  const i=g.journeys.findIndex(j=>j.id===action.id);if(i<0)throw Error('Unknown journey.');
  const j=g.journeys[i],r=ROUTES.find(x=>x.id===j.route);if(now<j.start+r.ms)throw Error('They are still on their way.');
  const team=teamOf(g,j.kaiku),reward=rewardFor(r,readiness(r,team.map(k=>({species:k.species,stats:statsOf(k)}))),journeyBonus(g));
  g.journeys.splice(i,1);for(const k of team){k.xp+=reward.xp;g.essence[k.species]=(g.essence[k.species]??0)+reward.essence;}
  award(s,reward.xp,log);shards(s,reward.shards,log);log.push({returned:r.name,essence:reward.essence,sound:'collect'});
  mission(s,'journey',log);track(s,[['journey',1]],now,log);break;
 }
 case 'Companion':{
  if(!g.kaiku.some(k=>k.id===action.id))throw Error('Unknown Kaiku.');
  if(journeyOf(g,action.id))throw Error('This Kaiku is on a journey.');
  for(const [n,k] of Object.entries(g.guardians))if(k===action.id)delete g.guardians[n];
  g.companion=action.id;break;
 }
 case 'Guardian':{
  const k=g.kaiku.find(x=>x.id===action.kaiku);
  if(!k||!g.nodes[action.node])throw Error('Choose a Kaiku and an awakened Node.');
  if(journeyOf(g,k.id))throw Error('This Kaiku is on a journey.');
  if(k.id===g.companion)throw Error('Your companion travels with you. Choose another Kaiku.');
  for(const [n,id] of Object.entries(g.guardians))if(id===k.id)delete g.guardians[n];
  g.guardians[action.node]=k.id;mission(s,'guardian',log);break;
 }
 case 'Release':{
  const i=g.kaiku.findIndex(k=>k.id===action.id);
  if(i<0)throw Error('Unknown Kaiku.');if(g.kaiku[i].id===g.companion)throw Error('Choose another companion first.');
  if(journeyOf(g,action.id))throw Error('This Kaiku is on a journey.');
  const [k]=g.kaiku.splice(i,1);
  for(const [n,id] of Object.entries(g.guardians))if(id===k.id)delete g.guardians[n];
  g.essence[k.species]=(g.essence[k.species]??0)+GAME.essencePerRelease+effectsOf(g).essence;log.push({essence:k.species});break;
 }
 case 'Evolve':{
  const k=g.kaiku.find(x=>x.id===action.id);
  if(!k||k.form!==1)throw Error('This Kaiku cannot evolve further yet.');
  if(kaikuLevel(k)<GAME.evolveLevel)throw Error(`Reach Kaiku level ${GAME.evolveLevel} first.`);
  if((g.essence[k.species]??0)<GAME.evolveEssence)throw Error(`Needs ${GAME.evolveEssence} ${SPECIES[k.species].name} essence.`);
  g.essence[k.species]-=GAME.evolveEssence;k.form=2;log.push({evolved:k.id,sound:'clear'});break;
 }
 case 'Talent':{
  if(!TALENT_IDS.includes(action.id))throw Error('Unknown talent.');
  if(talentPoints(g)<1)throw Error('No talent points. Level up first.');
  const lock=talentLock(g.talents,action.id);if(lock)throw Error(lock);
  g.talents[action.id]++;mission(s,'talent',log);break;
 }
 case 'Respec':{for(const t of TALENT_IDS)g.talents[t]=0;break;}
 case 'GuardianTribute':{
  // Extra channel Lumen from Guardians still respects the rolling earning cap.
  const bonus=Math.min(GAME.guardianBonusCap,Object.keys(g.guardians).length*GAME.guardianChannelBonus)+effectsOf(g).channel;
  if(bonus){const r=grantEarnedLumen(s.wallet,bonus,now);s.wallet=r.wallet;if(r.granted)log.push({tribute:r.granted});}
  track(s,[['channel',1]],now,log);
  break;
 }
 default:throw Error('Unsupported game action.');
 }
 checkMissions(s,log);
 // Faded encounter receipts are no longer needed to prevent a replay.
 const current=windowOf(now);
 for(const [id,e] of Object.entries(g.encounters))if(current-e.window>2)delete g.encounters[id];
 for(const [id,at] of Object.entries(g.tended))if(now-at>=GAME.tendMs)delete g.tended[id];
 for(const [id,r] of Object.entries(g.rifts))if(now>r.until)delete g.rifts[id];
 return log;
}
export const GAME_ACTIONS=['Awaken','Starter','Free','Wear','Temper','Salvage','Tend','Raise','Link','FinishRift','Depart','Return','StartEncounter','FinishEncounter','Companion','Guardian','Release','Evolve','Talent','Respec','GuardianTribute'];
