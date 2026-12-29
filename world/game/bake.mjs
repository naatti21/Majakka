// Draw-call diet. Models are authored from many small meshes with plain colours; here their
// colours move into the vertices, so a whole lighthouse or creature part becomes one draw.
// Textured or see-through materials keep their own draw.
const plain=m=>!m.map&&!m.transparent&&(m.isMeshStandardMaterial||m.isMeshBasicMaterial);
const shared=new Map();
// Shared by the map's baked models: the eye position (scene units) for the rim light, its
// strength and colour. world3d.mjs updates uCam each frame. Other views (battle, stage) use
// the plain material: their cameras have a view matrix, so these world-space terms don't fit.
export const lookUniforms={uCam:{value:null},uRim:{value:.85},uRimColor:{value:null}};
// Map look for a compiled shader: world position for the rim light (the map camera has no
// view matrix, so normals are world-space), soft occlusion on faces turned to the ground and a
// fresnel rim tinted by `tint`. Returns the fragment code to run after the emissive map.
function lookShader(THREE,s,tint,mask){
 lookUniforms.uCam.value??=new THREE.Vector3(0,1e6,0);lookUniforms.uRimColor.value??=new THREE.Color(0xbfe9ff);
 Object.assign(s.uniforms,lookUniforms);
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWorld;')
  .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvWorld=(modelMatrix*wp).xyz;}');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWorld;uniform vec3 uCam;uniform float uRim;uniform vec3 uRimColor;');
 return '{vec3 n=normalize(normal);diffuseColor.rgb*=.58+.42*clamp(n.y*.6+.6,0.,1.);float fr=pow(1.-clamp(abs(dot(n,normalize(uCam-vWorld))),0.,1.),2.6);totalEmissiveRadiance+=uRim*fr*mix(uRimColor,'+tint+'*1.4,.45)*'+mask+';}\n';
}
// The same map look for a loaded model's own material (sculpted GLB Kaiku), plus a little
// self-light so darker sculpted fur still reads on the night map.
export function mapLook(THREE,material){
 if(!material.isMeshStandardMaterial||material.userData.mapLook)return material;
 material.userData.mapLook=true;const tint=material.vertexColors?'vColor.rgb':'diffuseColor.rgb';
 material.onBeforeCompile=s=>{const extra=lookShader(THREE,s,tint,'1.')+'totalEmissiveRadiance+=diffuseColor.rgb*.15;\n';s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+extra);};
 material.customProgramCacheKey=()=>'majakka-map-look-'+tint;material.needsUpdate=true;return material;
}
// One lit material per look for every baked model. `glow` 1 means the colour shines by itself.
export function bakedMaterial(THREE,look=false){
 if(shared.has(look))return shared.get(look);
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.08});
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float glow;varying float vGlow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGlow;');
  const extra=look?lookShader(THREE,s,'vColor.rgb','(1.-min(1.,vGlow))'):'';
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+extra+'totalEmissiveRadiance+=vColor.rgb*vGlow;diffuseColor.rgb*=1.-min(1.,vGlow);');
 };
 m.customProgramCacheKey=()=>look?'majakka-baked-look':'majakka-baked';
 shared.set(look,m);return m;
}
// list: [{geometry,material,matrix?}] -> [{geometry,material}]
// look: true for the map's models (rim light and ground occlusion).
export function bake(THREE,list,look=false){
 const out=[],simple=[],own=new Map();
 for(const m of list){if(plain(m.material))simple.push(m);else{if(!own.has(m.material))own.set(m.material,[]);own.get(m.material).push(m);}}
 for(const [material,l] of own)out.push({material,geometry:merge(THREE,l,false)});
 if(simple.length)out.push({material:bakedMaterial(THREE,look),geometry:merge(THREE,simple,true)});
 return out;
}
function merge(THREE,list,colours){
 const geos=list.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();if(m.matrix)g.applyMatrix4(m.matrix);return g;});
 const total=geos.reduce((s,g)=>s+g.attributes.position.count,0),out=new THREE.BufferGeometry();
 for(const n of colours?['position','normal']:['position','normal','uv'].filter(n=>geos.every(g=>g.attributes[n]))){
  const size=geos[0].attributes[n].itemSize,a=new Float32Array(total*size);let o=0;for(const g of geos){a.set(g.attributes[n].array,o);o+=g.attributes[n].array.length;}
  out.setAttribute(n,new THREE.BufferAttribute(a,size));
 }
 if(colours){
  const col=new Float32Array(total*3),glow=new Float32Array(total),c=new THREE.Color();let o=0;
  geos.forEach((g,i)=>{const m=list[i].material,lit=m.isMeshBasicMaterial,own=!lit&&m.emissiveIntensity>0&&m.emissive?.getHex()?m.emissiveIntensity:0,n=g.attributes.position.count;c.copy(own?m.color.clone().lerp(m.emissive,Math.min(.6,own)):m.color);
   for(let j=0;j<n;j++){col[o*3]=c.r;col[o*3+1]=c.g;col[o*3+2]=c.b;glow[o++]=lit?1:own*.5;}});
  out.setAttribute('color',new THREE.BufferAttribute(col,3));out.setAttribute('glow',new THREE.BufferAttribute(glow,1));
 }
 for(const g of geos)g.dispose();out.computeBoundingSphere();return out;
}
// The same models with coarser curves, for figures a few dozen pixels tall on the map.
export function lean(THREE,k=.42){
 const n=(v,d,min)=>Math.max(min,Math.round((v??d)*k));
 return {...THREE,
  SphereGeometry:class extends THREE.SphereGeometry{constructor(r,w,h,...a){super(r,n(w,32,6),n(h,16,5),...a);}},
  CylinderGeometry:class extends THREE.CylinderGeometry{constructor(a,b,h,s,...x){super(a,b,h,n(s,32,5),...x);}},
  ConeGeometry:class extends THREE.ConeGeometry{constructor(r,h,s,...x){super(r,h,n(s,32,4),...x);}},
  TorusGeometry:class extends THREE.TorusGeometry{constructor(r,t,a,b,...x){super(r,t,n(a,12,4),n(b,48,8),...x);}}};
}
