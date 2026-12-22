// Gloom rifts: shared, deterministic places where the dark gathers for two hours, and the
// pure turn-by-turn duel that clears them. The reducer replays the chosen moves with the
// player's own Kaiku, so the screen can never award a win the rules did not produce.
import {WORLD_VERSION} from './config.mjs';
import {SPECIES,ELEMENTS,affinity} from './species.mjs';
import {hash,random,weighted} from './random.mjs';
import {habitatAt,isWater} from './terrain.mjs';
import {skyAt,SKY_MS} from './sky.mjs';

const CELL_LAT=.009,CELL_LNG=.019,CHANCE=.4,MAX_CELLS=240;
export const RIFT_TIERS=Object.freeze({
 1:Object.freeze({name:'Dim rift',hp:120,hit:9,shards:2,xp:120}),
 2:Object.freeze({name:'Deep rift',hp:260,hit:13,shards:4,xp:220}),
 3:Object.freeze({name:'Abyssal rift',hp:400,hit:18,shards:7,xp:400})
});
export const riftWindow=now=>Math.floor(now/SKY_MS);
export function rift(row,col,window){
 const id=`gloom:${WORLD_VERSION}:${row}:${col}:${window}`,r=random(hash(id));
 if(r()>=CHANCE)return null;
 const tierRoll=r(),aspect=ELEMENTS[Math.floor(r()*ELEMENTS.length)];
 let at=null;
 for(let i=0;i<8;i++){
  const lat=+((row+.1+r()*.8)*CELL_LAT).toFixed(6),lng=+((col+.1+r()*.8)*CELL_LNG).toFixed(6);
  if(!isWater(habitatAt(lat,lng))){at={lat,lng};break;}
 }
 if(!at)return null;
 const storm=skyAt(at.lat,at.lng,window*SKY_MS).id==='storm';
 const tier=Math.min(3,weighted([[1,60],[2,27],[3,13]],tierRoll)+(storm?1:0));
 return {id,tier,aspect,storm,location:at,expiresAt:(window+1)*SKY_MS,seed:hash(id+':duel')};
}
export function riftsIn([w,s,e,n],now){
 const r0=Math.floor(s/CELL_LAT),r1=Math.floor(n/CELL_LAT),c0=Math.floor(w/CELL_LNG),c1=Math.floor(e/CELL_LNG),out=[];
 if((r1-r0+1)*(c1-c0+1)>MAX_CELLS)return out;
 for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const o=rift(r,c,riftWindow(now));if(o)out.push(o);}
 return out;
}
export const parseRift=id=>{const m=/^gloom:([^:]+):(-?\d+):(-?\d+):(\d+)$/.exec(id??'');return m&&m[1]===WORLD_VERSION?rift(+m[2],+m[3],+m[4]):null;};

// ---- duel -------------------------------------------------------------------------
export const TURNS=8,TEAM_SIZE=3,BURST_AT=3;
export const INTENTS=Object.freeze({
 lash:Object.freeze({id:'lash',name:'Lash',counter:'veil',text:'Strikes at your light'}),
 shroud:Object.freeze({id:'shroud',name:'Shroud',counter:'pierce',text:'Hides from most harm'}),
 drain:Object.freeze({id:'drain',name:'Drain',counter:'flare',text:'Feeds and heals'})
});
export const MOVES=Object.freeze({
 flare:Object.freeze({id:'flare',name:'Flare',stat:'resonance',text:'Stops Drain'}),
 pierce:Object.freeze({id:'pierce',name:'Pierce',stat:'sense',text:'Breaks Shroud'}),
 veil:Object.freeze({id:'veil',name:'Veil',stat:'grace',text:'Turns Lash back'}),
 burst:Object.freeze({id:'burst',name:'Beacon burst',stat:null,text:'All stats, cannot be stopped'})
});
// team: [{element,stats:{sense,grace,resonance}}]. perks: {light,damage}.
export function openDuel(rift,team,perks={}){
 const r=random(rift.seed),kinds=Object.keys(INTENTS),intents=[];
 while(intents.length<TURNS){
  const next=kinds[Math.floor(r()*3)];
  // Never the same intent three times running: every duel asks for more than one answer.
  if(intents.length>1&&intents.at(-1)===next&&intents.at(-2)===next)continue;
  intents.push(next);
 }
 const tier=RIFT_TIERS[rift.tier],light=Math.round(26+team.reduce((s,k)=>s+k.stats.grace,0)*.25+(perks.light??0));
 return {tier:rift.tier,aspect:rift.aspect,intents,turn:0,hp:tier.hp,maxHp:tier.hp,light,maxLight:light,burst:0,last:null,
  team:team.map(k=>({element:k.element,stats:{...k.stats}})),damage:perks.damage??1,result:null};
}
// What a move would do right now. The screen shows exactly these numbers before the tap.
export function forecast(d,slot,move){
 const k=d.team[slot];if(!k||!MOVES[move]||d.result)return null;
 const intent=d.intents[d.turn],tier=RIFT_TIERS[d.tier],counter=move==='burst'||INTENTS[intent].counter===move;
 const tired=d.last===slot,aff=affinity(k.element,d.aspect);
 let hit=move==='burst'?(k.stats.sense+k.stats.grace+k.stats.resonance)*.95:k.stats[MOVES[move].stat]*(counter?1.5:.8);
 if(intent==='shroud'&&!counter)hit*=.4;
 hit=Math.max(1,Math.round(hit*aff*(tired?.6:1)*d.damage));
 const hurt=counter?0:intent==='lash'?tier.hit:Math.round(tier.hit*.4);
 const heal=!counter&&intent==='drain'?Math.round(tier.hp*.09):0;
 return {hit,hurt,heal,counter,tired,affinity:aff,ready:move!=='burst'||d.burst>=BURST_AT};
}
export function playTurn(d,slot,move){
 const f=forecast(d,slot,move);
 if(!f)throw Error('That move is not possible.');
 if(!f.ready)throw Error('The burst is not charged yet.');
 const n={...d,turn:d.turn+1,last:slot,hp:Math.max(0,d.hp-f.hit),light:Math.max(0,d.light-f.hurt),
  burst:move==='burst'?0:Math.min(BURST_AT,d.burst+(f.counter?1:0))};
 if(n.hp>0)n.hp=Math.min(n.maxHp,n.hp+f.heal);
 n.result=n.hp<=0?'won':n.light<=0||n.turn>=TURNS?'lost':null;
 return n;
}
export function replay(rift,team,perks,moves){
 let d=openDuel(rift,team,perks);
 for(const m of moves){if(d.result)throw Error('The duel was already over.');d=playTurn(d,m?.[0],m?.[1]);}
 return d;
}
export const duelist=(k,stats)=>({element:SPECIES[k.species].element,stats});
