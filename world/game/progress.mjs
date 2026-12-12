// Majakka World Loop v1.0: pure, replay-safe player progression for the local pilot.
// Nodes, links and fields here are PERSONAL pilot state on this device. In the shared
// world a trusted server commits the same actions atomically (Gate 3).
import {spendLumen,grantEarnedLumen} from '../../game-rules/wallet.mjs';
import {distanceKm} from '../../game-rules/geo.mjs';
import {linkId} from '../../game-rules/identity.mjs';
import {fieldsClosedByLink} from '../../game-rules/field.mjs';
import {GAME,TALENTS,MISSIONS,levelOf,kaikuLevelOf} from './config.mjs';
import {occurrence,windowOf} from './ecology.mjs';
import {SPECIES,RARITY} from './species.mjs';

const TALENT_IDS=TALENTS.map(t=>t.id);
export function initialGame(){
 return {xp:0,talents:Object.fromEntries(TALENT_IDS.map(t=>[t,0])),kaiku:[],companion:null,guardians:{},
  essence:{},nodes:{},links:{},fields:{},encounters:{},charges:{count:GAME.remoteCharges,since:0},missions:[],serial:0};
}
const isId=v=>typeof v==='string'&&v.length>0&&v.length<240;
const isCount=v=>Number.isSafeInteger(v)&&v>=0;
const isPlace=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lng)&&Math.abs(p.lng)<=180;
export function validateGame(g){
 const ok=g&&isCount(g.xp)&&isCount(g.serial)&&TALENT_IDS.every(t=>isCount(g.talents?.[t])&&g.talents[t]<=GAME.talentRanks)&&
  Array.isArray(g.kaiku)&&g.kaiku.every(k=>isId(k.id)&&SPECIES[k.species]&&isCount(k.quality)&&k.quality<16&&isCount(k.base)&&isCount(k.xp)&&[1,2].includes(k.form))&&
  (g.companion===null||g.kaiku.some(k=>k.id===g.companion))&&
  Object.entries(g.guardians??{}).every(([n,k])=>g.nodes[n]&&g.kaiku.some(x=>x.id===k)&&k!==g.companion)&&
  Object.values(g.essence??{}).every(isCount)&&
  Object.values(g.nodes??{}).every(n=>isPlace(n.location)&&isCount(n.at))&&
  Object.values(g.links??{}).every(l=>g.nodes[l.a]&&g.nodes[l.b]&&l.status==='Committed')&&
  typeof g.fields==='object'&&typeof g.encounters==='object'&&isCount(g.charges?.count)&&isCount(g.charges?.since)&&
  Array.isArray(g.missions)&&g.missions.every(m=>MISSIONS.some(x=>x.id===m));
 if(!ok)throw Error('Unrecognized game record. Saved data was preserved.');
 return g;
}

