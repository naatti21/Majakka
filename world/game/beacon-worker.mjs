// Runs the beacon engine off the main thread, so the map never stutters while a tile is read.
import {readTile} from './mvt.mjs';
import {generateBeacons,LAYERS} from './beacon-engine.mjs';
onmessage=({data:{id,x,y,week,buffer}})=>{
 try{postMessage({id,beacons:generateBeacons(x,y,readTile(new Uint8Array(buffer),LAYERS),week)});}
 catch(e){postMessage({id,error:String(e?.message??e)});}
};
