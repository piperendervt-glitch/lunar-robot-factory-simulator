import assert from 'node:assert/strict'
import {N,drawnHeight} from '../src/ground-grid.mjs'
import {stoneSurvey} from '../src/future-stone-worker.mjs'
import {selectStones,stoneMesh,TILE} from '../src/stones.mjs'
import {plan,cleared,rideAt} from '../src/future-plan.mjs'
import {terrainState,SCALE,STRIDE} from '../src/terrain.mjs'
import {distanceFromTrail,gradedApron,screenedAlbedo} from '../src/future-relief.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {walkingPath} from '../src/future-footpath.mjs'
import {pressedByBoot} from '../src/future-dressing.mjs'
import {wheelLips} from '../src/future-tracks.mjs'

let reply
const run=stoneSurvey((data,buffers)=>{reply=structuredClone(data,{transfer:buffers})})
const w={terrain:terrainState(),cleared,trail:distanceFromTrail,treads:{wheelLips},
 underBoot:pressedByBoot(plan,walkingPath()),
 clodAlbedo:(x,y)=>Math.abs(x-gradedApron.x)<gradedApron.halfWidth&&
   Math.abs(y-gradedApron.y)<gradedApron.halfLength?screenedAlbedo:.12}
const sun=lunarSky(plan.utc),z=new Float32Array(N*N)
const ox0=rideAt(226)
for(let k=0;k<z.length;k++)z[k]=ox0.z+.02*Math.sin(k*.27)
const ox=Math.round(ox0.x),oy=Math.round(ox0.y)
const height=(x,y)=>drawnHeight({getZ:k=>z[k]},x-ox,y-oy,true)
const tile={i:Math.floor(ox/TILE),j:Math.floor(oy/TILE)}
const work=[{...tile,lips:wheelLips(tile.i,tile.j,TILE)}]
let writes={},count
for(let wave=1;wave<=3;wave++){
 const view={lens:0,projection:935,axis:{x:1,y:0,z:0},eye:{x:ox,y:oy,z:ox0.z+2},cone:.75}
 if(wave===3)w.terrain.pressure=writes={}
 Object.assign(w.terrain.pressure,writes)
 const {list}=selectStones(tile,w,3,height,view)
 const expected=stoneMesh(list,height,sun)
 const reset=wave!==2
 run({data:{wave,ox,oy,z,sun,work,writes,reset,density:3,view}})
 assert.equal(reply.wave,wave)
 for(const key of ['position','normal','color','bed','parts'])assert.deepEqual(reply[key],expected[key],key)
 if(wave===1){
  count=reply.parts.length
  assert.ok(count>5)
  const {x,y}=reply.parts[0]
  writes={[Math.round(x*SCALE)+STRIDE*Math.round(y*SCALE)]:100000}
 }else if(wave===2)assert.ok(reply.parts.length<count)
 else assert.equal(reply.parts.length,count)
}
console.log('PASS gravel survey arrays, wheel pressure delta and reset')
