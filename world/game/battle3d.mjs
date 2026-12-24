// The battle in three dimensions: your Kaiku in front, the Gloom across the clearing and the
// dark beacon behind it. Only a picture: every number comes from rifts.mjs. Without WebGL the
// duel screen keeps its flat drawing instead.
import {borrow} from './stage.mjs';
import {bake} from './bake.mjs';
import {partsOf} from './keeper3d.mjs';
import {buildBeacon} from '../../experiments/node-family-v01/beacon-model.js?v=001';
import {ELEMENT_COLOR} from './species.mjs';

const SPOTS={1:[[-.8,0,2.1]],2:[[-.85,0,2.1],[.85,0,2.2]],3:[[-1.02,0,1.75],[0,0,2.2],[1.02,0,1.75]]};
export function battleScene(host,{crew,foe,beacon}){
 const kit=borrow();if(!kit)return null;
 const {THREE:T,build,renderer}=kit,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1.2,.1,60),tone=new T.Color(ELEMENT_COLOR[foe.aspect]),time={value:0},junk=[];
 const keep=x=>{junk.push(x);return x;};
 const hemi=new T.HemisphereLight(0xb9c8ff,0x1a1030,1.25),key=new T.DirectionalLight(0xffdca8,2.5),back=new T.DirectionalLight(tone,3);
 key.position.set(-3,5,6);back.position.set(2,4,-6);scene.add(hemi,key,back);
 // Sky: opaque, so additive light never darkens what lies behind the canvas.
 const sky=document.createElement('canvas');sky.width=4;sky.height=128;{const x=sky.getContext('2d'),g=x.createLinearGradient(0,0,0,128),c=n=>'#'+tone.clone().lerp(new T.Color(0x120a26),n).getHexString();g.addColorStop(0,'#0d0720');g.addColorStop(.36,c(.82));g.addColorStop(.5,c(.62));g.addColorStop(.62,'#150e28');g.addColorStop(1,'#1d1436');x.fillStyle=g;x.fillRect(0,0,4,128);}
 scene.background=keep(new T.CanvasTexture(sky));scene.background.colorSpace=T.SRGBColorSpace;

 // ---- ground: a round clearing of light that fades into the dark ------------------------
 const ground=new T.Mesh(keep(new T.CircleGeometry(9,48).rotateX(-Math.PI/2)),keep(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:time,uTone:{value:tone},uWin:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uTime,uWin;uniform vec3 uTone;varying vec2 p;
   void main(){float r=length(p-vec2(0.,.6));float a=atan(p.y,p.x);float fade=smoothstep(8.4,1.5,r);
    vec2 g=abs(fract(p*.55)-.5);float line=smoothstep(.47,.5,max(g.x,g.y));
    float near=smoothstep(3.4,.4,length((p-vec2(0.,2.4))*vec2(.75,1.)));float dark=smoothstep(3.2,.3,length(p-vec2(0.,-1.7)));
    vec3 c=mix(vec3(.10,.085,.20),vec3(.14,.13,.27),line);c+=vec3(1.,.68,.3)*near*(.20+.05*sin(uTime*1.7));
    float swirl=.5+.5*sin(a*5.+r*3.4-uTime*1.4);c=mix(c,uTone*(.12+.3*swirl),dark*.7*(1.-uWin));
    c+=vec3(1.,.74,.38)*uWin*smoothstep(uWin*10.,uWin*10.-3.,r)*.55;gl_FragColor=vec4(c,fade);\n#include <colorspace_fragment>\n}`})));
 scene.add(ground);

 // ---- the dark beacon -------------------------------------------------------------------
 const tower=new T.Group();let lampMat=null,lampY=0;
 if(beacon){
  let model;try{model=buildBeacon(T,beacon,'low',true);}catch{model=buildBeacon(T,'relay','low',true);}
  const box=new T.Box3().setFromObject(model.group),h=box.max.y-box.min.y;model.group.position.y=-box.min.y;
  const all=partsOf(model.group);lampMat=keep(new T.MeshBasicMaterial({color:0x2a2438}));
  for(const b of bake(T,all.filter(x=>!x.material.isMeshBasicMaterial))){keep(b.geometry);tower.add(new T.Mesh(b.geometry,b.material));}
  for(const x of all.filter(x=>x.material.isMeshBasicMaterial)){const m=new T.Mesh(x.geometry,lampMat);m.applyMatrix4(x.matrix);tower.add(m);lampY=x.matrix.elements[13];}
  const k=4.1/h;tower.scale.setScalar(k);lampY*=k;tower.position.set(1.75,0,-4.6);scene.add(tower);junk.push({dispose:()=>model.dispose()});
 }
 const beamMat=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uA:{value:0}},
  vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float uA;varying vec2 u;void main(){float a=pow(u.y,1.6)*uA;gl_FragColor=vec4(vec3(1.,.82,.5)*a,a);}'}));
 const beams=new T.Group(),cone=keep(new T.ConeGeometry(1.5,11,24,1,true).translate(0,-5.5,0).rotateZ(Math.PI/2));for(const a of [0,Math.PI]){const b=new T.Mesh(cone,beamMat);b.rotation.y=a;beams.add(b);}
 beams.position.set(1.75,lampY,-4.6);scene.add(beams);
 // The lamp itself: a warm glow in front of the glass, so a lit beacon never looks blue.
 const glowArt=document.createElement('canvas');glowArt.width=glowArt.height=64;{const x=glowArt.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.22,'#ffe9b8');g.addColorStop(.5,'#ffb04a66');g.addColorStop(1,'#ff902000');x.fillStyle=g;x.fillRect(0,0,64,64);}
 const glow=new T.Sprite(keep(new T.SpriteMaterial({map:keep(new T.CanvasTexture(glowArt)),transparent:true,opacity:0,depthWrite:false,depthTest:false,blending:T.AdditiveBlending})));glow.position.set(1.75,lampY,-4.3);glow.scale.setScalar(2.6);scene.add(glow);

 // ---- the Gloom -------------------------------------------------------------------------
 const flash={value:0},life={value:1};
 const skin=(amount,speed)=>keep(new T.ShaderMaterial({uniforms:{uTime:time,uTone:{value:tone},uFlash:flash,uAmount:{value:amount},uSpeed:{value:speed},uLife:life},transparent:true,
  vertexShader:`uniform float uTime,uAmount,uSpeed;varying vec3 vN,vV;varying float vK;void main(){vec3 p=position;float t=uTime*uSpeed;
   float n=sin(p.x*3.7+t*1.1)*sin(p.y*4.6-t*.9)*sin(p.z*4.1+t*.7)+.4*sin(p.x*8.-t*1.6+p.y*6.);p+=normal*n*uAmount;vK=n;
   vec4 m=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
  fragmentShader:`uniform vec3 uTone;uniform float uFlash,uLife;varying vec3 vN,vV;varying float vK;void main(){float f=pow(1.-abs(dot(vN,vV)),2.4);
   vec3 c=mix(vec3(.028,.018,.07),vec3(.12,.075,.23),.5+.5*vN.y);c+=uTone*(f*.95+smoothstep(.35,1.1,vK)*.5);c=mix(c,vec3(1.,.95,.85),uFlash);gl_FragColor=vec4(c,uLife);\n#include <colorspace_fragment>\n}`}));
 const beast=new T.Group(),body=new T.Group(),lit=keep(new T.MeshBasicMaterial({color:tone.clone().lerp(new T.Color('#fff'),.55),transparent:true})),hot=keep(new T.MeshBasicMaterial({color:'#fff6e0',transparent:true}));
 const add=(g,m,p=[0,0,0],r=[0,0,0],s=[1,1,1],to=body)=>{const x=new T.Mesh(keep(g),m);x.position.set(...p);x.rotation.set(...r);x.scale.set(...s);to.add(x);return x;};
 const smoke=skin(.13,1.1),hide=skin(.045,.8),ball=(r,d=4)=>new T.IcosahedronGeometry(r,d);
 const eyes=(y,z,gap,r,tilt=.35)=>{for(const s of [-1,1]){add(ball(r,2),lit,[s*gap,y,z],[0,0,s*tilt],[1.35,.62,.5]);add(ball(r*.42,1),hot,[s*gap,y,z+r*.42]);}};
 const limbs=[],limb=(parent,pts,r,mat)=>{const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),g=new T.TubeGeometry(c,18,r,8,false),pos=g.attributes.position,ctr=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<=18;i++){c.getPointAt(i/18,ctr);for(let j=0;j<=8;j++){const n=i*9+j;v.fromBufferAttribute(pos,n).sub(ctr).multiplyScalar(1.05-i/18*.9);pos.setXYZ(n,ctr.x+v.x,ctr.y+v.y,ctr.z+v.z);}}g.computeVertexNormals();const m=add(g,mat,[0,0,0],[0,0,0],[1,1,1],parent);limbs.push(m);return m;};
 const shape={
  murk(){add(ball(.92),smoke,[0,.85,0],[0,0,0],[1.15,.95,1]);add(ball(.55),smoke,[-.75,.42,.25]);add(ball(.5),smoke,[.8,.4,.2]);eyes(1.02,.86,.33,.15);
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2;limb(body,[[Math.cos(a)*.6,.4,Math.sin(a)*.5],[Math.cos(a)*1.25,.2,Math.sin(a)*1],[Math.cos(a)*1.7,.05,Math.sin(a)*1.4]],.17,hide);}},
  thornshade(){add(ball(.62),hide,[0,1.1,0],[0,0,0],[1,1.15,1]);eyes(1.22,.58,.24,.13,.6);
   for(let i=0;i<26;i++){const y=1-2*(i+.5)/26,a=i*2.399,r=Math.sqrt(1-y*y),d=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);if(d.z>.72&&Math.abs(d.y)<.6)continue;const m=add(new T.ConeGeometry(.13,.75+(i%4)*.2,6),hide,[d.x*.88,1.1+d.y*.98,d.z*.88]);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d);}
   for(const s of [-1,1])for(const z of [-.3,.35])limb(body,[[s*.35,.85,z],[s*.95,.95,z*1.6],[s*1.15,0,z*2]],.1,hide);},
  fogback(){add(new T.SphereGeometry(1.15,28,16,0,Math.PI*2,0,Math.PI*.55),hide,[0,.42,-.1],[0,0,0],[1.12,1.02,1.2]);
   for(let i=0;i<9;i++){const a=i*2.4,r=i?.62:0;add(new T.DodecahedronGeometry(.27+(i%3)*.05),hide,[Math.cos(a)*r*1.2,1.42-r*r*.75,-.1+Math.sin(a)*r*1.2]);}
   add(ball(.42),hide,[0,.62,1.25],[0,0,0],[1,.85,1.15]);eyes(.72,1.62,.19,.1,.15);for(const s of [-1,1])for(const z of [-.75,.6])add(ball(.3,2),hide,[s*.95,.22,z],[0,0,0],[1,1,1.1]);
   for(let i=0;i<3;i++){const t=add(new T.TorusGeometry(1.42+i*.1,.03,8,72),hide,[0,.42+i*.3,0],[Math.PI/2+.12*i,0,0]);limbs.push(t);}},
  leechlight(){add(ball(.6),smoke,[0,1.65,0],[0,0,0],[1.1,.9,1.1]);add(new T.TorusGeometry(.33,.1,10,28),hide,[0,1.52,.55]);const gulp=add(ball(.24,3),lit,[0,1.52,.5]);gulp.userData.pulse=1;eyes(1.96,.44,.3,.085,-.3);
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2,x=Math.cos(a),z=Math.sin(a);limb(body,[[x*.35,1.4,z*.35],[x*.7,.95,z*.65],[x*.5,.45,z*.5],[x*(.8+(i%2)*.35),.05,z*.9]],.12,hide);}},
  nightwarden(){add(new T.LatheGeometry([[1.05,0],[.92,.25],[.62,1.1],[.55,1.7],[.68,2.05],[.35,2.3]].map(([r,y])=>new T.Vector2(r,y)),28),hide);
   add(ball(.42),hide,[0,2.52,.05],[0,0,0],[.95,1.15,1]);eyes(2.55,.42,.16,.09,.5);
   for(const s of [-1,1]){limb(body,[[s*.2,2.85,0],[s*.75,3.3,-.05],[s*.7,3.9,.1]],.09,hide);limb(body,[[s*.62,3.2,-.03],[s*1.15,3.45,.05],[s*1.2,3.85,.15]],.06,hide);add(ball(.36,2),hide,[s*.75,1.98,0],[0,0,0],[1.1,.8,1]);limb(body,[[s*.8,1.9,.05],[s*1.25,1.35,.4],[s*1.05,.95,.95]],.17,hide);}
   add(new T.CylinderGeometry(.045,.055,2.9,8),hide,[1.08,1.35,1.0],[.08,0,-.08]);add(new T.CylinderGeometry(.24,.2,.42,6,1,true),hide,[1.2,2.9,1.1]);const l=add(ball(.13,2),lit,[1.2,2.9,1.1]);l.userData.pulse=1;
   for(let i=0;i<7;i++){const a=i/7*Math.PI*2;add(new T.OctahedronGeometry(.12).scale(.6,1.8,.6),lit,[Math.cos(a)*1.5,1.4+.5*Math.sin(i*2.1),Math.sin(a)*1.5]);}}
 };
 (shape[foe.kind]??shape.murk)();const grow=foe.kind==='nightwarden'?.92:1.08;beast.add(body);beast.position.set(0,foe.kind==='leechlight'?-.2:0,-1.7);body.scale.setScalar(grow);scene.add(beast);

 // ---- your Kaiku ------------------------------------------------------------------------
 const team=crew.map((species,i)=>{
  const c=build(T,species),g=new T.Group(),nodes=c.parts.map(p=>{const n=new T.Group();n.matrixAutoUpdate=false;for(const m of p.meshes){keep(m.geometry);keep(m.material);n.add(new T.Mesh(m.geometry,m.material));}g.add(n);return n;});
  const home=new T.Vector3(...SPOTS[crew.length][i]),r={c,g,nodes,world:c.parts.map(()=>new T.Matrix4()),home,at:0,tired:0,wait:0};g.position.copy(home);g.scale.setScalar((crew.length>2?.88:1.12)*(c.scale??1));g.rotation.y=Math.PI-home.x*.12;scene.add(g);return r;});
 const halo=new T.Mesh(keep(new T.RingGeometry(.5,.62,40).rotateX(-Math.PI/2)),keep(new T.MeshBasicMaterial({color:'#ffd98a',transparent:true,opacity:.9,depthWrite:false})));halo.position.y=.02;scene.add(halo);

 // ---- sparks ----------------------------------------------------------------------------
 const N=160,sp=new Float32Array(N*3),sc=new Float32Array(N*3),sv=[],sg=keep(new T.BufferGeometry());for(let i=0;i<N;i++)sv.push({v:new T.Vector3(),life:0,total:1,c:new T.Color()});
 sg.setAttribute('position',new T.BufferAttribute(sp,3));sg.setAttribute('color',new T.BufferAttribute(sc,3));
 const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(.4,'#ffffffaa');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,32,32);return keep(new T.CanvasTexture(c));})();
 const sparks=new T.Points(sg,keep(new T.PointsMaterial({size:.24,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})));sparks.frustumCulled=false;scene.add(sparks);
 let next=0;
 function spray(from,color,n,force,life=.7,rise=1.2){for(let i=0;i<n;i++){const k=next++%N,s=sv[k];s.v.set(Math.random()-.5,Math.random()*.9,Math.random()-.5).normalize().multiplyScalar(force*(.4+Math.random()));s.v.y+=rise;s.life=s.total=life*(.6+Math.random()*.7);s.c.set(color);sp[k*3]=from.x;sp[k*3+1]=from.y;sp[k*3+2]=from.z;}}
 const bolts=[],boltGeo=keep(new T.IcosahedronGeometry(.17,2));
 function bolt(from,to,color,ms,size,done){const m=new T.Mesh(boltGeo,new T.MeshBasicMaterial({color}));m.scale.setScalar(size);scene.add(m);bolts.push({m,from:from.clone(),to:to.clone(),t:0,ms,color,done});}

 // ---- life ------------------------------------------------------------------------------
 let raf=0,last=performance.now(),shake=0,recoil=0,lunge=0,active=0,over=null,overAt=0,mood='',w=0,h=0,closed=false,rage=false,mid=0,slow=0,seen=0,ratio=Math.min(2,devicePixelRatio||1);
 const canvas=renderer.domElement;canvas.className='battle-view';host.append(canvas);
 const m1=new T.Matrix4(),m2=new T.Matrix4(),heart=()=>new T.Vector3(beast.position.x,1.25*grow*(foe.kind==='nightwarden'?1.4:1),beast.position.z+.5);
 function resize(){const W=host.clientWidth,H=host.clientHeight;if(!W||W===w&&H===h)return;w=W;h=H;renderer.setPixelRatio(ratio);renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();}
 function frame(now){
  raf=requestAnimationFrame(frame);const ms=now-last,dt=Math.min(.05,ms/1000);last=now;resize();if(!w)return;
  if(ms<250){seen++;if(ms>26)slow++;if(seen>80){if(slow>45&&ratio>1){ratio=Math.max(1,ratio-.5);w=0;}seen=slow=0;}}
  const t=reduced?1:now/1000;time.value=t;
  recoil*=Math.exp(-dt*7);shake*=Math.exp(-dt*6);flash.value*=Math.exp(-dt*9);lunge=Math.max(0,lunge-dt*2.4);
  const jump=Math.sin(Math.min(1,lunge)*Math.PI),hide=mood==='shroud'?.55:1;
  body.position.set(Math.sin(t*.9)*.05,Math.sin(t*1.5)*.04,jump*1.5-recoil*.5);body.rotation.set(jump*.28-recoil*.18,Math.sin(t*.6)*.1,recoil*.08);
  const breath=1+.025*Math.sin(t*(rage?4:2)),mb=mood==='drain'?1+.05*Math.sin(t*6):1;body.scale.set(grow*breath*mb,grow/breath*mb,grow*breath*mb);
  limbs.forEach((l,i)=>{l.rotation.y=Math.sin(t*1.3+i*1.7)*.09;l.rotation.x=Math.sin(t*1.1+i)*.05;});
  body.traverse(o=>{if(o.userData.pulse)o.scale.setScalar(1+.22*Math.sin(t*4));});
  if(over===null)life.value+=((hide)-life.value)*.12;
  for(const [i,k] of team.entries()){
   k.at=Math.max(0,k.at-dt*2.6);const go=Math.sin(Math.min(1,k.at)*Math.PI);
   k.g.position.set(k.home.x*(1-go*.45)+mid*.75,go*.35+(over===true?Math.abs(Math.sin(t*5+i))*.18:0),k.home.z-go*1.5+(i===active&&over===null?-.12:0));
   k.c.parts.forEach((p,j)=>{if(p.anim&&!reduced)p.anim(t*(k.tired?.6:1),m2,i);else m2.identity();m1.multiplyMatrices(p.parent<0?m1.identity():k.world[p.parent],p.rest);k.world[j].multiplyMatrices(m1,m2);k.nodes[j].matrix.copy(k.world[j]);});
  }
  halo.visible=over===null;halo.position.x+=(team[active].home.x-halo.position.x)*.2;halo.position.z+=(team[active].home.z-.12-halo.position.z)*.2;halo.scale.setScalar(1+.05*Math.sin(t*4));
  for(const b of [...bolts]){b.t+=dt*1000/b.ms;const u=Math.min(1,b.t);b.m.position.lerpVectors(b.from,b.to,u);b.m.position.y+=Math.sin(u*Math.PI)*.7;if(Math.random()<.8)spray(b.m.position,b.color,1,.5,.35,.1);if(u>=1){scene.remove(b.m);b.m.material.dispose();bolts.splice(bolts.indexOf(b),1);b.done?.();}}
  if(mood==='drain'&&over===null&&Math.random()<.35){const k=team[Math.floor(Math.random()*team.length)],p=k.home.clone().setY(.8);const n=next%N;spray(p,'#ff9bb0',1,0,.9,0);sv[n].v.copy(heart().sub(p)).multiplyScalar(1.05);}
  for(let i=0;i<N;i++){const s=sv[i];s.life-=dt;const a=Math.max(0,s.life/s.total);if(a>0){sp[i*3]+=s.v.x*dt;sp[i*3+1]+=s.v.y*dt;sp[i*3+2]+=s.v.z*dt;s.v.y-=2.2*dt;}sc[i*3]=s.c.r*a;sc[i*3+1]=s.c.g*a;sc[i*3+2]=s.c.b*a;}
  sg.attributes.position.needsUpdate=sg.attributes.color.needsUpdate=true;
  const e=over===null?0:Math.min(1,(now-overAt)/1500);
  if(over===true){life.value=Math.max(0,1-e*1.6);beast.visible=e<.62;body.scale.multiplyScalar(Math.max(.05,1-e*1.5));body.position.y+=e*1.6;body.rotation.y+=e*7;ground.material.uniforms.uWin.value=e;beamMat.uniforms.uA.value=beacon?e*.75:0;beams.rotation.y=now/1400;glow.material.opacity=beacon?e:0;lampMat?.color.lerpColors(new T.Color(0x2a2438),new T.Color(0xffe6b0),e);hemi.intensity=1.25+e*1.4;lit.opacity=hot.opacity=life.value;}
  mid+=((over===true&&beacon?1:0)-mid)*.04;
  const tall=foe.kind==='nightwarden'?.5:0,sway=reduced?0:Math.sin(t*.35)*.22;
  camera.position.set(sway+(Math.random()-.5)*shake*.18,2.35+tall*.7+mid*.4+(Math.random()-.5)*shake*.14,7.6+tall-mid*.6);camera.lookAt(mid*.8,1.0+tall+mid*1.1,-.8);
  renderer.render(scene,camera);
 }
 raf=requestAnimationFrame(frame);
 return {
  select(i,tired){active=i;team.forEach((k,j)=>{k.tired=j===tired;});},
  mood(m,left,raging){mood=m;rage=raging;back.intensity=raging?5:3;},
  // Resolves when the blow lands, so numbers appear on impact.
  strike(i,{color,power=1,burst=false}){const k=team[i];k.at=1;const from=k.home.clone().setY(.9);
   return new Promise(ok=>{const land=()=>{recoil=1+power*.4;flash.value=.55+.3*power;shake=.4+power*.5;spray(heart(),color,burst?46:16+power*8,burst?4.4:2.6);ok();};
    if(burst){for(const x of team)x.at=1;let n=0;for(const x of team)setTimeout(()=>!closed&&bolt(x.home.clone().setY(1),heart(),'#ffe2a0',300,1.7,()=>{if(++n===1)land();}),90);}
    else setTimeout(()=>closed?ok():bolt(from,heart(),color,230,.85+power*.4,land),110);});},
  all(color){for(const x of team)x.at=1;shake=1;flash.value=1;recoil=1.6;spray(heart(),color,60,4.8);},
  hurt(){lunge=1;setTimeout(()=>{if(closed)return;shake=1.1;for(const k of team)spray(k.home.clone().setY(.7),'#b48cff',7,1.9);},230);},
  heal(){for(const k of team)spray(k.home.clone().setY(.3),'#9ff0a8',14,.8,1.1,1.6);},
  end(won){over=won;overAt=performance.now();if(won)spray(heart(),ELEMENT_COLOR[foe.aspect],90,5,1.2);},
  stop(){closed=true;cancelAnimationFrame(raf);for(const b of bolts)b.m.material.dispose();for(const j of junk)j.dispose?.();kit.release();}
 };
}
