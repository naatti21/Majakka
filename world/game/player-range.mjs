import {EARTH_RADIUS_KM} from '../../game-rules/geo.mjs';
import {GAME} from './config.mjs';
import {pilot} from '../player.mjs';

export function radii(accuracy){
 return {kaiku:Math.max(0,GAME.nearMeters-accuracy),survey:Math.max(0,pilot.reach-accuracy)};
}

// Sample a geodesic circle, then use the same camera as the terrain.
export function circle({lat,lng},meters){
 const rad=Math.PI/180,phi=lat*rad,d=meters/(1000*EARTH_RADIUS_KM);
 const s=Math.sin(phi),c=Math.cos(phi),a=Math.sin(d),b=Math.cos(d);
 return Array.from({length:96},(_,i)=>{
  const t=i*Math.PI/48;
  const y=Math.asin(Math.max(-1,Math.min(1,s*b+c*a*Math.cos(t))));
  const x=Math.atan2(Math.sin(t)*a*c,b-s*Math.sin(y));
  return [lng+x/rad,y/rad];
 });
}

// Local overlay only. No location source, track or requests for either ring.
export function playerRange(host){
 let svg,position,rings;
 function set(fix){
  if(!fix){svg?.remove();svg=position=rings=null;return;}
  if(!svg){
   svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.classList.add('player-range');
   svg.setAttribute('role','img');
   svg.innerHTML='<path class="survey-zone"/><path class="kaiku-zone"/><g class="avatar"><circle r="16" fill="#112639" stroke="#88ffef" stroke-width="2"/><circle cy="-4" r="4" fill="white"/><path d="M-8 9a8 8 0 0 1 16 0Z" fill="#8affef"/></g>';
   host.append(svg);
  }
  const {kaiku,survey}=radii(fix.accuracy);
  svg.setAttribute('aria-label','Your position · free Kaiku '+Math.floor(kaiku)+' m · survey '+Math.floor(survey)+' m');
  position=[fix.lng,fix.lat];
  rings=[circle(fix,survey),circle(fix,kaiku)];
 }
 function paint(project){
  if(!position)return;
  const [x,y]=project(position);
  svg.children[2].setAttribute('transform','translate('+x+' '+y+')');
  rings.forEach((points,i)=>{
   const line=points.map(p=>project(p).map(v=>v.toFixed(2)).join(','));
   svg.children[i].setAttribute('d','M'+line.join('L')+'Z');
  });
 }
 return {set,paint};
}
