// The beacon engine. It turns one public map tile (OpenStreetMap data in the OpenMapTiles
// schema, zoom 14) into beacons by rule: nobody places them by hand and nobody's position is
// an input. Same tile and week in, same beacons out, for every player. See docs/BEACON_ENGINE.md.
//
//  WHERE  a beacon stands on a mapped public path, never on a road, rail, water, building,
//         home yard, school, hospital, cemetery or other sensitive ground (RULES.keepOut).
//  WHAT   named public places come first and decide the beacon family (PLACES).
//  DENSITY at least RULES.spacing metres apart, at most RULES.perTile in a tile and
//         RULES.perFamily of one family, so every district offers a mix.
//  WHEN   place beacons are permanent. Gaps with a safe path get a wayside light that moves
//         to a new spot every week. Each day about one beacon in six burns bright.
import {hash} from './random.mjs';

export const ENGINE_VERSION='beacons-1';
export const TILE_ZOOM=14;
export const LAYERS=Object.freeze(['poi','transportation','transportation_name','water','landuse','landcover','building','mountain_peak']);
export const RULES=Object.freeze({
 spacing:170,waysideSpacing:260,perTile:12,perTileWayside:4,perFamily:4,
 snap:90,             // a place further than this from a safe path gets no beacon
 edge:25,             // metres kept free at the tile border
 bigRoad:14,smallRoad:7,rail:18,water:3,building:2,homeYard:20,sensitive:70,
 brightOneIn:6
});
const WEEK=7*86400000;
export const weekOf=now=>Math.floor((now+3*86400000)/WEEK);     // weeks turn on Monday 00:00 UTC
// class or class/subclass -> [family, weight]. Weight orders candidates; 8 and up is a great beacon.
export const PLACES=Object.freeze({
 castle:['Archive',10],'museum/museum':['Prism',9],'attraction/viewpoint':['Observer',9],'attraction/attraction':['Commons',7],
 monument:['Archive',8],place_of_worship:['Archive',7],'art_gallery/artwork':['Prism',6],'art_gallery/arts_centre':['Prism',6],'art_gallery/gallery':['Prism',4],
 'library/library':['Commons',8],theatre:['Commons',7],'town_hall/townhall':['Commons',6],'town_hall/community_centre':['Commons',4],'grocery/marketplace':['Commons',6],
 'railway/station':['Relay',7],'bus/bus_station':['Relay',5],harbor:['Relay',6],ferry_terminal:['Relay',6],
 'park/park':['Grove',5],'garden/garden':['Grove',5],zoo:['Grove',6],'drinking_water/drinking_water':['Grove',3],
 stadium:['Commons',5],'sports_centre/sports_centre':['Commons',3]
});
const SENSITIVE=new Set(['school','hospital','doctors','police','fire_station','cemetery','prison','clinic','dentist','veterinary']);
const SENSITIVE_SUB=new Set(['kindergarten','courthouse','grave_yard','social_facility','nursing_home','childcare','shelter_home']);
const KEEP_OUT=new Set(['railway','industrial','military','school','kindergarten','education','college','university','hospital','cemetery','quarry','landfill','garages','dam','bus_station']);
const HOME=new Set(['residential','suburb','neighbourhood']);
const BIG=new Set(['motorway','trunk','primary','secondary']),SMALL=new Set(['tertiary','minor','service','busway','raceway','motorway_construction','trunk_construction','primary_construction','secondary_construction','tertiary_construction','minor_construction','service_construction']);
const RAIL=new Set(['rail','transit']),WALK=new Set(['footway','pedestrian','path','steps','cycleway','bridleway']);
const kindOf=p=>PLACES[p.class+'/'+p.subclass]??PLACES[p.class]??null;

export const tileOf=(lat,lng)=>{const n=2**TILE_ZOOM,r=lat*Math.PI/180;return [Math.floor((lng+180)/360*n),Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)];};
export function tilesFor([w,s,e,n],max=12){
 const [x0,y0]=tileOf(n,w),[x1,y1]=tileOf(s,e);
 if((x1-x0+1)*(y1-y0+1)>max)return [];
 const out=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)out.push([x,y]);return out;
}
// OpenMapTiles ids from Planetiler: OSM id * 10 + 1 node, 2 way, 3 relation.
export function osmRef(id){const kind={1:'node',2:'way',3:'relation'}[id%10];return kind&&id>10?kind+'/'+Math.floor(id/10):null;}

