import assert from 'node:assert/strict'
import {Mesh,BufferGeometry,BufferAttribute,Vector3} from 'three'
import {trailStones,stoneMesh} from '../src/stones.mjs'
import {ejecta} from '../src/soil-relief.mjs'
import {fragmentShadows,pitSection,trailSection} from '../src/future-road.mjs'
import {soleStrip} from '../src/future-dressing.mjs'
import {soleHeight} from '../src/track-surface.mjs'
import {bankHorizon,horizonSize} from '../src/future-trail-light.mjs'
import {soleShadow} from '../src/future-lighting.mjs'
import {crewAt,crew} from '../src/future-crew.mjs'
import {suitFit} from '../src/suit-model.mjs'
import {plan,futureGround,cleared} from '../src/future-plan.mjs'
import {rideDuration} from '../src/future-ride.mjs'
import {railway} from '../src/future-rail.mjs'
import {pack} from '../src/assemblies.mjs'
import {surveySchedule} from '../src/winter-relief.mjs'
import {workingSurface,contactBed} from '../src/earth-surface.mjs'
import {terrainState,SCALE} from '../src/terrain.mjs'
import {N,axis,centreChanges} from '../src/ground-grid.mjs'

// Check the azimuth distribution and both inclinations independently.
// For large stones, measure the actual geometry after tilting the block.
const bins=Array(16).fill(0),tilts=Array(4).fill(0)
let blocks=0,rims=0
for(let i=800;i<850;i++)for(let j=-2020;j< -1950;j++)for(const s of trailStones(i,j)){
 rims+=ejecta(s.x,s.y)
 bins[Math.floor(s.turn*8/Math.PI)]++
 if(Math.abs(s.lean)>.16&&Math.abs(s.roll)>.16)tilts[(s.lean>0?2:0)+(s.roll>0?1:0)]++
 if(s.d<.30)continue
 blocks++
 const block={...s,x:0,y:0,z:0,near:.01}
 const z=stoneMesh([block]).position.filter((v,k)=>k%3===2)
 assert.ok(Math.abs(Math.min(...z)*2+Math.max(...z))<1e-6)
 const bank=stoneMesh([{...block,bankOnly:true}],()=>0,{x:1,y:0})
 const x=bank.position.filter((v,k)=>k%3===0)
 assert.ok(-Math.min(...x)>1.3*Math.max(...x))
}
const average=bins.reduce((a,b)=>a+b)/bins.length
assert.ok(blocks>=45&&average>500)
assert.ok(bins.every(n=>Math.abs(n-average)<.15*average))
assert.ok(tilts.every(n=>n>600))
// The fresh ejecta field averages 0.104 over bare ground. The sampled
// small blocks should occur on the actual rims more than twice as often.
assert.ok(rims/(average*bins.length)>.24)

// The number of bowls per diameter octave drops by 2^2.7. The initial
// depth is one fifth the span, falling to one twentieth with erosion.
const sizes=[0,0,0,0]
for(let i=0;i<65536;i++){
 const q=(i+.5)/65536,fresh=pitSection(q,0),worn=pitSection(q,1)
 sizes[Math.floor(Math.log2(fresh.diameter/.05))]++
 assert.ok(Math.abs(fresh.depth/fresh.diameter-.2)<1e-6)
 assert.ok(Math.abs(worn.depth/worn.diameter-.05)<1e-6)
}
assert.equal(pitSection(0,0).diameter,.8)
assert.equal(pitSection(1,1).diameter,.05)
for(let i=1;i<4;i++)assert.ok(Math.abs(Math.log2(sizes[i-1]/sizes[i])-2.7)<.01)

