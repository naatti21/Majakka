// Majakka World Loop v1.1 — provisional balance for the local pilot.
// Every number here is a PROPOSAL for playtesting, not owner-approved balance.
// Wallet start/cap/channel/earning caps stay in game-rules/balance-config.json.
import balance from '../../game-rules/balance-config.json' with {type:'json'};
const P=balance.parameters;

export const WORLD_VERSION='majakka-world-1.1-pilot';
export const GAME=Object.freeze({
 awakenCost:P.node_attune_lumen,        // 2 Lumen, existing Gate 1 candidate
 linkCost:P.weave_lumen,                // 2 Lumen, existing Gate 1 candidate
 linkRangeKm:3,                         // local pilot range before Weaving talent
 weavingRangeKm:1,                      // +1 km per Weaving rank
 spawn:{cellLat:.002,cellLng:.004,windowMs:20*60000,chance:.45,maxCells:600,
  // Habitat: shore cells are livelier, open water only hosts winged and water Kaiku, more thinly.
  shoreChance:.62,openWaterChance:.1,shorePreference:.7,habitatSamples:12},
 tendMs:4*3600000,                      // a tended beacon rests this long
 nearMeters:80,                         // GPS proximity: free encounter, no charge
 remoteCharges:5,remoteRechargeMs:2*3600000,
 encounter:{rounds:3,needed:2},
 guardianChannelBonus:1,guardianBonusCap:3,
 xp:{encounter:100,perfect:50,miss:20,awaken:150,link:200,field:400,study:50,visit:120,mission:100,discovery:120,raise:120,tend:60},
 companionShare:.5,
 kaikuMaxLevel:20,
 essencePerRelease:3,evolveEssence:10,evolveLevel:5,
 talentRanks:3,
 beaconMax:3,raiseShards:{2:4,3:9},      // shards to raise a beacon to level 2 and 3
 giftCap:6                              // counted beacon levels per family
});

// Four paths of two talents, three ranks each: 24 points, no classes, free reset.
export const TALENTS=Object.freeze([
 {id:'tracking',path:'Seeker',name:'Tracking',effect:'Resonance window +8° per rank'},
 {id:'stillness',path:'Seeker',name:'Stillness',effect:'Echo, light and approach rounds 12% more forgiving per rank'},
 {id:'bonding',path:'Friend',name:'Bonding',effect:'Companion gains +25% experience per rank'},
 {id:'kinship',path:'Friend',name:'Kinship',effect:'Journeys bring back 15% more per rank'},
 {id:'weaving',path:'Weaver',name:'Weaving',effect:'Link range +1 km per rank'},
 {id:'veilcraft',path:'Weaver',name:'Veilcraft',effect:'+1 remote listening charge per rank'},
 {id:'warding',path:'Warden',name:'Warding',effect:'Your team brings +7 light to a rift per rank'},
 {id:'gloomcraft',path:'Warden',name:'Gloomcraft',effect:'+8% damage against the Gloom per rank'}
]);

// Every beacon family gives its own gift. Each beacon level counts once, up to the cap.
export const GIFTS=Object.freeze({
 Archive:{per:3,unit:'%',text:'more XP from encounters'},
 Grove:{per:5,unit:'%',text:'richer journeys'},
 Commons:{per:3,unit:'',text:'light for your team in rifts'},
 Prism:{per:2,unit:'°',text:'wider resonance windows'},
 Relay:{per:.25,unit:' km',text:'link range'},
 Observer:{per:.5,unit:'',text:'remote listening charges'}
});

// Cumulative XP needed to reach a player level: L2 250, L3 750, L4 1500, L5 2500 …
export const xpForLevel=level=>125*(level-1)*level;
export function levelOf(xp){let l=1;while(xpForLevel(l+1)<=xp)l++;return l;}
export const kaikuXpForLevel=level=>50*(level-1)*level;
export function kaikuLevelOf(xp){let l=1;while(l<GAME.kaikuMaxLevel&&kaikuXpForLevel(l+1)<=xp)l++;return l;}

