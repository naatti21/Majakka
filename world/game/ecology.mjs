// Shared Kaiku ecology for the pilot. Occurrences derive ONLY from world version,
// a fixed geographic cell and the UTC time window: never from a player, device,
// camera centre or refresh. Every player sees the same species, form, quality and spot.
// The bundled habitat mask (water-mask.mjs, pinned build) and the shared sky (sky.mjs) are
// part of the world version. A future server materializes the same function and signs it.
import {GAME,WORLD_VERSION} from './config.mjs';
import {SPECIES,SPECIES_IDS} from './species.mjs';
import {habitatAt,isShore,isWater,fits} from './terrain.mjs';
import {hash,random,weighted} from './random.mjs';
import {skyAt,solarHour,isNight} from './sky.mjs';
export {hash,solarHour};

const {cellLat,cellLng,windowMs,chance,maxCells,shoreChance,openWaterChance,shorePreference,habitatSamples}=GAME.spawn;
export const windowOf=now=>Math.floor(now/windowMs);
export const cellOf=(lat,lng)=>[Math.floor(lat/cellLat),Math.floor(lng/cellLng)];

const DAY={MOSSWAKE:30,QUILLCAIRN:14,EMBERTUFT:16,FLINTAIL:20,RIMEHOOT:5,VEILMOTH:5,RILLTIDE:26,FATHOMPIKE:5};
const NIGHT={MOSSWAKE:16,QUILLCAIRN:26,EMBERTUFT:6,FLINTAIL:17,RIMEHOOT:14,VEILMOTH:17,RILLTIDE:22,FATHOMPIKE:11};
// Aurorhind has no everyday weight: only an aurora gives it one.
const LEGEND_WEIGHT=2.2;
export function spawnWeights(sky,night){
 const base=night?NIGHT:DAY;
 return SPECIES_IDS.map(id=>[id,id==='AURORHIND'?(sky.id==='aurora'?LEGEND_WEIGHT:0):base[id]*(sky.boost[id]??1)]);
}

// Kaiku live where they fit: land species stay on land, water species in lakes, winged ones may
// hover over both, and every species leans toward shores. Outside the mask anything on land goes.
export function occurrence(row,col,window){
 const id=`kaiku:${WORLD_VERSION}:${row}:${col}:${window}`;
 const r=random(hash(id));
 const gate=r();
 const lat=(row+.15+r()*.7)*cellLat,lng=(col+.15+r()*.7)*cellLng,middle=window*windowMs+windowMs/2;
 const roll=r(),quality=Math.floor(r()*16),level=1+Math.floor(r()*5);
 const spots=sampleSpots(id,row,col,lat,lng),known=spots.some(s=>s.h!==null);
 const shore=spots.some(s=>isShore(s.h)),open=known&&spots.every(s=>s.h===null||isWater(s.h));
 if(gate>=(shore?shoreChance:open?openWaterChance:chance))return null;
 const sky=skyAt(lat,lng,middle);
 // Unknown terrain is treated as land, so a lake Kaiku never turns up in an unmapped street.
 const can=habitat=>known?spots.some(s=>s.h!==null&&fits(habitat,s.h)):habitat!=='water';
 const weights=spawnWeights(sky,isNight(middle,lng)).filter(([k,w])=>w>0&&can(SPECIES[k].habitat));
 const species=weighted(weights,roll);
 if(!species)return null;
 const at=known?spotFor(id,spots,SPECIES[species].habitat):spots[0];
 return {id,species,quality,level,sky:sky.id,
  location:{lat:at.lat,lng:at.lng},
  expiresAt:(window+1)*windowMs,seed:hash(id+':pattern')};
}
// Samples the cell with its own stream so terrain never shifts quality, level or timing.
// Each spot is judged at the same 6-decimal precision the signal is published with.
function sampleSpots(id,row,col,lat,lng){
 const h=random(hash(id+':habitat')),round=v=>+v.toFixed(6);
 const spot=(a,b)=>({lat:round(a),lng:round(b),h:habitatAt(round(a),round(b))});
 const spots=[spot(lat,lng)];
 for(let i=1;i<habitatSamples;i++)spots.push(spot((row+.15+h()*.7)*cellLat,(col+.15+h()*.7)*cellLng));
 return spots;
}
function spotFor(id,spots,habitat){
 const h=random(hash(id+':spot'));
 const fit=spots.filter(s=>s.h!==null&&fits(habitat,s.h)),edge=fit.filter(s=>isShore(s.h));
 return edge.length&&h()<shorePreference?edge[Math.floor(h()*edge.length)]:fit[0];
}

export function occurrencesIn([w,s,e,n],now){
 const [r0,c0]=cellOf(s,w),[r1,c1]=cellOf(n,e);
 if((r1-r0+1)*(c1-c0+1)>maxCells)return [];
 const window=windowOf(now),out=[];
 for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const o=occurrence(r,c,window);if(o)out.push(o);}
 return out;
}
export const speciesOf=o=>SPECIES[o.species];
