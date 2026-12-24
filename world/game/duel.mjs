// Battle screen for beacon guards and Gloom rifts. All numbers come from rifts.mjs; the chosen
// moves are handed to the reducer, which replays them. The scene is battle3d.mjs, or one small
// 2D drawing when there is no WebGL.
import {RIFT_TIERS,INTENTS,MOVES,TURNS,TEAM_SIZE,openDuel,playTurn,forecast,duelist,burstAt,raging,abilityValue,TIMING} from './rifts.mjs';
import {ABILITIES} from './talents.mjs';
import {GUARDS} from './guards.mjs';
import {SPECIES,ELEMENT_COLOR,strongAgainst,affinity} from './species.mjs';
import {picture} from './stage.mjs';
import {play} from './feedback.mjs';
import {icon} from './icons.mjs';

const ANSWER={lash:'veil',shroud:'pierce',drain:'flare'},HEAR=['Late','Clean','Perfect!'];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const ico=(name,cls)=>{const s=el('span',cls??'i');s.innerHTML=icon(name);return s;};
const chip=element=>{const c=el('span','elem',element);c.style.setProperty('--c',ELEMENT_COLOR[element]);return c;};
const RIFT_KIND={1:'murk',2:'thornshade',3:'nightwarden'};
let scenes=null;
// roster: [{id,species,level,stats,away}] · returns {team,moves,won} or null when the player leaves.
export const openRift=({rift,won,...rest})=>openBattle({...rest,done:won,foe:{...rift,kind:RIFT_KIND[rift.tier],name:RIFT_TIERS[rift.tier].name,label:'GLOOM RIFT · TIER '+rift.tier,
 reward:[['shard',RIFT_TIERS[rift.tier].shards+(rift.storm?2:0)],['star',RIFT_TIERS[rift.tier].xp+' XP'],...(rift.tier>1?[['gear','Gear']]:[])],winText:'The rift closes behind you.'}});

