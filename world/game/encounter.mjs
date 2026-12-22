// Kaiku encounters. Every species asks for three rounds in its own order:
//  tune      tap while the pulse crosses the glowing window
//  echo      listen to a call of light and sound, then repeat it
//  trace     keep your lantern on a wandering glimmer
//  approach  hold to step closer, stand still while the Kaiku is watching
// Two good rounds bond it. Patterns come from the shared occurrence seed.
import {play} from './feedback.mjs';
import {GAME} from './config.mjs';
import {random} from './random.mjs';
import {openStage,picture} from './stage.mjs';

export const MODES=Object.freeze({
 tune:Object.freeze({name:'Tune',icon:'◎',help:'Tap when the pulse is inside the glowing window.'}),
 echo:Object.freeze({name:'Echo',icon:'♪',help:'Watch and listen, then repeat the call.'}),
 trace:Object.freeze({name:'Follow',icon:'✦',help:'Keep your finger on the wandering glimmer.'}),
 approach:Object.freeze({name:'Approach',icon:'◉',help:'Hold to step closer. Stand still when it looks up.'})
});
export function windows(seed,rounds){
 let a=seed>>>0;const out=[];
 for(let i=0;i<rounds;i++){a=Math.imul(a^a>>>15,2246822507)>>>0;a=Math.imul(a^a>>>13,3266489909)>>>0;out.push((a%360));}
 return out;
}
export const inWindow=(angle,start,arc)=>((angle-start)%360+360)%360<=arc;
// The call to repeat: grows by one light each round, never the same light three times running.
export function callFor(seed,round){
 const r=random((seed^Math.imul(round+1,0x9E3779B1))>>>0),out=[];
 while(out.length<3+round){const n=Math.floor(r()*4);if(out.length>1&&out.at(-1)===n&&out.at(-2)===n)continue;out.push(n);}
 return out;
}
// Position of the glimmer at time t (seconds) in the 320-unit stage: smooth, seeded, bounded.
export function glimmer(seed,round,t,agility){
 const r=random((seed^Math.imul(round+7,0x85EBCA6B))>>>0),a=r()*6.28,b=r()*6.28,f=.62+r()*.25,g=.95+r()*.3,k=agility*(1+round*.08);
 return [160+88*Math.sin(t*f*k+a)+30*Math.sin(t*2.1*k+b),160+88*Math.sin(t*g*k+b)+26*Math.cos(t*1.7*k+a)];
}

