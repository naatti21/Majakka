const cdn=location.hostname.endsWith(".github.io")||new URLSearchParams(location.search).get("deps")==="cdn";
const THREE=await import(cdn?'https://unpkg.com/three@0.178.0/build/three.module.js':'./node_modules/three/build/three.module.js');
import {buildBeacon} from '../experiments/node-family-v01/beacon-model.js?v=001';
import {worldLayer} from './game/world3d.mjs';

// 3D lighthouses, light links, fields and Kaiku creatures on the MapLibre map.
export const beaconLayer=glMap=>worldLayer(THREE,glMap,buildBeacon);
