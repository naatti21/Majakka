// One shared Three.js instance for the map layer and the Kaiku stage.
const cdn=location.hostname.endsWith(".github.io")||new URLSearchParams(location.search).get("deps")==="cdn";
export const THREE=await import(cdn?'https://unpkg.com/three@0.178.0/build/three.module.js':'./node_modules/three/build/three.module.js');
