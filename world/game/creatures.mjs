// Majakka Kaiku creature models: original procedural 3D designs, built from code so
// they need no downloaded assets. One rig per species is built once and drawn with
// instancing, so forty signals on the map cost the same draw calls as one.
// Scene units: 1 = creature height, +z = forward, +y = up.
// Every animation rotates or scales a part in place: a creature never moves its anchor.

import {WILD} from './creatures-wild.mjs';
export const CREATURE_IDS=['FLINTAIL','MOSSWAKE','VEILMOTH',...Object.keys(WILD)];

export function buildCreature(THREE,id){
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.82,metalness:0,...o});
 const glow=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
 const root=new THREE.Group();
 const part=(name,parent,pos=[0,0,0],anim=null)=>{const g=new THREE.Group();g.position.set(...pos);g.userData.part=name;g.userData.anim=anim;parent.add(g);return g;};
 const put=(parent,geo,mat,pos=[0,0,0],rot=[0,0,0],scale=null)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);m.rotation.set(...rot);if(scale)m.scale.set(...scale);parent.add(m);return m;};
 const ell=(r,sx=1,sy=1,sz=1,w=22,h=16)=>new THREE.SphereGeometry(r,w,h).scale(sx,sy,sz);
 // Tapered limb from a to b (radii ra at a, rb at b) with rounded ends.
 function limb(parent,mat,a,b,ra,rb,seg=12){
  const A=V(...a),B=V(...b),d=B.clone().sub(A),len=d.length();
  const g=new THREE.CylinderGeometry(rb,ra,len,seg,1);
  const m=put(parent,g,mat);m.position.copy(A).add(B).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
  put(parent,ell(ra,1,1,1,seg,10),mat,a);put(parent,ell(rb,1,1,1,seg,10),mat,b);
  return m;
 }
 function tube(parent,mat,points,r,seg=24,radial=6){
  const c=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));
  return put(parent,new THREE.TubeGeometry(c,seg,r,radial,false),mat);
 }
 const t=s=>s; // readability marker for animation lambdas
 // Organic swept shape: a smooth tube along points whose radius follows r(u), u in 0..1.
 function sweep(parent,mat,points,r,{sx=1,cap=false,seg=24,radial=14}={}){
  const c=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));
  const g=new THREE.TubeGeometry(c,seg,1,radial,false),pos=g.attributes.position,center=new THREE.Vector3(),p=new THREE.Vector3();
  for(let i=0;i<=seg;i++){c.getPointAt(i/seg,center);const k=r(i/seg);
   for(let j=0;j<=radial;j++){const n=i*(radial+1)+j;p.fromBufferAttribute(pos,n).sub(center).multiplyScalar(k);p.x*=sx;pos.setXYZ(n,center.x+p.x,center.y+p.y,center.z+p.z);}}
  g.computeVertexNormals();put(parent,g,mat);
  if(cap)for(const u of [0,1]){const q=c.getPointAt(u);put(parent,ell(r(u),sx,1,1,radial,10),mat,[q.x,q.y,q.z]);}
 }
 let info;

 if(id==='FLINTAIL'){
  // Trailborn lynx-fox: silver-blue fur, pale ruff, tall tufted ears, bushy glowing tail.
  const fur=std(0x8fa9ba),back=std(0x6f8899),pale=std(0xe6eef2,{roughness:.92}),dark=std(0x222c34,{roughness:.7}),
   nose=std(0x1a2026,{roughness:.4}),cyan=glow(0x7fe3ef),amber=glow(0xffc25a),paw=std(0xc5d2da);
  const body=part('body',root,[0,.6,0],t((tm,m,ph)=>{const b=1+.03*Math.sin(tm*2.1+ph);m.makeScale(1+.012*Math.sin(tm*2.1+ph),b,1);}));
  // Deep chest, tucked waist and strong haunches as one swept shape.
  const spine=[[0,.02,-.34],[0,.0,-.2],[0,-.03,0],[0,.0,.18],[0,.04,.3]];
  sweep(body,fur,spine,u=>.14+.05*Math.sin(Math.PI*Math.min(1,u*1.1))+.05*Math.max(0,u-.55)*2,{sx:.9,cap:true});
  sweep(body,back,spine.map(([x,y,z])=>[x,y+.06,z]),u=>.1+.03*Math.sin(Math.PI*u),{sx:.78,cap:true});
  put(body,ell(.17,.95,1,.9),pale,[0,-.04,.3]);                     // chest ruff
  put(body,ell(.13,.85,.6,1.6),pale,[0,-.1,.02]);                   // belly
  put(body,ell(.15,.9,1,1.05),fur,[0,.01,-.27]);                    // haunch mass
  // Flowing trail veins on both flanks and along the spine.
  for(const side of [-1,1]){
   tube(body,cyan,[[side*.15,.1,.28],[side*.17,.04,.16],[side*.165,.07,.04],[side*.17,0,-.08],[side*.15,.06,-.22]],.012,20,5);
   tube(body,cyan,[[side*.16,.06,.12],[side*.155,-.04,.08],[side*.13,-.09,.02]],.009,8,5);
   tube(body,cyan,[[side*.17,.04,-.1],[side*.16,-.05,-.16],[side*.14,-.08,-.24]],.009,8,5);
  }
  tube(body,cyan,[[0,.19,.22],[0,.2,.05],[0,.18,-.15],[0,.15,-.3]],.012,16,5);
  // Legs stay on the root so breathing never stretches them; joints bend like a real cat.
  for(const side of [-1,1]){
   const fx=side*.1,hx=side*.11;
   sweep(root,fur,[[fx,.58,.24],[fx,.38,.27],[fx*1.05,.2,.25],[fx*1.05,.05,.28]],u=>.065-.03*u,{cap:true});
   put(root,ell(.05,1,.55,1.35),paw,[fx*1.05,.03,.31]);
   sweep(root,fur,[[hx,.6,-.25],[hx*1.1,.42,-.18],[hx*1.1,.24,-.33],[hx*1.05,.05,-.3]],u=>.085-.05*u,{cap:true});
   put(root,ell(.05,1,.55,1.35),paw,[hx*1.05,.03,-.27]);
   tube(root,cyan,[[fx*1.6,.42,.27],[fx*1.55,.3,.27],[fx*1.5,.18,.26]],.008,8,4);
  }
  const head=part('head',root,[0,.78,.34],t((tm,m,ph)=>{const yaw=.4*Math.sin(tm*.37+ph)+.12*Math.sin(tm*1.3+ph*2),pitch=-.05+.06*Math.sin(tm*.6+ph);m.makeRotationFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));}));
  sweep(head,fur,[[0,-.14,-.08],[0,-.02,0],[0,.08,.08]],u=>.13-.02*u,{sx:.85});  // neck
  put(head,ell(.16,1,.88,1),fur,[0,.12,.11]);                      // skull
  put(head,ell(.12,1,.5,.9),back,[0,.19,.06]);                      // darker crown
  put(head,ell(.085,1,.72,1.15),pale,[0,.05,.23]);                  // muzzle
  put(head,ell(.03,1.2,.8,1),nose,[0,.085,.33]);
  for(const side of [-1,1]){
   // Pale lynx ruff flares down and out from the cheeks.
   for(const [y,a,l] of [[.06,-2.3,.17],[-.02,-2.7,.15]])put(head,new THREE.ConeGeometry(.06,l,8),pale,[side*.14,y,.12],[.25,0,side*a]);
   put(head,ell(.1,.75,1,1),pale,[side*.085,.04,.13]);
   put(head,ell(.032,1.25,.78,.6),amber,[side*.07,.15,.225],[0,side*.42,0]);
   put(head,ell(.011,1,1.5,.5),dark,[side*.072,.15,.243],[0,side*.42,0]);
   put(head,ell(.036,1.4,.35,.6),dark,[side*.07,.18,.225],[0,side*.42,-side*.25]);  // brow
   tube(head,cyan,[[side*.04,.22,.2],[side*.09,.25,.1],[side*.1,.25,0]],.008,8,4);
   const ear=part(side<0?'earL':'earR',head,[side*.09,.24,.06],t((tm,m,ph)=>{const f=Math.pow(Math.max(0,Math.sin(tm*.9+ph*3+(side>0?1.7:0))),24);m.makeRotationZ(side*-.35*f);}));
   put(ear,new THREE.ConeGeometry(.06,.22,4).translate(0,.11,0),back,[0,0,0],[0,Math.PI/4,side*-.16]);
   put(ear,new THREE.ConeGeometry(.036,.14,4).translate(0,.07,0),pale,[side*-.004,.012,.016],[0,Math.PI/4,side*-.16]);
   put(ear,new THREE.ConeGeometry(.013,.13,5).translate(0,.065,0),dark,[side*.034,.205,0],[0,0,side*-.22]);
  }
  const tail=part('tail',root,[0,.64,-.36],t((tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.08*Math.sin(tm*1.1+ph),.45*Math.sin(tm*1.4+ph),0));}));
  const tp=[[0,0,0],[0,.04,-.16],[0,.16,-.3],[0,.34,-.36],[0,.5,-.32]];
  sweep(tail,fur,tp,u=>.05+.09*Math.sin(Math.PI*Math.min(1,u*1.15)),{cap:true});
  sweep(tail,pale,tp.slice(2).map(([x,y,z])=>[x,y+.012,z-.012]),u=>u<.35?.03+.2*u:.1*Math.pow(1-(u-.35)/.65,.55)+.012,{cap:true});
  tube(tail,cyan,tp.slice(0,4).map(([x,y,z],i)=>[x,y+.07+i*.015,z+.05]),.013,16,5);
  put(tail,ell(.028),cyan,[0,.53,-.31]);
  info={height:.98,length:1.1,hover:false,scale:1};
 }else if(id==='MOSSWAKE'){
  // Rootborn shell-ox: a slow stone back carrying a living meadow and a sapling.
  const hide=std(0x5b4b3d,{roughness:.95}),stone=std(0x6a7466,{roughness:.9}),moss=std(0x5f9242,{roughness:1}),
   leaf=std(0x8fd46a,{roughness:.85}),bark=std(0x4a3a2c,{roughness:1}),lime=glow(0xb8ff8a),cap=std(0xd9a066,{roughness:.8}),horn=std(0xcab89b,{roughness:.7});
  const body=part('body',root,[0,.42,0],t((tm,m,ph)=>{const b=1+.018*Math.sin(tm*1.2+ph);m.makeScale(1+.01*Math.sin(tm*1.2+ph),b,1);}));
  put(body,ell(.36,1.05,.72,1.2),hide,[0,-.04,0]);
  put(body,ell(.4,1.08,.62,1.18,26,14),stone,[0,.08,-.02]);       // shell dome
  put(body,ell(.37,1.05,.5,1.12,26,14),moss,[0,.17,-.02]);        // moss mat
  const rnd=(i,s)=>((Math.sin(i*127.1+s*311.7)*43758.5453)%1+1)%1;
  for(let i=0;i<14;i++){const a=rnd(i,1)*Math.PI*2,r=.1+rnd(i,2)*.24;
   put(body,ell(.05+rnd(i,3)*.05,1,.6,1,10,8),i%3?moss:leaf,[Math.cos(a)*r*1.05,.3-r*.35,Math.sin(a)*r*1.15-.02]);}
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2+.3;put(body,ell(.025,1,1,1,10,8),lime,[Math.cos(a)*.33,.02,Math.sin(a)*.4-.02]);}
  for(const [x,z] of [[.18,.18],[.22,.12],[-.2,-.22]]){                 // little mushrooms
   put(body,new THREE.CylinderGeometry(.012,.016,.06,8),horn,[x,.29,z]);put(body,ell(.035,1,.55,1,10,8),cap,[x,.32,z]);}
  const sapling=part('sapling',body,[-.04,.3,-.08],t((tm,m,ph)=>{m.makeRotationFromEuler(new THREE.Euler(.06*Math.sin(tm*.9+ph),0,.08*Math.sin(tm*.7+ph)));}));
  limb(sapling,bark,[0,0,0],[.02,.22,0],.03,.018,8);
  limb(sapling,bark,[.02,.15,0],[.1,.24,.02],.014,.01,6);
  for(const [p,r] of [[[.02,.3,0],.1],[[.1,.27,.03],.07],[[-.05,.25,.02],.07],[[.03,.25,-.07],.065]])put(sapling,ell(r,1,.85,1,14,10),leaf,p);
  for(const [x,z] of [[.2,.22],[-.2,.22],[.22,-.24],[-.22,-.24]]){
   limb(root,hide,[x,.36,z],[x*1.08,.08,z*1.02],.085,.075,12);
   put(root,ell(.09,1.05,.45,1.1,14,8),bark,[x*1.08,.04,z*1.02+.01]);
  }
  const head=part('head',root,[0,.42,.38],t((tm,m,ph)=>{const nod=Math.pow(Math.max(0,Math.sin(tm*.45+ph)),6);m.makeRotationFromEuler(new THREE.Euler(.28*nod-.05,.22*Math.sin(tm*.3+ph),0,'YXZ'));}));
  put(head,ell(.15,1.05,.9,1.2),hide,[0,0,.08]);
  put(head,ell(.1,1.25,.75,1),hide,[0,-.05,.22]);                  // broad snout
  put(head,ell(.07,1.3,.45,.6),std(0x3a2f27,{roughness:.6}),[0,-.05,.31]);
  for(const side of [-1,1]){
   put(head,ell(.025,1,1,.7),lime,[side*.1,.05,.19]);
   tube(head,horn,[[side*.08,.1,.08],[side*.16,.2,.05],[side*.2,.28,-.04],[side*.26,.31,-.06]],.02,12,6);
   tube(head,horn,[[side*.18,.24,0],[side*.13,.31,.02]],.012,6,5);
   put(head,ell(.04,1,.5,1,10,8),leaf,[side*.26,.32,-.06]);
   put(head,ell(.05,.5,.9,.9,10,8),hide,[side*.14,.08,0],[0,0,side*.6]);
  }
  info={height:.82,length:1.15,hover:false,scale:1.08};
 }else if(WILD[id])info=WILD[id]({THREE,root,part,put,ell,limb,tube,sweep,std,glow});
 else{
  // Duskborn veil moth: velvet body, feathered antennae and four luminous patterned wings.
  const velvet=std(0x4c3f66,{roughness:1}),fuzz=std(0xb9a6d8,{roughness:1}),eye=glow(0xe6d2ff),antenna=std(0xd8c7f2,{roughness:.8});
  const wingTex=wingTexture(THREE);
  const wing=new THREE.MeshStandardMaterial({map:wingTex,emissiveMap:wingTex,emissive:0xffffff,emissiveIntensity:.55,roughness:.7,side:THREE.DoubleSide,transparent:true,alphaTest:.04});
  const hover=part('hover',root,[0,.62,0],t((tm,m,ph)=>{m.makeTranslation(0,.05*Math.sin(tm*1.6+ph),0);}));
  const body=part('body',hover,[0,0,0],t((tm,m,ph)=>{m.makeRotationX(-.12+.05*Math.sin(tm*1.6+ph+1));}));
  put(body,ell(.1,1,1,1.1),fuzz,[0,0,.05]);                          // thorax ruff
  for(let i=0;i<5;i++)put(body,ell(.085-i*.012,1,.95,1.1,14,10),i%2?velvet:fuzz,[0,-.02-i*.012,-.08-i*.075]);
  put(body,ell(.07,1,.95,1),velvet,[0,.02,.15]);
  for(const side of [-1,1]){
   put(body,ell(.04,1,1,1),eye,[side*.05,.04,.19]);
   const ant=[[side*.025,.08,.19],[side*.07,.2,.23],[side*.14,.3,.22],[side*.2,.35,.16]];
   tube(body,antenna,ant,.008,10,4);
   const c=new THREE.CatmullRomCurve3(ant.map(p=>V(...p)));
   for(let i=2;i<9;i++){const p=c.getPoint(i/9),tg=c.getTangent(i/9);const sideDir=V(0,0,1).cross(tg).normalize().multiplyScalar(.035*(1-i/12));
    for(const s of [-1,1])tube(body,antenna,[[p.x,p.y,p.z],[p.x+sideDir.x*s,p.y+sideDir.y*s+.01,p.z+.03]],.004,2,3);}
   for(const [z0,len,front] of [[.06,.52,true],[-.06,.38,false]]){
    const flap=front?0:.35;
    const w=part((side<0?'wingL':'wingR')+(front?'F':'H'),body,[side*.06,.03,z0],t((tm,m,ph)=>{const a=.15+.55*(.5+.5*Math.sin(tm*4.2+ph-flap));m.makeRotationZ(side*a);}));
    const g=wingGeometry(THREE,len,front);if(side<0)g.scale(-1,1,1);
    put(w,g,wing);
   }
  }
  info={height:1,length:.8,hover:true,scale:1.2};
 }

 // Bake the authoring hierarchy into instancing-ready parts: one merged geometry per
 // part and material, a rest matrix relative to the parent part and an animation.
 root.updateMatrixWorld(true);
 const parts=[];
 (function walk(node,parentIndex,parentInverse){
  const index=parts.length;
  const rest=new THREE.Matrix4().multiplyMatrices(parentInverse,node.matrixWorld);
  const inverse=node.matrixWorld.clone().invert();
  const byMaterial=new Map();
  const meshes=[];
  (function collect(o){for(const c of o.children){if(c.userData.part)continue;if(c.isMesh)meshes.push(c);collect(c);}})(node);
  for(const m of meshes){
   const local=new THREE.Matrix4().multiplyMatrices(inverse,m.matrixWorld);
   const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(local);
   if(!byMaterial.has(m.material))byMaterial.set(m.material,[]);byMaterial.get(m.material).push(g);
  }
  parts.push({name:node.userData.part??'root',parent:parentIndex,rest,anim:node.userData.anim,
   meshes:[...byMaterial].map(([material,list])=>({material,geometry:mergeGeometries(THREE,list)}))});
  for(const c of node.children)(function find(o){if(o.userData.part)walk(o,index,inverse);else for(const x of o.children)find(x);})(c);
 })(root,-1,new THREE.Matrix4());
 root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
 return {id,parts,...info};
}

