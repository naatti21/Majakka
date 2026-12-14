// Majakka World Loop v1.0 — provisional balance for the local pilot.
// Every number here is a PROPOSAL for playtesting, not owner-approved balance.
// Wallet start/cap/channel/earning caps stay in game-rules/balance-config.json.
import balance from '../../game-rules/balance-config.json' with {type:'json'};
const P=balance.parameters;

export const WORLD_VERSION='majakka-world-1.0-pilot';
export const GAME=Object.freeze({
 awakenCost:P.node_attune_lumen,        // 2 Lumen, existing Gate 1 candidate
 linkCost:P.weave_lumen,                // 2 Lumen, existing Gate 1 candidate
 linkRangeKm:3,                         // local pilot range before Weaving talent
 weavingRangeKm:1,                      // +1 km per Weaving rank
 spawn:{cellLat:.002,cellLng:.004,windowMs:20*60000,chance:.45,maxCells:600,
  // Habitat: shore cells are livelier, open water only hosts winged/water Kaiku and rarely.
  shoreChance:.62,openWaterChance:.08,shorePreference:.7,habitatSamples:12},
 nearMeters:80,                         // GPS proximity: free encounter, no charge
 remoteCharges:5,remoteRechargeMs:2*3600000,
 encounter:{rounds:3,needed:2},
 guardianChannelBonus:1,guardianBonusCap:3,
 xp:{encounter:100,perfect:50,miss:20,awaken:150,link:200,field:400,study:50,visit:120,mission:100},
 companionShare:.5,
 kaikuMaxLevel:20,
 essencePerRelease:3,evolveEssence:10,evolveLevel:5,
 talentRanks:3
});

export const TALENTS=Object.freeze([
 {id:'tracking',name:'Tracking',effect:'Resonance window +8° per rank in Kaiku encounters'},
 {id:'bonding',name:'Bonding',effect:'Companion gains +25% experience per rank'},
 {id:'weaving',name:'Weaving',effect:'Link range +1 km per rank'},
 {id:'veilcraft',name:'Veilcraft',effect:'+1 remote listening charge per rank'}
]);

// Cumulative XP needed to reach a player level: L2 250, L3 750, L4 1500, L5 2500 …
export const xpForLevel=level=>125*(level-1)*level;
export function levelOf(xp){let l=1;while(xpForLevel(l+1)<=xp)l++;return l;}
export const kaikuXpForLevel=level=>50*(level-1)*level;
export function kaikuLevelOf(xp){let l=1;while(l<GAME.kaikuMaxLevel&&kaikuXpForLevel(l+1)<=xp)l++;return l;}

export const MISSIONS=Object.freeze([
 {id:'awaken',title:'Awaken your first Node',hint:'Pick a glowing landmark and spend 2 Lumen.'},
 {id:'bond',title:'Answer a Kaiku signal',hint:'Tap a Kaiku on the map and tune into its resonance.'},
 {id:'link',title:'Link two awakened Nodes',hint:'Open an awakened Node and weave a thread to another.'},
 {id:'field',title:'Close a Resonance field',hint:'Three linked Nodes form a field.'},
 {id:'talent',title:'Choose your first talent',hint:'Reach level 2 and spend a talent point.'},
 {id:'guardian',title:'Station a Guardian',hint:'Leave a second Kaiku to guard an awakened Node.'}
]);
