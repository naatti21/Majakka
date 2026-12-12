// Resonance tuning: an original timing encounter. A pulse circles the Kaiku; tap while
// it passes through the glowing window. Window size follows rarity and Tracking; speed
// follows species agility. The window pattern comes from the shared occurrence seed.
import {play} from './feedback.mjs';
import {GAME} from './config.mjs';

export function windows(seed,rounds){
 let a=seed>>>0;const out=[];
 for(let i=0;i<rounds;i++){a=Math.imul(a^a>>>15,2246822507)>>>0;a=Math.imul(a^a>>>13,3266489909)>>>0;out.push((a%360));}
 return out;
}
export const inWindow=(angle,start,arc)=>((angle-start)%360+360)%360<=arc;

export function openEncounter({host,species,arc,seed,level,quality}){
 return new Promise(resolve=>{
  const rounds=GAME.encounter.rounds,starts=windows(seed,rounds);
  const box=document.createElement('div');box.className='encounter';box.setAttribute('role','dialog');box.setAttribute('aria-label',species.name+' encounter');
  box.innerHTML=`<div class="enc-card"><span class="eyeline"></span><h2></h2><p class="enc-meta"></p>
   <div class="enc-stage"><div class="enc-art"></div><canvas width="320" height="320"></canvas></div>
   <p class="enc-help">Tap <b>Resonate</b> when the pulse is inside the glowing window. ${GAME.encounter.needed} of ${rounds} bonds the Kaiku.</p>
   <div class="enc-dots"></div><div class="actions"><button class="enc-tap">Resonate</button><button class="enc-leave">Leave</button></div></div>`;
  box.querySelector('.eyeline').textContent=`${species.rarity.toUpperCase()} · ${species.element} · ${species.subtype}`;
  box.querySelector('h2').textContent=species.name;
  box.querySelector('.enc-meta').textContent=`Signal level ${level} · quality ${quality}/15 · ${species.traits.join(', ')}`;
  const art=box.querySelector('.enc-art');art.style.setProperty('--tint',species.color);
  if(species.art){const img=document.createElement('img');img.src=species.art.card;img.alt=species.name;art.append(img);}
  else{art.classList.add('glyph');art.textContent=species.name[0];}
  const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d'),dots=box.querySelector('.enc-dots'),tap=box.querySelector('.enc-tap');
  host.append(box);tap.focus();
  let round=0,hits=0,angle=0,last=performance.now(),frame,locked=false,flash=null;
  const speed=()=>200*species.agility*(1+round*.15);
  function draw(){
   const c=160,r=132;ctx.clearRect(0,0,320,320);
   ctx.lineWidth=14;ctx.strokeStyle='#ffffff14';ctx.beginPath();ctx.arc(c,c,r,0,Math.PI*2);ctx.stroke();
   if(round<rounds){
    const s=(starts[round]-90)*Math.PI/180,e=s+arc*Math.PI/180;
    ctx.strokeStyle=species.color;ctx.shadowColor=species.color;ctx.shadowBlur=18;ctx.beginPath();ctx.arc(c,c,r,s,e);ctx.stroke();ctx.shadowBlur=0;
   }
   const a=(angle-90)*Math.PI/180;
   ctx.fillStyle=flash??'#fff6d8';ctx.beginPath();ctx.arc(c+r*Math.cos(a),c+r*Math.sin(a),11,0,Math.PI*2);ctx.fill();
   if(dots.children.length!==rounds)dots.replaceChildren(...Array.from({length:rounds},()=>document.createElement('i')));
   [...dots.children].forEach((d,i)=>{d.className=i<round?(results[i]?'hit':'miss'):'';});
  }
  const results=[];
  function loop(t){angle=(angle+speed()*(t-last)/1000)%360;last=t;draw();
   // Exposed for automated QA and assistive overlays: is the pulse inside the window now?
   box.dataset.aligned=String(round<rounds&&inWindow(angle,starts[round],arc));frame=requestAnimationFrame(loop);}
  function finish(){
   cancelAnimationFrame(frame);
   const bonded=hits>=GAME.encounter.needed;
   box.querySelector('.enc-help').textContent=bonded?(hits===rounds?'Perfect resonance! ':'')+species.name+' bonds with you.':species.name+' slips back into the veil.';
   tap.hidden=true;const leave=box.querySelector('.enc-leave');leave.textContent='Continue';leave.focus();
   leave.onclick=()=>{box.remove();resolve(hits);};
  }
  tap.onclick=()=>{
   if(locked||round>=rounds)return;
   const ok=inWindow(angle,starts[round],arc);results.push(ok);if(ok)hits++;
   play(ok?'hit':'error');flash=ok?species.color:'#ff8a7a';locked=true;round++;
   setTimeout(()=>{flash=null;locked=false;if(round>=rounds)finish();},380);
  };
  canvas.onpointerdown=()=>tap.click();
  box.querySelector('.enc-leave').onclick=()=>{cancelAnimationFrame(frame);box.remove();resolve(hits>=GAME.encounter.needed?hits:0);};
  frame=requestAnimationFrame(loop);
 });
}
