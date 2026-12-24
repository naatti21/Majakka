// The Keeper's three talent trees. Each talent has a column and a row; a row opens when enough
// points are spent in its own tree, and an arrow (`needs`) asks for the talent above it at full
// rank. `effect` values are per rank and are summed with gear in progress.mjs (effectsOf).
// Eight ids are older than the trees and keep their meaning, so saved ranks still count.
const t=(id,tree,col,row,max,name,text,effect,more={})=>Object.freeze({id,tree,col,row,max,name,text,effect:Object.freeze(effect),...more});
export const TREES=Object.freeze([
 Object.freeze({id:'flame',name:'Flame',motto:'Strike harder, break the Gloom',color:'#ffb454'}),
 Object.freeze({id:'hearth',name:'Hearth',motto:'Stronger Kaiku, steadier light',color:'#8fd98a'}),
 Object.freeze({id:'horizon',name:'Horizon',motto:'See further, find more',color:'#74c8f2'})
]);
export const ROW_POINTS=2;          // points in the tree for each row further down
export const ABILITIES=Object.freeze({
 sunlance:Object.freeze({id:'sunlance',name:'Sunlance',icon:'lance',text:'Your whole team strikes at once'}),
 mend:Object.freeze({id:'mend',name:'Mend',icon:'mend',text:'Restore part of your light'}),
 hush:Object.freeze({id:'hush',name:'Hush',icon:'hush',text:'The Gloom loses this turn'})
});
export const TALENTS=Object.freeze([
 // Flame
 t('gloomcraft','flame',0,0,3,'Gloomcraft','+8% damage',{damage:8}),
 t('warding','flame',2,0,3,'Warding','+7 light in battle',{light:7}),
 t('riposte','flame',0,1,3,'Riposte','Counters hit 8% harder',{counter:8},{needs:'gloomcraft'}),
 t('sunlance','flame',1,1,1,'Sunlance','Ability: once a battle your whole team strikes at once, without using a turn',{},{ability:'sunlance'}),
 t('bulwark','flame',2,1,3,'Bulwark','Take 8% less harm',{guard:8},{needs:'warding'}),
 t('quickfuse','flame',0,2,1,'Quick fuse','Beacon burst is ready after two counters',{fuse:1},{needs:'riposte'}),
 t('whitefire','flame',1,2,2,'White fire','Sunlance hits 30% harder',{sun:30},{needs:'sunlance'}),
 t('afterglow','flame',2,2,2,'Afterglow','Each counter restores 3 light',{afterglow:3}),
 t('elements','flame',0,3,2,'Read the dark','+10% damage against an element you are strong against',{weak:10}),
 t('secondwind','flame',2,3,1,'Second wind','Once a battle your light stays at 1 instead of going out',{secondwind:1},{needs:'afterglow'}),
 t('dawnbreaker','flame',1,4,1,'Dawnbreaker','Beacon burst deals double damage',{burst:100},{keystone:true}),
 // Hearth
 t('bonding','hearth',0,0,3,'Bonding','Your companion gains 25% more experience',{companion:25}),
 t('pack','hearth',2,0,3,'Pack sense','All your Kaiku fight with 5% higher stats',{stats:5}),
 t('kinship','hearth',0,1,3,'Kinship','Journeys bring back 15% more',{journey:15},{needs:'bonding'}),
 t('mend','hearth',1,1,1,'Mend','Ability: once a battle restore 35% of your light, without using a turn',{},{ability:'mend'}),
 t('restless','hearth',2,1,1,'Restless','A tired Kaiku strikes at 80% instead of 60%',{rest:20},{needs:'pack'}),
 t('mentor','hearth',0,2,2,'Mentor','New Kaiku join one level higher',{mentor:1}),
 t('warmhands','hearth',1,2,2,'Warm hands','Mend restores 15% more',{mend:15},{needs:'mend'}),
 t('drill','hearth',2,2,2,'Drill','Your team earns 25% more experience from battles',{drill:25}),
 t('thrift','hearth',0,3,2,'Gentle parting','A released Kaiku leaves 1 more essence',{essence:1},{needs:'mentor'}),
 t('harmony','hearth',2,3,2,'Harmony','+4 light for every different element in the team',{harmony:4}),
 t('onepack','hearth',1,4,1,'One pack','Your Kaiku never tire',{rest:40},{keystone:true}),
 // Horizon
 t('tracking','horizon',0,0,3,'Tracking','Tune windows are 8° wider when you meet a Kaiku',{arc:8}),
 t('weaving','horizon',2,0,3,'Weaving','Threads of light reach 1 km further',{link:1}),
 t('stillness','horizon',0,1,3,'Stillness','Echo, follow and approach are 12% more forgiving',{ease:12},{needs:'tracking'}),
 t('hush','horizon',1,1,1,'Hush','Ability: once a battle the Gloom loses its turn, without using yours',{},{ability:'hush'}),
 t('veilcraft','horizon',2,1,3,'Veilcraft','+1 remote listening charge',{charges:1}),
 t('lucky','horizon',0,2,3,'Finder’s eye','Better odds for rare gear',{find:12}),
 t('wellspring','horizon',2,2,2,'Wellspring','Channeling gives 1 more Lumen',{channel:1},{needs:'veilcraft'}),
 t('chronicle','horizon',0,3,2,'Chronicle','+6% experience from everything',{xp:6}),
 t('network','horizon',2,3,2,'Living network','+3% damage for each closed field, up to five',{network:3}),
 t('lighthouse','horizon',1,4,1,'Lighthouse keeper','Every beacon you win back starts at level 2',{lighthouse:1},{keystone:true})
]);
export const TALENT=Object.freeze(Object.fromEntries(TALENTS.map(x=>[x.id,x])));
export const treePoints=(ranks,tree)=>TALENTS.reduce((s,x)=>s+(x.tree===tree?ranks[x.id]??0:0),0);
export const spentPoints=ranks=>TALENTS.reduce((s,x)=>s+(ranks[x.id]??0),0);
// Why a talent cannot take a point yet, in the player's words, or null when it can.
export function talentLock(ranks,id){
 const x=TALENT[id];if(!x)return 'Unknown talent.';
 if((ranks[id]??0)>=x.max)return 'Talent already at maximum rank.';
 const need=x.row*ROW_POINTS,have=treePoints(ranks,x.tree);
 if(have<need)return `Spend ${need-have} more point${need-have===1?'':'s'} in ${TREES.find(r=>r.id===x.tree).name} first.`;
 if(x.needs&&(ranks[x.needs]??0)<TALENT[x.needs].max)return `Needs ${TALENT[x.needs].name} at full rank.`;
 return null;
}
