import {radii} from './game/player-range.mjs';
import {catalogClient} from './catalog.mjs';
import {openPlayer,initial,motionSession,validFix,reach,besides,logOf} from './player.mjs';
import {GAME,TALENTS,GIFTS,MISSIONS,CHAPTERS,xpForLevel} from './game/config.mjs';
import {occurrencesIn,windowOf} from './game/ecology.mjs';
import {SPECIES,SPECIES_IDS,RARITY,ELEMENT_COLOR,power,isLuminous} from './game/species.mjs';
import {skyAt,isNight,SKIES} from './game/sky.mjs';
import {lightAt} from './game/blue-hour.mjs';
import {riftsIn,riftWindow,RIFT_TIERS} from './game/rifts.mjs';
import {routesFor,readiness,rewardFor,ROUTES,DAY_MS,JOURNEY_TEAM,JOURNEY_SLOTS} from './game/journeys.mjs';
import {level,talentPoints,charges,maxCharges,linkCheck,linkRange,resonanceArc,encounterEase,kaikuLevel,gift,giftLevels,duelPerks,statsOf,teamOf,freeForJourney,journeyOf,journeyBonus,ordersView,tendable,tendRest} from './game/progress.mjs';
import {distanceKm} from '../game-rules/geo.mjs';
import {beaconSource} from './game/beacon-source.mjs';
import {isBright,weekOf} from './game/beacon-engine.mjs';
import {openEncounter,MODES} from './game/encounter.mjs';
import {openRift} from './game/duel.mjs';
import {initStage,picture} from './game/stage.mjs';
import {atmosphere} from './game/atmosphere.mjs';
import {play,soundOn,toggleSound} from './game/feedback.mjs';
import {flatMap} from './flat.mjs';

const $=id=>document.getElementById(id),load=catalogClient(),motion=motionSession();
const sheet=document.querySelector('.sheet');
let map,records=[],selected=null,fix=null,watch=null,session=0,release,canEarn=false;
let beaconWeek=-1;
let profile=initial(),transaction,revision=0,landmarks=[],bounds=null,signals=[],rifts=[],shownWindow=-1,shownRifts=-1,sky=SKIES.clear,engine=beaconSource(),field=[];
const centers={tampere:[23.761,61.499],nokia:[23.51,61.48],ruovesi:[24.06,61.987]};
const info=t=>{$('response').textContent=t;};
function sync(){
 $('balance').textContent=profile.wallet.balance;$('shards').textContent=profile.game.shards;
 renderGame();
 $('journal').textContent=profile.studies.length+' field notes · '+profile.visits.length+' nearby surveys';
 $('channel').disabled=!transaction;
 $('detail').hidden=!selected;
 if(!sheet.hidden&&sheet.dataset.view==='world')$('panel-title').textContent=selected?'Location':'World';
 if(!selected)return;
 const awake=Boolean(profile.game.nodes[selected.id]);
 $('family').textContent=selected.type+' · '+(awake?'Awakened':'Dormant');
 nodePanel(selected,awake);
 $('name').textContent=selected.name;
 const nearby=reach(fix,selected,Date.now());
 const landmark=['landmark','field','saved'].includes(selected.mode);
 $('reach').textContent=selected.mode==='field'?'Stands on a mapped public path. Check signs and surroundings; maps can be wrong.':selected.mode==='saved'?'You lit this beacon earlier. It keeps burning.':landmark?'Real landmark · remote play. Not a walking destination or access claim.':selected.mode==='remote'?'Regional research only. No verified pedestrian entrance.':
 nearby?'Within survey reach. Check signs and surroundings.':'Nearby survey requires a fresh position within 150 m, including accuracy.';
 $('source').hidden=$('note-report').hidden=!selected.source;
 if(selected.source){
 const a=document.createElement('a');a.href=selected.source.url;a.textContent=selected.source.attribution+' · '+selected.source.license;
 $('source').replaceChildren(a,' · '+selected.source.date);
 const report=document.createElement('a');report.href='https://github.com/naatti21/Majakka/issues/new?title='+encodeURIComponent('Atlas access review · '+selected.id);report.textContent='Report a catalog issue';$('note-report').replaceChildren(report);
 }
 if(selected.review){const source=document.createElement('a');source.href=selected.review;source.textContent='Pedestrian access source';$('source').append(' · ',source);}
 $('classify').hidden=landmark||profile.studies.includes(selected.id);$('study').hidden=landmark;
 $('study').disabled=!transaction||profile.studies.includes(selected.id);
 $('visit').hidden=selected.mode!=='walkup';$('visit').disabled=!transaction||!nearby||profile.visits.includes(selected.id);
 $('note').textContent=profile.studies.includes(selected.id)?'Field note saved · '+selected.type+' identified.':'';
}
function pick(id){
 const node=recordOf(id);
 if(!node)return;
 openPanel('world');
 $('evidence').value='';
 selected=node;
 sync();
 $('close').focus({preventScroll:true});
 sheet.scrollTop=0;
}
// A beacon in view, or one the player has lit earlier that no longer comes from the engine.
function recordOf(id){
 const known=records.find(n=>n.id===id),n=profile.game.nodes[id];
 return known??(n?{id,name:n.name,type:n.type,location:n.location,until:n.until,mode:tendable(n,Date.now())?'field':'saved'}:undefined);
}
function clearRecords(){
 records=[];selected=null;$('places').replaceChildren();map?.setNodes([]);sync();
}
async function viewport(b0){
 const turn=++revision;bounds=b0;refreshSignals();
 $('catalog').textContent='Reading regional atlas…';
 try{
  const data=await load(b0);
  if(turn!==revision)return;
  const [w,so,e,n]=b0,lm=landmarks.filter(l=>l.location.lng>=w-.05&&l.location.lng<=e+.05&&l.location.lat>=so-.03&&l.location.lat<=n+.03);
  records=[...data.records,...lm];
  const extra=fieldBeacons();records=[...records,...extra];
  selected=selected&&(recordOf(selected.id)??null);
  findBeacons(b0,turn);
  const walk=records.filter(n=>n.mode==='walkup');
  $('catalog').textContent=data.areas.length?data.areas.map(r=>r.name).join(' · ')+' · '+walk.length+' mapped · '+data.records.filter(n=>n.mode==='remote').length+' remote':
    'No catalog coverage in this view. Choose a pilot region or channel Lumen.';
  if(lm.length)$('catalog').textContent+=' · '+lm.length+' landmark Nodes';
  map?.setNodes(walk);
  const button=n=>{const b=document.createElement('button');b.textContent=n.name;b.onclick=()=>pick(n.id);return b;};
  $('places').replaceChildren(...walk.map(button),...lm.map(button));
  renderGame();
  const remote=records.filter(n=>n.mode==='remote');
  if(remote.length){
   const group=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('div');
   group.className='remote';group.open=!walk.length;summary.textContent='Regional research ('+remote.length+')';
   list.className='record-list';list.append(...remote.map(button));group.append(summary,list);$('places').append(group);
  }
  sync();
 }catch(e){if(turn===revision){clearRecords();$('catalog').textContent='Regional records unavailable. Move the map or choose a region to retry.';}}
}
// Ask the engine for this view and merge the result when it arrives. The map never waits for it.
const near=(a,b,m)=>Math.abs(a.lat-b.lat)<m/111000&&km(a,b)*1000<m;
function fieldBeacons(){
 // The engine's own version of a known landmark wins: it stands on a safe path. Other doubles go.
 const ids=new Set(field.map(b=>b.id)),fixed=records.filter(r=>r.location&&!ids.has(r.id));
 records=records.filter(r=>r.mode!=='landmark'||!ids.has(r.id));
 return field.filter(b=>!records.some(r=>r.id===b.id)&&!fixed.some(r=>near(r.location,b.location,70)));
}
async function findBeacons(view,turn){
 beaconWeek=weekOf(Date.now());
 let found;try{found=await engine(view);}catch{return;}
 if(turn!==revision)return;
 field=found.beacons;
 records=[...records.filter(r=>r.mode!=='field'),...landmarks.filter(l=>!records.some(r=>r.id===l.id)&&inside(l.location,view))];
 const extra=fieldBeacons();records=[...records,...extra];
 const [w,s,e,n]=view,mid={lng:(w+e)/2,lat:(s+n)/2},list=records.filter(r=>r.mode==='field').sort((a,b)=>km(mid,a.location)-km(mid,b.location));
 $('engine').textContent=found.tooWide?'Zoom in to see the beacons of this area.':list.length?`${list.length} beacons here, placed by rule from the public map.${found.partial?' Some map tiles did not load.':''}`:found.partial?'New beacons need a network connection. Saved and landmark beacons still work.':'No safe public place for a beacon in this view.';
 $('found').replaceChildren(...list.slice(0,14).map(r=>{const b=document.createElement('button');b.textContent=r.name;b.onclick=()=>pick(r.id);return b;}));
 selected=selected&&(recordOf(selected.id)??null);
 sync();
}
const inside=(p,[w,s,e,n])=>p.lng>=w-.05&&p.lng<=e+.05&&p.lat>=s-.03&&p.lat<=n+.03;
$('region').onchange=e=>map?.center(...centers[e.target.value]);