// The reduced-resolution shadow field must tile across the margin
// without corrupting the other two channels of the road texture.
const width=416,data=new Uint8Array(width*width*4)
const floors=fragmentShadows(data,width,0)
let umbra=0,lip=0
let dark=0,rim=0,shaded=0,paired=0
for(let i=0;i<width;i++)for(let j=0;j<width;j++){
 const k=4*(i*width+j)
 const floor=floors[k/4]
 if(floor===255)umbra++
 else if(floor>0)lip++
 if(i<32)assert.equal(floor,floors[k/4+384*width])
 if(j<32)assert.equal(floor,floors[k/4+384])
 if(data[k+1]>180)dark++
 if(data[k]>180)rim++
 // Look down-sun across a depression for the opposing lit face.
 // The largest bowls extend beyond this 18 cm radius.
 if(i>=16&&i<400&&j>=16&&j<400&&data[k+1]-data[k]>122){
  shaded++
  search:for(let x=0;x<=10;x++)for(let y=-10;y<=10;y++){
   const l=k+4*(x+y*width)
   if(x*x+y*y<=100&&data[l]-data[l+1]>72){paired++;break search}
  }
 }
 assert.equal(data[k+2]+data[k+3],0)
 if(i<32)for(let c=0;c<2;c++)assert.equal(data[k+c],data[k+c+4*384*width])
 if(j<32)for(let c=0;c<2;c++)assert.equal(data[k+c],data[k+c+4*384])
}
assert.ok(dark>1200&&rim>1200)
assert.ok(paired>.95*shaded)
assert.ok(umbra>100&&lip>100)

// A bank rising toward the light by the same angle as the middle of
// the Sun must bisect the disc, including across the coarser outer grid.
const mask=new Uint8Array(horizonSize*horizonSize),bed=new Float32Array(N*N)
const surveySun=bankHorizon({x:1,y:0,z:.02})
for(const [rise,expected] of [[.01,255],[.02,127.5],[.03,0]]){
 for(let i=0;i<bed.length;i++)bed[i]=axis(i%N-(N-1)/2,true)*rise
 surveySun(bed,mask)
 assert.ok(mask.every(q=>Math.abs(q-expected)<=.5))
}

// Find the lowest rubber at heel and forefoot in each cut. Measure
// the posed vertices in world coordinates independently of the gait.
const walkers=crew(plan,{mesh:fn=>new Mesh(pack(fn))})
const eye=new Vector3().copy(plan.stop),point=new Vector3(),treads=new WeakMap()
function contact(mesh,s){
 const {geometry:g,skeleton}=mesh
 if(!treads.has(g))treads.set(g,{})
 const set=treads.get(g)
 if(!set[s]){
  const {position,skinIndex}=g.attributes,probes=[]
  const joint=skeleton.bones.findIndex(o=>o.name==='boot'+s)
  for(let i=0;i<(g.index??position).count;i++){
   const v=g.index?g.index.getX(i):i
   if(skinIndex.getX(v)!==joint)continue
   point.fromBufferAttribute(position,v).applyMatrix4(skeleton.boneInverses[joint])
   const k=2*Number(point.y>.04)+Number(point.x>0)
   if(!probes[k]||probes[k].z>point.z)probes[k]={v,z:point.z}
  }
  // The bearing moved down inside the unchanged boot. Keep the same
  // 10 mm tolerance from the sole in all four parts of the tread.
  assert.equal(probes.filter(a=>a.z<.01-suitFit.ankleHeight).length,4)
  set[s]=probes
 }
 let gap=Infinity
 for(const {v} of set[s]){
  mesh.getVertexPosition(v,point).applyMatrix4(mesh.matrixWorld)
  gap=Math.min(gap,point.z-futureGround(point.x,point.y))
 }
 return gap
}
const limits=[Infinity,-Infinity],lamp=plan.lamps[0]
const planted=new Map()
let slip=0,contacts=0
function checkFeet(t,density,lod){
 walkers.update(eye,{elapsed:rideDuration()+t},{density},lod)
 walkers.root.updateMatrixWorld(true)
 for(const [i,p] of crewAt(plan,t).entries()){
  const mesh=walkers.root.children[i]
  let low=Infinity,raised=0
  for(const s of [-1,1]){
   const {foot,base,cast,h}=soleShadow(p,s,lamp)
   const gap=contact(mesh,s)
   low=Math.min(low,gap)
   const boot=mesh.getObjectByName('boot'+s)
   boot.getWorldPosition(point)
   assert.ok(Math.hypot(foot.x-point.x,foot.y-point.y)<1e-5)
   // Check the full support interval independently of the projected
   // shadow. A moving toe would otherwise pass with a fixed ankle.
   if(p.speed&&!foot.swing){
    const last=planted.get(boot)
    if(last&&t>last.t&&t-last.t<.11){
     for(const y of [-.08,.17]){
      point.set(0,y,-suitFit.ankleHeight)
      slip=Math.max(slip,point.clone().applyMatrix4(last.matrix).distanceTo(point.applyMatrix4(boot.matrixWorld)))
     }
     contacts++
    }else planted.set(boot,{t,matrix:boot.matrixWorld.clone()})
    planted.get(boot).t=t
   }else planted.delete(boot)
   assert.ok(Math.abs(h-Math.max(0,gap))<.01)
   if(h===0)assert.deepEqual(cast,base)
   else raised++
   for(const [k,v] of cast.entries()){
    const a=k%2?lamp.y:lamp.x
    assert.ok(Math.abs((v-base[k])*(lamp.z+12.8-foot.ground)-(v-a)*h)<1e-9)
   }
  }
  assert.ok(low>=-.03&&low<=.01&&raised<=1)
  if(t===6||t===12)assert.equal(raised,Number(t===12&&!p.pair))
  limits[0]=Math.min(limits[0],low)
  limits[1]=Math.max(limits[1],low)
 }
}
// Two complete steps at 72 Hz, and the approach, turn and return.
for(let i=0;i<=144;i++)checkFeet(11+i/72,1,1)
for(let i=0;i<=240;i++)checkFeet(i/10,2,1)
for(const t of [6,11.76552,12,12.42])checkFeet(t,2,.28)
assert.ok(contacts>400&&slip<1e-5,'planted boot drift '+slip)
console.log('PASS planted boots and lamp rays, ground offsets (m)',limits,{contacts,slip})

