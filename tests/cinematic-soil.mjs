// Desktop excursion. No browser, XR, external files or worker threads.
import assert from 'node:assert/strict'
import {cinematicSurvey,cinematicHeight} from '../src/cinematic-soil.mjs'
import {terrainMesh,drawnHeight,N} from '../src/ground-grid.mjs'
import {terrainSurvey} from '../src/winter-relief.mjs'
import {futureGround,plan,cleared} from '../src/future-plan.mjs'
import {terrainState} from '../src/terrain.mjs'
import {surveyWorker} from '../src/future-survey-worker.mjs'
import {selectStones,stoneMesh} from '../src/stones.mjs'
import {stoneSurvey} from '../src/future-stone-worker.mjs'
import {distanceFromTrail} from '../src/future-relief.mjs'
import {pressedByBoot} from '../src/future-dressing.mjs'
import {walkingPath} from '../src/future-footpath.mjs'

const height=(x,y)=>cinematicHeight(x,y,futureGround(x,y))
// Metres, from the reference film. The first post must stay on its pad.
// At the hangar wall d=1 gives -200.52 + .086 + .0013 m.
for(const [x,y,z] of [[318.9,-2044,-192.5],[314,-2053,-192.48477],
 [304,-2060,-192.50058],[329,-2048,-195.31293],[391,-1968.9,-200.4327]]){
 assert.ok(Math.abs(height(x,y)-z)<.00004)
}
const entrance=plan.airlock
assert.equal(height(entrance.x,entrance.y),futureGround(entrance.x,entrance.y))

const {mesh,xy}=terrainMesh(true)
const survey=terrainSurvey(mesh,xy,futureGround)
let packet
const channel={postMessage(data,transfer){packet=structuredClone(data,{transfer})}}
surveyWorker(channel)
// A ten-metre handoff must leave the shared fine posts unchanged. Compare
// both to the ground used by walking and to the worker transfer.
for(const ox of [320,310]){
 const oy=-2050,grid=survey(ox,oy,null,true,true)
 cinematicSurvey(grid)
 channel.onmessage({data:{x:ox,y:oy,cinematic:true}})
 for(const k of ['position','normal','uv'])assert.deepEqual(packet[k],grid[k].array)
 for(const k of ['base','slopes'])assert.deepEqual(packet[k],grid[k])
 for(const x of [309,314,317,319])for(const y of [-2053,-2060,-2045]){
  const z=drawnHeight(grid.position,x-ox,y-oy,true)
  assert.ok(Math.abs(z-height(x,y))<.00004)
 }
}

const {x:ox,y:oy}=packet,z=new Float32Array(N*N)
for(let i=0;i<z.length;i++)z[i]=packet.position[3*i+2]
const sampled=(x,y)=>drawnHeight({getZ:k=>z[k]},x-ox,y-oy,true)
const w={terrain:terrainState(),cleared,trail:distanceFromTrail,underBoot:pressedByBoot(plan,walkingPath())}
const tile={i:31,j:-206}
const view={lens:0,projection:505,eye:{x:314,y:-2053,z:-190.8},axis:{x:0,y:1,z:0},cone:.5,cinematic:true}
const select=(options,density=3)=>selectStones(tile,w,density,sampled,{...view,...options}).list
const near=select(),extra=s=>s.lunarFracture!==undefined
assert.ok(near.filter(extra).length>10)
for(const rock of near.filter(extra))assert.equal(rock.z,sampled(rock.x,rock.y))
assert.deepEqual(select({cinematic:false}),near.filter(s=>!extra(s)))
assert.ok(!select({projection:0},1).some(extra))
assert.ok(!select({eye:{x:370,y:-2053,z:-190.8}}).some(extra))
assert.deepEqual(select(),near)
let draft
const sun={x:.705,y:-.615,z:.35}
const lane=stoneSurvey(data=>{draft=data})
lane({data:{wave:1,ox,oy,z,sun,work:[{i:31,j:-206,lips:[]}],writes:{},reset:true,density:3,view}})
const expected=stoneMesh(near,sampled,sun)
for(const k of ['position','normal','bed','color'])assert.deepEqual(draft[k],expected[k],k)
console.log('PASS cinematic height, rolling survey, rock seating, distance and worker equality')