const messages={Channel:'Lumen channel collected.',Movement:'Walking Lumen credited.',NodeAction:'Observation saved to your journal.'};
async function commit(action){
 if(!transaction){info('Journal unavailable on this browser.');return false;}
 const before=level(profile.game);
 try{
  profile=await transaction(action);sync();
  const log=logOf(profile),xp=log.reduce((t,e)=>t+(e.xp??0),0);
  for(const e of log)if(e.sound)play(e.sound);
  const parts=[messages[action.kind]??''];
  const found=log.reduce((t,e)=>t+(e.shards??0),0);
  if(xp)parts.push('+'+xp+' XP');if(found)parts.push('◆ +'+found);
  for(const e of log){
   if(e.mission)parts.push('Mission complete: '+MISSIONS.find(m=>m.id===e.mission).title);
   if(e.field)parts.push('Resonance field closed!');
   if(e.discovered)parts.push('New in your atlas: '+SPECIES[e.discovered].name);
   if(e.tended)parts.push(e.tended+' tended'+(e.lumen?' · +1 Lumen':' · Lumen is full for now'));
   if(e.raised)parts.push('Beacon raised to level '+e.raised);
   if(e.order)parts.push('Order done: '+e.order);if(e.allOrders)parts.push('All orders of the day are done');
   if(e.departed)parts.push('Off they go: '+e.departed);if(e.returned)parts.push('Home from '+e.returned+' · +'+e.essence+' essence each');
   if(e.evolved)parts.push('Evolved to Form II');
   if(e.tribute)parts.push('Guardians added +'+e.tribute+' Lumen');
  }
  if(level(profile.game)>before){parts.push('Level '+level(profile.game)+'! New talent point.');play('level');}
  const text=parts.filter(Boolean).join(' · ');if(text){info(text);toast(text);}
  return true;
 }catch(e){info(e.message||'Could not save locally.');toast(e.message||'Could not save locally.');play('error');return false;}
}
$('study').onclick=()=>selected&&commit({kind:'NodeAction',node:selected,mode:'study',evidence:$('evidence').value});
$('visit').onclick=()=>selected&&commit({kind:'NodeAction',node:selected,mode:'visit',fix});
$('channel').onclick=()=>commit({kind:'Channel'});

