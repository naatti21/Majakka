// World sky: a shared, fictional two-hour condition per large region. It changes who is
// about, how encounters feel and how bold the Gloom is. It is not a real weather report.
import {WORLD_VERSION} from './config.mjs';
import {hash,random,weighted} from './random.mjs';

export const SKY_MS=2*3600000;
export const SKIES=Object.freeze({
 clear:Object.freeze({id:'clear',name:'Clear sky',icon:'☾',effect:'Calm signals. Every Kaiku keeps its usual habits.',arc:0,xp:1,boost:{}}),
 mist:Object.freeze({id:'mist',name:'Mist',icon:'≋',effect:'Signals are harder to read, but worth 40% more XP. Veilmoths and water Kaiku gather.',arc:-8,xp:1.4,
  boost:{VEILMOTH:2,RILLTIDE:1.6,FATHOMPIKE:2.2}}),
 snow:Object.freeze({id:'snow',name:'Snowfall',icon:'❄',effect:'Rimehoots call and Flintails run. Encounters give 10% more XP.',arc:0,xp:1.1,
  boost:{RIMEHOOT:2.6,FLINTAIL:1.5,EMBERTUFT:.6}}),
 storm:Object.freeze({id:'storm',name:'Storm',icon:'ϟ',effect:'Embertufts are out. Gloom rifts grow one tier and leave extra shards.',arc:0,xp:1.15,
  boost:{EMBERTUFT:2.6,FLINTAIL:1.3,VEILMOTH:.5}}),
 aurora:Object.freeze({id:'aurora',name:'Aurora',icon:'✧',effect:'The rare come close. Only now can an Aurorhind appear. 25% more XP.',arc:6,xp:1.25,
  boost:{RIMEHOOT:1.7,VEILMOTH:1.4,FATHOMPIKE:1.6,AURORHIND:1}})
});
// Local solar hour from UTC and longitude, so night follows the real night anywhere.
export function solarHour(now,lng){return(((now/3600000)+lng/15)%24+24)%24;}
export const isNight=(now,lng)=>{const h=solarHour(now,lng);return h<6||h>=20;};
export const skyWindow=now=>Math.floor(now/SKY_MS);
const cache=new Map();
export function skyAt(lat,lng,now){
 const w=skyWindow(now),row=Math.floor(lat/2),col=Math.floor(lng/4),key=row+':'+col+':'+w;
 let id=cache.get(key);
 if(!id){
  const mid=w*SKY_MS+SKY_MS/2,month=new Date(mid).getUTCMonth(),north=(row+.5)*2;
  const dark=isNight(mid,(col+.5)*4),winter=(north>=50&&(month>=10||month<=2))||(north<=-50&&month>=4&&month<=8);
  const r=random(hash(`sky:${WORLD_VERSION}:${key}`));
  id=weighted([['clear',34],['mist',20],['snow',winter?22:0],['storm',winter?9:20],['aurora',dark?(Math.abs(north)>=55?26:8):0]],r());
  if(cache.size>200)cache.clear();
  cache.set(key,id);
 }
 return {...SKIES[id],endsAt:(w+1)*SKY_MS};
}
