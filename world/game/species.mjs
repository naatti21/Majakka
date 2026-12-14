// Kaiku species: Species -> Form -> Instance -> Presentation (Kaiku Visual Pipeline v0.1).
// Flintail is the approved first production line. Mosswake and Veilmoth are names from the
// recovered Talent Architecture plan; their look, stats and roles here are provisional.
// habitat: 'land' never spawns on water, 'air' (winged) may hover anywhere, 'water' lives on lakes.
export const SPECIES=Object.freeze({
 FLINTAIL:Object.freeze({id:'FLINTAIL',name:'Flintail',subtype:'Trailborn',element:'Aera',rarity:'uncommon',habitat:'land',
  roles:['Companion','Guardian','Explorer'],traits:['Agile','Tracker','Field Sense'],
  base:{sense:12,grace:14,resonance:10},agility:1.25,color:'#7fe3ef',
  art:{card:'game/assets/flintail/card-concept.webp',map:'game/assets/flintail/map-idle.webp',react:'game/assets/flintail/map-react.webp'},
  status:'approved identity · prototype art'}),
 MOSSWAKE:Object.freeze({id:'MOSSWAKE',name:'Mosswake',subtype:'Rootborn',element:'Verda',rarity:'common',habitat:'land',
  roles:['Guardian','Companion'],traits:['Rooted','Patient','Shelter'],
  base:{sense:9,grace:8,resonance:14},agility:.85,color:'#9bd67a',art:null,
  status:'provisional concept'}),
 VEILMOTH:Object.freeze({id:'VEILMOTH',name:'Veilmoth',subtype:'Duskborn',element:'Umbra',rarity:'rare',habitat:'air',
  roles:['Explorer','Guardian'],traits:['Nocturnal','Convergence','Veil Sense'],
  base:{sense:15,grace:11,resonance:13},agility:1.5,color:'#c7a6ff',art:null,
  status:'provisional concept'})
});
export const RARITY=Object.freeze({common:{arc:70,label:'Common'},uncommon:{arc:56,label:'Uncommon'},rare:{arc:42,label:'Rare'}});

// Same instance stats for every player who bonds the same occurrence (shared ecology).
export function stats(speciesId,quality,level=1,form=1){
 const s=SPECIES[speciesId];if(!s)throw Error('Unknown species');
 const grow=v=>Math.round((v+quality)*(1+(level-1)*.08)*(form>1?1.2:1));
 return {sense:grow(s.base.sense),grace:grow(s.base.grace),resonance:grow(s.base.resonance)};
}
export const power=st=>st.sense+st.grace+st.resonance;
