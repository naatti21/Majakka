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
 drain:Object.freeze({id:'drain',name:'Drain',counter:'flare',text:'Feeds and heals'}),
 hush:Object.freeze({id:'hush',name:'Silenced',counter:null,text:'Cannot act this turn'})
});
const ACTS=['lash','shroud','drain'];
export const MOVES=Object.freeze({
 flare:Object.freeze({id:'flare',name:'Flare',stat:'resonance',text:'Stops Drain'}),
 pierce:Object.freeze({id:'pierce',name:'Pierce',stat:'sense',text:'Breaks Shroud'}),
 veil:Object.freeze({id:'veil',name:'Veil',stat:'grace',text:'Turns Lash back'}),
 burst:Object.freeze({id:'burst',name:'Beacon burst',stat:null,text:'All stats, cannot be stopped'})
});
// What talents and gear can change in a battle. Percentages are whole numbers.
const PLAIN=Object.freeze({light:0,damage:1,counter:0,guard:0,burst:0,weak:0,stats:0,rest:0,fuse:0,sun:0,mend:0,afterglow:0,harmony:0,spark:0,secondwind:0,abilities:Object.freeze([])});
// foe: a rift ({tier,aspect,seed}) or a beacon guard (own hp, hit, lean, boss).
// team: [{element,stats:{sense,grace,resonance}}].
export function openDuel(foe,team,perks={}){
 const p={...PLAIN,...perks},r=random(foe.seed),lean=foe.lean??[1,1,1],sum=lean.reduce((a,b)=>a+b),intents=[];
 while(intents.length<TURNS){
  let x=r()*sum,i=0;while(i<2&&(x-=lean[i])>=0)i++;const next=ACTS[i];
  // Never the same intent three times running: every duel asks for more than one answer.
  if(intents.length>1&&intents.at(-1)===next&&intents.at(-2)===next)continue;
  intents.push(next);
 }
 const tier=foe.hp?foe:RIFT_TIERS[foe.tier],crew=team.map(k=>({element:k.element,stats:Object.fromEntries(Object.entries(k.stats).map(([n,v])=>[n,Math.round(v*(1+p.stats/100))]))}));
 const light=Math.round(26+crew.reduce((s,k)=>s+k.stats.grace,0)*.25+p.light+p.harmony*new Set(crew.map(k=>k.element)).size);
 return {tier:foe.tier,aspect:foe.aspect,boss:Boolean(foe.boss),hit:tier.hit,intents,turn:0,hp:tier.hp,maxHp:tier.hp,light,maxLight:light,burst:Math.min(BURST_AT-p.fuse,p.spark),last:null,
  team:crew,damage:p.damage,perks:p,used:[],wind:p.secondwind>0,result:null};
}
export const burstAt=d=>BURST_AT-d.perks.fuse;
export const raging=d=>d.boss&&d.hp<=d.maxHp/2;
// What a move would do right now. The screen shows exactly these numbers before the tap.
export function forecast(d,slot,move){
 const k=d.team[slot];if(!k||!MOVES[move]||d.result)return null;
 // A lone Kaiku has nobody to swap with, so it does not tire.
 const p=d.perks,intent=d.intents[d.turn],counter=move==='burst'||INTENTS[intent].counter===move;
 const tired=d.last===slot&&d.team.length>1,aff=affinity(k.element,d.aspect),bite=d.hit*(raging(d)?1.4:1)*(1-Math.min(60,p.guard)/100);
 let hit=move==='burst'?(k.stats.sense+k.stats.grace+k.stats.resonance)*.95*(1+p.burst/100):k.stats[MOVES[move].stat]*(counter?1.5*(1+p.counter/100):intent==='hush'?1.1:.8);
 if(intent==='shroud'&&!counter)hit*=.4;
 hit=Math.max(1,Math.round(hit*aff*(aff>1?1+p.weak/100:1)*(tired?Math.min(1,.6+p.rest/100):1)*d.damage));
 const hurt=counter||intent==='hush'?0:Math.max(1,Math.round(intent==='lash'?bite:bite*.4));
 const heal=!counter&&intent==='drain'?Math.round(d.maxHp*.09):0;
 return {hit,hurt,heal,counter,tired:tired&&p.rest<40,affinity:aff,ready:move!=='burst'||d.burst>=burstAt(d)};
}
export const abilityValue=(d,id)=>id==='sunlance'?Math.round(d.team.reduce((s,k)=>s+k.stats.sense+k.stats.grace+k.stats.resonance,0)*.45*(1+d.perks.sun/100)*d.damage):id==='mend'?Math.round(d.maxLight*(.35+d.perks.mend/100)):0;
// Abilities come from talents. Each works once a battle and does not use up a turn.
function useAbility(d,id){
 if(!d.perks.abilities.includes(id))throw Error('You have not learned that ability.');
 if(d.used.includes(id))throw Error('That ability is spent for this battle.');
 const n={...d,used:[...d.used,id]},v=abilityValue(d,id);
 if(id==='sunlance'){n.hp=Math.max(0,d.hp-v);if(!n.hp)n.result='won';}
 if(id==='mend')n.light=Math.min(d.maxLight,d.light+v);
 if(id==='hush')n.intents=d.intents.map((x,i)=>i===d.turn?'hush':x);
 return n;
}
// How well the blow was timed on screen: late, clean or perfect.
export const TIMING=Object.freeze([.85,1,1.25]);
export function playTurn(d,slot,move,timing=1){
 if(d.result)throw Error('The duel was already over.');
 if(slot==='keeper')return useAbility(d,move);
 const f=forecast(d,slot,move);
 if(!f)throw Error('That move is not possible.');
 if(!f.ready)throw Error('The burst is not charged yet.');
 if(!TIMING[timing])throw Error('Invalid timing.');
 const hit=Math.max(1,Math.round(f.hit*TIMING[timing]));
 const n={...d,turn:d.turn+1,last:slot,hp:Math.max(0,d.hp-hit),light:Math.max(0,d.light-f.hurt),
  burst:move==='burst'?0:Math.min(burstAt(d),d.burst+(f.counter?1:0))};
 if(f.counter&&move!=='burst')n.light=Math.min(d.maxLight,n.light+d.perks.afterglow);
 if(n.light<=0&&d.wind){n.light=1;n.wind=false;}
 if(n.hp>0)n.hp=Math.min(n.maxHp,n.hp+f.heal);
 n.result=n.hp<=0?'won':n.light<=0||n.turn>=TURNS?'lost':null;
 return n;
}
export function replay(rift,team,perks,moves){
 let d=openDuel(rift,team,perks);
 for(const m of moves){if(d.result)throw Error('The duel was already over.');d=playTurn(d,m?.[0],m?.[1],m?.[2]);}
 return d;
}
export const duelist=(k,stats)=>({element:SPECIES[k.species].element,stats});
