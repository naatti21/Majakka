// Atmosphere belongs to the basemap: four lights that follow the same solar clock as the
// night rules in ecology.mjs, so a player can see which Kaiku are about. Provider text keeps
// its wording, place and size; only its colour changes, so it stays readable by day.
import {solarHour} from './sky.mjs';
export const PALETTES=Object.freeze({
 night:Object.freeze({land:'#473f74',park:'#3a7a63',water:'#1785b4',building:'#77608f',edge:'#b98f9b',road:'#f0c48a',path:'#ffd98f',shore:'#7ff0ea',text:'#e6f0f8',halo:'#101b33'}),
 dawn:Object.freeze({land:'#7a6f96',park:'#6f9c86',water:'#6aa9cc',building:'#a08fb0',edge:'#c7b2cb',road:'#ecc9bd',path:'#ffe0b0',shore:'#ffe3c8',text:'#fff6ec',halo:'#3b3459'}),
 day:Object.freeze({land:'#79b590',park:'#7cc46c',water:'#36a3cf',building:'#a7cdb2',edge:'#cfe9d3',road:'#f0f2d6',path:'#ffedb0',shore:'#d3fbf4',text:'#ffffff',halo:'#1d4a48'}),
 dusk:Object.freeze({land:'#6a5185',park:'#5f8a7c',water:'#5a74bd',building:'#8f6d9f',edge:'#b48fbb',road:'#d9a0a8',path:'#ffc48f',shore:'#ffb79f',text:'#fff1e6',halo:'#2b2147'})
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
