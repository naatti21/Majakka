// The Keeper: a hooded figure with a lantern on a staff, built from code. One unit tall,
// +z forward. The cloak takes the colour of the worn cloak's rarity.
export function buildKeeper(THREE,{cloak='#8a5a3a',lamp='#ffd98a'}={}){
 const group=new THREE.Group(),std=(c,r=.85)=>new THREE.MeshStandardMaterial({color:c,roughness:r}),lit=c=>new THREE.MeshBasicMaterial({color:c});
 const cloth=std(cloak),deep=std(new THREE.Color(cloak).multiplyScalar(.5)),skin=std('#d9a98a'),wood=std('#5b4028'),brass=std('#c79a4a',.4),dark=std('#1a1626');
 const put=(g,m,p,r=[0,0,0],parent=group)=>{const x=new THREE.Mesh(g,m);x.position.set(...p);x.rotation.set(...r);parent.add(x);return x;};
 const lathe=(pts,m,p=[0,0,0])=>put(new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),18),m,p);
 lathe([[.27,0],[.25,.05],[.2,.28],[.15,.5],[.13,.62],[.05,.7]],cloth);
 lathe([[.285,0],[.275,.035],[.262,.05]],brass);
 put(new THREE.SphereGeometry(.128,18,14),cloth,[0,.77,-.012]).scale.set(1,1.08,1.05);
 put(new THREE.ConeGeometry(.09,.17,14),cloth,[0,.86,-.085],[-.95,0,0]);
 put(new THREE.SphereGeometry(.1,16,12),dark,[0,.765,.036]);
 put(new THREE.SphereGeometry(.088,14,10),skin,[0,.755,.062]);
 for(const s of [-1,1])put(new THREE.SphereGeometry(.012,8,6),dark,[s*.034,.77,.144]);
 lathe([[.15,.6],[.17,.57],[.155,.53],[.13,.56]],deep);
 // staff arm and lantern
 put(new THREE.CylinderGeometry(.045,.06,.26,10),cloth,[.17,.5,.07],[.5,0,.75]);
 put(new THREE.SphereGeometry(.04,10,8),skin,[.255,.44,.13]);
 put(new THREE.CylinderGeometry(.014,.017,1.02,8),wood,[.27,.5,.14]);
 put(new THREE.TorusGeometry(.055,.01,6,14,Math.PI*1.2),brass,[.27,1.0,.19],[0,Math.PI/2,0]);
 put(new THREE.CylinderGeometry(.045,.05,.02,8),brass,[.27,.96,.245]);put(new THREE.CylinderGeometry(.055,.05,.02,8),brass,[.27,.84,.245]);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;put(new THREE.CylinderGeometry(.005,.005,.12,5),brass,[.27+Math.cos(a)*.046,.9,.245+Math.sin(a)*.046]);}
 put(new THREE.SphereGeometry(.036,12,10),lit(lamp),[.27,.9,.245]);
 return group;
}
// Flat list for bake.mjs.
export function partsOf(group){group.updateMatrixWorld(true);const out=[];group.traverse(o=>{if(o.isMesh)out.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld});});return out;}
