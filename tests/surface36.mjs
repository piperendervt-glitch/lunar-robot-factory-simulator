import assert from 'node:assert/strict'
import {Vector3,BufferAttribute,Group,MeshStandardMaterial} from 'three'
import {fieldLaunch} from '../src/field.mjs'
import {init,command,advanceTicks,restorePower} from '../src/sim.mjs'
import {SCALE,ground,terrainNodes} from '../src/terrain.mjs'
import {SOIL} from '../src/physics.mjs'
import {terrainMesh,N,putHeight} from '../src/ground-grid.mjs'
import {formRidge,scoopLoad,scoopRidge,scoopView} from '../src/scoop-view.mjs'
import {mappedSoil} from '../src/atlas.mjs'

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
const w=fieldLaunch(init()),r=w.rovers[0],ridge=scoopRidge()
const {mesh,xy}=terrainMesh(),p=mesh.attributes.position,mid=(N-1)/2
const dzs=new BufferAttribute(new Float32Array(p.count),1),base=new Float32Array(p.count)
function compare(world){
 const unchanged=JSON.stringify(world)
 const data=mappedSoil(world)
 assert.deepEqual(data,[...terrainNodes(world)].filter(([,,h])=>h).map(([x,y,dz])=>({x,y,dz})))
 assert.deepEqual(mappedSoil({terrain:{...world.terrain,estimated:true}}),[])
 let mismatch=0
 for(const {x,y,dz} of data){
  const i=mid+Math.round(x*SCALE)+(mid-Math.round(y*SCALE))*N
  near(xy[2*i],x)
  near(xy[2*i+1],y)
  base[i]=ground(xy[2*i],xy[2*i+1])
  putHeight(p,dzs,base,i,dz)
  assert.equal(putHeight(p,dzs,base,i,dz),false)
  near(dzs.getX(i),dz)
  mismatch=Math.max(mismatch,Math.abs(p.getZ(i)-ground(x,y,world)))
 }
 assert.ok(mismatch<1e-6)
 assert.equal(JSON.stringify(world),unchanged)
 console.log('36 · terrain nodes',data.length,'largest height error (m)',mismatch)
}

assert.deepEqual(mappedSoil(w),[])
const feeder=scoopView(new Group(),new Group(),[.474,-.338,.656],new MeshStandardMaterial())
const wrist=[.76,-.11,.10]
assert.equal(feeder.update(r,wrist),0)
assert.equal(feeder.ridge.visible,false)
assert.equal(command(w,'operate',[0,'cut'],0),'')
advanceTicks(w,235)
compare(w)
const saved=restorePower(JSON.parse(JSON.stringify(w)))
assert.deepEqual(scoopLoad(saved.rovers[0]),scoopLoad(r))
for(const t of [0,1,3,5,7]){
 advanceTicks(w,t)
 const part=scoopLoad(r)
 assert.ok(part.lip>0&&part.pipe>0&&part.bed>0)
 near(feeder.update(r,wrist),part.bed)
 assert.ok(feeder.ridge.visible)
 assert.deepEqual(feeder.ridge.position.toArray(),wrist)
 near(part.lip+part.pipe+part.bed,r.load)
 formRidge(ridge,part)
 // Sum the oriented tetrahedra of the actual moving triangles.
 let volume=0
 for(let i=0;i<ridge.index.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(ridge.attributes.position,ridge.index.getX(i+j)))
  volume+=a.dot(b.cross(c))/6
 }
 near(volume*SOIL.rho,part.lip)
}
advanceTicks(w,300)
assert.equal(r.load,200)
assert.equal(feeder.update(r,wrist),200)
assert.equal(feeder.ridge.visible,false)
assert.equal(scoopLoad(r).bed,200)
assert.equal(scoopLoad({load:100,cutDepth:0}).lip,0)
compare(w)
assert.ok(mappedSoil(w).some(p=>p.dz<-.1)&&mappedSoil(w).some(p=>p.dz>0))
assert.equal(command(w,'tool',[0,'dump'],0),'')
advanceTicks(w,350)
assert.ok(r.spilled>199&&mappedSoil(w).some(p=>p.dz>.1))
compare(w)
compare(restorePower(JSON.parse(JSON.stringify(w))))
console.log('PASS 36 · scoop volume, signed mesh and map heights, spill and reload')
