// Keeper's gear: a lantern, a cloak and a charm. An item is rolled once from a seed and stored
// whole, so later balance changes never touch what a player already carries.
import {random} from './random.mjs';
const f=Object.freeze;
export const SLOTS=f({
 lantern:f({name:'Lantern',empty:'Raises your damage. Freed beacons leave lanterns.'}),
 cloak:f({name:'Cloak',empty:'Keeps your light burning longer.'}),
 charm:f({name:'Charm',empty:'Luck, learning and travel.'})
});
export const RARITIES=f([
 f({name:'Worn',color:'#b9c2cc',cloak:'#77706a',power:1}),f({name:'Fine',color:'#7fd88a',cloak:'#4f8f5a',power:1.25}),f({name:'Rare',color:'#6db7ff',cloak:'#3f74b8',power:1.55}),
 f({name:'Storied',color:'#c493ff',cloak:'#7a4fc0',power:1.9}),f({name:'Legendary',color:'#ffb347',cloak:'#c9622a',power:2.4})
]);
// stat -> how it reads on a card
export const STATS=f({
 damage:f({text:v=>`+${v}% damage`}),light:f({text:v=>`+${v} light`}),counter:f({text:v=>`Counters +${v}%`}),burst:f({text:v=>`Beacon burst +${v}%`}),
 guard:f({text:v=>`${v}% less harm`}),weak:f({text:v=>`+${v}% against a weak element`}),stats:f({text:v=>`Kaiku stats +${v}%`}),mend:f({text:v=>`Mend +${v}%`}),
 xp:f({text:v=>`+${v}% experience`}),find:f({text:v=>`+${v}% gear luck`}),journey:f({text:v=>`Journeys +${v}%`}),arc:f({text:v=>`Tune window +${v}°`}),ease:f({text:v=>`Meetings ${v}% more forgiving`}),
 spark:f({text:v=>`Battles start with ${v} burst charge${v===1?'':'s'}`}),secondwind:f({text:()=>'Once a battle your light stays at 1'}),charges:f({text:v=>`+${v} remote listening charges`})
});
const MAIN=f({lantern:['damage',4,.75],cloak:['light',4,.9],charm:['find',5,.8]});
const EXTRA=f({
 lantern:[['counter',4,.5],['burst',8,1],['weak',4,.5],['light',3,.4]],
 cloak:[['guard',3,.3],['mend',5,.6],['stats',2,.2],['damage',2,.3]],
 charm:[['xp',3,.3],['journey',6,.7],['arc',3,.25],['ease',4,.35]]
});
const UNIQUE=f({lantern:['spark',2,'The First Lamp'],cloak:['secondwind',1,'Cloak of the Last Watch'],charm:['charges',2,'Whistle of the North Wind']});
const NOUN=f({lantern:['Harbour lamp','Storm lantern','Ice-road lantern','Pier light'],cloak:['Oilskin','Wool cloak','Frost mantle','Pilot’s coat'],charm:['Brass compass','Bone whistle','Amber bead','Sea-glass eye']});
const EPITHET=f({counter:'of answers',burst:'of the flare',weak:'of signs',light:'of long nights',guard:'of the breakwater',mend:'of embers',stats:'of the pack',damage:'of white fire',xp:'of old logs',journey:'of far roads',arc:'of clear tones',ease:'of soft steps'});
export const BAG=30,TEMPER_MAX=3;
export function rollItem(seed,level,{luck=0,least=0}={}){
 const r=random(seed>>>0),roll=r()/(1+luck/100),slot=Object.keys(SLOTS)[Math.floor(r()*3)];
 const rarity=Math.max(least,roll<.012?4:roll<.06?3:roll<.2?2:roll<.5?1:0),shape=Math.floor(r()*4);
 const worth=([,base,grow])=>Math.max(1,Math.round((base+grow*(level-1))*RARITIES[rarity].power*(.9+r()*.2)));
 const stats={[MAIN[slot][0]]:worth(MAIN[slot])},pool=[...EXTRA[slot]],named=[];
 for(let i=0;i<Math.min(3,rarity);i++){const x=pool.splice(Math.floor(r()*pool.length),1)[0];stats[x[0]]=(stats[x[0]]??0)+worth(x);named.push(x[0]);}
 if(stats.guard)stats.guard=Math.min(25,stats.guard);
 let name=NOUN[slot][shape]+(named.length?' '+EPITHET[named[0]]:'');
 if(rarity===4){const [k,v,n]=UNIQUE[slot];stats[k]=v;name=n;}
 return {slot,rarity,shape,level,temper:0,name,stats};
}
// Tempering adds a tenth of every number per step. One-off effects do not grow.
const FIXED=new Set(['spark','secondwind','charges']);
export const statsOfItem=i=>Object.fromEntries(Object.entries(i.stats).map(([k,v])=>[k,FIXED.has(k)?v:Math.round(v*(1+.1*i.temper))]));
export const scoreOf=i=>Math.round((10+i.level*2.2)*RARITIES[i.rarity].power*(1+.1*i.temper));
export const temperCost=i=>(i.temper+1)*(i.rarity+1);
export const salvage=i=>1+i.rarity+Math.floor(i.temper/2);
const count=v=>Number.isSafeInteger(v)&&v>=0;
export const validItem=i=>Boolean(i&&typeof i.id==='string'&&i.id.length<80&&SLOTS[i.slot]&&RARITIES[i.rarity]&&count(i.level)&&count(i.shape)&&i.shape<4&&count(i.temper)&&i.temper<=TEMPER_MAX&&
 typeof i.name==='string'&&i.name.length<80&&i.stats&&Object.entries(i.stats).every(([k,v])=>STATS[k]&&count(v)&&v<1000));