export async function openBattle({host,foe,roster,perks,done,saved,coach=false}){
 try{scenes??=await import('./battle3d.mjs');}catch{scenes={battleScene:()=>null};}
 return new Promise(resolve=>{
  const box=el('div','encounter rift battle');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',foe.name);box.style.setProperty('--tint',ELEMENT_COLOR[foe.aspect]);
  host.append(box);let closed=false,scene=null,dark=null,busy=false;
  const close=value=>{if(closed)return;closed=true;scene?.stop();dark?.stop();box.remove();resolve(value);};
  box.onkeydown=e=>{if(e.key==='Escape'&&!box.dataset.result)close(null);};
  const able=roster.filter(k=>!k.away),score=k=>(k.stats.sense+k.stats.grace+k.stats.resonance)*affinity(SPECIES[k.species].element,foe.aspect);
  let team=(saved??[]).filter(id=>able.some(k=>k.id===id)).slice(0,TEAM_SIZE);
  if(team.length<Math.min(TEAM_SIZE,able.length))team=[...able].sort((a,b)=>score(b)-score(a)).slice(0,TEAM_SIZE).map(k=>k.id);
  const loot=()=>{const r=el('div','loot-row');r.append(...foe.reward.map(([i,t])=>{const x=el('span');x.append(ico(i),String(t));return x;}));return r;};

  function prepare(){
   const card=el('div','enc-card rift-card'),head=el('div','rift-head');head.append(el('span','eyeline',foe.label),el('h2','',foe.name));
   if(GUARDS[foe.kind]&&foe.level)head.append(el('p','muted',GUARDS[foe.kind].text));
   dark=darkness(foe);
   const info=el('p','enc-meta');info.append('Element ',chip(foe.aspect),' · bring ',chip(strongAgainst(foe.aspect)));
   const rule=el('div','answers');for(const [k,m] of Object.entries(ANSWER)){const x=el('span'),row=el('span','pair');row.append(ico(k),'→',ico(m,'i good'));x.append(row,el('small','',INTENTS[k].name+' → '+MOVES[m].name));rule.append(x);}
   const list=el('div','team-pick'),go=el('button','primary','Fight'),leave=el('button','','Leave'),row=el('div','actions');
   const paint=()=>{
    list.replaceChildren(...[...able].sort((a,b)=>score(b)-score(a)).map(k=>{
     const b=el('button','pick'),sp=SPECIES[k.species],on=team.includes(k.id);b.setAttribute('aria-pressed',String(on));
     const a=affinity(sp.element,foe.aspect),name=el('b','',sp.name),meta=el('small','',`Lv ${k.level} · ${sp.element}${a>1?' ▲':a<1?' ▼':''}`);
     if(a>1)meta.className='good';if(a<1)meta.className='bad';
     b.append(picture(k.species,'thumb'),name,meta);
     b.onclick=()=>{team=on?team.filter(x=>x!==k.id):team.length<TEAM_SIZE?[...team,k.id]:[...team.slice(1),k.id];paint();};return b;}));
    go.disabled=!team.length;go.textContent=team.length?`Fight with ${team.length}`:'Choose a Kaiku';
   };
   if(!able.length)list.append(el('p','muted','You need a Kaiku at home. Answer a signal on the map first.'));
   paint();if(done){go.disabled=true;go.textContent='Already cleared';}
   go.onclick=()=>fight(team);leave.onclick=()=>close(null);row.append(go,leave);
   card.append(head,dark.canvas,info,rule,el('span','eyeline','YOUR TEAM'),list,loot(),row);
   box.replaceChildren(card);(go.disabled?leave:go).focus({preventScroll:true});
  }

  function fight(ids){
   const crew=ids.map(id=>roster.find(k=>k.id===id)),moves=[],names=crew.map(k=>SPECIES[k.species].name);
   let d=openDuel(foe,crew.map(k=>duelist(k,k.stats)),perks),slot=0;
   const best=i=>Math.max(...['flare','pierce','veil'].map(m=>{const f=forecast(d,i,m);return f.hit-f.hurt-f.heal;}));
   const freshest=()=>crew.map((_,i)=>i).filter(i=>crew.length<2||i!==d.last).sort((a,b)=>best(b)-best(a))[0]??0;slot=freshest();
   const bar=(cls,label)=>{const b=el('div','meter '+cls),i=el('i'),t=el('span');b.append(i,t);b.set=(v,max)=>{i.style.width=Math.max(0,100*v/max)+'%';t.textContent=`${label} ${v} / ${max}`;};return b;};
   const view=el('div','battle-stage'),top=el('div','duel-top'),hp=bar('hp',''),light=bar('light','Your light'),intents=el('div','intents'),log=el('p','duel-log'),crewRow=el('div','crew'),powers=el('div','powers'),moveRow=el('div','moves'),leave=el('button','ghost','Retreat'),panel=el('div','battle-panel'),pop=el('b','pop'),ring=el('button','timing');
   ring.hidden=true;ring.innerHTML='<i></i><b></b><span>Tap!</span>';ring.setAttribute('aria-label','Tap when the rings meet');
   log.setAttribute('aria-live','polite');leave.onclick=()=>close(null);
   const title=el('div','foe-name');title.append(el('b','',foe.name),el('small','',(foe.level?'Level '+foe.level+' · ':'')+foe.aspect));top.append(title,leave);
   const hud=el('div','battle-hud');hud.append(top,hp,intents);panel.append(log,crewRow,light,powers,moveRow);
   box.replaceChildren(view,hud,pop,ring,panel);dark.stop();dark=null;
   scene=scenes.battleScene(view,{crew:crew.map(k=>k.species),foe,beacon:foe.beacon});
   if(!scene){dark=darkness(foe);view.append(dark.canvas);}
   log.textContent=coach?'The Gloom shows what it does next. Pick the glowing answer, then tap when the rings meet.':'Pick a move, then tap when the rings meet.';
   function paint(){
    const now=d.intents[d.turn]??'none',mad=raging(d);
    hp.set(d.hp,d.maxHp);light.set(d.light,d.maxLight);dark?.mood(now,d.hp/d.maxHp);scene?.mood(now,d.hp/d.maxHp,mad);scene?.select(slot,crew.length>1&&d.perks.rest<40?d.last:null);
    box.classList.toggle('raging',mad&&!d.result);box.classList.toggle('low',d.light<=d.maxLight*.3);
    box.dataset.intent=now;box.dataset.turn=d.turn;box.dataset.result=d.result??'';
    intents.replaceChildren(...d.intents.slice(d.turn,d.turn+3).map((n,i)=>{const x=el('div','intent'+(i?'':' now'));x.dataset.kind=n;const t=el('span');t.append(el('small','',['Now','Next','Then'][i]),el('b','',INTENTS[n].name));x.append(ico(n),t);if(!i)x.append(el('small','what',INTENTS[n].text));return x;}),
     el('div','turns',`${TURNS-d.turn} turn${TURNS-d.turn===1?'':'s'} left${mad?' · enraged: hits harder':''}`));
    crewRow.replaceChildren(...crew.map((k,i)=>{
     const b=el('button','fighter'),a=affinity(SPECIES[k.species].element,foe.aspect),tired=d.last===i&&crew.length>1&&d.perks.rest<40;b.setAttribute('aria-pressed',String(i===slot));if(tired)b.classList.add('tired');
     const t=el('span');t.append(el('b','',names[i]),el('small',a>1?'good':a<1?'bad':'',tired?'Tired':a>1?'Strong ▲':a<1?'Weak ▼':'Ready'));b.append(picture(k.species,'thumb'),t);
     b.onclick=()=>{if(busy)return;slot=i;paint();};return b;}));
    powers.hidden=!d.perks.abilities.length;
    powers.replaceChildren(...d.perks.abilities.map(id=>{const b=el('button','power'),v=abilityValue(d,id);b.dataset.power=id;b.append(ico(ABILITIES[id].icon),el('b','',ABILITIES[id].name),el('small','',id==='sunlance'?'−'+v:id==='mend'?'+'+v+' light':'skip turn'));
     b.disabled=busy||d.used.includes(id)||Boolean(d.result);b.title=ABILITIES[id].text;b.onclick=()=>power(id);return b;}));
    moveRow.replaceChildren(...Object.values(MOVES).map(m=>{
     const f=d.result?null:forecast(d,slot,m.id),b=el('button','move '+m.id);b.dataset.move=m.id;
     const t=el('span');t.append(el('b','',m.name));b.append(ico(m.id),t);
     if(m.id==='burst'){const need=burstAt(d);const p=el('span','pips');p.append(...Array.from({length:need},(_,i)=>el('i',i<d.burst?'on':'')));t.append(f?.ready?el('small','',`−${f.hit} · ready`):p);if(!f?.ready)b.disabled=true;}
     else if(f){if(f.counter)b.classList.add('counter');t.append(el('small','',`−${f.hit}`));if(f.counter)t.append(el('small','stops','stops it'));if(f.hurt||f.heal)t.append(el('small','bad',f.hurt?`you lose ${f.hurt}`:`it heals ${f.heal}`));}
     b.onclick=()=>act(m.id);if(busy||d.result)b.disabled=true;return b;}));
   }
   // Two rings meet once. The tap decides 0 late, 1 clean or 2 perfect; the move is made either way.
   const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
   const timing=()=>calm?Promise.resolve(1):new Promise(ok=>{
    const span=720,start=performance.now(),outer=ring.firstChild;let raf=0,over=false;ring.hidden=false;ring.className='timing';ring.lastChild.textContent='Tap!';
    const gap=()=>1-(performance.now()-start)/span;                 // 1 far apart, 0 together
    const end=q=>{if(over)return;over=true;cancelAnimationFrame(raf);removeEventListener('pointerdown',tap,true);removeEventListener('keydown',key,true);ring.classList.add('q'+q);ring.lastChild.textContent=HEAR[q];setTimeout(()=>{ring.hidden=true;},260);ok(q);};
    const judge=()=>{const g=Math.abs(gap());end(g<.09?2:g<.27?1:0);},tap=e=>{e.preventDefault();e.stopPropagation();judge();},key=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();judge();}};
    setTimeout(()=>{if(!over){addEventListener('pointerdown',tap,true);addEventListener('keydown',key,true);}},60);
    (function f(){if(closed){end(1);return;}const g=gap();outer.style.transform=`scale(${1+Math.max(-.35,g)*1.7})`;if(g<-.3)return end(0);raf=requestAnimationFrame(f);})();
   });
   const number=(text,cls)=>{pop.textContent=text;pop.className='pop';void pop.offsetWidth;pop.classList.add('go',...(cls?[cls]:[]));};
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   async function act(move){
    if(busy||d.result)return;busy=true;const f=forecast(d,slot,move),intent=d.intents[d.turn],who=names[slot],color=ELEMENT_COLOR[SPECIES[crew[slot].species].element],i=slot;paint();
    const q=await timing();if(closed)return;
    moves.push([i,move,q]);const after=playTurn(d,i,move,q),hit=Math.max(1,Math.round(f.hit*TIMING[q]));
    if(scene)await scene.strike(i,{color,power:move==='burst'?2.4:f.counter?1.3+q*.2:.6,burst:move==='burst'});if(closed)return;
    dark?.hit(color,move==='burst');number('−'+hit,q===2||move==='burst'?'crit':'');play(move==='burst'?'burst':f.counter?'hit':'tick');
    log.textContent=(q===2?'Perfect! ':'')+(move==='burst'?`${who} calls every beacon at once.`:f.counter?`${who} stops the ${INTENTS[intent].name.toLowerCase()}.`:intent==='hush'?`${who} strikes freely.`:`${who} strikes, but the ${INTENTS[intent].name.toLowerCase()} lands.`);
    hp.set(after.hp,d.maxHp);
    if(f.hurt&&after.hp>0){await sleep(200);if(closed)return;scene?.hurt();await sleep(scene?240:60);if(closed)return;play('dark');panel.classList.add('hurt');setTimeout(()=>panel.classList.remove('hurt'),320);}
    d=after;if(!d.result&&crew.length>1)slot=freshest();
    paint();await sleep(d.result?500:160);if(closed)return;busy=false;if(d.result)end();else paint();
   }
   function power(id){
    if(busy||d.result)return;const v=abilityValue(d,id);moves.push(['keeper',id]);d=playTurn(d,'keeper',id);
    log.textContent=ABILITIES[id].name+'! '+ABILITIES[id].text+'.';play(id==='sunlance'?'burst':'attune');
    if(id==='sunlance'){scene?.all('#ffe2a0');dark?.hit('#ffe2a0',true);number('−'+v,'crit');}else if(id==='mend'){scene?.heal();number('+'+v,'good');}else number('Silenced','good');
    slot=d.result?slot:freshest();paint();if(d.result){busy=true;setTimeout(()=>!closed&&end(),600);}
   }
   function end(){
    const ok=d.result==='won';scene?.end(ok);dark?.end(ok);play(ok?'field':'error');box.classList.add(ok?'won':'lost');
    const p=el('p','enc-help',ok?foe.winText:(d.light<=0?'Your light went out. ':'It outlasted you. ')+'It always fights the same way: learn its rhythm and try again.');
    const next=el('button','primary',ok?'Take the reward':'Continue');next.onclick=()=>close({team:ids,moves,won:ok});
    hud.replaceChildren();panel.replaceChildren(el('span','eyeline',ok?'VICTORY':'NOT THIS TIME'),el('h2','',ok?(foe.beacon?'The light returns':'The dark lets go'):'The Gloom holds'),p,...(ok?[loot()]:[]),next);panel.classList.add('ending');next.focus({preventScroll:true});
   }
   paint();
  }
  prepare();
 });
}