// The two walkers borrow the full passenger cut on the platform.
// They share one indexed template but walk on separate skeletons.
const frames={elapsed:rideDuration()+43}
walkers.update(eye,frames,{density:3},1)
const [left,right,spotter]=walkers.root.children
const detailed=left.geometry
assert.equal(right.geometry,detailed)
assert.notEqual(left.skeleton,right.skeleton)
assert.notEqual(spotter.geometry,detailed)
assert.ok(detailed.index.count>3*detailed.attributes.position.count)
walkers.update(eye,frames,{density:1,tourVR:true},1)
assert.notEqual(left.geometry,detailed)
assert.ok(left.geometry.attributes.position.count<detailed.attributes.position.count)
// The grader removes the large blocks and clears the shop approach.
for(let x=490;x<776;x+=5)for(let y=-2210;y< -2084;y+=4){
 assert.ok(cleared(x,y))
 assert.ok(cleared(x,y,true))
}
// Existing physical blocks stay cleared. Load only a subset of the
// 30–90 mm trail population, avoiding the tyre contact.
let chips=0,candidates=0
for(let x=626;x<647;x++)for(let y=-2208;y< -2193;y++)for(const s of trailStones(x,y)){
 if(s.d<.09)candidates++
 if(!cleared(s.x,s.y,false,s)){
  assert.ok(s.d<.09)
  assert.ok(Math.abs(Math.abs(s.x-640)-1.075)>.23)
  chips++
 }
}
assert.ok(chips>.28*candidates&&chips<.63*candidates)
// Six boot variants are packed into the right hand 80 columns of
// the wheel map. At 4 mm per sample the real sole spans 74.5 rows.
const bytes=new Uint8Array(4*96*800).fill(33)
soleStrip(bytes,96,16)
let prints=0
for(let i=0;i<bytes.length;i+=4){
 const x=i/4%96,y=Math.floor(i/(4*96))
 if(x<16||y<16||y>=784){
  assert.equal(bytes[i]+bytes[i+1]+bytes[i+2]+bytes[i+3],132)
 }else if(y<144){
  const dx=(y-79.5)*.004,dy=(x-55.5)*.004
  const h=soleHeight(dx,dy,1,{roll:.61,lean:0,phase:0})
  assert.ok(Math.abs(h-.005*(bytes[i+2]-128)/127)<.000020)
  if(bytes[i+3]>127)prints++
 }
}
assert.ok(prints>1900&&prints<3300)
let outer
trailSection(plan.car,0,0,()=>{},q=>outer=q)
assert.ok(Math.abs(outer-(-.887+.17*.44*.25))<1e-9)
console.log('PASS graded soil, retained chips and loaded boot texels',{chips,candidates,prints,outer})
for(let y=-2158;y<=-2134;y++){
 const centre=futureGround(652,y)
 for(let x=620;x<=700;x++){
  const fall=.008*Math.sign(x-652)*Math.max(0,Math.abs(x-652)-5)
  const grade=centre-fall
  const q=plan.store,limit=.6*Math.max(0,Math.abs(x-q.x)-q.width/2-.26)
  assert.ok(Math.abs(futureGround(x,y)-Math.min(q.z+limit,Math.max(grade,q.z-limit)))<1e-6)
 }
}

