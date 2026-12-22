// Atmosphere belongs to the basemap: four lights that follow the same solar clock as the
// night rules in ecology.mjs, so a player can see which Kaiku are about. Provider text keeps
// its wording, place and size; only its colour changes, so it stays readable by day.
import {solarHour} from './sky.mjs';
export const PALETTES=Object.freeze({
 night:Object.freeze({land:'#101e34',park:'#17423f',water:'#0b516a',building:'#30445f',edge:'#4a6484',road:'#3d5776',path:'#4f7c86',shore:'#58ddda',text:'#b9cbd6',halo:'#0b1626'}),
 dawn:Object.freeze({land:'#4a4566',park:'#4d6f68',water:'#4f7f9f',building:'#7a6b86',edge:'#9b8a9f',road:'#b795a0',path:'#d8b4a0',shore:'#ffd2b0',text:'#fff0e4',halo:'#33304d'}),
 day:Object.freeze({land:'#4c8579',park:'#5ea467',water:'#2b86ae',building:'#77a199',edge:'#9cc2b4',road:'#c3d4b2',path:'#e6dfae',shore:'#b9f2ec',text:'#ffffff',halo:'#1d4a48'}),
 dusk:Object.freeze({land:'#3a2f56',park:'#3c5a5b',water:'#3a4f86',building:'#66507a',edge:'#836a94',road:'#96708c',path:'#d19a83',shore:'#ff9f8a',text:'#ffe9dc',halo:'#231c3b'})
});
export function lightAt(now,lng){const h=solarHour(now,lng);return h<6||h>=20?'night':h<8?'dawn':h<18?'day':'dusk';}
export const palette=PALETTES.night;
// The paint one basemap layer gets in one light. Game layers have no source-layer and are left alone.
const LOCAL={land:['background-color','land'],park:['fill-color','park'],water:['fill-color','water'],building:['fill-color','building'],shore:['line-color','shore'],streets:['line-color','road'],'street-halo':['line-color','halo']};
export function paintFor(layer,light){
 const c=PALETTES[light]??palette,source=layer['source-layer'];
 if(layer.id==='street-labels'||(layer.type==='symbol'&&source))return {'text-color':c.text,'text-halo-color':c.halo};
 if(layer.source==='streets'&&LOCAL[layer.id])return {[LOCAL[layer.id][0]]:c[LOCAL[layer.id][1]]};
 if(layer.type==='background')return {'background-color':c.land};
 if(layer.type==='fill'&&source==='building')return {'fill-color':c.building,'fill-outline-color':c.edge};
 if(layer.type==='fill'&&['water','park'].includes(source))return {'fill-color':c[source]};
 if(layer.type==='fill'&&source==='transportation')return {'fill-color':c.road};
 if(layer.type==='line'&&source==='waterway')return {'line-color':c.water};
 if(layer.type==='fill'&&(source==='landcover'||source==='landuse'))return /wood|park|grass|forest/.test(layer.id)?{'fill-color':c.park}:{'fill-color':c.land};
 if(layer.type==='line'&&source==='transportation'){
  if(/path/.test(layer.id))return {'line-color':c.path,'line-width':['interpolate',['linear'],['zoom'],13,.4,15,1.3,18,4]};
  if(/railway/.test(layer.id))return {'line-color':/dash/.test(layer.id)?c.land:c.edge};
  return {'line-color':/casing/.test(layer.id)?c.edge:c.road};
 }
 return {};
}
export function twilight(style,light='night'){
 for(const layer of style.layers)layer.paint={...layer.paint,...paintFor(layer,light)};
 return style;
}

// Which beacon names fit without covering each other: lit beacons first, then great ones.
export function readableNames(towers,project){
 const rank=t=>(t.awakened?0:2)+(t.grade==='place'||t.grade==='wayside'?1:0),shown=[],ids=new Set();
 for(const t of [...towers].sort((a,b)=>rank(a)-rank(b))){
  const p=project(t.location),half=Math.min(60,8+t.name.length*3);
  if(shown.some(s=>Math.abs(s.y-p.y)<20&&Math.abs(s.x-p.x)<s.half+half))continue;
  shown.push({x:p.x,y:p.y,half});ids.add(t.id);
 }
 return ids;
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
  if(occupied.some(t=>Math.abs(p.x-t.x)<46&&p.y>t.y-60&&p.y<t.y+48))continue;
  if(spots.some(t=>Math.abs(p.x-t.x)<62&&Math.abs(p.y-t.y)<64))continue;
  spots.push(p);
  chosen.push(p.k);
  if(chosen.length===40)break;
 }
 return chosen;
}
