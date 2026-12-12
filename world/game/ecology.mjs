// Shared Kaiku ecology for the pilot. Occurrences derive ONLY from world version,
// a fixed geographic cell and the UTC time window: never from a player, device,
// camera centre or refresh. Every player sees the same species, form, quality and spot.
// A future server materializes the same function and signs the result.
import {GAME,WORLD_VERSION} from './config.mjs';
import {SPECIES} from './species.mjs';

export function hash(text){
 let h=2166136261;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
 return h>>>0;
}
function random(seed){
 let a=seed;
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
}
const {cellLat,cellLng,windowMs,chance,maxCells}=GAME.spawn;
export const windowOf=now=>Math.floor(now/windowMs);
export const cellOf=(lat,lng)=>[Math.floor(lat/cellLat),Math.floor(lng/cellLng)];

// Local solar hour from UTC and longitude, so nocturnal Kaiku follow real night anywhere.
export function solarHour(now,lng){return(((now/3600000)+lng/15)%24+24)%24;}

export function occurrence(row,col,window){
 const id=`kaiku:${WORLD_VERSION}:${row}:${col}:${window}`;
 const r=random(hash(id));
 if(r()>=chance)return null;
 const lat=(row+.15+r()*.7)*cellLat,lng=(col+.15+r()*.7)*cellLng;
 const hour=solarHour(window*windowMs+windowMs/2,lng),night=hour<6||hour>=20,roll=r();
 const species=roll<(night?.25:.10)?'VEILMOTH':roll<(night?.60:.45)?'FLINTAIL':'MOSSWAKE';
 return {id,species,quality:Math.floor(r()*16),level:1+Math.floor(r()*5),
  location:{lat:+lat.toFixed(6),lng:+lng.toFixed(6)},
  expiresAt:(window+1)*windowMs,seed:hash(id+':pattern')};
}

export function occurrencesIn([w,s,e,n],now){
 const [r0,c0]=cellOf(s,w),[r1,c1]=cellOf(n,e);
 if((r1-r0+1)*(c1-c0+1)>maxCells)return [];
 const window=windowOf(now),out=[];
 for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const o=occurrence(r,c,window);if(o)out.push(o);}
 return out;
}
export const speciesOf=o=>SPECIES[o.species];