export function openEncounter({host,species,arc,ease=1,seed,level,quality,sky}){
 return new Promise(resolve=>{
  const rounds=GAME.encounter.rounds,modes=species.rounds,starts=windows(seed,rounds),wins=[];
  const box=document.createElement('div');box.className='encounter';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',species.name+' encounter');
  box.style.setProperty('--tint',species.color);
  box.innerHTML=`<div class="enc-card"><span class="eyeline"></span><h2></h2><p class="enc-meta"></p>
   <div class="enc-stage"><div class="enc-art"></div><canvas width="640" height="640"></canvas><div class="enc-pads" hidden></div><b class="enc-mood" hidden></b></div>
   <div class="enc-dots"></div><p class="enc-help" aria-live="polite"></p>
   <div class="actions"><button class="enc-tap"></button><button class="enc-leave">Leave</button></div></div>`;
  const $=s=>box.querySelector(s),art=$('.enc-art'),canvas=$('canvas'),ctx=canvas.getContext('2d'),dots=$('.enc-dots'),tap=$('.enc-tap'),help=$('.enc-help'),pads=$('.enc-pads'),mood=$('.enc-mood');
  $('.eyeline').textContent=`${species.rarity.toUpperCase()} · ${species.element} · ${species.subtype}`;
  $('h2').textContent=species.name;
  $('.enc-meta').textContent=`Signal level ${level} · quality ${quality}/15${quality===15?' · LUMINOUS':''}${sky&&sky.id!=='clear'?' · '+sky.name:''}`;
  if(quality===15)box.classList.add('luminous');
  ctx.scale(2,2);
  for(let i=0;i<4;i++){const b=document.createElement('button');b.className='pad pad'+i;b.setAttribute('aria-label',['Top','Right','Bottom','Left'][i]+' light');pads.append(b);}
  host.append(box);
  const stage=openStage(art,species.id);
  if(!stage)art.append(picture(species.id,'enc-still'));
  let frame=0,active=null,closed=false,timers=new Set();
  const later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);if(!closed)fn();},ms);timers.add(t);};
  const color=species.color;
  function paintDots(){
   dots.replaceChildren(...modes.map((m,i)=>{const d=document.createElement('i');d.className=i<wins.length?(wins[i]?'hit':'miss'):i===wins.length?'now':'';d.textContent=MODES[m].icon;d.title=MODES[m].name;return d;}));
  }
  const ring=(r,w,style)=>{ctx.lineWidth=w;ctx.strokeStyle=style;ctx.beginPath();ctx.arc(160,160,r,0,Math.PI*2);ctx.stroke();};
  const glowArc=(r,w,a,b,c=color)=>{ctx.lineWidth=w;ctx.lineCap='round';ctx.strokeStyle=c;ctx.globalAlpha=.28;ctx.lineWidth=w*2;ctx.beginPath();ctx.arc(160,160,r,a,b);ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=w;ctx.beginPath();ctx.arc(160,160,r,a,b);ctx.stroke();ctx.lineCap='butt';};

  const start={
   tune(round,done){
    let angle=0,locked=false,flash=null;const speed=200*species.agility*(1+round*.15);
    tap.hidden=false;tap.textContent='Resonate';
    const hit=()=>{if(locked)return;locked=true;const ok=inWindow(angle,starts[round],arc);flash=ok?color:'#ff8a7a';play(ok?'hit':'error');stage?.set({shake:ok?0:1});later(()=>done(ok),380);};
    tap.onclick=hit;canvas.onpointerdown=hit;
    return dt=>{
     if(!locked)angle=(angle+speed*dt)%360;
     ring(142,14,'#ffffff16');const s=(starts[round]-90)*Math.PI/180;glowArc(142,12,s,s+arc*Math.PI/180);
     const a=(angle-90)*Math.PI/180,x=160+142*Math.cos(a),y=160+142*Math.sin(a);
     ctx.globalAlpha=.35;ctx.fillStyle=flash??'#fff6d8';ctx.beginPath();ctx.arc(x,y,17,0,7);ctx.fill();ctx.globalAlpha=1;ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fill();
     // Exposed for automated QA and assistive overlays: is the pulse inside the window now?
     box.dataset.aligned=String(!locked&&inWindow(angle,starts[round],arc));
    };
   },
   echo(round,done){
    const call=callFor(seed,round),step=Math.max(300,500*ease-round*30);let at=0,listening=false,over=false;
    pads.hidden=false;tap.hidden=true;
    const light=(n,ms=260)=>{const b=pads.children[n];b.classList.add('lit');play('tone'+n);later(()=>b.classList.remove('lit'),ms);};
    help.textContent='Listen…';
    call.forEach((n,i)=>later(()=>light(n,step*.65),500+i*step));
    later(()=>{listening=true;box.dataset.next=call[0];help.textContent='Now repeat the call.';pads.classList.add('ready');},500+call.length*step);
    [...pads.children].forEach((b,n)=>{b.onclick=()=>{
     if(!listening||over)return;light(n);
     if(n!==call[at]){over=true;b.classList.add('wrong');play('error');stage?.set({shake:1});box.dataset.next='';later(()=>done(false),520);return;}
     at++;box.dataset.next=call[at]??'';if(at===call.length){over=true;later(()=>done(true),420);}
    };});
    return ()=>{ring(142,2,'#ffffff14');if(listening&&at){glowArc(142,4,-Math.PI/2,-Math.PI/2+Math.PI*2*at/call.length);}};
   },
   trace(round,done){
    const total=6.5,need=.55,radius=50*Math.min(1.25,ease);let t=0,held=0,p=[160,160],down=false,over=false,keys=new Set();
    tap.hidden=true;canvas.classList.add('grab');canvas.tabIndex=0;canvas.setAttribute('aria-label','Follow the glimmer with a finger, pointer or arrow keys');canvas.focus({preventScroll:true});
    const move=e=>{const r=canvas.getBoundingClientRect();p=[(e.clientX-r.left)/r.width*320,(e.clientY-r.top)/r.height*320];};
    canvas.onpointerdown=e=>{down=true;try{canvas.setPointerCapture(e.pointerId);}catch{}move(e);};
    canvas.onpointermove=e=>{if(e.buttons||down){down=true;move(e);}};   // a finger may stay down between rounds
    canvas.onpointerup=canvas.onpointercancel=()=>{down=false;};
    canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){keys.add(e.key);down=true;e.preventDefault();}};canvas.onkeyup=e=>{keys.delete(e.key);};
    return dt=>{
     const g=glimmer(seed,round,t,species.agility*.95);
     if(!over&&(down||t>0))t+=dt;                                  // the glimmer waits for the first touch
     if(keys.size){const v=260*dt;p[0]+=v*((keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0));p[1]+=v*((keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0));}
     const near=down&&Math.hypot(p[0]-g[0],p[1]-g[1])<radius;if(near&&!over)held+=dt;
     box.dataset.touch=String(down);box.dataset.target=g.map(v=>v.toFixed(1)).join();
     stage?.set({yaw:(g[0]-160)/110});
     ring(150,6,'#ffffff14');glowArc(150,6,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,held/(total*need)));
     if(down){const l=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],radius*1.25);l.addColorStop(0,near?'#fff3c9aa':'#fff3c955');l.addColorStop(1,'#fff3c900');ctx.fillStyle=l;ctx.beginPath();ctx.arc(p[0],p[1],radius*1.25,0,7);ctx.fill();}
     for(let i=5;i>=0;i--){const q=glimmer(seed,round,Math.max(0,t-i*.07),species.agility*.95);ctx.globalAlpha=(i?.45-i*.07:1);ctx.fillStyle=i?color:'#ffffff';ctx.beginPath();ctx.arc(q[0],q[1],i?9-i:9,0,7);ctx.fill();}
     ctx.globalAlpha=1;
     if(!over&&(held>=total*need||t>=total)){over=true;const ok=held>=total*need;play(ok?'hit':'error');if(!ok)stage?.set({shake:1});later(()=>done(ok),350);}
    };
   },
   approach(round,done){
    const r=random((seed^Math.imul(round+3,0xC2B2AE35))>>>0),calm=()=>.9+r()*1.3,alert=.62*ease,watch=()=>.9+r()*.6;
    let state='calm',left=calm(),near=0,holding=false,startles=0,t=0,over=false,grace=0;
    tap.hidden=false;tap.textContent='Hold to step closer';tap.classList.add('hold');mood.hidden=false;
    const on=e=>{e.preventDefault?.();holding=true;tap.classList.add('down');},off=()=>{holding=false;tap.classList.remove('down');};
    tap.onpointerdown=e=>{try{tap.setPointerCapture(e.pointerId);}catch{}on(e);};tap.onpointerup=tap.onpointercancel=tap.onlostpointercapture=tap.onblur=off;
    tap.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat)on(e);};tap.onkeyup=off;tap.oncontextmenu=e=>e.preventDefault();
    return dt=>{
     if(!over){
      t+=dt;left-=dt;
      if(left<=0){[state,left]=state==='calm'?['alert',alert]:state==='alert'?['watching',watch()]:['calm',calm()];grace=0;if(state==='alert')play('tick');}
      if(holding&&state!=='watching')near=Math.min(1,near+dt/(4.6/Math.min(1.2,ease)));
      if(holding&&state==='watching'){grace+=dt;if(grace>.16){grace=-9;startles++;near=Math.max(0,near-.25);stage?.set({shake:1});play('error');}}
     }
     box.dataset.state=state;
     mood.dataset.state=state;mood.textContent=state==='calm'?'Calm':state==='alert'?'Listening…':'Watching you!';
     stage?.set({zoom:.72+near*.5,yaw:state==='watching'?0:state==='alert'?.45:1.15});
     ring(150,8,'#ffffff14');glowArc(150,8,-Math.PI/2,-Math.PI/2+Math.PI*2*near,state==='watching'?'#ff8a7a':state==='alert'?'#ffd98a':color);
     if(!over&&(near>=1||startles>1||t>17)){over=true;const ok=near>=1;play(ok?'hit':'error');off();later(()=>done(ok),350);}
    };
   }
  };
  function clean(){
   for(const e of ['onclick','onpointerdown','onpointerup','onpointermove','onpointercancel','onkeydown','onkeyup','onblur','onlostpointercapture','oncontextmenu'])tap[e]=canvas[e]=null;
   tap.classList.remove('hold','down');canvas.classList.remove('grab');canvas.removeAttribute('tabindex');pads.hidden=true;pads.classList.remove('ready');mood.hidden=true;
   for(const b of pads.children)b.classList.remove('lit','wrong');
   for(const k of ['aligned','next','target','state'])delete box.dataset[k];
   stage?.set({yaw:.5,zoom:1});
  }
  function next(){
   clean();paintDots();
   if(wins.length>=rounds)return finish();
   const mode=modes[wins.length];box.dataset.mode=mode;box.dataset.round=wins.length;help.textContent=MODES[mode].help;
   active=start[mode](wins.length,ok=>{active=null;wins.push(ok);next();});
   if(!tap.hidden)tap.focus({preventScroll:true});
  }
  let last=performance.now();
  function loop(now){frame=requestAnimationFrame(loop);const dt=Math.min(.1,(now-last)/1000);last=now;ctx.clearRect(0,0,320,320);active?.(dt);}
  function close(){closed=true;cancelAnimationFrame(frame);for(const t of timers)clearTimeout(t);stage?.close();box.remove();
   while(wins.length<rounds)wins.push(false);resolve({hits:wins.filter(Boolean).length,wins});}
  function finish(){
   const hits=wins.filter(Boolean).length,bonded=hits>=GAME.encounter.needed;
   box.dataset.mode='done';box.classList.add(bonded?'bonded':'fled');stage?.set({yaw:bonded?.25:2.6,zoom:bonded?1.1:.7});
   help.textContent=bonded?(hits===rounds?'Perfect resonance! ':'')+species.name+' bonds with you.':species.name+' slips back into the dusk.';
   tap.hidden=true;const leave=$('.enc-leave');leave.textContent='Continue';leave.className='enc-leave primary';leave.focus();
   if(bonded)play('collect');
  }
  $('.enc-leave').onclick=close;
  box.onkeydown=e=>{if(e.key==='Escape')close();};
  frame=requestAnimationFrame(loop);next();
 });
}
