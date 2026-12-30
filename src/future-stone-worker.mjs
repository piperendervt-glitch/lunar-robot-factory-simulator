// Build only the excursion's loose material. The main thread retains
// ownership of the pressure history, active terrain and scan textures.
import {BufferGeometry,BufferAttribute} from 'three'
import {selectStones,stoneMesh,prepareXRStones} from './stones.mjs'
import {rockPlacement} from './scan-rocks.mjs'
import {pressed} from './terrain.mjs'
import {drawnHeight} from './ground-grid.mjs'
import {plan,cleared,futureGround} from './future-plan.mjs'
import {distanceFromTrail,gradedApron,screenedAlbedo} from './future-relief.mjs'
import {pressedByBoot} from './future-dressing.mjs'
import {walkingPath} from './future-footpath.mjs'

export function stoneSurvey(post){
 prepareXRStones()
 // Reuse a CPU-only bounds probe as the worker transfers each survey.
 const vertices=new BufferAttribute(new Float32Array(0),3)
 const geom=new BufferGeometry().setAttribute('position',vertices)
 const tiles=new Map(),boot=pressedByBoot(plan,walkingPath())
 const world={cleared,trail:distanceFromTrail,terrain:{pressure:{}},
  buried:s=>pressed(world,s.x,s.y)>500||boot(s),
  clodAlbedo:(x,y)=>Math.abs(x-gradedApron.x)<gradedApron.halfWidth&&
   Math.abs(y-gradedApron.y)<gradedApron.halfLength?screenedAlbedo:.12}
 return ({data})=>{
  const {wave,ox,oy,z,work,view,scan,sun,density,writes,reset}=data
  if(reset)world.terrain.pressure={}
  Object.assign(world.terrain.pressure,writes)
  const positions={getZ:i=>z[i]}
  const height=(x,y)=>Math.max(Math.abs(x-ox),Math.abs(y-oy))<=48?
   drawnHeight(positions,x-ox,y-oy,true):futureGround(x,y)
  const place=rockPlacement(()=>scan,i=>i)
  const keep=new Set()
  for(const {i,j,lips} of work){
   const id=i+','+j
   keep.add(id)
   const tile=tiles.get(id)||{i,j}
   tiles.set(id,tile)
   world.treads={wheelLips:()=>lips}
   const {list,rocks}=selectStones(tile,world,density,height,view,place)
   const draft=stoneMesh(list,height,sun)
   for(const rock of rocks||[])rock.matrix=rock.matrix.elements
   const {position,normal,color,bed}=draft
   vertices.array=position
   vertices.count=position.length/3
   geom.computeBoundingSphere()
   const {center,radius}=geom.boundingSphere
   post({wave,id,rocks,...draft,bounds:[...center.toArray(),radius]},
    [position.buffer,normal.buffer,color.buffer,bed.buffer])
  }
  for(const id of tiles.keys())if(!keep.has(id))tiles.delete(id)
 }
}