export const level=g=>levelOf(g.xp);
export const talentPoints=g=>level(g)-1-TALENT_IDS.reduce((s,t)=>s+g.talents[t],0);
export const linkRange=g=>GAME.linkRangeKm+g.talents.weaving*GAME.weavingRangeKm;
export const maxCharges=g=>GAME.remoteCharges+g.talents.veilcraft;
export const resonanceArc=(g,speciesId)=>RARITY[SPECIES[speciesId].rarity].arc+g.talents.tracking*8;
export function charges(g,now){
 const max=maxCharges(g),c=g.charges;
 if(c.count>=max)return {count:max,next:null};
 const gained=Math.floor(Math.max(0,now-c.since)/GAME.remoteRechargeMs),count=Math.min(max,c.count+gained);
 return {count,next:count>=max?null:c.since+(gained+1)*GAME.remoteRechargeMs};
}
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
 const g=s.game;g.xp+=amount;
 const c=g.kaiku.find(k=>k.id===g.companion);
 if(c)c.xp+=Math.round(amount*GAME.companionShare*(1+.25*g.talents.bonding));
 log.push({xp:amount});
}
function mission(s,id,log){
 const g=s.game;if(g.missions.includes(id))return;
 g.missions.push(id);award(s,GAME.xp.mission,log);log.push({mission:id});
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
  if(!isId(n?.id)||!isPlace(n.location)||!['walkup','landmark'].includes(n.mode))throw Error('This record cannot be awakened from the map.');
  if(g.nodes[n.id])throw Error('Already awakened.');
  const pay=spendLumen(s.wallet,GAME.awakenCost);if(!pay.ok)throw Error(`Awakening needs ${GAME.awakenCost} Lumen.`);
  s.wallet=pay.wallet;g.nodes[n.id]={location:{lat:n.location.lat,lng:n.location.lng},at:now,name:String(n.name??'').slice(0,120),type:n.type};
  award(s,GAME.xp.awaken,log);mission(s,'awaken',log);log.push({sound:'attune'});break;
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
  g.encounters[o.id]={state:'open',window:windowOf(now)};break;
 }
 case 'FinishEncounter':{
  const o=parseOccurrence(action.id),e=g.encounters[action.id];
  if(!o||e?.state!=='open')throw Error('No open encounter.');
  const hits=action.hits;if(!Number.isSafeInteger(hits)||hits<0||hits>GAME.encounter.rounds)throw Error('Invalid encounter result.');
  if(hits<GAME.encounter.needed){e.state='fled';award(s,GAME.xp.miss,log);log.push({fled:o.species,sound:'error'});break;}
  e.state='bonded';g.serial++;
  const k={id:'kaiku-'+g.serial+'-'+o.id.split(':').slice(2).join('-'),species:o.species,quality:o.quality,base:o.level,xp:0,form:1,caught:now};
  g.kaiku.push(k);if(!g.companion){g.companion=k.id;log.push({companion:k.id});}
  award(s,GAME.xp.encounter+(hits===GAME.encounter.rounds?GAME.xp.perfect:0),log);
  mission(s,'bond',log);log.push({bonded:k.id,perfect:hits===GAME.encounter.rounds,sound:'collect'});break;
 }
 case 'Companion':{
  if(!g.kaiku.some(k=>k.id===action.id))throw Error('Unknown Kaiku.');
  for(const [n,k] of Object.entries(g.guardians))if(k===action.id)delete g.guardians[n];
  g.companion=action.id;break;
 }
 case 'Guardian':{
  const k=g.kaiku.find(x=>x.id===action.kaiku);
  if(!k||!g.nodes[action.node])throw Error('Choose a Kaiku and an awakened Node.');
  if(k.id===g.companion)throw Error('Your companion travels with you. Choose another Kaiku.');
  for(const [n,id] of Object.entries(g.guardians))if(id===k.id)delete g.guardians[n];
  g.guardians[action.node]=k.id;mission(s,'guardian',log);break;
 }
 case 'Release':{
  const i=g.kaiku.findIndex(k=>k.id===action.id);
  if(i<0)throw Error('Unknown Kaiku.');if(g.kaiku[i].id===g.companion)throw Error('Choose another companion first.');
  const [k]=g.kaiku.splice(i,1);
  for(const [n,id] of Object.entries(g.guardians))if(id===k.id)delete g.guardians[n];
  g.essence[k.species]=(g.essence[k.species]??0)+GAME.essencePerRelease;log.push({essence:k.species});break;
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
  if(g.talents[action.id]>=GAME.talentRanks)throw Error('Talent already at maximum rank.');
  g.talents[action.id]++;mission(s,'talent',log);break;
 }
 case 'Respec':{for(const t of TALENT_IDS)g.talents[t]=0;break;}
 case 'GuardianTribute':{
  // Extra channel Lumen from Guardians still respects the rolling earning cap.
  const bonus=Math.min(GAME.guardianBonusCap,Object.keys(g.guardians).length*GAME.guardianChannelBonus);
  if(bonus){const r=grantEarnedLumen(s.wallet,bonus,now);s.wallet=r.wallet;if(r.granted)log.push({tribute:r.granted});}
  break;
 }
 default:throw Error('Unsupported game action.');
 }
 // Faded encounter receipts are no longer needed to prevent a replay.
 const current=windowOf(now);
 for(const [id,e] of Object.entries(g.encounters))if(current-e.window>2)delete g.encounters[id];
 return log;
}
export const GAME_ACTIONS=['Awaken','Link','StartEncounter','FinishEncounter','Companion','Guardian','Release','Evolve','Talent','Respec','GuardianTribute'];
