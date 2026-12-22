// Three small orders for the day. Same for everyone, no streaks and nothing lost by skipping.
import {WORLD_VERSION} from './config.mjs';
import {hash,random} from './random.mjs';
import {dayOf} from './journeys.mjs';
const order=o=>Object.freeze(o);
export const ORDERS=Object.freeze([
 order({id:'bond2',group:'kaiku',title:'Bond two Kaiku',event:'bond',goal:2}),
 order({id:'perfect',group:'kaiku',title:'Finish a perfect encounter',event:'perfect',goal:1}),
 order({id:'echo',group:'kaiku',title:'Repeat an echo call',event:'mode:echo',goal:1}),
 order({id:'trace',group:'kaiku',title:'Follow a moving light',event:'mode:trace',goal:1}),
 order({id:'approach',group:'kaiku',title:'Walk up to a shy Kaiku',event:'mode:approach',goal:1}),
 order({id:'rift',group:'gloom',title:'Clear a Gloom rift',event:'rift',goal:1}),
 order({id:'counter',group:'gloom',title:'Counter the Gloom four times',event:'counter',goal:4}),
 order({id:'burst',group:'gloom',title:'Release a Beacon burst',event:'burst',goal:1}),
 order({id:'journey',group:'keeper',title:'Bring a journey home',event:'journey',goal:1}),
 order({id:'channel',group:'keeper',title:'Channel Lumen',event:'channel',goal:1}),
 order({id:'depart',group:'keeper',title:'Send a Kaiku on a journey',event:'depart',goal:1})
]);
export const ORDER_REWARD=Object.freeze({xp:80,shards:1,allShards:3});
export function ordersFor(now){
 const r=random(hash(`orders:${WORLD_VERSION}:${dayOf(now)}`));
 return ['kaiku','gloom','keeper'].map(g=>{const list=ORDERS.filter(o=>o.group===g);return list[Math.floor(r()*list.length)];});
}
// Yesterday's counters never leak into today.
export const todayOf=(g,now)=>g.daily.day===dayOf(now)?g.daily:{day:dayOf(now),counts:{},done:[]};