// ---- geometry in local metres --------------------------------------------------------
const CELL=60;
function segments(){
 const grid=new Map(),key=(a,b)=>a*4096+b;
 return {
  add(a,b,r=0){const s=[a[0],a[1],b[0],b[1],r],x0=Math.floor(Math.min(a[0],b[0])/CELL),x1=Math.floor(Math.max(a[0],b[0])/CELL),y0=Math.floor(Math.min(a[1],b[1])/CELL),y1=Math.floor(Math.max(a[1],b[1])/CELL);
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=key(x,y);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(s);}},
  // Is any segment closer than its own radius (or `within`)?
  near(p,within){const x=Math.floor(p[0]/CELL),y=Math.floor(p[1]/CELL),n=Math.ceil((within??20)/CELL);
   for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const s of grid.get(key(x+i,y+j))??[])if(gap(p,s)<(within??s[4]))return true;return false;}
 };
}
function gap(p,s){const dx=s[2]-s[0],dy=s[3]-s[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p[0]-s[0])*dx+(p[1]-s[1])*dy)/l)):0;return Math.hypot(p[0]-s[0]-t*dx,p[1]-s[1]-t*dy);}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Even-odd over all rings of a feature, with a coarse grid and a bounding box in front.
function areas(){
 const grid=new Map(),B=120;
 return {add(rings,tag){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const r of rings)for(const [x,y] of r){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}const a={rings,x0,y0,x1,y1,tag};
   for(let i=Math.floor(x0/B);i<=Math.floor(x1/B);i++)for(let j=Math.floor(y0/B);j<=Math.floor(y1/B);j++){const k=i*4096+j;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(a);}},
  at(p){for(const a of grid.get(Math.floor(p[0]/B)*4096+Math.floor(p[1]/B))??[]){if(p[0]<a.x0||p[0]>a.x1||p[1]<a.y0||p[1]>a.y1)continue;let inside=false;
    for(const r of a.rings)for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)inside=!inside;}
    if(inside)return a.tag;}return null;}};
}