function mergeGeometries(THREE,list){
 const keep=['position','normal','uv'].filter(n=>list.every(g=>g.attributes[n]));
 const out=new THREE.BufferGeometry();
 for(const n of keep){
  const size=list[0].attributes[n].itemSize,total=list.reduce((s,g)=>s+g.attributes[n].count,0),arr=new Float32Array(total*size);
  let o=0;for(const g of list){arr.set(g.attributes[n].array,o);o+=g.attributes[n].array.length;}
  out.setAttribute(n,new THREE.BufferAttribute(arr,size));
 }
 for(const g of list)g.dispose();
 out.computeBoundingSphere();
 return out;
}

function wingGeometry(THREE,len,front){
 const s=new THREE.Shape();
 if(front){s.moveTo(0,0);s.bezierCurveTo(len*.35,.12,len*.85,.2,len,.12);s.bezierCurveTo(len*1.02,0,len*.8,-.2,len*.45,-.2);s.bezierCurveTo(len*.2,-.18,.05,-.08,0,0);}
 else{s.moveTo(0,0);s.bezierCurveTo(len*.4,-.02,len*.95,-.08,len*.9,-.22);s.bezierCurveTo(len*.75,-.36,len*.3,-.3,len*.12,-.2);s.lineTo(len*.08,-.36);s.lineTo(0,-.12);s.lineTo(0,0);}
 const g=new THREE.ShapeGeometry(s,24);
 // Lie flat (x out from the body, z along the body) and map UVs to the shape bounds.
 g.rotateX(Math.PI/2);g.computeBoundingBox();
 const b=g.boundingBox,pos=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)-b.min.x)/(b.max.x-b.min.x||1)*.5+(front?0:.5),(pos.getZ(i)-b.min.z)/(b.max.z-b.min.z||1));
 g.computeVertexNormals();
 return g;
}

