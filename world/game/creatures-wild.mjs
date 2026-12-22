// World Loop 1.1 Kaiku: six original creatures from Nordic nature, built with the same kit
// and the same rules as the first three (see creatures.mjs). Every part animates in place.
export const WILD={
 QUILLCAIRN({THREE,root,part,put,ell,limb,sweep,std,glow}){
  // Stoneborn hedgehog: a low round body under a coat of stacked, lichen-edged stones.
  const fur=std(0xb99b77,{roughness:.95}),dark=std(0x4b3d33,{roughness:.9}),slate=std(0x6d7580,{roughness:.85,flatShading:true}),
   pale=std(0xa9a79b,{roughness:.9,flatShading:true}),moss=std(0x8a9d55,{roughness:1}),nose=std(0x17181b,{roughness:.35}),gold=glow(0xffcf7d);
  const body=part('body',root,[0,.3,0],(tm,m,ph)=>{const b=1+.02*Math.sin(tm*1.7+ph);m.makeScale(b,1+.03*Math.sin(tm*1.7+ph),b);});
  put(body,ell(.33,1,.78,1.2),fur,[0,-.02,.03]);
  put(body,ell(.34,1.03,.86,1.1),dark,[0,.07,-.05]);
  // Stones laid in rings, larger at the crown, leaning back like quills.
  const rnd=(i,s)=>((Math.sin(i*91.7+s*47.3)*43758.5453)%1+1)%1;let n=0;
  for(const [ring,count,size] of [[.12,5,.115],[.42,9,.11],[.74,13,.1],[1.05,15,.085]])for(let i=0;i<count;i++){
   const a=i/count*Math.PI*2+ring*3,sx=Math.sin(ring),x=Math.sin(a)*sx,z=Math.cos(a)*sx,y=Math.cos(ring);
   if(z>.52&&y<.75)continue;                                   // leave the face free
   const s=size*(.8+rnd(n,1)*.5),g=new THREE.DodecahedronGeometry(s,0).scale(.72,1.55,.72);
   const q=put(body,g,n%4===0?pale:slate,[x*.35,.07+y*.29,z*.385-.05]);
   q.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,y*.9+.25,z-.55).normalize());
   if(n%5===2)put(body,ell(s*.55,1,.5,1,8,6),moss,[x*.39,.12+y*.33,z*.42-.09]);
   n++;
  }
  for(let i=0;i<5;i++){const a=(i-2)*.42;put(body,ell(.022,1,1,1,8,6),gold,[Math.sin(a)*.3,.27+.06*Math.cos(a*2),-.02+Math.cos(a)*.2]);}
  const head=part('head',root,[0,.26,.32],(tm,m,ph)=>{const sniff=.09*Math.sin(tm*5+ph)*Math.max(0,Math.sin(tm*.7+ph));m.makeRotationFromEuler(new THREE.Euler(sniff-.05,.3*Math.sin(tm*.5+ph),0,'YXZ'));});
  put(head,ell(.17,1,.88,1),fur,[0,.02,.02]);
  sweep(head,fur,[[0,.01,.08],[0,-.005,.2],[0,.02,.3]],u=>.115-.08*u,{cap:true});
  put(head,ell(.04),nose,[0,.03,.325]);
  for(const s of [-1,1]){put(head,ell(.03),nose,[s*.09,.075,.135]);put(head,ell(.01),gold,[s*.095,.088,.16]);put(head,ell(.055,.9,1,.5),dark,[s*.13,.15,.0]);}
  for(const [x,z] of [[.17,.2],[-.17,.2],[.18,-.2],[-.18,-.2]]){limb(root,fur,[x,.16,z],[x*1.05,.05,z+.03],.06,.045,8);put(root,ell(.055,1,.5,1.35,10,6),dark,[x*1.05,.03,z+.055]);}
  return {height:.72,length:1,hover:false,scale:1.02};
 },
 EMBERTUFT({THREE,root,part,put,ell,limb,tube,sweep,std,glow}){
  // Hearthborn squirrel: sits upright around a live coal, its tail a slow flame.
  const fur=std(0xb4512a,{roughness:.9}),deep=std(0x7d3420,{roughness:.9}),cream=std(0xf4dcc0,{roughness:.95}),dark=std(0x23140f,{roughness:.4}),
   ember=glow(0xffa23d),flame=glow(0xffd98a),tailMat=std(0xe0682a,{roughness:.7,emissive:0xff5a14,emissiveIntensity:.35});
  const body=part('body',root,[0,.34,0],(tm,m,ph)=>{m.makeScale(1+.015*Math.sin(tm*3+ph),1+.025*Math.sin(tm*3+ph),1);});
  sweep(body,fur,[[0,-.22,-.06],[0,-.08,-.03],[0,.1,.03],[0,.24,.08]],u=>.2-.085*u+.03*Math.sin(u*Math.PI),{sx:.95,cap:true});
  sweep(body,cream,[[0,-.18,.06],[0,-.04,.09],[0,.12,.11],[0,.2,.12]],u=>.13-.04*u,{sx:.85,cap:true});
  put(body,ell(.055),ember,[0,.03,.27]);put(body,ell(.032),flame,[0,.04,.3]);
  for(const s of [-1,1]){
   put(root,ell(.14,.75,1,1.1),fur,[s*.13,.19,-.01]);put(root,ell(.055,1,.55,1.9),deep,[s*.13,.04,.13]);
   sweep(body,fur,[[s*.13,.14,.06],[s*.15,.03,.15],[s*.05,.03,.25]],u=>.045-.015*u,{cap:true});
  }
  const head=part('head',root,[0,.66,.1],(tm,m,ph)=>{const step=Math.floor(tm*.8+ph)%4;m.makeRotationFromEuler(new THREE.Euler(.06*Math.sin(tm*2+ph),[-.35,.1,.45,-.05][step<0?0:step]*Math.min(1,((tm*.8+ph)%1)*5),0,'YXZ'));});
  put(head,ell(.145,1,.92,1.05),fur,[0,.02,.03]);put(head,ell(.085,1,.8,1),cream,[0,-.03,.12]);put(head,ell(.022),dark,[0,-.005,.205]);
  for(const s of [-1,1]){
   put(head,ell(.034,.8,1,.7),dark,[s*.092,.05,.12]);put(head,ell(.01),flame,[s*.1,.065,.143]);
   put(head,ell(.07,.8,.8,.8),cream,[s*.07,-.04,.09]);
   put(head,new THREE.ConeGeometry(.045,.13,8),fur,[s*.085,.17,0],[0,0,s*-.2]);
   for(const [a,l] of [[-.32,.13],[-.12,.17],[.1,.13]])put(head,new THREE.ConeGeometry(.013,l,5),deep,[s*(.1+a*-.07),.27,-.01],[0,0,s*a]);
  }
  const tail=part('tail',root,[0,.16,-.16],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.07*Math.sin(tm*1.7+ph),0,.13*Math.sin(tm*1.2+ph)));});
  const path=[[0,0,0],[0,.08,-.2],[0,.34,-.3],[0,.62,-.22],[0,.82,-.3],[0,.95,-.45]];
  sweep(tail,tailMat,path,u=>.05+.16*Math.sin(Math.PI*Math.min(1,u*.95+.05))*(1-.35*u),{sx:.75,cap:true,seg:30});
  for(const s of [-1,0,1])tube(tail,s?ember:flame,path.slice(1).map(([x,y,z],i)=>[x+s*.075*(1-i*.16),y+.02,z+(.15-.025*i)*(s?.75:1)]),.016,22,5);
  for(const [y,z,k] of [[.62,-.42,.1],[.86,-.5,.12],[.98,-.46,.09]])put(tail,new THREE.ConeGeometry(.045,k*2,6),ember,[0,y,z],[-.9,0,0]);
  return {height:1,length:.95,hover:false,scale:.98};
 },
 RIMEHOOT({THREE,root,part,put,ell,tube,std,glow}){
  // Frostborn owl: broad silent wings, a round frosted face and pale lantern eyes.
  const white=std(0xeaf3fa,{roughness:.95}),grey=std(0xa9bdd0,{roughness:.95}),slate=std(0x5d7390,{roughness:.9}),beak=std(0x2a313c,{roughness:.5}),
   eye=glow(0xffe07a),ice=glow(0xa8e6ff),pupil=std(0x0b1016,{roughness:.2});
  const hover=part('hover',root,[0,.62,0],(tm,m,ph)=>{m.makeTranslation(0,.045*Math.sin(tm*1.9+ph),0);});
  const body=part('body',hover,[0,0,0],(tm,m,ph)=>{m.makeRotationX(.16+.04*Math.sin(tm*1.9+ph));});
  put(body,ell(.2,1,1.25,.95),white,[0,-.02,0]);put(body,ell(.19,.98,1.15,.7),grey,[0,0,-.07]);
  for(let r=0;r<4;r++)for(let i=-2;i<=2;i++)if((r+i)%2===0)put(body,ell(.022,1.5,.7,.6,8,6),slate,[i*.06,.08-r*.075,.185-Math.abs(i)*.022-r*.006]);
  for(let i=-2;i<=2;i++)put(body,ell(.05,.62,.2,2.3,8,6),i%2?grey:white,[i*.05,-.2,-.17],[-.35,i*.14,0]);
  for(const s of [-1,1]){for(const t of [-1,0,1])put(body,new THREE.ConeGeometry(.011,.06,5),beak,[s*.08+t*.022,-.29,.07],[2.7,0,0]);put(body,ell(.045,1,1.1,1,8,6),white,[s*.08,-.24,.04]);}
  const head=part('head',hover,[0,.27,.06],(tm,m,ph)=>{const turn=Math.sin(tm*.45+ph);m.makeRotationFromEuler(new THREE.Euler(0,.9*Math.sign(turn)*Math.pow(Math.abs(turn),.5),.12*Math.sin(tm*.8+ph),'YXZ'));});
  put(head,ell(.175,1.08,.95,.95),white,[0,0,0]);
  for(const s of [-1,1]){
   put(head,ell(.095,1,1.05,.38),grey,[s*.075,.005,.125],[0,s*.32,0]);put(head,ell(.078,1,1.05,.38),white,[s*.076,.005,.137],[0,s*.32,0]);
   put(head,ell(.04,1,1,.5),eye,[s*.074,.015,.168],[0,s*.3,0]);put(head,ell(.018,1,1,.5),pupil,[s*.076,.015,.187],[0,s*.3,0]);
   tube(head,ice,[[s*.02,.05,.17],[s*.07,.115,.14],[s*.15,.13,.06]],.009,10,5);
   put(head,new THREE.ConeGeometry(.03,.09,6),grey,[s*.1,.17,.02],[0,0,s*-.35]);
  }
  put(head,new THREE.ConeGeometry(.02,.065,6),beak,[0,-.025,.185],[2.6,0,0]);
  for(const s of [-1,1]){
   const side=s<0?'L':'R';
   const wing=part('wing'+side,hover,[s*.15,.09,0],(tm,m,ph)=>{m.makeRotationZ(s*(.12+.42*Math.sin(tm*3.1+ph)));});
   feathered(THREE,put,wing,s,.4,5,[.2,.24,.26,.26,.24],white,grey,ice);
   const tip=part('tip'+side,wing,[s*.38,0,0],(tm,m,ph)=>{m.makeRotationZ(s*(.1+.42*Math.sin(tm*3.1+ph-.7)));});
   feathered(THREE,put,tip,s,.3,5,[.24,.23,.2,.16,.1],white,slate,ice);
  }
  return {height:1,length:.85,hover:true,scale:1.12};
 },
 RILLTIDE({THREE,root,part,put,ell,limb,tube,sweep,std,glow}){
  // Streamborn otter: rises from a ring of bright water to look at you.
  const fur=std(0x5a6f86,{roughness:.55}),back=std(0x3c4e66,{roughness:.5}),pale=std(0xdde8ee,{roughness:.7}),dark=std(0x10161d,{roughness:.25}),
   blue=glow(0x62d4ff),water=new THREE.MeshBasicMaterial({color:0x4fc4f5,transparent:true,opacity:.5,toneMapped:false,depthWrite:false});
  ripples(THREE,part,put,root,water,.44);
  const body=part('body',root,[0,.12,0],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.04*Math.sin(tm*1.6+ph),.12*Math.sin(tm*.9+ph),.05*Math.sin(tm*1.3+ph)));});
  const spine=[[0,-.1,-.3],[0,.1,-.22],[0,.3,-.06],[0,.52,.05],[0,.66,.08]];
  sweep(body,fur,spine,u=>.155-.05*u+.02*Math.sin(Math.PI*u),{cap:true});
  sweep(body,back,spine.map(([x,y,z])=>[x,y+.02,z-.05]),u=>.135-.045*u,{sx:.85,cap:true});
  sweep(body,pale,[[0,.18,.07],[0,.36,.11],[0,.56,.15]],u=>.09-.02*u,{sx:.9,cap:true});
  for(const s of [-1,1]){
   sweep(body,fur,[[s*.12,.44,.08],[s*.15,.33,.18],[s*.07,.31,.25]],u=>.045-.012*u,{cap:true});
   tube(body,blue,[[s*.1,.56,-.02],[s*.145,.42,-.04],[s*.16,.27,-.08],[s*.15,.12,-.17]],.012,18,5);
  }
  put(body,ell(.052),blue,[0,.34,.27]);                             // the river pearl it carries
  const head=part('head',body,[0,.7,.1],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.07*Math.sin(tm*1.1+ph),.4*Math.sin(tm*.6+ph),.18*Math.sin(tm*.8+ph),'YXZ'));});
  put(head,ell(.135,1.08,.86,1.1),fur,[0,.03,.02]);put(head,ell(.085,1.2,.72,.9),pale,[0,-.012,.115]);put(head,ell(.03,1.25,.8,.8),dark,[0,.022,.195]);
  for(const s of [-1,1]){
   put(head,ell(.026),dark,[s*.078,.07,.115]);put(head,ell(.009),blue,[s*.083,.08,.137]);put(head,ell(.035,1,1,.6),back,[s*.125,.1,-.03]);
   for(const a of [-.02,.012])tube(head,pale,[[s*.07,-.01,.17],[s*.14,a,.18],[s*.2,a*2-.01,.15]],.004,6,3);
  }
  const tail=part('tail',root,[0,.06,-.3],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(0,.4*Math.sin(tm*1.5+ph),0));});
  sweep(tail,fur,[[0,0,0],[0,.03,-.16],[0,.07,-.32],[0,.15,-.45]],u=>.1-.085*u,{sx:1.15,cap:true});
  return {height:.95,length:1.05,hover:false,scale:.98};
 },
 FATHOMPIKE({THREE,root,part,put,ell,tube,sweep,std,glow}){
  // Deepborn pike: a long armoured lake fish that carries its own lamp.
  const scale=std(0x2e5f58,{roughness:.35,metalness:.25}),belly=std(0xb7d0b4,{roughness:.5}),dark=std(0x173732,{roughness:.4}),bone=std(0xe8e6cc,{roughness:.6}),
   teal=glow(0x58f0c6),amber=glow(0xffd37a),fin=new THREE.MeshStandardMaterial({color:0x2f8f7e,emissive:0x1fae90,emissiveIntensity:.35,roughness:.5,side:THREE.DoubleSide,transparent:true,opacity:.86}),
   water=new THREE.MeshBasicMaterial({color:0x3fd8b8,transparent:true,opacity:.42,toneMapped:false,depthWrite:false});
  ripples(THREE,part,put,root,water,.5);
  const plate=(pts)=>{const s=new THREE.Shape();pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));return new THREE.ShapeGeometry(s).rotateY(-Math.PI/2);};
  const body=part('body',root,[0,.42,0],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(-.12+.05*Math.sin(tm*1.1+ph),.14*Math.sin(tm*1.4+ph),.05*Math.sin(tm+ph)));});
  const line=[[0,0,-.3],[0,.02,-.1],[0,.02,.12],[0,0,.3]];
  sweep(body,scale,line,u=>.105+.055*Math.sin(Math.PI*(.15+u*.75)),{sx:.8,cap:true});
  sweep(body,belly,line.map(([x,y,z])=>[x,y-.055,z]),u=>.07+.045*Math.sin(Math.PI*(.15+u*.75)),{sx:.8,cap:true});
  put(body,plate([[-.02,.1],[-.1,.3],[-.28,.24],[-.26,.08]]),fin);
  for(const s of [-1,1]){
   for(let i=0;i<5;i++)put(body,ell(.02,.5,1,1.5,8,6),i%2?teal:amber,[s*.122,.03+(i%2?.035:-.01),.22-i*.115]);
   put(body,plate([[.12,-.04],[.02,-.2],[-.1,-.17],[-.02,-.04]]),fin,[s*.08,-.03,.05],[0,0,s*.7]);
  }
  const head=part('head',body,[0,0,.3],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.05*Math.sin(tm*1.3+ph),.1*Math.sin(tm*1.4+ph+.6),0));});
  sweep(head,scale,[[0,.01,-.03],[0,.02,.12],[0,.015,.3]],u=>.142-.085*u,{sx:.85,cap:true});
  const jaw=part('jaw',head,[0,-.05,.04],(tm,m,ph)=>{m.makeRotationX(.13+.09*Math.sin(tm*1.6+ph));});
  sweep(jaw,belly,[[0,-.01,0],[0,-.01,.14],[0,.012,.3]],u=>.085-.045*u,{sx:.95,cap:true});
  for(const s of [-1,1]){
   put(head,ell(.036,.6,1,1),amber,[s*.098,.065,.08]);put(head,ell(.017,.6,1,1),dark,[s*.118,.066,.086]);
   for(let i=0;i<4;i++)put(jaw,new THREE.ConeGeometry(.009,.045,4),bone,[s*(.05-i*.005),.045,.13+i*.047]);
  }
  tube(head,dark,[[0,.13,.02],[0,.3,.1],[0,.36,.26],[0,.31,.36]],.011,16,5);
  put(head,ell(.05),amber,[0,.28,.37]);
  const tail=part('tail',body,[0,0,-.3],(tm,m,ph)=>{m.makeRotationY(.42*Math.sin(tm*2.2+ph));});
  sweep(tail,scale,[[0,0,.03],[0,0,-.12],[0,.01,-.24]],u=>.112-.075*u,{sx:.75,cap:true});
  put(tail,plate([[-.2,0],[-.42,.21],[-.36,.02],[-.42,-.17]]),fin);
  put(tail,plate([[-.02,.07],[-.1,.2],[-.2,.15],[-.2,.03]]),fin);
  return {height:.8,length:1.25,hover:false,scale:1.12};
 },
 AURORHIND({THREE,root,part,put,ell,tube,sweep,std,glow}){
  // Skyborn hind: a dark winter coat with the northern lights caught in its crown.
  const coat=std(0x33475f,{roughness:.85}),deep=std(0x22324a,{roughness:.85}),pale=std(0xd6e6ee,{roughness:.95}),hoof=std(0x10161f,{roughness:.4}),
   green=glow(0x7dffb0),violet=glow(0xb98cff),star=glow(0xf2fff6);
  const body=part('body',root,[0,.66,0],(tm,m,ph)=>{m.makeScale(1+.012*Math.sin(tm*1.4+ph),1+.02*Math.sin(tm*1.4+ph),1);});
  const spine=[[0,.02,-.3],[0,.03,-.14],[0,.0,.06],[0,.06,.24]];
  sweep(body,coat,spine,u=>.145+.03*Math.sin(Math.PI*u)+.02*u,{sx:.86,cap:true});
  sweep(body,deep,spine.map(([x,y,z])=>[x,y+.05,z]),u=>.12+.025*Math.sin(Math.PI*u),{sx:.78,cap:true});
  put(body,ell(.1,.85,1,.7),pale,[0,.05,-.39]);put(body,ell(.13,.9,1.25,.9),pale,[0,-.02,.3]);
  for(let i=0;i<16;i++){const s=i%2?1:-1,u=(i%8)/8;put(body,ell(.009+(i%3)*.004,1,1,1,6,5),star,[s*(.135+.012*Math.sin(i)),.1-.13*((i*37%10)/10),.22-u*.52]);}
  for(const s of [-1,1])tube(body,i2(s,green,violet),[[s*.1,.13,.2],[s*.135,.1,.05],[s*.14,.12,-.12],[s*.1,.13,-.3]],.011,18,5);
  for(const s of [-1,1]){
   sweep(root,coat,[[s*.085,.62,.22],[s*.085,.4,.235],[s*.085,.2,.22],[s*.085,.05,.235]],u=>.062-.036*Math.min(1,u*1.5),{cap:true});
   sweep(root,coat,[[s*.09,.66,-.25],[s*.095,.45,-.2],[s*.095,.24,-.31],[s*.095,.05,-.28]],u=>.085-.06*Math.min(1,u*1.4),{cap:true});
   for(const z of [.245,-.27])put(root,ell(.036,.9,.9,1.2,10,6),hoof,[s*.09,.03,z]);
   for(const z of [.225,-.295])put(root,ell(.032,1,.35,1,8,5),green,[s*.09,.12,z]);
  }
  const head=part('head',root,[0,.76,.3],(tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.05*Math.sin(tm*.7+ph),.28*Math.sin(tm*.4+ph),0,'YXZ'));});
  sweep(head,coat,[[0,-.12,-.06],[0,.06,.03],[0,.24,.08],[0,.33,.11]],u=>.12-.045*u,{sx:.8,cap:true});
  sweep(head,pale,[[0,-.12,.02],[0,.02,.1],[0,.16,.13]],u=>.085-.04*u,{sx:.8,cap:true});
  sweep(head,coat,[[0,.35,.1],[0,.33,.2],[0,.28,.31]],u=>.082-.04*u,{sx:.85,cap:true});
  put(head,ell(.032,1,.8,.8),hoof,[0,.285,.345]);put(head,ell(.022,.7,1.2,.5),green,[0,.4,.17],[-.5,0,0]);
  for(const s of [-1,1]){
   put(head,ell(.02),star,[s*.06,.36,.18]);
   put(head,ell(.05,.45,.55,1.25,10,8),deep,[s*.115,.38,.06],[0,s*.9,s*.35]);
   // Crown: three sweeping beams per side with tines, shifting from green to violet.
   const beam=[[s*.035,.41,.09],[s*.12,.56,.0],[s*.25,.68,-.03],[s*.29,.86,.06],[s*.22,1.0,.14]];
   tube(head,green,beam,.018,28,6);
   for(const [i,p] of [[1,[s*.1,.72,.12]],[2,[s*.21,.86,-.13]],[2,[s*.4,.78,.05]],[3,[s*.41,.98,.04]]]){
    const a=beam[i];tube(head,violet,[a,[(a[0]+p[0])/2+s*.015,(a[1]+p[1])/2-.015,(a[2]+p[2])/2],p],.012,10,5);put(head,ell(.02,1,1,1,8,6),star,p);}
   put(head,ell(.022,1,1,1,8,6),star,beam[4]);
  }
  return {height:1.5,length:1.1,hover:false,scale:.98};
 }
};
const i2=(s,a,b)=>s<0?a:b;
// Overlapping feathers along one wing segment, white above with a coloured trailing edge.
function feathered(THREE,put,parent,s,length,count,chords,top,edge,tip){
 for(let i=0;i<count;i++){
  const x=s*length*(i+.5)/count,c=chords[i],w=length/count*.78;
  put(parent,new THREE.SphereGeometry(1,10,7).scale(w,.018,c*.55),top,[x,.006,.03-c*.2],[0,s*i*.03,0]);
  put(parent,new THREE.SphereGeometry(1,8,6).scale(w*.8,.012,c*.4),edge,[x,-.006,-.03-c*.5],[0,s*i*.05,0]);
 }
 put(parent,new THREE.SphereGeometry(1,8,6).scale(length*.45,.012,.014),tip,[s*length*.5,.022,.09]);
}
// Bright rings on the water that breathe in place.
function ripples(THREE,part,put,root,mat,r){
 for(const [i,k] of [[0,1],[1,.62]]){
  const p=part('ripple'+i,root,[0,.012+i*.004,0],(tm,m,ph)=>{const u=1+.12*Math.sin(tm*1.8+ph+i*2);m.makeScale(u,1,u);});
  put(p,new THREE.RingGeometry(r*k*.86,r*k,40).rotateX(-Math.PI/2),mat);
 }
}