function updateRange(p){
 const r=radii(p?.accuracy??0);
 $('free-range').textContent='Free Kaiku '+Math.floor(r.kaiku)+' m';
 $('survey-range').textContent='Survey '+Math.floor(r.survey)+' m';
 $('gps-center').hidden=!p;
}
updateRange(null);
function clearFix(){fix=null;updateRange(null);map?.gps(null);$('locate').hidden=true;sync();}
function stop(message){
 session++;if(watch!==null)navigator.geolocation.clearWatch(watch);
 watch=null;release?.();release=null;canEarn=false;motion.clear();clearFix();
 $('gps').textContent='Use GPS';$('fix').textContent=message;
}
function start(){
 if(watch!==null){stop('Location is off.');return;}
 if(!navigator.geolocation||!isSecureContext){stop('GPS requires HTTPS or localhost and a supported browser.');return;}
 const token=++session;
 let first=true;
 $('gps').textContent='Stop GPS';$('fix').textContent='Waiting for a location fix…';
 // Only one foreground tab may convert movement into wallet grants.
 navigator.locks?.request('majakka-s1-movement',{ifAvailable:true},lock=>{
  if(!lock||token!==session)return;
  canEarn=true;return new Promise(resolve=>{release=resolve;});
 }).catch(()=>{});
 watch=navigator.geolocation.watchPosition(position=>{
  if(token!==session||document.hidden)return;
  const c=position.coords,p={lat:c.latitude,lng:c.longitude,accuracy:c.accuracy,speed:c.speed,time:Math.floor(position.timestamp)};
  const sample=motion.sample(p,Date.now());
  if(!sample.accepted){clearFix();$('fix').textContent='Waiting for a fresh, accurate walking-speed fix.';return;}
  fix=p;map?.gps(fix);updateRange(fix);$('locate').hidden=false;
  if(first&&map){
   first=false;
   map.center(fix.lng,fix.lat,15.4);
   if(!selected&&sheet.dataset.view==='world')closePanel();
   const r=radii(fix.accuracy);
   toast('GPS · Free Kaiku '+Math.floor(r.kaiku)+' m · Survey '+Math.floor(r.survey)+' m');
  }
  $('fix').textContent='GPS active · ±'+Math.ceil(fix.accuracy)+' m'+(canEarn?' · walking Lumen enabled.':' · movement credit paused.');
  if(sample.gain&&canEarn)commit({kind:'Movement',time:p.time,gain:sample.gain});
  sync();
 },e=>{if(token!==session)return;if(e.code===1)stop('Location permission denied. Remote research is available.');
  else{motion.clear();clearFix();$('fix').textContent='GPS unavailable. Waiting for a new fix.';}},
 {enableHighAccuracy:true,maximumAge:0,timeout:18000});
}
$('gps').onclick=start;
$('locate').onclick=$('gps-center').onclick=()=>{
 if(!validFix(fix,Date.now()))return;
 map?.center(fix.lng,fix.lat,15.4);
 closePanel();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&watch!==null)stop('GPS stopped in the background.');});
window.addEventListener('pagehide',()=>stop('Location stopped.'));
navigator.permissions?.query({name:'geolocation'}).then(p=>{p.onchange=()=>{if(p.state==='denied')stop('Location permission revoked.');};}).catch(()=>{});
setInterval(()=>{if(fix&&!validFix(fix,Date.now())){clearFix();$('fix').textContent='Last fix expired. Waiting for GPS.';}},1000);
try{const db=await openPlayer();profile=await db();transaction=db;}catch(e){info('Journal unavailable · '+e.message);}
window.addEventListener('focus',async()=>{if(transaction){try{profile=await transaction();sync();}catch(e){info(e.message);}}});

