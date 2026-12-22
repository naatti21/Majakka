import {THREE} from './three.mjs';
import {buildBeacon} from '../experiments/node-family-v01/beacon-model.js?v=001';
import {worldLayer} from './game/world3d.mjs';

// 3D lighthouses, light links, fields, Gloom rifts and Kaiku creatures on the MapLibre map.
export const beaconLayer=glMap=>worldLayer(THREE,glMap,buildBeacon);
