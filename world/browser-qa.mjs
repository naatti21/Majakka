// Start a static server at repository root. All GPS readings below are simulated.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {district} from '../tests/fixtures/mvt.mjs';
const base=process.env.WORLD_URL??'http://127.0.0.1:4187/world/';
const output=process.env.EVIDENCE??'docs/evidence/gps-s1';
await mkdir(output,{recursive:true});
// Plays one encounter inside the page, whichever of the four modes the species asks for. It
// reads the same state the screen draws and answers with real clicks and pointer events: a
// driver round trip can take longer than a whole timing window on a slow CI runner.
const playEncounter=page=>page.locator('.encounter').evaluate(box=>new Promise((done,fail)=>{
 const tap=box.querySelector('.enc-tap'),stage=box.querySelector('.enc-stage>canvas'),seen=new Set(),started=performance.now();
 const fire=(el,type,x=0,y=0)=>el.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerId:7,buttons:type==='pointerup'?0:1,bubbles:true}));
 let round='',down=false,hold=false,last='',rest=0;
 (function step(){
  const d=box.dataset;
  if(d.mode==='done'){done([...seen]);return;}
  if(performance.now()-started>75000){fail(Error('Encounter stuck: '+JSON.stringify({...d})));return;}
  if(d.round!==round){round=d.round;down=false;}
  if(d.mode)seen.add(d.mode);
  if(d.mode==='tune'&&d.aligned==='true')tap.click();
  if(d.mode==='echo'&&d.next&&rest--<=0){box.querySelector('.pad'+d.next).click();rest=3;}
  if(d.mode==='trace'&&d.target){const r=stage.getBoundingClientRect(),[x,y]=d.target.split(',').map(Number);fire(stage,down?'pointermove':'pointerdown',r.left+x/320*r.width,r.top+y/320*r.height);down=true;}
  const calm=d.mode==='approach'&&d.state==='calm';
  if(calm!==hold){fire(tap,calm?'pointerdown':'pointerup');hold=calm;}
  requestAnimationFrame(step);
 })();
}));
// Plays a battle to its end with the marked answers, tapping when the rings meet.
const playBattle=async page=>{
 const box=page.locator('.battle');
 for(let i=0;i<14&&!await box.getAttribute('data-result');i++){
  await page.waitForFunction(()=>document.querySelector('.battle')?.dataset.result||document.querySelector('.battle .move:not([disabled])'));
  if(await box.getAttribute('data-result'))break;
  const answer=page.locator('.battle .move.counter:not([disabled])');await (await answer.count()?answer.first():page.locator('.battle .move:not([disabled])').first()).click();
  await page.waitForTimeout(650);await page.mouse.click(190,300);await page.waitForTimeout(500);
 }
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [width,height] of [[390,844],[412,915]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  // Reproducible provider outage. The local basemap must still use real MapLibre/WebGL.
  await p.route('https://tiles.openfreemap.org/**',r=>r.abort());
  const started=performance.now();
  await p.goto(base);
  await p.locator('#begin').click();
  const pin=p.locator('.pin').filter({hasText:'Vanhankirkonpuisto'});
  await pin.waitFor({timeout:15000}).catch(async e=>{throw Error(e.message+' '+JSON.stringify(errors)+' '+await p.locator('body').innerText());});
  console.log(width+' px: first selectable mapped node in '+Math.round(performance.now()-started)+' ms (desktop Chromium).');
  assert(await p.locator('.maplibregl-canvas').evaluate(c=>!!c.getContext('webgl2')));
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#balance').textContent(),'8');
  assert(await p.evaluate(()=>document.querySelector('#map').clientHeight===innerHeight&&document.documentElement.scrollHeight===innerHeight));
  await p.locator('[data-tab=journal]').click();
  assert(await p.locator('#mission').isVisible());
  await p.locator('#close').click();
  assert(await p.locator('.sheet').isHidden());
  await pin.click();
  assert.equal(await p.locator('[data-tab=world]').getAttribute('aria-expanded'),'true');
  await p.locator('#survey>summary').click();await p.locator('#evidence').selectOption('walkup');await p.locator('#study').click();await p.waitForFunction(()=>document.querySelector('#study').disabled);
  if(width===390){
   const session=await ctx.newCDPSession(p);
   await session.send('Browser.setPermission',{permission:{name:'geolocation'},setting:'denied',origin:new URL(base).origin,browserContextId:(await session.send('Target.getTargetInfo')).targetInfo.browserContextId});
   await p.locator('[data-tab=world]').click();assert(await p.locator('#overview').isVisible(),'the Map button leads back from a beacon');
   await p.locator('#gps').click();await p.waitForFunction(()=>document.querySelector('#fix').textContent.includes('denied'));
   const openPin=async()=>{if(await p.locator('#close').isVisible())await p.locator('#close').click();await pin.click();if(!await p.locator('#survey').evaluate(d=>d.open))await p.locator('#survey>summary').click();};
   await openPin();assert(await p.locator('#visit').isVisible());
   assert(await p.locator('#visit').isDisabled());assert.equal(await p.locator('.player-range').count(),0);
   await p.locator('[data-tab=world]').click();await ctx.grantPermissions(['geolocation'],{origin:new URL(base).origin});
   await p.waitForFunction(async()=>(await navigator.permissions.query({name:'geolocation'})).state==='granted');
   await ctx.setGeolocation({latitude:61.498723,longitude:23.760697,accuracy:80});
   await p.locator('#gps').click();
   await p.waitForFunction(()=>document.querySelector('#fix').textContent.includes('accurate')).catch(async e=>{throw Error(e.message+' '+await p.locator('#fix').innerText());});
   await ctx.setGeolocation({latitude:61.498723,longitude:23.760697,accuracy:4});
   await p.waitForSelector('.avatar');
   assert.equal(await p.locator('#free-range').innerText(),'Free Kaiku 76 m');
   assert.equal(await p.locator('#survey-range').innerText(),'Survey 146 m');
   const size=async cls=>(await p.locator(cls).boundingBox()).width;
   assert(await size('.survey-zone')>await size('.kaiku-zone'));
   await openPin();await p.locator('#visit').click();
   await p.locator('#close').click();await p.locator('[data-tab=world]').click();
   await p.locator('#region').selectOption('nokia');await p.waitForSelector('#places button');
   await p.getByRole('button',{name:'Ossi Somman veistospuisto'}).click();
   assert(await p.locator('#visit').isHidden());assert.equal(await p.locator('#balance').textContent(),'8');
   await p.locator('[data-tab=world]').click();await p.locator('#locate').click();await pin.waitFor();
   await p.locator('#gps-center').click();
   await p.screenshot({path:output+'/player-390.png'});
   await p.locator('[data-tab=world]').click();
   await p.locator('#gps').click();assert.equal(await p.locator('.avatar').count(),0);assert.equal(await p.locator('.player-range').count(),0);assert(await p.locator('#gps-center').isHidden());
   await p.locator('#channel').click();await p.waitForFunction(()=>document.querySelector('#balance').textContent==='12');
   await p.reload();await pin.waitFor();assert.equal(await p.locator('#balance').textContent(),'12');
   assert.match(await p.locator('#journal').textContent(),/1 field notes · 1 nearby surveys/);
  }
  if(await p.locator('#close').isVisible())await p.locator('#close').click();
  await pin.click();assert.equal(await p.evaluate(()=>scrollY),0);
  await p.waitForSelector('#map[data-ready="true"]');
  await p.screenshot({path:output+'/atlas-'+width+'.png',fullPage:true});
  if(width===412){
   await p.route('**/data/ruovesi-*.json',r=>r.fulfill({status:503,body:''}));
   await p.locator('[data-tab=world]').click();await p.locator('#region').selectOption('ruovesi');
   await p.waitForFunction(()=>document.querySelector('#catalog').textContent.includes('unavailable'));
   assert.equal(await p.locator('.pin').count(),0);
   await p.locator('#channel').click();await p.waitForFunction(()=>document.querySelector('#balance').textContent==='12');
  }
  assert.deepEqual(errors,[]);await ctx.close();
  console.log(width+'×'+height+' WebGL, real catalog, field notes and viewport checks passed.');
 }
 // Time-controlled OS adapter in this test context only. Live game has no GPS override.
 const movement=await browser.newPage();
 await movement.clock.install({time:new Date('2026-11-24T12:00:00Z')});
 await movement.addInitScript(()=>{
  Object.defineProperty(navigator,'geolocation',{value:{
   watchPosition(fn){window.deliverFix=fn;return 1;},clearWatch(){window.deliverFix=null;}
  }});
 });
 await movement.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await movement.goto(base);await movement.locator('#begin').click();await movement.locator('.pin').waitFor();await movement.locator('[data-tab=world]').click();await movement.locator('#gps').click();
 for(let i=0;i<=5;i++){
  await movement.clock.fastForward(15000);
  await movement.evaluate(i=>window.deliverFix({timestamp:Date.now(),coords:{
   latitude:61.498723+i*18/111200,longitude:23.760697,accuracy:4,speed:1.2}}),i);
 }
 await movement.waitForFunction(()=>document.getElementById('balance').textContent==='9');
 await movement.clock.fastForward(22000);
 assert.equal(await movement.locator('.player-range').count(),0);
 await movement.reload();await movement.waitForFunction(()=>document.getElementById('balance').textContent==='9');
 assert.equal(await movement.locator('.avatar').count(),0);
 await movement.close();
 console.log('Simulated 90 m walk: one Lumen persisted, no restored position.');
 const page=await browser.newPage({viewport:{width:360,height:740}});await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t,...args){return t.startsWith('webgl')?null:get.call(this,t,...args);};
 });
 await page.goto(base);await page.locator('#begin').click();await page.waitForSelector('canvas.flat');
 await page.locator('#level-box').click();
 assert(await page.locator('#talents').isVisible());
 await page.keyboard.press('Escape');
 assert(await page.locator('.sheet').isHidden());
 await page.locator('[data-tab=journal]').click();await page.locator('#focus-node').click();
 assert.equal(await page.locator('#balance').textContent(),'8');
 assert(await page.locator('#awaken').isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('#close').click();
 await page.locator('[data-tab=world]').click();await page.locator('#places button').first().click();assert(await page.locator('#detail').isVisible());
 console.log('WebGL unavailable: selectable 2D atlas passed.');
 const denied=await browser.newPage();
 await denied.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw Error('Storage denied');}});});
 await denied.goto(base);await denied.locator('#begin').click();await denied.locator('.pin').waitFor();await denied.locator('.pin').click();
 assert(await denied.locator('#study').isDisabled());
 assert.match(await denied.locator('#response').textContent(),/Journal unavailable/);
 console.log('Denied storage: atlas usable, writes disabled.');
 await denied.close();await page.close();
 // World Loop 1.0: awaken three landmarks, bond Kaiku, close a field, station a Guardian.
 const loop=await (await browser.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true})).newPage(),loopErrors=[];
 loop.on('pageerror',e=>loopErrors.push(e.message));
 await loop.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await loop.goto(base);await loop.locator('#begin').click();await loop.locator('.gnode').first().waitFor();
 // Markers must stay anchored to the map: no CSS animation may override MapLibre's transform.
 // The real catalog adds a tower which can change the visible subset at startup.
 await loop.locator('.pin').filter({hasText:'Vanhankirkonpuisto'}).waitFor();
 await loop.locator('#listen').click();
 const rows=loop.locator('#radar-list button');
 await rows.first().waitFor();
 assert.equal(await rows.count(),Number((await loop.locator('#listen').innerText()).match(/\d+$/)[0]));
 await loop.locator('[aria-label="Close signals"]').click();
 const spot=()=>loop.evaluate(()=>['.kaiku','.gnode'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)];}));
 await loop.locator('.kaiku').first().waitFor();const before=await spot();await loop.waitForTimeout(1300);assert.deepEqual(await spot(),before);
 const place=async name=>{
  if(await loop.locator('#places').isHidden())await loop.locator('[data-tab=world]').click();
  await loop.locator('#places button',{hasText:name}).click();
 };
 const names=['Museokeskus Vapriikki','Tampereen tuomiokirkko','Muumimuseo'];
 for(const n of names){await place(n);await loop.locator('#awaken').click();await loop.waitForFunction(n=>document.querySelector('#family').textContent.includes('Awakened'),n);}
 assert.equal(await loop.locator('#balance').textContent(),'2');
 await loop.locator('#close').click();
 for(let k=0;k<2;k++){
  if(k===0)await loop.locator('.kaiku:not(.answered)').first().evaluate(e=>e.click());
  else {await loop.locator('#listen').click();await rows.first().click();}
  await loop.waitForSelector('.encounter');
  await playEncounter(loop);
  await loop.locator('.enc-leave').click();
 }
 await loop.locator('[data-tab=journal]').click();assert.match(await loop.locator('#stats').textContent(),/· [12] Kaiku ·/,'No Kaiku bonded · '+await loop.locator('#response').textContent()+' · '+JSON.stringify(loopErrors));
 const link=async(a,b)=>{await place(a);const v=await loop.locator('#link-target option',{hasText:b}).getAttribute('value');await loop.locator('#link-target').selectOption(v);await loop.locator('#link').click();await loop.waitForTimeout(250);};
 await link(names[0],names[1]);await loop.locator('#wallet').click();await loop.locator('#channel').click();await loop.waitForTimeout(250);
 await link(names[1],names[2]);await link(names[2],names[0]);
 await loop.locator('[data-tab=journal]').click();
 assert.match(await loop.locator('#stats').textContent(),/3 beacons lit · 3 threads · 1 fields?/);
 await loop.locator('[data-tab=talents]').click();await loop.locator('.talent.open').first().click();await loop.locator('#learn').click();await loop.waitForFunction(()=>document.querySelector('.talent.has'));
 await loop.reload();await loop.locator('.gnode').first().waitFor().catch(async e=>{throw Error(e.message+' · gnodes '+await loop.locator('.gnode').count()+' · status '+await loop.locator('#map-status').textContent()+' · ready '+await loop.locator('#map').getAttribute('data-ready')+' · errors '+JSON.stringify(loopErrors));});await loop.waitForSelector('#map[data-ready="true"]');await loop.waitForTimeout(800);
 assert(Number(await loop.locator('#level').textContent())>=3);
 await loop.screenshot({path:output+'/world-loop-412.png'});
 assert.deepEqual(loopErrors,[]);
 console.log('World loop: 3 Nodes, Kaiku bonds, field closed, talent spent and persisted.');

 // World 1.1 outdoors: the engine places beacons from a hand-made tile; walk to one, light it free.
 const start={latitude:61.4985,longitude:23.7634},outdoors=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,permissions:['geolocation'],geolocation:{...start,accuracy:4}});
 // A shared CI runner can take over 30 s to boot the map on a reload: give these pages a minute.
 outdoors.setDefaultTimeout(60000);
 const field=await outdoors.newPage(),fieldErrors=[],asked=[];field.on('pageerror',e=>fieldErrors.push(e.message));
 await field.route('https://tiles.openfreemap.org/**',r=>{const u=r.request().url();asked.push(u);
  if(u.endsWith('/planet'))return r.fulfill({json:{tiles:['https://tiles.openfreemap.org/planet/qa/{z}/{x}/{y}.pbf']},headers:{'access-control-allow-origin':'*'}});
  const at=/\/planet\/qa\/14\/(\d+)\/(\d+)/.exec(u);
  if(at)return r.fulfill({body:Buffer.from(district(+at[1],+at[2])),contentType:'application/x-protobuf',headers:{'access-control-allow-origin':'*'}});
  return r.abort();});
 await field.goto(base+(base.includes('?')?'&':'?')+'qa');await field.locator('#begin').click();
 await field.locator('.gnode',{hasText:'Test Lookout'}).first().waitFor();
 // The browser stamps a simulated fix when it is set, and the game drops fixes older than 20 s.
 // Renew it right before each step that needs one, so a slow runner still stands on a fresh fix.
 const stand=p=>outdoors.setGeolocation({latitude:p.latitude,longitude:p.longitude,accuracy:4});
 await field.locator('[data-tab=world]').click();await stand(start);await field.locator('#gps').click();await field.locator('#here').waitFor();
 assert.match(await field.locator('#here').innerText(),/Nearest beacon · \d+ m/);
 await field.locator('#here').click();assert.match(await field.locator('#awaken').innerText(),/from afar|Walk here/);
 const museum=await field.evaluate(async()=>{
  const {generateBeacons,tilesFor,weekOf,LAYERS}=await import(new URL('game/beacon-engine.mjs',location.href)),{readTile}=await import(new URL('game/mvt.mjs',location.href));
  const c=majakkaMap.getCenter(),[[x,y]]=tilesFor([c.lng,c.lat,c.lng,c.lat]),buf=await(await fetch(`https://tiles.openfreemap.org/planet/qa/14/${x}/${y}.pbf`)).arrayBuffer();
  return generateBeacons(x,y,readTile(new Uint8Array(buf),LAYERS),weekOf(Date.now())).find(b=>b.name==='Test Museum');});
 await field.locator('#close').click();await field.locator('[data-tab=world]').click();await field.locator('#gps').click();
 const beside={latitude:museum.location.lat,longitude:museum.location.lng};await stand(beside);
 await field.locator('#gps').click();await field.locator('#here.ready',{hasText:museum.name}).waitFor();
 await field.locator('#here').click();assert.match(await field.locator('#awaken').innerText(),/free/);
 await field.screenshot({path:output+'/on-site-360.png'});
 await stand(beside);await field.locator('#awaken').click();await field.waitForFunction(()=>document.querySelector('#family').textContent.includes('Awakened'));
 assert.equal(await field.locator('#balance').textContent(),'8','lighting on the spot costs nothing');
 await stand(beside);await field.locator('#tend').click();await field.waitForFunction(()=>document.querySelector('#balance').textContent==='9');
 const stored=await field.evaluate(()=>new Promise(res=>{const q=indexedDB.open('majakka.gps-world.pilot',1);q.onsuccess=()=>{const g=q.result.transaction('player').objectStore('player').get('local');g.onsuccess=()=>res(JSON.stringify(g.result));};}));
 assert(!/accuracy|speed|"fix"/.test(stored),'no position in the saved record');
 assert(asked.every(u=>!/61\.\d{3}|23\.\d{3}/.test(u)),'no coordinates in any request');
 assert(await field.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Without any map connection the lit beacon is still offered on the spot, from the save alone.
 await field.unroute('https://tiles.openfreemap.org/**');await field.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await field.reload();await field.locator('.gnode.awake').first().waitFor({state:'attached'});
 await field.locator('[data-tab=world]').click();await stand(beside);await field.locator('#gps').click();
 await field.locator('.gnode.awake',{hasText:museum.name}).first().waitFor();
 await field.locator('.gnode.awake',{hasText:museum.name}).first().evaluate(e=>e.click());
 assert.match(await field.locator('#tend').innerText(),/Warm for|Tend/,'tending is offered offline');
 // Follow round: progress needs a finger that is really down.
 const touch=await field.evaluate(async()=>{
  const {openEncounter}=await import(new URL('game/encounter.mjs',location.href)),{SPECIES}=await import(new URL('game/species.mjs',location.href));
  const over=openEncounter({host:document.body,species:{...SPECIES.VEILMOTH,rounds:['trace','trace','trace']},arc:70,seed:7,level:1,quality:3});
  const box=document.querySelector('.encounter'),canvas=box.querySelector('.enc-stage>canvas'),until=v=>new Promise(r=>(function f(){box.dataset.touch===v?r():requestAnimationFrame(f);})());
  await until('false');const fire=(t,buttons)=>canvas.dispatchEvent(new PointerEvent(t,{pointerId:5,buttons,clientX:180,clientY:300,bubbles:true}));
  const seen=[];fire('pointerdown',1);await until('true');seen.push('down');fire('pointerup',0);await until('false');seen.push('up');
  fire('pointermove',0);await new Promise(r=>setTimeout(r,200));seen.push(box.dataset.touch);fire('pointerdown',1);await until('true');fire('pointercancel',0);await until('false');seen.push('cancel');
  box.querySelector('.enc-leave').click();await over;return seen;});
 assert.deepEqual(touch,['down','up','false','cancel']);
 assert.deepEqual(fieldErrors,[]);await outdoors.close();
 console.log('Beacon engine: walked to a generated beacon, lit it free, tended it; no position stored or sent.');
 // World 1.2 first minutes: pick a Kaiku, follow the quest card, win a beacon back, take the reward.
 const story=await (await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage(),storyErrors=[];story.on('pageerror',e=>storyErrors.push(e.message));story.setDefaultTimeout(60000);
 await story.route('https://tiles.openfreemap.org/**',r=>r.abort());await story.goto(base);
 await story.locator('#starters button').first().click();await story.locator('.gnode').first().waitFor();
 await story.locator('#next-go').click();await story.locator('#fight').click();await story.locator('.battle .primary').click();
 await playBattle(story);assert.equal(await story.locator('.battle').getAttribute('data-result'),'won','the first suggested guard is beatable');
 await story.locator('.battle-panel .primary').click();await story.locator('#reward[open]').waitFor();
 assert(await story.locator('#reward .item-card').count()===1);await story.locator('#reward .primary').click();
 await story.locator('.gnode.awake').first().waitFor({state:'attached'});assert.equal(await story.locator('#balance').textContent(),'8','a won beacon costs no Lumen');
 for(const [view,seen] of [['trees','.talent'],['gear','.doll .slot'],['stats','.stat-table .stat']]){if(await story.locator('.sheet').isHidden())await story.locator('.dock [data-tab=talents]').click();await story.locator(`[data-keeper=${view}]`).click();await story.locator(seen).first().waitFor();}
 assert(await story.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await story.reload();await story.locator('.gnode.awake').first().waitFor({state:'attached'});assert(Number(await story.locator('#level').textContent())>=2);
 assert.deepEqual(storyErrors,[]);await story.context().close();
 console.log('First minutes: starter chosen, quest followed, guard beaten, beacon lit, reward kept after a reload.');
 // World 1.1 rift: play a duel to its end, whatever the result.
 await loop.locator('#listen').click();
 if(await loop.locator('#rift-list button').count()){
  await loop.locator('#rift-list button').first().click();await loop.locator('.rift .primary').click();
  await playBattle(loop);
  assert.match(await loop.locator('.rift').getAttribute('data-result'),/won|lost/);
  const won=await loop.locator('.rift').getAttribute('data-result')==='won';
  await loop.locator('.rift .primary').click();await loop.locator('.rift').waitFor({state:'detached'});
  if(won){await loop.locator('#reward[open]').waitFor();await loop.locator('#reward .primary').click();}
  console.log('Gloom rift: a full duel was played and recorded.');
 }else{console.log('Gloom rift: none open in this view right now; rules are covered by tests/world-play.test.mjs.');await loop.locator('[aria-label="Close signals"]').click();}
 await loop.locator('[data-tab=kaiku]').click();await loop.locator('[data-seg=journeys]').click();
 assert.equal(await loop.locator('.route').count(),3);
 await loop.locator('[data-seg=atlas]').click();assert.equal(await loop.locator('.dex-card').count(),9);
 assert.deepEqual(loopErrors,[]);
}finally{await browser.close();}