// ---- World Loop 1.0: game layer -------------------------------------------------
let toastTimer=0;
const air=atmosphere($('chart'));
function toast(text){const t=$('toast');t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),Math.min(7000,2600+text.length*28));}
const g=()=>profile.game;
const km=(a,b)=>distanceKm({latitude:a.lat,longitude:a.lng},{latitude:b.lat,longitude:b.lng});
const nameOf=id=>g().nodes[id]?.name||records.find(r=>r.id===id)?.name||landmarks.find(r=>r.id===id)?.name||id;
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
function nodePanel(n,awake){
 const playable=Boolean(n.location)&&['walkup','landmark','field','saved'].includes(n.mode);
 $('node-game').hidden=!playable;if(!playable)return;
 const links=Object.values(g().links).filter(l=>l.a===n.id||l.b===n.id).length;
 const guard=g().kaiku.find(k=>k.id===g().guardians[n.id]);
 $('node-state').textContent=awake?`Awakened · ${links} link${links===1?'':'s'}${guard?' · Guardian: '+SPECIES[guard.species].name:''}`:'Dormant. Awaken it to light its beacon and anchor links.'+(n.grade==='wayside'?'':' Free if you walk to it.');
 const family=GIFTS[n.type],lv=g().nodes[n.id]?.level??0,step=GAME.raiseShards[lv+1];
 $('node-gift').textContent=family?`${n.type} gift: +${family.per}${family.unit} ${family.text} per beacon level.`+(awake?` Level ${lv} of ${GAME.beaconMax}; all ${n.type} beacons now give +${gift(g(),n.type)}${family.unit}${giftLevels(g(),n.type)>=GAME.giftCap?' (full)':''}.`:''):'';
 $('raise').hidden=!awake||!step;if(step){$('raise').textContent=`Raise to level ${lv+1} · ◆ ${step}`;$('raise').disabled=!transaction||g().shards<step;}
 $('awaken').hidden=awake;
 const now=Date.now(),here=besides(fix,n,now),rest=tendRest(g(),n.id,now),bright=isBright(n.id,now);
 $('awaken').textContent=here?'Light it here · free':n.grade==='wayside'?'Walk here to light it':`Awaken from afar · ${GAME.awakenCost} Lumen`;
 $('awaken').disabled=!transaction||!here&&(n.grade==='wayside'||profile.wallet.balance<GAME.awakenCost);
 $('tend').hidden=!awake||!['field','walkup'].includes(n.mode);$('tend').disabled=!transaction||!here||rest>0;
 $('tend').textContent=rest?'Warm for '+span(rest):here?`Tend · +1 Lumen${bright?' · ◆ 2':''}`:'Walk here to tend it';
 if(!awake&&bright)$('node-state').textContent+=' Burning bright today: tending it leaves ◆ 2.';if(!awake&&n.until)$('node-state').textContent+=` This light moves in ${span(n.until-now)}.`;
 $('link-box').hidden=!awake;$('guard-box').hidden=!awake;
 if(awake){
  const others=Object.entries(g().nodes).filter(([id])=>id!==n.id)
   .map(([id,m])=>({id,d:km(n.location,m.location),why:linkCheck(g(),n.id,id)})).sort((a,b)=>a.d-b.d);
  const keep=$('link-target').value;
  $('link-target').replaceChildren(...(others.length?others.map(o=>option(o.id,`${nameOf(o.id)} · ${o.d.toFixed(1)} km${o.why?' · ✕':''}`)):[option('','Awaken another Node first')]));
  if(others.some(o=>o.id===keep))$('link-target').value=keep;
  else{const best=others.find(o=>!o.why);if(best)$('link-target').value=best.id;}
  const chosen=others.find(o=>o.id===$('link-target').value);
  $('link-why').textContent=chosen?.why??(others.length?`Range ${linkRange(g())} km. Threads cannot cross.`:'');
  $('link').disabled=!chosen||Boolean(chosen.why)||profile.wallet.balance<GAME.linkCost;
  const spare=g().kaiku.filter(k=>k.id!==g().companion&&!journeyOf(g(),k.id));
  $('guard-kaiku').replaceChildren(...(spare.length?spare.map(k=>option(k.id,`${SPECIES[k.species].name} · Lv ${kaikuLevel(k)}`)):[option('','Bond a second Kaiku first')]));
  if(guard&&spare.some(k=>k.id===guard.id))$('guard-kaiku').value=guard.id;
  $('guard').disabled=!spare.length;
 }
}
$('link-target').onchange=()=>sync();
// Awakened Nodes the selected one can link to right now: shown as dashed threads on the map.
function linkCandidates(G){
 if(!selected||!G.nodes[selected.id])return [];
 return Object.keys(G.nodes).filter(id=>id!==selected.id&&!linkCheck(G,selected.id,id));
}
$('awaken').onclick=async()=>{if(selected&&await commit({kind:'Awaken',node:selected,fix}))renderGame();};
$('tend').onclick=()=>selected&&commit({kind:'Tend',node:selected,fix});
$('raise').onclick=()=>selected&&commit({kind:'Raise',node:selected.id});
$('link').onclick=()=>selected&&commit({kind:'Link',a:selected.id,b:$('link-target').value});
$('guard').onclick=()=>selected&&commit({kind:'Guardian',node:selected.id,kaiku:$('guard-kaiku').value});

