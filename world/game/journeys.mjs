// Journeys: Kaiku that are neither companion nor Guardian can travel for a while. Three
// routes are open each UTC day, the same for everyone. Fictional routes, no real tracking.
import {WORLD_VERSION} from './config.mjs';
import {SPECIES} from './species.mjs';
import {hash,random} from './random.mjs';
const MIN=60000,HOUR=60*MIN;
export const DAY_MS=24*HOUR,dayOf=now=>Math.floor(now/DAY_MS);
export const JOURNEY_TEAM=3,JOURNEY_SLOTS=2;
const route=r=>Object.freeze(r);
export const ROUTES=Object.freeze([
 route({id:'lamplighters',name:'Lamplighters’ round',text:'Help the old street lamps back to life.',ms:30*MIN,element:'Pyra',stat:'resonance',target:34,shards:2,xp:60}),
 route({id:'harbour',name:'Harbour signals',text:'Carry a light along the quay before the last boat.',ms:30*MIN,element:'Unda',stat:'grace',target:34,shards:2,xp:60}),
 route({id:'rooftops',name:'Over the rooftops',text:'Listen for echoes between the chimneys.',ms:30*MIN,element:'Aera',stat:'sense',target:34,shards:2,xp:60}),
 route({id:'ridge',name:'Ridge watch',text:'Keep watch on the ridge until the fog moves.',ms:3*HOUR,element:'Aera',stat:'sense',target:60,shards:4,xp:140}),
 route({id:'millrun',name:'The mill run',text:'Follow the dark water under the factories.',ms:3*HOUR,element:'Unda',stat:'grace',target:60,shards:4,xp:140}),
 route({id:'hollow',name:'Hollow wood',text:'Something has gone quiet between the pines.',ms:3*HOUR,element:'Umbra',stat:'resonance',target:60,shards:4,xp:140}),
 route({id:'winterroad',name:'Winter road',text:'Mark the ice road from shore to shore.',ms:8*HOUR,element:'Verda',stat:'grace',target:90,shards:7,xp:280}),
 route({id:'firefells',name:'Fells of fire',text:'Walk north until the sky begins to burn.',ms:8*HOUR,element:'Pyra',stat:'resonance',target:90,shards:7,xp:280}),
 route({id:'nightmail',name:'The night mail',text:'Deliver a letter nobody dares to carry.',ms:8*HOUR,element:'Umbra',stat:'sense',target:90,shards:7,xp:280})
]);
export function routesFor(now){
 const day=dayOf(now),r=random(hash(`journeys:${WORLD_VERSION}:${day}`));
 return [30*MIN,3*HOUR,8*HOUR].map(ms=>{const list=ROUTES.filter(x=>x.ms===ms);return list[Math.floor(r()*list.length)];});
}
// 0.5 (unprepared) to 1.5 (a strong, well-matched team). Matching element counts half extra.
export function readiness(route,team){
 const sum=team.reduce((s,k)=>s+k.stats[route.stat]*(SPECIES[k.species].element===route.element?1.5:1),0);
 return Math.max(.5,Math.min(1.5,sum/route.target));
}
export const rewardFor=(route,score,bonus=1)=>({shards:Math.max(1,Math.round(route.shards*score*bonus)),xp:Math.round(route.xp*score),essence:Math.max(1,Math.round(route.ms/(3*HOUR)*score*bonus))});
