// What holds a dark beacon. Every place and great beacon has one guard, decided by the beacon's
// public id alone, so all players meet the same one. Winning the battle lights the beacon.
import {hash,random} from './random.mjs';
import {ELEMENTS} from './species.mjs';
const f=Object.freeze;
// lean: how often the guard lashes, shrouds and drains.
export const GUARDS=f({
 murk:f({name:'Murk',text:'Plain hunger. No habits worth fearing.',lean:[3,3,3],hp:1,hit:1}),
 thornshade:f({name:'Thornshade',text:'Lashes out more than the others.',lean:[6,2,2],hp:.92,hit:1.15}),
 fogback:f({name:'Fogback',text:'Hides behind its shroud and wears you down.',lean:[2,6,2],hp:1.1,hit:.95}),
 leechlight:f({name:'Leechlight',text:'Drinks light to heal itself.',lean:[2,2,6],hp:1,hit:1}),
 nightwarden:f({name:'Nightwarden',text:'Keeper of a great beacon. Strikes harder once half beaten.',lean:[4,3,3],hp:1.3,hit:1.1,boss:true})
});
const COMMON=['murk','thornshade','fogback','leechlight'];
export const MAX_GUARD=20;
export function guardOf(node){
 if(!node?.id||node.grade==='wayside')return null;
 const r=random(hash('guard:'+node.id)),great=node.grade==='great';
 const level=great?5+Math.floor(r()*9):node.grade?1+Math.floor(r()**1.7*9):1+Math.floor(r()*4);
 const kind=great?'nightwarden':COMMON[Math.floor(r()*4)],k=GUARDS[kind];
 return {id:'guard:'+node.id,kind,level,boss:great,name:k.name,aspect:ELEMENTS[Math.floor(r()*5)],lean:k.lean,seed:hash('guard:'+node.id+':duel'),
  hp:Math.round((44+30*level+level*level*1.3)*k.hp),hit:Math.round((6+1.9*level)*k.hit),
  xp:Math.round((150+35*level)*(great?1.5:1)),shards:Math.floor(level/3)+(great?3:0)};
}
// How a guard compares with the Keeper, for a colour and one word on the map.
export const danger=(guard,keeperLevel)=>guard.level<=keeperLevel+1?'fair':guard.level<=keeperLevel+4?'hard':'deadly';
