// Atmosphere belongs to the basemap. Leave provider text, sprites and game overlays intact.
export const palette={land:'#101e34',park:'#17423f',water:'#0b516a',building:'#30445f',road:'#6884a2'};
export function twilight(style){
 for(const layer of style.layers){
  const source=layer['source-layer'];
  let color;
  if(layer.type==='background')color=palette.land;
  if(layer.type==='fill'){
   if(source==='water')color=palette.water;
   if(source==='building')color=palette.building;
   if(source==='park')color=palette.park;
  }
  if(color)layer.paint={...layer.paint,[layer.type+'-color']:color};
 }
 return style;
}

// Keep world coordinates intact. Hidden signals stay playable in the signal browser.
export function visibleSignals(signals,towers,project,width,height){
 const occupied=towers.map(t=>project(t.location));
 const chosen=[],spots=[];
 const candidates=signals.map(k=>({k,...project(k.location)}))
  .filter(p=>p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height)
  .sort((a,b)=>Number(!!a.k.answered)-Number(!!b.k.answered)
   ||Math.hypot(a.x-width/2,a.y-height/2)-Math.hypot(b.x-width/2,b.y-height/2));
 for(const p of candidates){
  if(occupied.some(t=>Math.abs(p.x-t.x)<88&&p.y>t.y-98&&p.y<t.y+82))continue;
  if(spots.some(t=>Math.abs(p.x-t.x)<68&&Math.abs(p.y-t.y)<72))continue;
  spots.push(p);
  chosen.push(p.k);
  if(chosen.length===40)break;
 }
 return chosen;
}
