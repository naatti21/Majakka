// Gloom duel screen. All numbers come from rifts.mjs; the chosen moves are handed to the
// reducer, which replays them. The dark is drawn on one small 2D canvas.
import {RIFT_TIERS,INTENTS,MOVES,TURNS,TEAM_SIZE,BURST_AT,openDuel,playTurn,forecast,duelist} from './rifts.mjs';
import {SPECIES,ELEMENT_COLOR,strongAgainst,affinity} from './species.mjs';
import {picture} from './stage.mjs';
import {play} from './feedback.mjs';

const INTENT_ICON={lash:'⚡',shroud:'◍',drain:'❥'},MOVE_ICON={flare:'✹',pierce:'➶',veil:'❖',burst:'✺'};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const chip=element=>{const c=el('span','elem',element);c.style.setProperty('--c',ELEMENT_COLOR[element]);return c;};

// roster: [{id,species,level,stats,away}] · returns {team,moves} or null when the player leaves.
export function openRift({host,rift,roster,perks,won,saved}){
 return new Promise(resolve=>{
  const tier=RIFT_TIERS[rift.tier],box=el('div','encounter rift');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',tier.name);
  const card=el('div','enc-card rift-card');box.append(card);host.append(box);
  const dark=darkness(rift);let closed=false;
  const close=value=>{if(closed)return;closed=true;dark.stop();box.remove();resolve(value);};
  box.onkeydown=e=>{if(e.key==='Escape'&&!card.dataset.busy)close(null);};
  const able=roster.filter(k=>!k.away),score=k=>(k.stats.sense+k.stats.grace+k.stats.resonance)*affinity(SPECIES[k.species].element,rift.aspect);
  let team=(saved??[]).filter(id=>able.some(k=>k.id===id)).slice(0,TEAM_SIZE);
  if(!team.length)team=[...able].sort((a,b)=>score(b)-score(a)).slice(0,TEAM_SIZE).map(k=>k.id);

  function prepare(){
   const head=el('div','rift-head');head.append(el('span','eyeline','GLOOM RIFT · TIER '+rift.tier),el('h2','',tier.name));
   const info=el('p','enc-meta');info.append('Aspect ',chip(rift.aspect),' · weak to ',chip(strongAgainst(rift.aspect)));
   const rule=el('p','rift-rule','The Gloom shows what it will do next. Answer Lash with Veil, Shroud with Pierce and Drain with Flare. A Kaiku that just acted is tired, so take turns.');
   const list=el('div','team-pick'),go=el('button','primary','Enter the rift'),leave=el('button','','Leave'),row=el('div','actions');
   const paint=()=>{
    list.replaceChildren(...[...able].sort((a,b)=>score(b)-score(a)).map(k=>{
     const b=el('button','pick'),sp=SPECIES[k.species],on=team.includes(k.id);b.setAttribute('aria-pressed',String(on));
     const a=affinity(sp.element,rift.aspect),name=el('b','',sp.name),meta=el('small','',`Lv ${k.level} · ${sp.element}${a>1?' ▲':a<1?' ▼':''}`);
     if(a>1)meta.className='good';if(a<1)meta.className='bad';
     b.append(picture(k.species,'thumb'),name,meta);
     b.onclick=()=>{team=on?team.filter(x=>x!==k.id):team.length<TEAM_SIZE?[...team,k.id]:[...team.slice(1),k.id];paint();};return b;}));
    go.disabled=!team.length;go.textContent=team.length?`Enter with ${team.length}`:'Choose a Kaiku';
   };
   if(!able.length)list.append(el('p','muted','You need a Kaiku at home. Answer a signal on the map first.'));
   paint();if(won){go.disabled=true;go.textContent='Already cleared';}
   go.onclick=()=>fight(team);leave.onclick=()=>close(null);row.append(go,leave);
   card.replaceChildren(head,dark.canvas,info,rule,el('p','reward',`Reward: ◆ ${tier.shards+(rift.storm?2:0)} shards · ${tier.xp} XP`),list,row);
   (go.disabled?leave:go).focus({preventScroll:true});
  }

  function fight(ids){
   const crew=ids.map(id=>roster.find(k=>k.id===id)),moves=[];
   let d=openDuel(rift,crew.map(k=>duelist(k,k.stats)),perks),slot=0,busy=false;
   const bar=(cls,label)=>{const b=el('div','meter '+cls),i=el('i'),t=el('span');b.append(i,t);b.set=(v,max)=>{i.style.width=Math.max(0,100*v/max)+'%';t.textContent=`${label} ${v} / ${max}`;};return b;};
   const hp=bar('hp','Gloom'),light=bar('light','Your light'),intents=el('div','intents'),log=el('p','duel-log','Pick a Kaiku, then a move.'),crewRow=el('div','crew'),moveRow=el('div','moves'),leave=el('button','ghost','Retreat');
   log.setAttribute('aria-live','polite');leave.onclick=()=>close(null);
   const arena=el('div','arena'),pop=el('b','pop');arena.append(dark.canvas,pop);
   const top=el('div','duel-top');top.append(el('b','',tier.name),chip(rift.aspect),leave);
   card.replaceChildren(top,hp,arena,intents,log,crewRow,light,moveRow);
   function paint(){
    hp.set(d.hp,d.maxHp);light.set(d.light,d.maxLight);dark.mood(d.intents[d.turn]??'none',d.hp/d.maxHp);
    box.dataset.intent=d.intents[d.turn]??'';box.dataset.turn=d.turn;box.dataset.result=d.result??'';
    intents.replaceChildren(...d.intents.slice(d.turn,d.turn+3).map((n,i)=>{const x=el('div','intent'+(i?'':' now'));x.dataset.kind=n;x.append(el('small','',['Now','Next','Then'][i]),el('b','',INTENT_ICON[n]+' '+INTENTS[n].name));if(!i)x.append(el('small','',INTENTS[n].text));return x;}),
     Object.assign(el('div','turns'),{textContent:`${TURNS-d.turn} turn${TURNS-d.turn===1?'':'s'} left`}));
    crewRow.replaceChildren(...crew.map((k,i)=>{
     const b=el('button','fighter'),tired=d.last===i;b.setAttribute('aria-pressed',String(i===slot));if(tired)b.classList.add('tired');
     b.append(picture(k.species,'thumb'),el('b','',SPECIES[k.species].name),el('small','',tired?'Tired':affinity(SPECIES[k.species].element,rift.aspect)>1?'Strong ▲':affinity(SPECIES[k.species].element,rift.aspect)<1?'Weak ▼':'Ready'));
     b.onclick=()=>{if(busy)return;slot=i;paint();};return b;}));
    moveRow.replaceChildren(...Object.values(MOVES).map(m=>{
     const f=d.result?null:forecast(d,slot,m.id),b=el('button','move '+m.id);b.dataset.move=m.id;
     b.append(el('b','',MOVE_ICON[m.id]+' '+m.name));
     if(m.id==='burst'&&f&&!f.ready){b.disabled=true;b.append(el('small','','●'.repeat(d.burst)+'○'.repeat(BURST_AT-d.burst)+' counters charge it'));}
     else if(f){if(f.counter&&m.id!=='burst')b.classList.add('counter');b.append(el('small','',`−${f.hit}${f.counter?m.id==='burst'?' · ready':' · counters':f.hurt?` · you lose ${f.hurt}`:''}${f.heal?` · it heals ${f.heal}`:''}`));}
     b.onclick=()=>act(m.id);if(busy||d.result)b.disabled=true;return b;}));
   }
   function act(move){
    if(busy||d.result)return;busy=true;const f=forecast(d,slot,move),intent=d.intents[d.turn],who=SPECIES[crew[slot].species].name;
    moves.push([slot,move]);d=playTurn(d,slot,move);
    pop.textContent='−'+f.hit;pop.className='pop';void pop.offsetWidth;pop.classList.add('go');if(f.counter)pop.classList.add('crit');
    dark.hit(ELEMENT_COLOR[SPECIES[crew[slot].species].element],move==='burst');play(move==='burst'?'burst':f.counter?'hit':'tick');
    log.textContent=move==='burst'?`${who} calls every beacon at once.`:f.counter?`${who} counters ${INTENTS[intent].name}!`:`${who} strikes, but the ${INTENTS[intent].name.toLowerCase()} lands.`;
    if(f.hurt)setTimeout(()=>{if(!closed){card.classList.add('hurt');play('dark');setTimeout(()=>card.classList.remove('hurt'),320);}},220);
    if(crew.length>1&&slot===d.last)slot=crew.map((_,i)=>i).filter(i=>i!==d.last).sort((a,b)=>best(b)-best(a))[0];
    paint();
    setTimeout(()=>{if(closed)return;busy=false;if(d.result)end();else paint();},420);
   }
   // Suggest the rested Kaiku with the strongest answer to the next intent; the player may switch.
   const best=i=>{if(d.result)return 0;return Math.max(...['flare','pierce','veil'].map(m=>{const f=forecast(d,i,m);return f.hit-f.hurt-f.heal;}));};
   function end(){
    const ok=d.result==='won';card.dataset.busy='1';dark.end(ok);play(ok?'field':'error');
    const h=el('h2','',ok?'The dark lets go':'The Gloom holds'),p=el('p','enc-help',ok?`Cleared in ${d.turn} turns.`:d.light<=0?'Your light went out. The rift stays open, and it always fights the same way: learn its rhythm and try again.':'It outlasted you. The rift stays open, and it always fights the same way: learn its rhythm and try again.');
    const done=el('button','primary',ok?`Take ◆ ${tier.shards+(rift.storm?2:0)} and ${tier.xp} XP`:'Continue');done.onclick=()=>close({team:ids,moves});
    card.replaceChildren(el('span','eyeline',ok?'RIFT CLEARED':'NOT THIS TIME'),h,dark.canvas,p,done);done.focus();
   }
   paint();
  }
  prepare();
 });
}

// The Gloom: a slow whirl of dark petals with an eye in the colour of its aspect.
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
