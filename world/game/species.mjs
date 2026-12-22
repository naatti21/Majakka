// Kaiku species: Species -> Form -> Instance -> Presentation (Kaiku Visual Pipeline v0.1).
// Flintail is the approved first production line. Mosswake and Veilmoth are names from the
// recovered Talent Architecture plan. The six World Loop 1.1 species are original, provisional
// designs drawn from Nordic nature; look, stats and roles are playtest proposals.
// habitat: 'land' never spawns on water, 'air' (winged) may hover anywhere, 'water' lives on lakes.
// rounds: which encounter styles the species asks for, in order (see encounter.mjs).
const make=s=>Object.freeze({art:null,status:'provisional concept',...s});
export const SPECIES=Object.freeze({
 FLINTAIL:make({id:'FLINTAIL',name:'Flintail',subtype:'Trailborn',element:'Aera',rarity:'uncommon',habitat:'land',
  roles:['Companion','Guardian','Explorer'],traits:['Agile','Tracker','Field Sense'],rounds:['tune','tune','tune'],
  base:{sense:12,grace:14,resonance:10},agility:1.25,color:'#7fe3ef',
  lore:'Runs old trails and remembers every one.',hint:'Streets and paths, day or night. Likes wind and snow.',
  art:{card:'game/assets/flintail/card-concept.webp',map:'game/assets/flintail/map-idle.webp',react:'game/assets/flintail/map-react.webp'},
  status:'approved identity · prototype art'}),
 MOSSWAKE:make({id:'MOSSWAKE',name:'Mosswake',subtype:'Rootborn',element:'Verda',rarity:'common',habitat:'land',
  roles:['Guardian','Companion'],traits:['Rooted','Patient','Shelter'],rounds:['echo','tune','echo'],
  base:{sense:9,grace:8,resonance:14},agility:.85,color:'#9bd67a',
  lore:'Carries a small meadow wherever it goes.',hint:'Common on land in daylight.'}),
 VEILMOTH:make({id:'VEILMOTH',name:'Veilmoth',subtype:'Duskborn',element:'Umbra',rarity:'rare',habitat:'air',
  roles:['Explorer','Guardian'],traits:['Nocturnal','Convergence','Veil Sense'],rounds:['trace','trace','tune'],
  base:{sense:15,grace:11,resonance:13},agility:1.5,color:'#c7a6ff',
  lore:'Drinks lamplight and leaves the shadow behind.',hint:'Flies at night, most of all in mist.'}),
 QUILLCAIRN:make({id:'QUILLCAIRN',name:'Quillcairn',subtype:'Stoneborn',element:'Verda',rarity:'common',habitat:'land',
  roles:['Guardian'],traits:['Sturdy','Curls up','Night walker'],rounds:['approach','tune','approach'],
  base:{sense:8,grace:15,resonance:9},agility:.9,color:'#e2c08a',
  lore:'A hedgehog of stacked stones. Travellers once followed it home.',hint:'Common on land after dark.'}),
 EMBERTUFT:make({id:'EMBERTUFT',name:'Embertuft',subtype:'Hearthborn',element:'Pyra',rarity:'uncommon',habitat:'land',
  roles:['Explorer','Companion'],traits:['Restless','Spark tail','Hoarder'],rounds:['approach','trace','approach'],
  base:{sense:11,grace:10,resonance:15},agility:1.35,color:'#ff9a5c',
  lore:'Buries embers for winter and forgets where.',hint:'Daytime parks. Storms bring it out.'}),
 RIMEHOOT:make({id:'RIMEHOOT',name:'Rimehoot',subtype:'Frostborn',element:'Aera',rarity:'uncommon',habitat:'air',
  roles:['Explorer','Guardian'],traits:['Silent','Far caller','Keen eyes'],rounds:['echo','echo','echo'],
  base:{sense:16,grace:11,resonance:9},agility:1.1,color:'#cfeaff',
  lore:'Answers only those who can repeat its call.',hint:'Night sky, above all in snow or aurora.'}),
 RILLTIDE:make({id:'RILLTIDE',name:'Rilltide',subtype:'Streamborn',element:'Unda',rarity:'common',habitat:'water',
  roles:['Companion','Explorer'],traits:['Playful','Swift','Shoreline'],rounds:['trace','tune','trace'],
  base:{sense:10,grace:13,resonance:10},agility:1.15,color:'#5fd0ff',
  lore:'Slides down moonlight as if it were a riverbank.',hint:'Lakes and shores.'}),
 FATHOMPIKE:make({id:'FATHOMPIKE',name:'Fathompike',subtype:'Deepborn',element:'Unda',rarity:'rare',habitat:'water',
  roles:['Guardian'],traits:['Ancient','Patient hunter','Lantern fin'],rounds:['echo','trace','tune'],
  base:{sense:13,grace:9,resonance:17},agility:1.3,color:'#4fe0b8',
  lore:'Older than the harbour. It keeps a lamp for lost boats.',hint:'Open water, at night or in mist.'}),
 AURORHIND:make({id:'AURORHIND',name:'Aurorhind',subtype:'Skyborn',element:'Pyra',rarity:'legendary',habitat:'land',
  roles:['Companion','Guardian'],traits:['Sky fire','Northern crown','Seldom seen'],rounds:['echo','trace','approach'],
  base:{sense:16,grace:16,resonance:18},agility:1.4,color:'#7dffb0',
  lore:'The northern lights are said to be the trail of its antlers.',hint:'Only under an aurora.'})
});
export const SPECIES_IDS=Object.freeze(Object.keys(SPECIES));
export const RARITY=Object.freeze({common:{arc:70,label:'Common',ease:1},uncommon:{arc:56,label:'Uncommon',ease:.9},rare:{arc:42,label:'Rare',ease:.8},legendary:{arc:38,label:'Legendary',ease:.72}});

// Each element is strong against the next one: wind strips leaves, roots drink water,
// water quenches fire, fire lights the dark, and the dark swallows wind.
export const ELEMENTS=Object.freeze(['Aera','Verda','Unda','Pyra','Umbra']);
export const ELEMENT_COLOR=Object.freeze({Aera:'#a9e4ff',Verda:'#9bd67a',Unda:'#5fb8ff',Pyra:'#ff9a5c',Umbra:'#c7a6ff'});
export function affinity(attacker,target){
 const n=ELEMENTS.length,d=((ELEMENTS.indexOf(target)-ELEMENTS.indexOf(attacker))%n+n)%n;
 return d===1?1.35:d===n-1?.75:1;
}
export const strongAgainst=element=>ELEMENTS[(ELEMENTS.indexOf(element)+ELEMENTS.length-1)%ELEMENTS.length];

// Same instance stats for every player who bonds the same occurrence (shared ecology).
export function stats(speciesId,quality,level=1,form=1){
 const s=SPECIES[speciesId];if(!s)throw Error('Unknown species');
 const grow=v=>Math.round((v+quality)*(1+(level-1)*.08)*(form>1?1.2:1));
 return {sense:grow(s.base.sense),grace:grow(s.base.grace),resonance:grow(s.base.resonance)};
}
export const power=st=>st.sense+st.grace+st.resonance;
// Top-quality signals shine: same rule for everyone, one signal in sixteen.
export const isLuminous=quality=>quality===15;
