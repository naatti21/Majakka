// Start a static server at repository root. All GPS readings below are simulated.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.WORLD_URL??'http://127.0.0.1:4187/world/';
const output=process.env.EVIDENCE??'docs/evidence/gps-s1';
await mkdir(output,{recursive:true});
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
  await p.locator('#evidence').selectOption('walkup');await p.locator('#study').click();await p.waitForFunction(()=>document.querySelector('#study').disabled);
  if(width===390){
   const session=await ctx.newCDPSession(p);
   await session.send('Browser.setPermission',{permission:{name:'geolocation'},setting:'denied',origin:new URL(base).origin,browserContextId:(await session.send('Target.getTargetInfo')).targetInfo.browserContextId});
   await p.locator('#gps').click();await p.waitForFunction(()=>document.querySelector('#fix').textContent.includes('denied'));
   assert(await p.locator('#visit').isDisabled());assert.equal(await p.locator('.player-range').count(),0);
   await ctx.grantPermissions(['geolocation'],{origin:new URL(base).origin});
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
   await p.locator('#visit').click();
   await p.locator('#close').click();await p.locator('[data-tab=world]').click();
   await p.locator('#region').selectOption('nokia');await p.waitForSelector('#places button');
   await p.getByRole('button',{name:'Ossi Somman veistospuisto'}).click();
   assert(await p.locator('#visit').isHidden());assert.equal(await p.locator('#balance').textContent(),'8');
   await p.locator('#locate').click();await pin.waitFor();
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
   await p.locator('#region').selectOption('ruovesi');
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
  // Tap inside the page on the frame the pulse is aligned: a driver round trip can take longer
  // than the whole window on a slow CI runner, which made this check flaky on main too.
  for(let i=0;i<3;i++){await loop.locator('.enc-tap').evaluate(tap=>new Promise(done=>{const box=tap.closest('.encounter');(function wait(){if(box.dataset.aligned==='true'){tap.click();done();}else requestAnimationFrame(wait);})();}));await loop.waitForTimeout(450);}
  await loop.locator('.enc-leave').click();
 }
 assert.match(await loop.locator('#kaiku-count').textContent(),/^[12]$/,'No Kaiku bonded · '+await loop.locator('#response').textContent()+' · '+JSON.stringify(loopErrors));
 const link=async(a,b)=>{await place(a);const v=await loop.locator('#link-target option',{hasText:b}).getAttribute('value');await loop.locator('#link-target').selectOption(v);await loop.locator('#link').click();await loop.waitForTimeout(250);};
 await link(names[0],names[1]);await loop.locator('#channel').click();await loop.waitForTimeout(250);
 await link(names[1],names[2]);await link(names[2],names[0]);
 await loop.locator('[data-tab=journal]').click();
 assert.match(await loop.locator('#stats').textContent(),/3 Nodes awakened · 3 links · 1 fields/);
 await loop.locator('[data-tab=talents]').click();await loop.locator('.talent button').first().click();
 await loop.reload();await loop.locator('.gnode').first().waitFor().catch(async e=>{throw Error(e.message+' · gnodes '+await loop.locator('.gnode').count()+' · status '+await loop.locator('#map-status').textContent()+' · ready '+await loop.locator('#map').getAttribute('data-ready')+' · errors '+JSON.stringify(loopErrors));});await loop.waitForSelector('#map[data-ready="true"]');await loop.waitForTimeout(800);
 assert(Number(await loop.locator('#level').textContent())>=3);
 await loop.screenshot({path:output+'/world-loop-412.png'});
 assert.deepEqual(loopErrors,[]);
 console.log('World loop: 3 Nodes, Kaiku bonds, field closed, talent spent and persisted.');
}finally{await browser.close();}