// The Gloom without WebGL: a slow whirl of dark petals with an eye in the colour of its aspect.
function darkness(rift){
 const canvas=el('canvas','gloom-art');canvas.width=640;canvas.height=360;
 const x=canvas.getContext('2d'),color=ELEMENT_COLOR[rift.aspect],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let raf=0,last=0,mood='none',life=1,flash=0,flashColor='#fff',big=false,over=null,overAt=0,shown=1;
 const sparks=Array.from({length:26},(_,i)=>({a:i*2.399,r:70+((i*53)%90),s:.2+((i*31)%10)/22}));
 function frame(now){
  raf=requestAnimationFrame(frame);if(now-last<33)return;last=now;
  const t=reduced?2:now/1000,cx=320,cy=182;shown+=(life-shown)*.12;
  const end=over===null?0:Math.min(1,(now-overAt)/900),size=(.62+.38*shown)*(over===true?1-end*.96:1+(over===false?end*.12:0));
  x.clearRect(0,0,640,360);
  const halo=x.createRadialGradient(cx,cy,20,cx,cy,178);halo.addColorStop(0,color+'66');halo.addColorStop(.45,color+'1c');halo.addColorStop(1,color+'00');x.fillStyle=halo;x.fillRect(0,0,640,360);
  x.save();x.translate(cx,cy);
  for(let layer=0;layer<3;layer++){
   x.save();x.rotate(t*(.18+layer*.13)*(layer%2?-1:1));x.fillStyle=['#0a0b1a','#131029','#1d1638'][layer];x.globalAlpha=.93;
   const n=9-layer*2,R=(150-layer*34)*size;x.beginPath();
   for(let i=0;i<=n*2;i++){const a=i/(n*2)*Math.PI*2,k=i%2?R*(.62+.05*Math.sin(t*2+i)):R*(1+.1*Math.sin(t*1.4+i*1.7+layer));const px=Math.cos(a)*k*1.18,py=Math.sin(a)*k*.86;
    if(!i)x.moveTo(px,py);else{const b=a-Math.PI/(n*2),m=R*.95;x.quadraticCurveTo(Math.cos(b)*m*1.18,Math.sin(b)*m*.86,px,py);}}
   x.fill();x.lineWidth=1.5;x.strokeStyle=color+'55';x.stroke();x.restore();
  }
  x.globalAlpha=1;
  if(mood==='shroud'&&!over){x.strokeStyle='#b7c6ff88';x.lineWidth=5;for(let i=0;i<3;i++){x.beginPath();x.ellipse(0,0,(96+i*26)*size,(70+i*20)*size,0,t+i*2,t+i*2+3.6);x.stroke();}}
  if(mood==='drain'&&!over)for(const s of sparks){const u=1-((t*s.s+s.a)%1);x.fillStyle='#ff9bb0';x.globalAlpha=.8*(1-u*.6);x.beginPath();x.arc(Math.cos(s.a)*u*210,Math.sin(s.a)*u*130,3.2,0,7);x.fill();}
  x.globalAlpha=1;
  if(mood==='lash'&&!over){x.strokeStyle='#ffd06b';x.lineWidth=4;x.lineCap='round';for(let i=0;i<4;i++){const a=t*1.3+i*Math.PI/2,r=90*size;x.beginPath();x.moveTo(Math.cos(a)*r,Math.sin(a)*r*.75);x.quadraticCurveTo(Math.cos(a+.5)*r*1.5,Math.sin(a+.5)*r,Math.cos(a+.25)*r*(1.9+.2*Math.sin(t*5+i)),Math.sin(a+.25)*r*1.35);x.stroke();}}
  const open=over===true?1-end:1-.28*Math.sin(t*.9)**8;
  x.save();x.scale(1,Math.max(.03,open*(mood==='shroud'?.45:1)));
  const eye=x.createRadialGradient(0,0,2,0,0,42*size);eye.addColorStop(0,'#fff');eye.addColorStop(.35,color);eye.addColorStop(1,color+'00');x.fillStyle=eye;x.beginPath();x.arc(0,0,44*size,0,7);x.fill();
  x.fillStyle='#080816';x.beginPath();x.ellipse(Math.sin(t*.6)*7,0,5*size,19*size,0,0,7);x.fill();x.restore();
  if(flash>.02){x.globalAlpha=flash;const f=x.createRadialGradient(0,0,0,0,0,big?178:150);f.addColorStop(0,'#fff');f.addColorStop(.3,flashColor);f.addColorStop(1,flashColor+'00');x.fillStyle=f;x.fillRect(-320,-182,640,360);x.globalAlpha=1;flash*=.84;}
  if(over===true){x.globalAlpha=Math.sin(end*Math.PI*.5);const f=x.createRadialGradient(0,0,0,0,0,176);f.addColorStop(0,'#fff6cf');f.addColorStop(.3,'#ffd98a88');f.addColorStop(1,'#ffd98a00');x.fillStyle=f;x.fillRect(-320,-182,640,360);}
  x.restore();
 }
 raf=requestAnimationFrame(frame);
 return {canvas,mood(m,l){mood=m;life=l;},hit(c,b){flash=1;flashColor=c;big=b;},end(ok){over=ok;overAt=performance.now();},stop(){cancelAnimationFrame(raf);}};
}
