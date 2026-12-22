// Ported from the v0.9 PWA field-feedback.js: one D-minor pentatonic palette, quiet by default.
const notes=[146.83,174.61,196,220,261.63,293.66,349.23,392,440,523.25];
const patterns={
 collect:[[4,0,.17],[7,.10,.27]],attune:[[0,0,.3],[3,.17,.4]],weave:[[2,0,.27],[4,.19,.26],[7,.40,.42]],
 field:[[0,0,.75],[2,.24,.65],[4,.46,.66],[7,.67,.98]],clear:[[3,0,.3],[5,.18,.31],[7,.38,.65]],
 tone0:[[4,0,.26]],tone1:[[6,0,.26]],tone2:[[7,0,.26]],tone3:[[9,0,.26]],
 burst:[[0,0,.5],[4,.05,.5],[7,.1,.6],[9,.2,.9]],dark:[[0,0,.35],[1,.06,.35]],
 tick:[[4,0,.12]],hit:[[7,0,.16]],error:[[0,0,.17]],level:[[0,0,.3],[4,.15,.3],[7,.3,.3],[9,.45,.6]]
};
const buzz={burst:[30,30,80],dark:[40],tick:[8],tone0:[8],tone1:[8],tone2:[8],tone3:[8],collect:[18],attune:[25,35,30],weave:[18,42,26],field:[35,65,45,65,85],clear:[20,30,50],hit:[12],error:[55],level:[30,40,60]};
let audio=null,sound=false,haptics=true;
try{sound=localStorage.getItem('majakka-sound-v1')==='on';haptics=localStorage.getItem('majakka-haptics-v1')!=='off';}catch{}
export function play(type){
 if(haptics&&navigator.vibrate&&buzz[type])try{navigator.vibrate(buzz[type]);}catch{}
 if(!sound||!patterns[type])return;
 try{
  audio??=new(window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')void audio.resume();
  const t=audio.currentTime+.01;
  for(const [n,delay,d] of patterns[type]){
   const osc=audio.createOscillator(),vol=audio.createGain(),at=t+delay;
   osc.frequency.value=notes[n];vol.gain.setValueAtTime(.0001,at);
   vol.gain.exponentialRampToValueAtTime(type==='field'||type==='level'?.07:.04,at+.04);
   vol.gain.exponentialRampToValueAtTime(.0001,at+d);
   osc.connect(vol);vol.connect(audio.destination);osc.start(at);osc.stop(at+d+.05);
  }
 }catch{}
}
export const soundOn=()=>sound;
export function toggleSound(){sound=!sound;try{localStorage.setItem('majakka-sound-v1',sound?'on':'off');}catch{}if(sound)play('collect');return sound;}