// Four chapters. `test` missions are read from the saved world, so earlier progress counts.
export const CHAPTERS=Object.freeze(['First Light','Into the Gloom','The Living Atlas','Keeper of the North']);
const kinds=(g,key)=>new Set(g.kaiku.map(k=>k[key])).size;
export const MISSIONS=Object.freeze([
 {id:'awaken',chapter:0,title:'Awaken your first Node',hint:'Pick a glowing landmark and spend 2 Lumen.'},
 {id:'bond',chapter:0,title:'Answer a Kaiku signal',hint:'Tap a Kaiku on the map. Each species wants to be met in its own way.'},
 {id:'link',chapter:0,title:'Link two awakened Nodes',hint:'Open an awakened Node and weave a thread to another.'},
 {id:'field',chapter:0,title:'Close a Resonance field',hint:'Three linked Nodes form a field.'},
 {id:'talent',chapter:0,title:'Choose your first talent',hint:'Reach level 2 and spend a talent point.'},
 {id:'guardian',chapter:0,title:'Station a Guardian',hint:'Leave a second Kaiku to guard an awakened Node.'},
 {id:'rift',chapter:1,title:'Clear a Gloom rift',hint:'Find a dark vortex on the map or in Signals and answer its intent.',shards:2},
 {id:'journey',chapter:1,title:'Bring a journey home',hint:'Kaiku panel, Journeys: send a spare Kaiku travelling.',shards:2},
 {id:'onsite',chapter:1,title:'Light a beacon on the spot',hint:'Turn on GPS and walk to a beacon. Standing by it, lighting is free.',shards:3},
 {id:'raise',chapter:1,title:'Raise a beacon',hint:'Spend shards at an awakened Node to strengthen its gift.',shards:2,test:g=>Object.values(g.nodes).some(n=>n.level>=2)},
 {id:'team',chapter:1,title:'Clear a rift with three elements',hint:'Bring three Kaiku of different elements.',shards:3},
 {id:'dex5',chapter:2,title:'Bond five species',hint:'Look by the lakes, at night and under different skies.',shards:4,test:g=>Object.values(g.dex).filter(d=>d.bonded).length>=5},
 {id:'styles',chapter:2,title:'Master all four ways of meeting',hint:'Tune, echo, trace and approach: win a round of each.',shards:3,test:g=>g.styles.length>=4},
 {id:'evolve',chapter:2,title:'Evolve a Kaiku',hint:'Level 5 and 10 essence lead to Form II.',shards:4,test:g=>g.kaiku.some(k=>k.form>1)},
 {id:'luminous',chapter:2,title:'Bond a Luminous Kaiku',hint:'One signal in sixteen has a golden ring.',shards:4,test:g=>g.kaiku.some(k=>k.quality===15)},
 {id:'families',chapter:3,title:'Light three beacon families',hint:'Museums, bridges, towers, parks: each family has its own gift.',shards:3,test:g=>kinds({kaiku:Object.values(g.nodes)},'type')>=3},
 {id:'abyss',chapter:3,title:'Clear an Abyssal rift',hint:'Tier three. Bring a trained team and mind the elements.',shards:6},
 {id:'tend5',chapter:3,title:'Tend five beacons on foot',hint:'Each visit gives Lumen and XP. Bright beacons also leave shards.',shards:5,test:g=>g.tends>=5},
 {id:'fields3',chapter:3,title:'Close three fields',hint:'More beacons, more triangles. Threads may never cross.',shards:5,test:g=>Object.keys(g.fields).length>=3},
 {id:'aurorhind',chapter:3,title:'Meet the Aurorhind',hint:'Wait for an aurora, then watch the land closely.',shards:10,test:g=>Boolean(g.dex.AURORHIND?.bonded)}
]);