export function generateBeacons(x,y,layers,week){
 const n=2**TILE_ZOOM,latAt=v=>Math.atan(Math.sinh(Math.PI*(1-2*(y+v)/n)))*180/Math.PI,size=40075016.686*Math.cos(latAt(.5)*Math.PI/180)/n;
 const of=name=>layers[name]?.features??[],scale=name=>size/(layers[name]?.extent??4096);
 const metres=(name,parts)=>{const k=scale(name);return parts.map(r=>r.map(([a,b])=>[a*k,b*k]));};
 const inside=p=>p[0]>=RULES.edge&&p[1]>=RULES.edge&&p[0]<=size-RULES.edge&&p[1]<=size-RULES.edge;

 // 1. What a beacon must keep away from.
 const danger=segments(),shore=segments(),walls=segments(),cliffs=segments(),ways=[],ground=areas(),homes=areas(),houses=areas(),water=areas(),green=areas();
 for(const f of of('transportation')){
  const p=f.props,lines=metres('transportation',f.parts),r=RAIL.has(p.class)?RULES.rail:BIG.has(p.class)?RULES.bigRoad:SMALL.has(p.class)?RULES.smallRoad:0;
  if(r&&p.brunnel!=='tunnel')for(const l of lines)for(let i=1;i<l.length;i++)danger.add(l[i-1],l[i],r);
  // 2. Where people may walk: mapped, open, above ground, not under construction.
  const walk=(p.class==='path'&&WALK.has(p.subclass))||(p.class==='track');
  if(walk&&p.access!=='no'&&!['tunnel','bridge'].includes(p.brunnel)&&f.type!==1)ways.push(...lines);
 }
 for(const f of of('water')){const r=metres('water',f.parts);water.add(r,'water');for(const l of r)for(let i=1;i<l.length;i++)shore.add(l[i-1],l[i]);}
 for(const f of of('landuse')){const c=f.props.class,r=metres('landuse',f.parts);if(KEEP_OUT.has(c))ground.add(r,c);else if(HOME.has(c))homes.add(r,c);}
 for(const f of of('building')){const r=metres('building',f.parts);houses.add(r,'building');for(const l of r)for(let i=1;i<l.length;i++)walls.add(l[i-1],l[i]);}
 for(const f of of('landcover'))if(['wood','grass'].includes(f.props.class))green.add(metres('landcover',f.parts),f.props.class);
 for(const f of of('mountain_peak'))if(f.props.class==='cliff'||f.props.class==='ridge')for(const l of metres('mountain_peak',f.parts))for(let i=1;i<l.length;i++)cliffs.add(l[i-1],l[i]);
 const pois=of('poi').filter(f=>f.parts[0]?.[0]).map(f=>({f,at:metres('poi',f.parts)[0][0]}));
 const guarded=pois.filter(({f})=>SENSITIVE.has(f.props.class)||SENSITIVE_SUB.has(f.props.subclass)).map(p=>p.at);

 // 3. Safe standing points: every 12 m along public paths, tested against every rule.
 const allowed=p=>inside(p)&&!guarded.some(g=>dist(g,p)<RULES.sensitive)&&!danger.near(p)&&!water.at(p)&&!shore.near(p,RULES.water)&&!ground.at(p)&&
  !houses.at(p)&&!walls.near(p,homes.at(p)?RULES.homeYard:RULES.building);
 const spots=[],taken=new Set();
 for(const l of ways)for(let i=1;i<l.length;i++){
  const d=dist(l[i-1],l[i]),steps=Math.max(1,Math.round(d/12));
  for(let k=0;k<=steps;k++){const p=[l[i-1][0]+(l[i][0]-l[i-1][0])*k/steps,l[i-1][1]+(l[i][1]-l[i-1][1])*k/steps],key=Math.round(p[0]/9)+':'+Math.round(p[1]/9);
   if(taken.has(key))continue;taken.add(key);if(allowed(p))spots.push(p);}
 }
 const order=id=>hash(`${ENGINE_VERSION}:${x}:${y}:${id}`),out=[];
 const free=(p,space)=>out.every(b=>dist(b.p,p)>=space);
 const make=(b,p)=>({...b,p,mode:'field',location:{lat:+latAt(p[1]/size).toFixed(6),lng:+((x+p[0]/size)/n*360-180).toFixed(6)}});

 // 4. Named public places first, strongest first; ties are settled by a hash, not by data order.
 const places=pois.concat(of('mountain_peak').filter(f=>f.props.class==='peak'&&f.props.name&&f.parts[0]?.[0]).map(f=>({f,at:metres('mountain_peak',f.parts)[0][0],peak:true})))
  .map(({f,at,peak})=>{const kind=peak?['Observer',9]:kindOf(f.props),ref=osmRef(f.id??0),name=String(f.props.name??(f.props.subclass==='viewpoint'?'Viewpoint':'')).trim();
   // Tiles repeat points just outside their border. Only the tile a place lies in may use it.
   const own=at[0]>=0&&at[1]>=0&&at[0]<size&&at[1]<size;
   return own&&kind&&ref&&name?{f,at,ref,name:(/^(bus_)?station$/.test(f.props.subclass)&&!/asema|station/i.test(name)?name+' station':name).slice(0,120),family:kind[0],weight:kind[1]}:null;}).filter(Boolean)
  .sort((a,b)=>b.weight-a.weight||order(a.ref)-order(b.ref));
 const names=new Set();
 for(const c of places){
  if(out.length>=RULES.perTile)break;
  if(names.has(c.name)||out.filter(b=>b.type===c.family).length>=RULES.perFamily)continue;
  let best=null,far=RULES.snap;
  for(const s of spots){const d=dist(s,c.at);if(d<far&&free(s,RULES.spacing)){far=d;best=s;}}
  if(!best)continue;
  names.add(c.name);
  out.push(make({id:'osm:'+c.ref,name:c.name,type:c.family,grade:c.weight>=8?'great':'place',
   source:{namespace:'osm',sourceId:c.ref,attribution:'OpenStreetMap contributors',url:'https://www.openstreetmap.org/'+c.ref,license:'ODbL-1.0',date:'live map tile'}},best));
 }
 // 5. Wayside lights fill the quiet ninths of the tile, at a new spot each week.
 const streets=of('transportation_name').filter(f=>f.props.name).map(f=>({name:String(f.props.name),lines:metres('transportation_name',f.parts)}));
 let wayside=0;
 for(const third of [...Array(9).keys()].sort((a,b)=>order('w'+week+a)-order('w'+week+b))){
  if(out.length>=RULES.perTile||wayside>=RULES.perTileWayside)break;
  const [cx,cy]=[third%3,Math.floor(third/3)],here=spots.filter(p=>Math.floor(p[0]/size*3)===cx&&Math.floor(p[1]/size*3)===cy&&free(p,RULES.waysideSpacing)&&!walls.near(p,RULES.homeYard));
  if(!here.length)continue;
  const id=`wayside:${ENGINE_VERSION}:${x}:${y}:${third}:${week}`,nice=here.filter(p=>green.at(p)||shore.near(p,60)),pool=nice.length?nice:here,p=pool[hash(id)%pool.length];
  const [type,word]=shore.near(p,60)?['Relay','Shore light']:cliffs.near(p,60)?['Observer','Ridge light']:green.at(p)==='wood'?['Grove','Forest light']:green.at(p)?['Grove','Meadow light']:['Commons','Lane light'];
  let street='',near=120;for(const s of streets)for(const l of s.lines)for(let i=1;i<l.length;i++){const d=gap(p,[...l[i-1],...l[i]]);if(d<near){near=d;street=s.name;}}
  wayside++;
  out.push(make({id,name:street?`${word} · ${street}`:word,type,grade:'wayside',until:(week+1)*WEEK-3*86400000,
   source:{namespace:'osm',sourceId:`tile/${TILE_ZOOM}/${x}/${y}`,attribution:'OpenStreetMap contributors',url:'https://www.openstreetmap.org/copyright',license:'ODbL-1.0',date:'live map tile'}},p));
 }
 return out.map(({p,...b})=>b);
}
export const isBright=(id,now)=>hash(`bright:${ENGINE_VERSION}:${id}:${Math.floor(now/86400000)}`)%RULES.brightOneIn===0;