function refreshSignals(){
 if(!bounds)return;
 const now=Date.now();shownWindow=windowOf(now);
 signals=occurrencesIn(bounds,now).map(o=>{const sp=SPECIES[o.species];return {...o,name:sp.name,color:sp.color,sprite:sp.art?.map,luminous:isLuminous(o.quality)};});
 refreshSky(now);
 renderGame();
}
// Rifts and the sky follow the camera's area, never the player's position.
function refreshSky(now=Date.now()){
 if(!bounds)return;
 const [w,s,e,n]=bounds;shownRifts=riftWindow(now);
 rifts=riftsIn([w-.012,s-.006,e+.012,n+.006],now).map(r=>({...r,name:RIFT_TIERS[r.tier].name,color:ELEMENT_COLOR[r.aspect]}));
 sky=skyAt((s+n)/2,(w+e)/2,now);air?.set(sky.id);map?.setLight?.(lightAt(now,(w+e)/2));
 $('sky-chip').hidden=false;$('sky-chip').dataset.sky=sky.id;$('sky-chip').title=sky.effect;
 $('sky-chip').firstElementChild.textContent=sky.id==='clear'&&!isNight(now,(w+e)/2)?'☀':sky.icon;$('sky-chip').lastElementChild.textContent=sky.name+' · '+span(sky.endsAt-now);
}
const span=ms=>{const m=Math.max(1,Math.ceil(ms/60000));return m>=2880?Math.floor(m/1440)+' days':m>=60?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min';};
$('sky-chip').onclick=()=>toast(sky.name+' · '+sky.effect);
// The map may stay still over the week change, or come back online: ask for this view again.
const renewBeacons=()=>bounds&&findBeacons(bounds,revision);
window.addEventListener('online',renewBeacons);
setInterval(()=>{if(weekOf(Date.now())!==beaconWeek)renewBeacons();if(windowOf(Date.now())!==shownWindow||riftWindow(Date.now())!==shownRifts)refreshSignals();else{refreshSky();renderGame();}},15000);
function isNear(o){
 return Boolean(fix&&validFix(fix,Date.now())&&km(fix,o.location)*1000+fix.accuracy<=GAME.nearMeters);
}
function showSignals(){
 const list=$('radar-list'),G=g();
 const order=['legendary','rare','uncommon','common'];
 const available=signals.filter(o=>!G.encounters[o.id]).sort((a,b)=>Number(b.luminous)-Number(a.luminous)||order.indexOf(SPECIES[a.species].rarity)-order.indexOf(SPECIES[b.species].rarity)||b.level-a.level);
 showRifts(G);
 const left=charges(G,Date.now()).count;
 $('radar-help').textContent=left+' remote charges left. Includes signals hidden behind other markers.';
 list.replaceChildren();
 for(const o of available){
  const row=document.createElement('div'),label=document.createElement('strong'),button=document.createElement('button');
  const sp=SPECIES[o.species],info=document.createElement('span'),small=document.createElement('small');
  label.textContent=(o.luminous?'✦ ':'')+o.name+' · Lv '+o.level;
  small.textContent=(G.dex[o.species]?.bonded?'':'New · ')+[...new Set(sp.rounds)].map(m=>MODES[m].name).join(' + ');
  info.append(label,small);
  label.style.setProperty('--tone',o.color);
  const free=isNear(o);
  button.textContent=free?'Listen · Free':'Listen · 1 charge';
  button.disabled=!transaction||(!free&&!left);
  button.onclick=()=>{
   if(Date.now()>=o.expiresAt){refreshSignals();showSignals();return;}
   if(!signals.some(k=>k.id===o.id)||free!==isNear(o)){showSignals();return;}
   $('radar').close();
   onKaiku(o.id);
  };
  row.append(picture(o.species,'thumb',{silhouette:!G.dex[o.species]?.seen}),info,button);
  list.append(row);
 }
 if(!available.length)list.textContent='No unanswered signals. Move the map or wait for the next wave.';
}
function showRifts(G){
 const open=rifts.filter(r=>!G.rifts[r.id]?.won);
 $('rift-list').replaceChildren(...open.slice(0,6).map(r=>{
  const row=document.createElement('div'),orb=document.createElement('i'),info=document.createElement('span'),b=document.createElement('button');
  row.style.setProperty('--tone',r.color);orb.className='gloom-dot';
  info.innerHTML='<strong></strong><small></small>';info.children[0].textContent=r.name;info.children[1].textContent=`${r.aspect} · ◆ ${RIFT_TIERS[r.tier].shards+(r.storm?2:0)} · ${span(r.expiresAt-Date.now())} left`;
  b.textContent='Face it';b.onclick=()=>{$('radar').close();onRift(r.id);};row.append(orb,info,b);return row;}));
}
async function onRift(id){
 const r=rifts.find(x=>x.id===id),G=g();if(!r)return;
 if(Date.now()>=r.expiresAt){refreshSignals();toast('This rift has already closed.');return;}
 const roster=G.kaiku.map(k=>({id:k.id,species:k.species,level:kaikuLevel(k),stats:statsOf(k),away:Boolean(journeyOf(G,k.id))}));
 const result=await openRift({host:document.body,rift:r,roster,perks:duelPerks(G),won:Boolean(G.rifts[r.id]?.won),saved:lastTeam});
 if(result){lastTeam=result.team;await commit({kind:'FinishRift',id:r.id,...result});}
}
let lastTeam=null;
const chapterOpen={};
$('listen').onclick=()=>{closePanel();showSignals();$('radar').showModal();};
async function onKaiku(id){
 const o=signals.find(k=>k.id===id);if(!o)return;
 const sp=SPECIES[o.species],near=isNear(o);
 if(g().encounters[o.id]){toast('You already answered this '+sp.name+'. A new signal appears every 20 minutes.');return;}
 if(!near&&charges(g(),Date.now()).count<1){toast('No remote listening charges. Walk closer with GPS or wait for a recharge.');return;}
 if(!await commit({kind:'StartEncounter',id:o.id,near}))return;
 const result=await openEncounter({host:document.body,species:sp,arc:resonanceArc(g(),o.species,o.sky),ease:encounterEase(g(),o.species),seed:o.seed,level:o.level,quality:o.quality,sky:SKIES[o.sky]});
 await commit({kind:'FinishEncounter',id:o.id,...result});
}
function card(k,companion){
 const sp=SPECIES[k.species],st=statsOf(k),el=document.createElement('div');
 el.className=companion?'companion':'kcard';el.style.setProperty('--tint',sp.color);
 const pic=picture(k.species);if(isLuminous(k.quality))el.classList.add('luminous');
 const body=document.createElement('div');
 body.innerHTML=`<b></b><p></p><p></p><p class="muted"></p>`;
 body.children[0].textContent=(isLuminous(k.quality)?'✦ ':'')+sp.name+(k.form>1?' · Form II':'');
 body.children[1].textContent=`Lv ${kaikuLevel(k)} · ${RARITY[sp.rarity].label} · ${sp.element} · Power ${power(st)}`;
 body.children[2].textContent=`Sense ${st.sense} · Grace ${st.grace} · Resonance ${st.resonance}`;
 body.children[3].textContent=companion?sp.lore:'';
 if(companion){const h=document.createElement('h3');h.textContent=sp.name;body.children[0].replaceWith(h);}
 const guarding=Object.entries(g().guardians).find(([,id])=>id===k.id);
 if(guarding){const p=document.createElement('p');p.textContent='Guarding '+nameOf(guarding[0]);body.append(p);}
 const trip=journeyOf(g(),k.id);
 if(trip){const p=document.createElement('p');p.textContent='On a journey: '+ROUTES.find(r=>r.id===trip.route).name;body.append(p);}
 if(!companion&&!trip){
  const row=document.createElement('div');row.className='actions';
  const b=(t,fn,dis)=>{const x=document.createElement('button');x.textContent=t;x.onclick=fn;x.disabled=Boolean(dis);row.append(x);};
  b('Companion',()=>commit({kind:'Companion',id:k.id}));
  b('Release',()=>commit({kind:'Release',id:k.id}));
  if(k.form===1)b('Evolve',()=>commit({kind:'Evolve',id:k.id}),kaikuLevel(k)<GAME.evolveLevel||(g().essence[k.species]??0)<GAME.evolveEssence);
  body.append(row);
 }else if(companion&&k.form===1){const row=document.createElement('div');row.className='actions';const x=document.createElement('button');x.textContent='Evolve';x.disabled=kaikuLevel(k)<GAME.evolveLevel||(g().essence[k.species]??0)<GAME.evolveEssence;x.onclick=()=>commit({kind:'Evolve',id:k.id});row.append(x);body.append(row);}
 el.append(pic,body);return el;
}
// ---- Atlas: every species, bonded or still a silhouette -----------------------------
let dexOpen=null;
function renderAtlas(G){
 const known=SPECIES_IDS.filter(id=>G.dex[id]?.bonded).length;
 $('dex-count').textContent=`${known} of ${SPECIES_IDS.length} species bonded. Tap one for where to look.`;
 $('dex').replaceChildren(...SPECIES_IDS.map(id=>{
  const sp=SPECIES[id],d=G.dex[id],b=document.createElement('button');b.className='dex-card '+sp.rarity;b.style.setProperty('--tint',sp.color);b.setAttribute('aria-pressed',String(dexOpen===id));
  const name=document.createElement('b'),small=document.createElement('small');name.textContent=d?.seen?sp.name:'Unknown';small.textContent=d?.bonded?'×'+d.bonded:d?.seen?'Seen':RARITY[sp.rarity].label;
  b.append(picture(id,'thumb',{silhouette:!d?.bonded}),name,small);b.onclick=()=>{dexOpen=dexOpen===id?null:id;renderAtlas(g());};return b;}));
 const box=$('dex-detail'),sp=SPECIES[dexOpen];box.hidden=!sp;if(!sp)return;
 const d=G.dex[dexOpen],line=(t,c)=>{const p=document.createElement('p');p.textContent=t;if(c)p.className=c;return p;};
 box.style.setProperty('--tint',sp.color);
 box.replaceChildren(Object.assign(document.createElement('h3'),{textContent:d?.seen?sp.name:'An unknown Kaiku'}),line(`${RARITY[sp.rarity].label} · ${sp.element} · ${sp.subtype}`),line(d?.bonded?sp.lore:'Bond one to read its story.','muted'),line('Where: '+sp.hint),line('How it meets you: '+sp.rounds.map(m=>MODES[m].name).join(', ')+'.'));
}
// ---- Journeys ----------------------------------------------------------------------
const picks={};
function renderJourneys(G,now){
 const home=G.journeys.filter(j=>now>=j.start+ROUTES.find(r=>r.id===j.route).ms).length;$('journey-dot').hidden=!home;
 const free=freeForJourney(G),cards=[];
 const make=r=>{const el=document.createElement('div');el.className='route';el.style.setProperty('--tone',ELEMENT_COLOR[r.element]);el.innerHTML='<b></b><small></small><p></p>';el.children[0].textContent=r.name;el.children[2].textContent=r.text;return el;};
 const row=(...kids)=>{const x=document.createElement('div');x.className='route-row';x.append(...kids);return x;};
 for(const j of G.journeys){
  const r=ROUTES.find(x=>x.id===j.route),el=make(r),left=j.start+r.ms-now,team=teamOf(G,j.kaiku);el.classList.add('active');
  el.children[1].textContent=left>0?'Home in '+span(left):'They are back';
  const bar=document.createElement('div');bar.className='meter light';bar.innerHTML='<i></i>';bar.firstChild.style.width=Math.min(100,100*(now-j.start)/r.ms)+'%';
  const b=document.createElement('button');b.textContent=left>0?'On the road':'Welcome them home';b.className=left>0?'':'primary';b.disabled=left>0;b.onclick=()=>commit({kind:'Return',id:j.id});
  el.append(bar,row(...team.map(k=>picture(k.species,'thumb')),b));cards.push(el);
 }
 for(const r of routesFor(now)){
  if(G.journeys.some(j=>j.route===r.id))continue;
  const el=make(r),mine=(picks[r.id]??[]).filter(id=>free.some(k=>k.id===id));picks[r.id]=mine;
  el.children[1].textContent=`${span(r.ms)} · ${r.element} · tests ${r.stat}`;
  const chosen=teamOf(G,mine),score=chosen.length?readiness(r,chosen.map(k=>({species:k.species,stats:statsOf(k)}))):0,reward=score?rewardFor(r,score,journeyBonus(G)):null;
  const list=document.createElement('div');list.className='route-pick';
  const worth=k=>statsOf(k)[r.stat]*(SPECIES[k.species].element===r.element?1.5:1);
  list.append(...[...free].sort((a,b)=>worth(b)-worth(a)).slice(0,12).map(k=>{const b=document.createElement('button'),on=mine.includes(k.id);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',SPECIES[k.species].name+' level '+kaikuLevel(k));b.append(picture(k.species,'thumb'),Object.assign(document.createElement('small'),{textContent:Math.round(worth(k))}));
   b.onclick=()=>{picks[r.id]=on?mine.filter(x=>x!==k.id):mine.length<JOURNEY_TEAM?[...mine,k.id]:mine;renderJourneys(g(),Date.now());};return b;}));
  if(!free.length)list.textContent='No free Kaiku. Bond another one, or bring a Guardian home.';
  const send=document.createElement('button'),note=document.createElement('small');send.textContent='Send';send.className='primary';send.disabled=!mine.length||G.journeys.length>=JOURNEY_SLOTS;send.onclick=()=>commit({kind:'Depart',route:r.id,kaiku:mine});
  note.textContent=G.journeys.length>=JOURNEY_SLOTS?'Two journeys at a time.':reward?`Ready ${Math.round(score*100)}% · ◆ ${reward.shards} · ${reward.essence} essence each · ${reward.xp} XP`:'Choose up to three.';
  el.append(list,row(note,send));cards.push(el);
 }
 $('journeys').replaceChildren(...cards);
}
// Suggest a real, playable record near the camera, never the player's GPS fix.
function showMission(G){
 const next=MISSIONS.find(m=>!G.missions.includes(m.id));
 $('mission').hidden=!next;
 if(!next)return;
 $('mission-step').textContent='MISSION  ·  '+G.missions.length+' / '+MISSIONS.length+' COMPLETE';
 $('mission-title').textContent=next.title;
 $('mission-hint').textContent=next.hint;
 const button=$('focus-node');
 button.hidden=true;
 if(next.id!=='awaken'||!bounds)return;
 const [west,south,east,north]=bounds;
 const center={lng:(west+east)/2,lat:(south+north)/2};
 const target=records.filter(n=>n.location&&['landmark','walkup','field'].includes(n.mode)&&n.grade!=='wayside'
   &&n.location.lng>=west&&n.location.lng<=east&&n.location.lat>=south&&n.location.lat<=north)
   .sort((a,b)=>Number(b.mode==='landmark')-Number(a.mode==='landmark')
     ||km(center,a.location)-km(center,b.location))[0];
 if(!target){
  $('mission-hint').textContent='Move the map or choose another region to find a Node.';
  return;
 }
 if(selected&&['landmark','walkup','field'].includes(selected.mode))return;
 button.hidden=false;
 button.textContent='Inspect '+target.name+' →';
 button.onclick=()=>pick(target.id);
}
function renderGame(){
 const G=g(),lv=level(G),now=Date.now(),lo=xpForLevel(lv),hi=xpForLevel(lv+1);
 $('level').textContent=lv;$('xp-fill').style.width=Math.round(100*(G.xp-lo)/(hi-lo))+'%';
 $('level-box').title=`${G.xp} XP · next level at ${hi}`;
 $('player-xp').textContent='Level '+lv+' · '+$('level-box').title;
 $('quest').hidden=G.missions.length>=MISSIONS.length;
 showMission(G);
 const ch=charges(G,now),open=signals.filter(o=>!G.encounters[o.id]).length,dark=rifts.filter(r=>!G.rifts[r.id]?.won).length;
 $('listen').disabled=!open&&!dark;
 $('signal-count').textContent=open||'';
 $('signals').textContent=`${open} Kaiku signal${open===1?'':'s'} in area · remote listening ${ch.count}/${maxCharges(G)}`+(dark?` · ${dark} Gloom rift${dark===1?'':'s'}`:'')+
  (ch.next?` · next in ${Math.max(1,Math.ceil((ch.next-now)/60000))} min`:'')+(bounds&&!signals.length?' · zoom in to hear signals':'');
 $('kaiku-count').textContent=G.kaiku.length||'';
 const pts=talentPoints(G);$('talent-dot').textContent=pts>0?pts:'';
 // Map overlay
 const shadowed=new Set(records.filter(r=>r.mode==='field').map(r=>r.id));
 // A lit beacon is drawn where it is tended: at the engine's safe spot when that is in view.
 const at=id=>field.find(b=>b.id===id&&shadowed.has(id))?.location??G.nodes[id]?.location;
 const gameNodes=[...landmarks.filter(l=>!shadowed.has(l.id)),...records.filter(r=>['walkup','field'].includes(r.mode)&&r.location),...Object.entries(G.nodes).map(([id,n])=>({id,...n}))].filter((n,i,a)=>a.findIndex(x=>x.id===n.id)===i)
  .map(n=>({id:n.id,name:n.name,type:n.type,location:at(n.id)??n.location,grade:n.grade,bright:n.mode==='field'&&isBright(n.id,now),awakened:Boolean(G.nodes[n.id]),guarded:Boolean(G.guardians[n.id]),level:G.nodes[n.id]?.level??1}));
 map?.setGame({nodes:gameNodes.filter(n=>n.awakened||n.grade||landmarks.some(l=>l.id===n.id)),
  links:Object.values(G.links).map(l=>[at(l.a),at(l.b)]),fields:Object.values(G.fields).map(f=>f.nodes.map(at)),
  kaiku:signals.map(o=>({...o,answered:Boolean(G.encounters[o.id])})),rifts:rifts.map(r=>({...r,won:Boolean(G.rifts[r.id]?.won)})),candidates:linkCandidates(G).map(id=>[at(selected.id),at(id)])});
 showHere(G,now);
 // Kaiku tab
 const comp=G.kaiku.find(k=>k.id===G.companion);
 $('companion').replaceChildren(comp?card(comp,true):Object.assign(document.createElement('p'),{className:'muted',textContent:'No companion yet. Answer a Kaiku signal on the map: your first bond becomes your companion.'}));
 $('companion').className=comp?'':'muted';
 $('collection').replaceChildren(...G.kaiku.filter(k=>k.id!==G.companion).map(k=>card(k,false)));
 const ess=Object.entries(G.essence).filter(([,v])=>v).map(([s,v])=>`${SPECIES[s].name} ${v}`);
 $('essence').textContent=`Essence: ${ess.length?ess.join(' · '):'none'}. Release spare Kaiku for ${GAME.essencePerRelease} essence; ${GAME.evolveEssence} essence and level ${GAME.evolveLevel} evolve a Kaiku to Form II.`;
 renderAtlas(G);renderJourneys(G,now);
 // Talents
 $('points').textContent=pts+' point'+(pts===1?'':'s');
 $('talents').replaceChildren(...TALENTS.map(t=>{
  const el=document.createElement('div');el.className='talent';
  el.innerHTML='<b></b><span class="pips"></span><p></p><button>+1</button>';el.dataset.path=t.path;
  el.children[0].textContent=t.name;el.querySelector('button').setAttribute('aria-label','Add a point to '+t.name);el.children[1].textContent='●'.repeat(G.talents[t.id])+'○'.repeat(GAME.talentRanks-G.talents[t.id]);
  el.children[2].textContent=t.effect;const b=el.querySelector('button');b.disabled=pts<1||G.talents[t.id]>=GAME.talentRanks;
  b.onclick=()=>commit({kind:'Talent',id:t.id});return el;}));
 // Journal
 $('missions').replaceChildren(...CHAPTERS.map((title,c)=>{
  const list=MISSIONS.filter(m=>m.chapter===c),done=list.filter(m=>G.missions.includes(m.id)).length,box=document.createElement('details'),sum=document.createElement('summary'),ol=document.createElement('ol');
  box.open=chapterOpen[c]??(done<list.length&&CHAPTERS.slice(0,c).every((_,i)=>MISSIONS.filter(m=>m.chapter===i).every(m=>G.missions.includes(m.id))));box.ontoggle=()=>{chapterOpen[c]=box.open;};
  sum.textContent=`${c+1}. ${title} · ${done}/${list.length}`;ol.className='missions';
  ol.append(...list.map(m=>{const li=document.createElement('li');li.className=G.missions.includes(m.id)?'done':'';li.textContent=m.title+(m.shards?' · ◆ '+m.shards:'');const s=document.createElement('small');s.textContent=m.hint;li.append(s);return li;}));
  box.append(sum,ol);return box;}));
 const orders=ordersView(G,now);
 $('orders').replaceChildren(...orders.map(o=>{const el=document.createElement('div');el.className='order'+(o.done?' done':'');el.innerHTML='<b></b><span></span>';el.children[0].textContent=o.title;el.children[1].textContent=o.done?'Done':`${o.count} / ${o.goal}`;return el;}));
 $('orders-note').textContent=`Each order gives 80 XP and ◆ 1, all three ◆ 3 more. New orders in ${span(DAY_MS-now%DAY_MS)}.`;
 $('stats').textContent=`${G.cleared} rifts cleared · ${Object.keys(G.nodes).length} Nodes awakened · ${Object.keys(G.links).length} links · ${Object.keys(G.fields).length} fields · ${G.kaiku.length} Kaiku · ${G.xp} XP`;
}
// On the move: the closest beacon, and the one thing to do when you stand beside it.
function showHere(G,now){
 const box=$('here');box.hidden=true;if(!fix||!validFix(fix,now))return;
 const known=new Set(records.map(r=>r.id)),saved=Object.keys(G.nodes).filter(id=>!known.has(id)).map(recordOf);
 const list=[...records,...saved].filter(r=>['field','walkup'].includes(r.mode)&&r.location).map(r=>({r,d:km(fix,r.location)*1000,rest:tendRest(G,r.id,now)})).filter(x=>!x.rest).sort((a,b)=>a.d-b.d);
 if(!list.length)return;
 const {r,d}=list[0],here=besides(fix,r,now),lit=Boolean(G.nodes[r.id]);
 box.hidden=false;box.classList.toggle('ready',here);
 box.querySelector('small').textContent=here?(lit?'You are here · tend it':'You are here · light it for free'):`Nearest beacon · ${Math.max(10,Math.round(d/10)*10)} m`;
 box.querySelector('b').textContent=r.name;box.onclick=()=>pick(r.id);
}
$('respec').onclick=()=>commit({kind:'Respec'});
for(const b of document.querySelectorAll('[data-seg]'))b.onclick=()=>segment(b.dataset.seg);
function segment(key){
 for(const b of document.querySelectorAll('[data-seg]'))b.setAttribute('aria-selected',String(b.dataset.seg===key));
 for(const p of document.querySelectorAll('[data-segment]'))p.hidden=p.dataset.segment!==key;
}
segment('team');
const controls=[...document.querySelectorAll('[data-tab]')];
const titles={world:'World',journal:'Missions',kaiku:'Kaiku',talents:'Player · Talents'};
function openPanel(key){
 selected=null;
 sheet.hidden=false;
 sheet.dataset.view=key;
 $('panel-title').textContent=titles[key];
 for(const c of controls)c.setAttribute('aria-expanded',String(c.dataset.tab===key));
 for(const p of document.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==key;
 sync();
 sheet.scrollTop=0;
}
function closePanel(){
 if(sheet.hidden)return;
 const trigger=controls.find(c=>c.dataset.tab===sheet.dataset.view);
 sheet.hidden=true;
 for(const c of controls)c.setAttribute('aria-expanded','false');
 selected=null;
 sync();
 trigger?.focus({preventScroll:true});
}
for(const c of controls){
 c.setAttribute('aria-expanded','false');
 c.onclick=()=>!sheet.hidden&&sheet.dataset.view===c.dataset.tab?closePanel():openPanel(c.dataset.tab);
}
$('wallet').onclick=()=>{openPanel('world');$('channel').focus({preventScroll:true});};
$('close').onclick=closePanel;
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open],.encounter'))closePanel();
});
$('map').addEventListener('pointerdown',e=>{
 if(!e.target.closest('button,a,.maplibregl-ctrl'))closePanel();
},true);
$('sound').setAttribute('aria-pressed',String(soundOn()));
$('sound').onclick=()=>{const on=toggleSound();$('sound').setAttribute('aria-pressed',String(on));$('sound').setAttribute('aria-label',on?'Sound on':'Sound off');};
try{if(!localStorage.getItem('majakka-intro-v1'))$('intro').showModal();}catch{}
$('begin').onclick=()=>{$('intro').close();try{localStorage.setItem('majakka-intro-v1','seen');}catch{}};
try{landmarks=(await (await fetch('./game/landmarks.json')).json()).records.filter(n=>n.id&&n.name&&Number.isFinite(n.location?.lat)&&Number.isFinite(n.location?.lng));}
catch{info('Landmark Nodes unavailable. Catalog records still work.');}
sync();
const args=[$('map'),viewport,pick,text=>{$('map-status').textContent=text;},onKaiku,onRift];
// Portraits arrive when the small stage is ready; until then cards show lettered orbs.
initStage().then(ok=>{if(ok)renderGame();});
try{map=(await import('./map.mjs')).createMap(...args);}
catch{map=flatMap(...args);}
if(validFix(fix,Date.now())){map.gps(fix);map.center(fix.lng,fix.lat,15.4);}