// Only the running strip in contact with the two rails is polished.
const motor=railway(plan,{mesh:fn=>new Mesh(pack(fn))}).root.children[2]
const {position:p,surf,dust,finish}=motor.children[0].geometry.attributes
let polished=0
for(let i=0;i<p.count;i++){
 if((finish.getX(i)&31)===23){
  polished++
  assert.ok(Math.abs(Math.hypot(p.getX(i),p.getZ(i))-.335)<.00001)
  assert.ok(Math.abs(Math.abs(p.getY(i))-.9)<.0336)
  assert.ok(surf.getY(i)<.15&&dust.getX(i)<.01)
 }else assert.ok(surf.getY(i)>.5&&dust.getX(i)>.3)
}
assert.ok(polished>=360&&polished<p.count*.1)
const bogie=motor.geometry.attributes
const spray=bogie.dust.array.filter((v,i)=>(bogie.finish.getX(i)&31)===22)
assert.ok(spray.length&&Math.max(...spray)-Math.min(...spray)>.35)

// The sparse wheel update must cover every displaced vertex, including
// diagonals and near-half-cell offsets on opposite sides of the centre.
const cells=centreChanges()
for(let i=0;i<640;i++){
 cells.reset()
 assert.equal(cells.size,0)
 assert.ok(!cells.has(1234))
 cells.add(1234).add(i).add(1234).add(N*N-1)
 assert.deepEqual([...cells],[1234,i,N*N-1])
}
const g=new BufferGeometry()
g.setAttribute('position',new BufferAttribute(new Float32Array(3*N*N),3))
const surface=workingSurface(g,{texture:{image:{data:new Uint8Array(321**2),width:321}}})
const world={terrain:terrainState(),treads:{contacts:[]}}
surface.begin(world,0,0,null,false)
for(let n=0;n<32;n++){
 const a=n*Math.PI/16,x=.049*Math.sin(17*a),y=.049*Math.cos(13*a)
 const c=Math.cos(a),s=Math.sin(a),h=.017+.029*(n%3),D=2*plan.car.radius,b=plan.car.tread
 world.treads.contacts=[{x,y,c,s,h,D,b,lift:0}]
 const {full,dirty}=surface.begin(world,0,0,null,false)
 assert.ok(!full&&dirty.size<420)
 for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
  const dx=i/SCALE-x,dy=j/SCALE-y
  if(contactBed(-.01,dx*c+dy*s,dy*c-dx*s,h,D,b)!==-.01)
   assert.ok(dirty.has((N*N-1)/2+i-N*j))
 }
}

// A worker can finish early or lag the prediction. Neither case should
// block the renderer or move the fine mesh before the observer arrives.
for(const delay of [1,80]){
 let ox=0,polls=0,changes=0
 const background={ready:true,poll(x,y){
  if(++polls<delay)return null
  polls=0
  return {x,y,horizon:{}}
 }}
 const update=surveySchedule(()=>assert.fail('synchronous survey'),null,background)
 const world={terrain:{},treads:[]}
 for(let frame=0;frame<72*30;frame++){
  const x=frame*(15/3.6)/72
  const next=update(world,ox,0,{x,y:0},true,true)
  if(next){
   assert.ok(x-ox>=5&&next.horizon)
   ox=next.x
   changes++
  }
  assert.ok(Math.abs(x-ox)<11)
 }
 assert.ok(changes>=12)
}
console.log('PASS varied roadside stones, boot projection, tread and survey',{bins,tilts,blocks,dark,rim,polished})
