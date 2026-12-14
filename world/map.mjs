import {palette,twilight,visibleSignals} from './game/blue-hour.mjs';
const cdn=location.hostname.endsWith(".github.io")||new URLSearchParams(location.search).get("deps")==="cdn";
const lib=await import(cdn?'https://unpkg.com/maplibre-gl@6.15.0/dist/maplibre-gl.mjs':'./node_modules/maplibre-gl/dist/maplibre-gl.mjs');
import {beaconLayer} from './beacons.mjs';
const url='https://tiles.openfreemap.org/styles/dark';
const fc=features=>({type:'FeatureCollection',features});
const offline=()=>({version:8,'font-faces':{Inter:[{url:new URL(cdn?'https://unpkg.com/@fontsource/inter@5.2.8/files/inter-latin-400-normal.woff2':'./node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2',location.href).href}]},sources:{streets:{type:'geojson',data:new URL('data/tampere-streets.geojson',location.href).href,
 attribution:'© OpenStreetMap contributors · Tampere extract'}},layers:[
 {id:'land',type:'background',paint:{'background-color':palette.land}},
 ...[['park',palette.park],['water',palette.water],['building',palette.building]].map(([id,color])=>({id,type:'fill',source:'streets',filter:['==','kind',id],paint:{'fill-color':color}})),
 {id:'shore',type:'line',source:'streets',filter:['==','kind','water'],paint:{'line-color':'#58ddda','line-opacity':.65,'line-width':2}},
 {id:'roof',type:'line',source:'streets',filter:['==','kind','building'],paint:{'line-color':'#6585a4','line-opacity':.55,'line-width':1}},
 {id:'street-halo',type:'line',source:'streets',filter:['==','kind','street'],paint:{'line-color':'#08162c','line-opacity':.7,'line-width':['interpolate',['linear'],['zoom'],12,1.5,17,6]}},
 {id:'streets',type:'line',source:'streets',filter:['==','kind','street'],paint:{'line-color':palette.road,'line-width':['interpolate',['linear'],['zoom'],12,.45,17,2.2]}},
 {id:'street-labels',type:'symbol',source:'streets',filter:['has','name'],minzoom:14,layout:{'symbol-placement':'line','text-field':['get','name'],'text-font':['Inter'],'text-size':11,'symbol-spacing':180},paint:{'text-color':'#bac8c8','text-halo-color':'#17292f','text-halo-width':1.5}}
]});
export function createMap(host,onMove,onPick,status,onKaiku=()=>{}){
 const map=new lib.Map({container:host,style:offline(),center:[23.763,61.4995],zoom:14.3,pitch:42,maxPitch:65,canvasContextAttributes:{antialias:true}});
 if(new URLSearchParams(location.search).has('qa'))globalThis.majakkaMap=map; // browser QA camera control only
 let nodes=[],layer,marker,fix=null,online=false,usingLocal=true,disposed=false;
 let game={nodes:[],links:[],fields:[],kaiku:[],candidates:[]};
 const pins=new Map(),gpins=new Map(),kpins=new Map();
 const inView=p=>map.getBounds().contains([p.lng,p.lat]);
 let presented=[];
 // Game overlay: landmark Nodes, personal links/fields and shared Kaiku signals.
 function syncGame(){
  if(!map.getSource('links')||disposed)return;
  const line=l=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:l.map(p=>[p.lng,p.lat])}});
  map.getSource('links').setData(fc(game.links.map(line)));
  map.getSource('fields').setData(fc(game.fields.map(f=>({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[...f,f[0]].map(p=>[p.lng,p.lat])]}}))));
  map.getSource('candidates').setData(fc((game.candidates??[]).map(line)));
  const shown=game.nodes.filter(n=>inView(n.location));
  for(const [id,m] of gpins)if(!shown.some(n=>n.id===id)){m.remove();gpins.delete(id);}
  for(const n of shown){
   let m=gpins.get(n.id);
   if(!m){const b=document.createElement('button');b.className='gnode';b.onclick=()=>onPick(n.id);
    b.innerHTML='<i></i><span></span>';b.querySelector('span').textContent=n.name;
    m=new lib.Marker({element:b,anchor:'bottom',offset:layer?[0,20]:[0,0]}).setLngLat([n.location.lng,n.location.lat]).addTo(map);gpins.set(n.id,m);}
   m.getElement().classList.toggle('awake',n.awakened);m.getElement().classList.toggle('guarded',Boolean(n.guarded));
  }
  const near=map.getZoom()>=14.2?nodes.filter(n=>n.location&&inView(n.location)).slice(0,8):[];
  const ks=presented=map.getZoom()>=14?visibleSignals(game.kaiku,[...shown,...near],
   loc=>map.project([loc.lng,loc.lat]),host.clientWidth,host.clientHeight):[];
  for(const [id,m] of kpins)if(!ks.some(k=>k.id===id)){m.remove();kpins.delete(id);}
  for(const k of ks){
   let m=kpins.get(k.id);
   if(!m){m=new lib.Marker({element:kaikuElement(k,onKaiku),anchor:'bottom'}).setLngLat([k.location.lng,k.location.lat]).addTo(map);kpins.set(k.id,m);}
   m.getElement().classList.toggle('answered',Boolean(k.answered));
  }
  scene3d();
 }
 // The 3D layer draws every lighthouse, link, field and unanswered Kaiku in view.
 function scene3d(){
  if(!layer)return;
  const near=map.getZoom()>=14.2?nodes.filter(n=>n.location&&inView(n.location)).slice(0,8):[];
  const towers=new Map();
  for(const n of near)towers.set(n.id,{id:n.id,type:n.type,location:n.location,awakened:false});
  for(const n of game.nodes)if(inView(n.location))towers.set(n.id,{id:n.id,type:n.type,location:n.location,awakened:n.awakened,guarded:n.guarded});
  // Same capped set as the tap targets in syncGame, so every drawn creature can be tapped.
  const ks=presented.filter(k=>!k.answered);
  layer.setScene({towers:[...towers.values()].slice(0,24),links:game.links,fields:game.fields,kaiku:ks});
 }
 function sync(){
  if(!map.getSource('nodes')||disposed)return;
  const visible=nodes.filter(n=>n.location&&map.getBounds().contains([n.location.lng,n.location.lat]));
  const near=map.getZoom()>=14.2?visible.slice(0,8):[];
  map.getSource('nodes').setData(fc(visible.map(n=>({type:'Feature',properties:{id:n.id},geometry:{type:'Point',coordinates:[n.location.lng,n.location.lat]}}))));
  scene3d();
  for(const [id,m] of pins)if(!near.some(n=>n.id===id)){m.remove();pins.delete(id);}
  for(const n of near)if(!pins.has(n.id)){
   const b=document.createElement('button');b.className='pin';b.textContent=n.name;b.onclick=()=>onPick(n.id);
   pins.set(n.id,new lib.Marker({element:b,anchor:'top',offset:[0,5]}).setLngLat([n.location.lng,n.location.lat]).addTo(map));
  }
 }
 function setup(){
  if(map.getSource('nodes'))return;
  map.addSource('nodes',{type:'geojson',data:fc([]),cluster:true,clusterRadius:36,clusterMaxZoom:14});
  map.addLayer({id:'signals',type:'circle',source:'nodes',paint:{'circle-radius':['case',['has','point_count'],13,8],'circle-color':'#efc479','circle-stroke-color':'#153333','circle-stroke-width':3}});
  map.addSource('fields',{type:'geojson',data:fc([])});map.addSource('links',{type:'geojson',data:fc([])});
  map.addLayer({id:'fields',type:'fill',source:'fields',paint:{'fill-color':'#7fe3ef','fill-opacity':.16}});
  map.addSource('candidates',{type:'geojson',data:fc([])});
  map.addLayer({id:'candidates',type:'line',source:'candidates',paint:{'line-color':'#ffd98a','line-width':2,'line-opacity':.75,'line-dasharray':[2,2]}});
  map.addLayer({id:'links-glow',type:'line',source:'links',paint:{'line-color':'#7fe3ef','line-width':7,'line-opacity':.18,'line-blur':3}});
  map.addLayer({id:'links',type:'line',source:'links',paint:{'line-color':'#c9fbff','line-width':1.6}});
  try{layer=beaconLayer(lib);map.addLayer(layer);host.classList.add('w3d');for(const [id,o] of [['links-glow',.07],['links',.35]])map.setPaintProperty(id,'line-opacity',o);}catch{layer=null;host.classList.remove('w3d');status('2D map · model rendering unavailable');}
  sync();syncGame();moved();
 }
 function moved(){const b=map.getBounds();onMove([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]);sync();syncGame();}
 map.on('style.load',setup);
 map.on('idle',()=>{host.dataset.ready='true';});
 map.on('moveend',moved);
 map.on('click','signals',e=>{
  const f=e.features[0];if(f.properties.cluster)map.easeTo({center:f.geometry.coordinates,zoom:map.getZoom()+2});
  else onPick(f.properties.id);
 });
 function local(){
  if(disposed)return;
  status('Local street map · central Tampere only');
  if(!usingLocal){usingLocal=true;online=false;map.setStyle(offline(),{diff:false});}
 }
 map.on('error',e=>{if(online&&(!e.sourceId||!['nodes','streets'].includes(e.sourceId)))local();});
 map.once('load',async()=>{
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(6500)});if(!r.ok)throw Error();
   const style=await r.json();if(disposed)return;
   // Resolve style links against the original provider, including tile templates.
   const absolute=s=>new URL(s,url).href.replaceAll('%7B','{').replaceAll('%7D','}');
   for(const s of Object.values(style.sources)){if(s.url)s.url=absolute(s.url);if(s.tiles)s.tiles=s.tiles.map(absolute);}
   if(typeof style.sprite==='string')style.sprite=absolute(style.sprite);
   if(style.glyphs)style.glyphs=absolute(style.glyphs);
   online=true;usingLocal=false;map.setStyle(twilight(style),{diff:false});status('OpenFreeMap · vector map');
  }catch{local();}
 });
 const api={setNodes(list){nodes=list;syncGame();sync();},setGame(g){game=g;syncGame();sync();},center(x,y,z=14.3){map.jumpTo({center:[x,y],zoom:z});},
  gps(p){
   fix=p;
   if(!fix){marker?.remove();marker=null;return;}
   if(!marker){const el=document.createElement('div');el.className='avatar';el.setAttribute('aria-label','Your GPS position');marker=new lib.Marker({element:el});}
   marker.setLngLat([fix.lng,fix.lat]).addTo(map);
  },dispose(){disposed=true;for(const m of [...pins.values(),...gpins.values(),...kpins.values()])m.remove();marker?.remove();map.remove();}};
 return api;
}

// Shared Kaiku signal marker: species art where it exists, otherwise an element orb.
export function kaikuElement(k,onKaiku){
 const b=document.createElement('button');b.className='kaiku';b.style.setProperty('--tint',k.color);
 b.setAttribute('aria-label',k.name+' signal');
 if(k.sprite){const img=document.createElement('img');img.src=k.sprite;img.alt='';b.append(img);}
 else{const orb=document.createElement('span');orb.className='orb';orb.textContent=k.name[0];b.append(orb);}
 b.onclick=e=>{e.stopPropagation();onKaiku(k.id);};
 return b;
}