function wingTexture(THREE){
 const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
 for(const [ox,spots] of [[0,[[.62,.5,.17],[.25,.62,.08]]],[128,[[.55,.45,.15]]]]){
  const g=x.createLinearGradient(ox,0,ox+128,0);g.addColorStop(0,'#2a2140');g.addColorStop(.45,'#5d4790');g.addColorStop(.85,'#9a7fd8');g.addColorStop(1,'#d9c9ff');
  x.fillStyle=g;x.fillRect(ox,0,128,128);
  x.strokeStyle='#e9ddff55';x.lineWidth=1.4;
  for(let i=0;i<6;i++){x.beginPath();x.moveTo(ox+4,64);x.quadraticCurveTo(ox+60,20+i*18,ox+126,8+i*22);x.stroke();}
  for(const [sx,sy,r] of spots){const cx=ox+sx*128,cy=sy*128,R=r*128;
   for(const [k,col] of [[1,'#1b1430'],[.72,'#7fe3ef'],[.45,'#f5ecff'],[.22,'#1b1430']]){x.fillStyle=col;x.beginPath();x.arc(cx,cy,R*k,0,Math.PI*2);x.fill();}}
  x.fillStyle='#ffffffaa';for(let i=0;i<5;i++){x.beginPath();x.arc(ox+120,10+i*26,3,0,Math.PI*2);x.fill();}
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
