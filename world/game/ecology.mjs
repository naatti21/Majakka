// Shared Kaiku ecology for the pilot. Occurrences derive ONLY from world version,
// a fixed geographic cell and the UTC time window: never from a player, device,
// camera centre or refresh. Every player sees the same species, form, quality and spot.
// The bundled habitat mask (water-mask.mjs, pinned build) is part of the world version.
// A future server materializes the same function and signs the result.
import {GAME,WORLD_VERSION} from './config.mjs';
import {SPECIES} from './species.mjs';
import {habitatAt,isShore,isWater,fits} from './terrain.mjs';

export function hash(text){
 let h=2166136261;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
 return h>>>0;
}
function random(seed){
 let a=seed;
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
}
const {cellLat,cellLng,windowMs,chance,maxCells,shoreChance,openWaterChance,shorePreference,habitatSamples}=GAME.spawn;
export const windowOf=now=>Math.floor(now/windowMs);
export const cellOf=(lat,lng)=>[Math.floor(lat/cellLat),Math.floor(lng/cellLng)];

// Local solar hour from UTC and longitude, so nocturnal Kaiku follow real night anywhere.
export function solarHour(now,lng){return(((now/3600000)+lng/15)%24+24)%24;}

// Kaiku live where they fit: land species stay on land, winged ones may hover over water,
// and every species leans toward shores. Outside the habitat mask the old rules apply.
export function occurrence(row,col,window){
 const id=`kaiku:${WORLD_VERSION}:${row}:${col}:${window}`;
 const r=random(hash(id));
 const gate=r();
 const lat=(row+.15+r()*.7)*cellLat,lng=(col+.15+r()*.7)*cellLng;
 const hour=solarHour(window*windowMs+windowMs/2,lng),night=hour<6||hour>=20,roll=r();
 let species=roll<(night?.25:.10)?'VEILMOTH':roll<(night?.60:.45)?'FLINTAIL':'MOSSWAKE';
 const quality=Math.floor(r()*16),level=1+Math.floor(r()*5);
 const spot=habitatSpot(id,row,col,lat,lng,species);
 if(gate>=(spot?.odds??chance)||spot?.none)return null;
 if(spot)species=spot.species;
 const at=spot?spot.location:{lat,lng};
 return {id,species,quality,level,
  location:{lat:+at.lat.toFixed(6),lng:+at.lng.toFixed(6)},
  expiresAt:(window+1)*windowMs,seed:hash(id+':pattern')};
}
// Samples the cell with its own stream so terrain never shifts quality, level or timing.
function habitatSpot(id,row,col,lat,lng,species){
 // Judge each spot at the same 6-decimal precision the signal is published with.
 const h=random(hash(id+':habitat')),round=v=>+v.toFixed(6),spot=(a,b)=>({lat:round(a),lng:round(b),h:habitatAt(round(a),round(b))});
 const spots=[spot(lat,lng)];
 for(let i=1;i<habitatSamples;i++)spots.push(spot((row+.15+h()*.7)*cellLat,(col+.15+h()*.7)*cellLng));
 if(spots.every(s=>s.h===null))return null;
 const shore=spots.some(s=>isShore(s.h)),open=spots.every(s=>s.h===null||isWater(s.h));
 const odds=shore?shoreChance:open?openWaterChance:chance;
 const can=id=>spots.some(s=>fits(SPECIES[id].habitat,s.h));
 // A land roll on open water becomes a winged or water Kaiku; never a wolf on a lake.
 if(!can(species))species=Object.keys(SPECIES).find(k=>SPECIES[k].habitat!=='land'&&can(k));
 if(!species)return {none:true};
 const fit=spots.filter(s=>fits(SPECIES[species].habitat,s.h)),edge=fit.filter(s=>isShore(s.h));
 const pickShore=edge.length&&h()<shorePreference;
 const location=pickShore?edge[Math.floor(h()*edge.length)]:fit[0];
 return {odds,species,location};
}

export function occurrencesIn([w,s,e,n],now){
 const [r0,c0]=cellOf(s,w),[r1,c1]=cellOf(n,e);
 if((r1-r0+1)*(c1-c0+1)>maxCells)return [];
 const window=windowOf(now),out=[];
 for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const o=occurrence(r,c,window);if(o)out.push(o);}
 return out;
}
export const speciesOf=o=>SPECIES[o.species];
