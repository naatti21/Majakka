// The beacon engine: where, what, how dense and when. Synthetic tiles, one rule at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateBeacons,RULES,weekOf,isBright,tilesFor,tileOf,osmRef} from '../world/game/beacon-engine.mjs';
import {readTile} from '../world/game/mvt.mjs';
import {beaconSource,withBeacons,stillKnown} from '../world/game/beacon-source.mjs';
import {initial,reduce,besides} from '../world/player.mjs';
import {simpleLayer,layer,len,num,str,zz,pack} from './fixtures/mvt.mjs';
import {tendable} from '../world/game/progress.mjs';
import {GAME} from '../world/game/config.mjs';

const [X,Y]=tileOf(61.4985,23.7634),n=2**14,lat=Math.atan(Math.sinh(Math.PI*(1-2*(Y+.5)/n))),SIZE=40075016.686*Math.cos(lat)/n,U=4096/SIZE;
const feature=(type,props,parts,id=null)=>({id,type,props,parts:parts.map(p=>p.map(([x,y])=>[x*U,y*U]))});
const box=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
const path=(...pts)=>feature(2,{class:'path',subclass:'footway'},[pts]);
const place=(id,x,y,name,props={class:'attraction',subclass:'viewpoint'})=>feature(1,{...props,name},[[[x,y]]],id*10+1);
const tile=layers=>Object.fromEntries(Object.entries(layers).map(([k,features])=>[k,{extent:4096,features}]));
// Back from latitude and longitude to metres inside the tile.
const at=b=>{const r=b.location.lat*Math.PI/180;return [((b.location.lng+180)/360*n-X)*SIZE,((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n-Y)*SIZE];};
const make=(layers,week=2900)=>generateBeacons(X,Y,tile(layers),week);
const apart=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lane=path([100,500],[1000,500]);

test('a named public place gets a permanent beacon on the nearest mapped path',()=>{
 const poi=[place(7,500,540,'Hill')],[b]=make({transportation:[lane],poi});
 assert.equal(b.id,'osm:node/7');assert.equal(b.type,'Observer');assert.equal(b.grade,'great');
 assert(Math.abs(at(b)[1]-500)<1.5&&Math.abs(at(b)[0]-500)<14,'on the path, not on the place itself');
 assert.deepEqual(make({transportation:[lane],poi},2901)[0],b,'the week does not move a place');
 assert.equal(b.source.license,'ODbL-1.0');
 assert.equal(make({transportation:[path([100,500+RULES.snap+60],[1000,500+RULES.snap+60])],poi}).filter(b=>b.grade!=='wayside').length,0,'too far from a path');
 assert.equal(make({poi}).length,0,'no path, no beacon');
});

test('keep-out rules: roads, rails, water, buildings, home yards and sensitive places',()=>{
 const poi=[place(7,500,500,'Hill')],only=extra=>make({transportation:[lane,...(extra.transportation??[])],...Object.fromEntries(Object.entries(extra).filter(([k])=>k!=='transportation')),poi:[...poi,...(extra.poi??[])]});
 const clear=(list,ok,why)=>{assert(list.length,'the rest of the path still works: '+why);for(const b of list)assert(ok(at(b)),why+' '+at(b));};
 for(const [cls,r] of [['primary',RULES.bigRoad],['residential_unknown',0],['minor',RULES.smallRoad],['rail',RULES.rail]]){
  if(!r)continue;
  clear(only({transportation:[feature(2,{class:cls},[[[500,0],[500,1100]]])]}),p=>Math.abs(p[0]-500)>=r-.5,cls);
 }
 clear(only({water:[feature(3,{class:'lake'},[box(420,400,580,600)])]}),p=>p[0]<=420-RULES.water+.5||p[0]>=580+RULES.water-.5,'water');
 clear(only({building:[feature(3,{},[box(450,480,550,520)])]}),p=>p[0]<=450-RULES.building+.5||p[0]>=550+RULES.building-.5,'building');
 clear(only({building:[feature(3,{},[box(450,505,550,540)])],landuse:[feature(3,{class:'residential'},[box(0,0,1160,1160)])]}),
  p=>p[0]<450||p[0]>550||p[1]<505-RULES.homeYard,'home yard');
 for(const c of ['school','hospital','cemetery','military','industrial','kindergarten'])
  clear(only({landuse:[feature(3,{class:c},[box(400,400,600,600)])]}),p=>p[0]<400||p[0]>600,c);
 clear(only({poi:[place(8,500,500,'Class 2B',{class:'school',subclass:'school'})]}),p=>apart(p,[500,500])>=RULES.sensitive-.5,'school point');
});

test('a place in the border strip belongs to its own tile only',()=>{
 for(const [x,y] of [[-6,500],[500,SIZE+6]])assert.equal(make({transportation:[path([26,480],[600,480]),path([480,SIZE-30],[600,SIZE-30])],poi:[place(7,x,y,'Edge')]}).filter(b=>b.grade!=='wayside').length,0);
});

test('closed, underground, bridged and unfinished paths are never used',()=>{
 for(const extra of [{access:'no'},{brunnel:'tunnel'},{brunnel:'bridge'},{subclass:'platform'}])
  assert.equal(make({transportation:[feature(2,{class:'path',subclass:'footway',...extra},[[[100,500],[1000,500]]])],poi:[place(7,500,500,'Hill')]}).length,0,JSON.stringify(extra));
});

test('density: spacing, tile cap, family cap and a free tile border',()=>{
 const grid=[];for(let k=20;k<1150;k+=60)grid.push(path([0,k],[SIZE,k]));
 const poi=[];for(let i=0;i<300;i++)poi.push(place(100+i,(i*397)%1160,(i*211)%1160,'P'+i,i%2?{class:'castle',subclass:'castle'}:{class:'park',subclass:'park'}));
 const list=make({transportation:grid,poi});
 assert(list.length<=RULES.perTile&&list.length>=8);
 for(const type of ['Archive','Grove'])assert(list.filter(b=>b.type===type&&b.grade!=='wayside').length<=RULES.perFamily);
 assert(list.filter(b=>b.grade==='wayside').length<=RULES.perTileWayside);
 for(const [i,a] of list.entries()){
  const p=at(a);assert(p.every(v=>v>=RULES.edge-1&&v<=SIZE-RULES.edge+1));
  for(const b of list.slice(i+1))assert(apart(p,at(b))>=RULES.spacing-1.5);
 }
 // Two tiles are generated without knowing each other, so the border strip is what keeps them apart.
 assert(2*RULES.edge>=50);
 assert.deepEqual(make({transportation:[...grid].reverse(),poi:[...poi].reverse()}).filter(b=>b.grade!=='wayside').map(b=>b.id).sort(),
  list.filter(b=>b.grade!=='wayside').map(b=>b.id).sort(),'the order of the map data does not matter');
});

test('wayside lights fill quiet ground, move every week and are lit only on the spot',()=>{
 const now=Date.UTC(2026,11,22,12),W=weekOf(now);
 const grid=[];for(let k=50;k<1150;k+=80)grid.push(path([30,k],[SIZE-30,k]));
 const a=make({transportation:grid},W),b=make({transportation:grid},W+1);
 assert(a.length>=2&&a.every(x=>x.grade==='wayside'));assert.deepEqual(make({transportation:grid},W),a);
 assert(!a.some(x=>b.some(y=>y.id===x.id)));
 assert.equal(weekOf(Date.UTC(2026,11,20,23,59))+1,weekOf(Date.UTC(2026,11,21)),'weeks turn on Monday');
 for(const x of a)assert.equal(weekOf(x.until-1),W);
 for(const x of a)assert.equal(weekOf(x.until),W+1);
 const fix=(dLat=0)=>({lat:a[0].location.lat+dLat,lng:a[0].location.lng,accuracy:5,speed:1,time:now});
 assert.throws(()=>reduce(initial(),{kind:'Awaken',node:a[0]},now),/on the spot/);
 assert.throws(()=>reduce(initial(),{kind:'Awaken',node:a[0],fix:fix(.0008)},now),/on the spot/,'89 m away');
 assert.throws(()=>reduce(initial(),{kind:'Awaken',node:a[0],fix:{...fix(),time:now-60000}},now),/on the spot/,'old fix');
 assert.throws(()=>reduce(initial(),{kind:'Awaken',node:a[0],fix:{...fix(),speed:12}},now),/on the spot/,'driving speed');
 let s=reduce(initial(),{kind:'Awaken',node:a[0],fix:fix()},now);
 assert.equal(s.wallet.balance,initial().wallet.balance,'free on the spot');assert(s.game.missions.includes('onsite'));
 assert(besides(fix(),a[0],now));
 assert.throws(()=>reduce(s,{kind:'Tend',node:a[0]},now),/beside/);
 s=reduce(s,{kind:'Tend',node:a[0],fix:fix()},now);
 assert.throws(()=>reduce(s,{kind:'Tend',node:a[0],fix:fix()},now),/warm/);
 const later=now+GAME.tendMs;s=reduce(s,{kind:'Tend',node:a[0],fix:{...fix(),time:later}},later);assert.equal(s.game.tends,2);
 // The saved record holds the public beacon's place, never the player's.
 const p=fix(.0003);const saved=JSON.stringify(reduce(initial(),{kind:'Awaken',node:a[0],fix:p},now));
 assert(!saved.includes(String(p.lat))&&!/accuracy|"fix"|onSite/.test(saved));
});

test('one beacon in six burns bright, for everyone, for one day',()=>{
 const day=Date.UTC(2026,11,22,3),ids=Array.from({length:1200},(_,i)=>'osm:node/'+i),lit=ids.filter(i=>isBright(i,day));
 assert(lit.length>150&&lit.length<250);
 assert.deepEqual(ids.filter(i=>isBright(i,day+3600000)),lit);assert.notDeepEqual(ids.filter(i=>isBright(i,day+86400000)),lit);
});

test('tile addressing, provenance ids and views that are too wide',()=>{
 assert.equal(osmRef(1234562),'way/123456');assert.equal(osmRef(1234560),null);
 assert.equal(tilesFor([23.75,61.495,23.77,61.5]).length>0,true);assert.deepEqual(tilesFor([20,60,25,63]),[]);
});

// A tiny hand-made vector tile: enough to pin the reader to the specification.
const square=[9,zz(10),zz(20),26,zz(5),0,0,zz(5),zz(-5),0,15];
test('vector tile reader: ids, properties, negative steps, closed rings and damaged input',()=>{
 const poi=layer('poi',[[...num(1,98765432101),...len(2,pack([0,0,1,1])),...num(3,3),...len(4,pack(square))]],['class','rank'],[len(1,str('castle')),num(4,7)]);
 const buf=new Uint8Array([...layer('water',[],[],[]),...poi]),t=readTile(buf,['poi']);
 assert.deepEqual(Object.keys(t),['poi']);
 assert.deepEqual(t.poi.features[0],{id:98765432101,type:3,props:{class:'castle',rank:7},parts:[[[10,20],[15,20],[15,25],[10,25],[10,20]]]});
 assert.throws(()=>readTile(buf.subarray(0,buf.length-6),['poi']),/Truncated/);
});

test('a tile request that crosses the week change never fills the new week',async()=>{
 const release=[];const grid=simpleLayer('transportation',Array.from({length:12},(_,i)=>({id:i*10+2,type:2,props:{class:'path',subclass:'footway'},points:[[100,200+i*330],[4000,200+i*330]]})));
 const load=beaconSource(async url=>url.endsWith('/planet')?{ok:true,json:async()=>({tiles:['https://tiles.openfreemap.org/planet/v1/{z}/{x}/{y}.pbf']})}
  :new Promise(res=>release.push(()=>res({ok:true,status:200,arrayBuffer:async()=>new Uint8Array(grid).buffer}))));
 const spot=[23.7634,61.4985,23.7634,61.4985],monday=Date.UTC(2026,11,28),tick=()=>new Promise(r=>setTimeout(r,20));
 const old=load(spot,monday-1000);await tick();const fresh=load(spot,monday+1000);await tick();
 assert.equal(release.length,2,'the new week asks for its own result');release.forEach(f=>f());
 const week=list=>new Set(list.beacons.map(b=>+b.id.split(':').at(-1)));
 assert.deepEqual([...week(await old)],[weekOf(monday-1000)]);assert.deepEqual([...week(await fresh)],[weekOf(monday)]);
 assert.deepEqual([...week(await load(spot,monday+2000))],[weekOf(monday)],'and the cache holds the new week');
});

test('tile loading follows the camera, caches, and survives an outage',async()=>{
 const calls=[];let broken=false;
 const fetcher=async url=>{calls.push(url);if(broken)throw Error('offline');
  return url.endsWith('/planet')?{ok:true,json:async()=>({tiles:['https://tiles.openfreemap.org/planet/v1/{z}/{x}/{y}.pbf']})}:{ok:true,status:200,arrayBuffer:async()=>new Uint8Array(layer('poi',[],[],[])).buffer};};
 const load=beaconSource(fetcher),view=[23.76,61.497,23.765,61.499],now=Date.UTC(2026,11,22);
 assert.deepEqual(await load(view,now),{beacons:[],partial:false,tooWide:false});
 const first=calls.length;await load(view,now);assert.equal(calls.length,first,'the same view asks for nothing new');
 assert(calls.every(u=>/^https:\/\/tiles\.openfreemap\.org\/planet(\/v1\/14\/\d+\/\d+\.pbf)?$/.test(u)),'only tile addresses leave the phone');
 broken=true;assert.equal((await load([24,61.4,24.001,61.401],now)).partial,true);
 const foreign=beaconSource(async()=>({ok:true,json:async()=>({tiles:['https://example.com/{z}/{x}/{y}']})}));
 assert.equal((await foreign(view,now)).partial,true,'a foreign tile source is refused');
});

test('a lit beacon can be tended from the save alone; an expired wayside light cannot',()=>{
 const now=Date.UTC(2026,11,22,12),place={lat:61.5,lng:23.76},fix=t=>({...place,accuracy:5,speed:1,time:t});
 const hill={id:'osm:node/7',name:'Hill',type:'Observer',mode:'field',grade:'great',location:place},lane={...hill,id:'wayside:x',grade:'wayside',until:now+GAME.tendMs};
 let s=initial();for(const node of [hill,lane])s=reduce(s,{kind:'Awaken',node,fix:fix(now)},now);
 assert.equal(tendable(s.game.nodes[hill.id],now+1e10),true);
 assert.equal(tendable(s.game.nodes[lane.id],now),true);assert.equal(tendable(s.game.nodes[lane.id],lane.until),false);
 const {name,type,location}=s.game.nodes[hill.id];
 s=reduce(s,{kind:'Tend',node:{id:hill.id,name,type,location,mode:'field'},fix:fix(now)},now);assert.equal(s.game.tends,1);
 assert.throws(()=>reduce(initial(),{kind:'Awaken',node:lane,fix:fix(lane.until)},lane.until),/moved on/);
 // Lit from afar at the landmark itself, later met by the engine on its safe path.
 let far=reduce(initial(),{kind:'Awaken',node:{...hill,mode:'landmark',location:{lat:61.5004,lng:23.76}}},now);assert.equal(tendable(far.game.nodes[hill.id],now),false);
 far=reduce(far,{kind:'Tend',node:hill,fix:fix(now)},now);assert.deepEqual(far.game.nodes[hill.id].location,place);assert.equal(tendable(far.game.nodes[hill.id],now),true);
});

test('losing the connection never leaves a landmark on the map that cannot be opened',()=>{
 const at=(lat,lng)=>({lat,lng}),mark={id:'osm:node/1',mode:'landmark',location:at(61.5,23.76)},safe={...mark,mode:'field',location:at(61.5004,23.76)};
 const lane={id:'wayside:a',mode:'field',until:100,location:at(61.51,23.76)},walk={id:'osm:node/3',mode:'walkup',location:at(61.52,23.76)};
 assert.deepEqual(withBeacons([walk],[mark],[safe,lane]),[walk,safe,lane],'the safe version replaces the landmark');
 assert.deepEqual(withBeacons([walk],[mark],[]),[walk,mark],'and the landmark returns without it');
 assert.deepEqual(withBeacons([walk],[walk],[{...safe,id:'osm:node/9',location:at(61.5203,23.76)}]),[walk],'no doubles');
 assert.deepEqual(stillKnown([safe,lane],[],99),[safe,lane]);assert.deepEqual(stillKnown([safe,lane],[],100),[safe],'only the expired light goes');
 assert.deepEqual(stillKnown([safe],[{...safe,name:'new'}],1),[{...safe,name:'new'}]);
});
