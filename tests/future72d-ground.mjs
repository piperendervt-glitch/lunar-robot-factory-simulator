import assert from 'node:assert/strict'
import {Mesh,BufferGeometry,BufferAttribute,Vector3} from 'three'
import {trailStones,stoneMesh,trailClods,trailScale,trailSplinters} from '../src/stones.mjs'
import {ejecta} from '../src/soil-relief.mjs'
import {fragmentShadows,pitSection,trailSection,fragmentBed,looseBed,impactBed,hiddenFraction,hollowPenumbra,hollowReturn} from '../src/future-road.mjs'
import {lipHeight,wheelLips} from '../src/future-tracks.mjs'
import {soleStrip,pressedByBoot} from '../src/future-dressing.mjs'
import {soleHeight,trackRange} from '../src/track-surface.mjs'
import {bankHorizon,horizonSize} from '../src/future-trail-light.mjs'
import {soleShadow,crossingOptics} from '../src/future-lighting.mjs'
import {crewAt,crew,walkingPath} from '../src/future-crew.mjs'
import {footpathAt} from '../src/future-footpath.mjs'
import {suitFit} from '../src/suit-model.mjs'
import {plan,futureGround,cleared,rideAt} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {yardZero} from '../src/future-ride.mjs'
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
// Verify the new outer crater horizon with an independent exhaustive
// walk over one period, including the seam at the edge of the tile.
{
 const z=impactBed(),n=384
 assert.ok(z.some(a=>a>0)&&z.some(a=>a<0))
 fragmentShadows(data,width,0,z,true)
 for(let j=0;j<n;j+=17)for(let i=0;i<n;i+=11){
  let peak=0
  for(let k=1;k<=n;k++)peak=Math.max(peak,(z[j*n+(i+n-k)%n]-z[j*n+i])/k)
  const expected=Math.min(1,peak/.56)*255
  assert.ok(Math.abs(expected-data[4*((j+16)*width+i+16)+2])<=.5001)
 }
 data.fill(0)
}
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

// Check the signed slopes and encoded horizon by walking an entire
// period, independently of the tangent stack. Both sides of the seam
// must include occluders from the preceding period.
for(const small of [false,true]){
 const z=small?fragmentBed(true):looseBed()
 fragmentShadows(data,width,0,z,true)
 // Calibrate the solar-window integral from the packed, signed
 // derivative over exactly one tile. Exclude the repeated margin.
 let variance=0
 for(let j=16;j<400;j++)for(let i=16;i<400;i++){
  const k=4*(i+j*width)
  variance+=((data[k]-data[k+1])*.21/255)**2
 }
 assert.equal(Math.round(1000*Math.sqrt(variance)/384),small?36:122)
 const at=(i,j)=>z[(i+384)%384+384*((j+384)%384)]
 for(let j=0;j<384;j+=7)for(let i=0;i<384;i+=3){
  const k=4*(i+16+width*(j+16))
  const dx=(at(i+1,j)-at(i-1,j))/.42,dy=(at(i,j+1)-at(i,j-1))/.42
  const sat=a=>Math.min(1,Math.max(-1,a))
  assert.ok(Math.abs(data[k]-data[k+1]-255*sat(dx))<=.5)
  assert.ok(Math.abs(data[k+3]-128-127*sat(dy))<=.5)
  let tangent=0
  for(let d=1;d<=384;d++)tangent=Math.max(tangent,(at(i-d,j)-at(i,j))/d)
  assert.ok(Math.abs(data[k+2]-255*sat(tangent/.56))<=.5)
 }
 if(small){
  const fraction=z.filter(h=>h>0).length/z.length
  assert.ok(fraction>.03&&fraction<.06)
  console.log('PASS optical chips and both horizon sweeps',fraction)
 }
}
// A single 1.8 mm rise on an otherwise flat bed casts a 70.6 mm
// shadow at 1.46 degrees and a 23.1 mm shadow at 4.46 degrees.
const sunlight=lunarSky(plan.utc),gradeIncidence=sunlight.el+Math.PI/60
{
 const [start,end]=hollowPenumbra(.02,1.46*Math.PI/180)
 assert.ok(Math.abs(start-.66348)<.00001&&Math.abs(end-.96007)<.00001)
 // For tan(horizon) = 1/2 the annulus covers 1/5 of the disc.
 // Half faces the sun. At cos(i)=.4 the returned flux is .0048.
 assert.equal(hollowReturn(0,.4),0)
 assert.equal(hollowReturn(.5,-.2),0)
 assert.ok(Math.abs(hollowReturn(.5,.4)-.0048)<1e-12)
 const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
 const powder=looseBed(),mask=fragmentShadows(data,width,0,powder)
 // The exposed-scree profile uses this measured 95th-percentile
 // tangent as the slope at which the loose fines start to move.
 const inclines=new Float32Array(384*384)
 for(let i=0;i<384;i++)for(let j=0;j<384;j++){
  const dx=powder[(i+1)%384+j*384]-powder[(i+383)%384+j*384]
  const dy=powder[i+(j+1)%384*384]-powder[i+(j+383)%384*384]
  inclines[i+j*384]=.5*Math.hypot(dx,dy)
 }
 assert.ok(Math.abs(inclines.sort()[Math.floor(.95*inclines.length)]-.353)<.0005)
 // Independent ray counts over the tile without its periodic border.
 // 45, 63, 92 correspond to tangents .099, .138 and .202 at full scale.
 const mean=hiddenFraction(mask)
 for(const level of [0,45,63,92,255]){
  let behind=0
  for(let j=16;j<400;j++)for(let i=16;i<400;i++)behind+=mask[i+j*width]>level
  assert.ok(Math.abs(mean[level]/255-behind/(384*384))<=.5/255)
 }
 for(const angle of [sunlight.el,gradeIncidence]){
  const rise=Math.tan(angle),sun=Math.tan(.2666*Math.PI/180)*(1+rise*rise)
  function count(depth,rms){
   const penumbra=Math.hypot(sun,rms*depth)
   let dark=0,area=0
   for(let j=16;j<400;j++)for(let i=16;i<400;i++){
    const h=mask[i+j*width]*.56/255*depth
    const blocked=smooth(.5+.5*(h-rise)/penumbra)*smooth(h/penumbra)
    if(blocked>.95)dark++
    area+=blocked
   }
   return {dark:dark/384**2,area:area/384**2}
  }
  const before=count(1,0),after=count(.42,2*.122*(Math.SQRT1_2+2/18))
  assert.ok(after.dark<before.dark/2)
  assert.ok(after.area<before.area/2)
  console.log('PASS 20 mm penumbra, 2 mm pixel',start,end,{before,after})
 }
}
{
 const ridge=new Float32Array(384*384)
 ridge[0]=1.8
 const mask=fragmentShadows(data,width,0,ridge)
 for(const [angle,n] of [[sunlight.el,70],[gradeIncidence,23]]){
  const slope=Math.tan(angle)
  assert.equal(Math.floor(1.8/slope),n)
  let length=0
  for(let i=1;i<384;i++)if(mask[16*width+16+i]*.56/255>slope)length++
  // A half-code of horizon error moves the far terminator by 3 mm.
  assert.ok(Math.abs(length-n)<=Math.ceil(1.8/(slope-.28/255)-1.8/slope))
 }
}
// Measure plan area of exposed geometry after screening. Clip each
// face at z = 0 before projecting. Do not count the buried skirts or
// the normal map. The locations are those of the station and the road.
function exposedArea(s){
 const {position:p,normal}=stoneMesh([{...s,x:0,y:0,z:0,near:5}])
 // Relative to the 3 degree bed, the 1.46 degree Sun is 4.46
 // degrees up. Test each exposed triangle at its barycentre.
 const lx=Math.cos(gradeIncidence),lz=Math.sin(gradeIncidence)
 let area=0,least=1,most=-1
 for(let i=0;i<p.length;i+=9){
  const rise=p[i+2]+p[i+5]+p[i+8]
  if(rise>0){
   const x=normal[i]+normal[i+3]+normal[i+6]
   const z=normal[i+2]+normal[i+5]+normal[i+8]
   const facing=(lx*x+lz*z)/3
   least=Math.min(least,facing)
   most=Math.max(most,facing)
  }
  const points=[]
  for(let j=0;j<9;j+=3){
   const a=i+j,b=i+(j+3)%9,z=p[a+2],h=p[b+2]
   if(z>=0)points.push([p[a],p[a+1]])
   if((z>=0)!=(h>=0))points.push([p[a]+(p[b]-p[a])*z/(z-h),p[a+1]+(p[b+1]-p[a+1])*z/(z-h)])
  }
  for(let j=0;j<points.length;j++){
   const [x,y]=points[j],[u,v]=points[(j+1)%points.length]
   area+=(x*v-y*u)/2
  }
 }
 assert.ok(s.sunk>.4&&s.sunk<.6)
 assert.ok(least<0&&most>lz,[least,most])
 return area
}
const route=walkingPath(plan),underBoot=pressedByBoot(plan,route)
for(const side of [-1,1])for(let n=0;n<=route.count;n++)for(const dir of [-1,1]){
 const u=n*route.step+side*.08+dir*(suitFit.hipY+.052)
 const p=footpathAt(u),v=dir*side*(n%2?-1:1)*route.track/2
 assert.ok(underBoot({x:p.x+v*Math.sin(p.yaw),y:p.y-v*Math.cos(p.yaw),d:.02}))
}
for(const [x0,x1,y0,y1] of [[626,647,-2208,-2193],[800,830,-2020,-2000]]){
 let area=0,total=0,small=0,big=0
 for(let i=x0;i<x1;i++)for(let j=y0;j<y1;j++)for(const s of trailClods(i,j)){
  assert.ok(s.d>=.017&&s.d<=.18)
  if(!cleared(s.x,s.y,false,s)&&!underBoot(s)){
   total++
   small+=s.d<=.03
   big+=s.d>.1
   area+=exposedArea(s)
  }
 }
 const groundArea=(x1-x0)*(y1-y0),cover=area/groundArea
 const expected=(.17**-2.55-.30**-2.55)/(.17**-2.55-1.8**-2.55)
 assert.ok(Math.abs(small/total-expected)<.015&&big<groundArea)
 console.log('PASS aggregate sizes',x0,small/total,big/groundArea)
 assert.ok(cover>.03&&cover<.06,cover)
 console.log('PASS projected loose aggregates',x0,cover)
}
for(let band=0;band<3;band++)for(const s of trailSplinters(638,-2206,band)){
 const focal=540/Math.tan(Math.PI/6),d=focal*s.d/4
 assert.ok(s.d>=.006&&s.d<=.03)
 assert.equal(trailScale(d,s.d,focal),1)
 assert.equal(trailScale(d*1.34,s.d,focal),0)
}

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
  const {position,skinIndex}=g.attributes,probes=[],edges=[]
  const joint=skeleton.bones.findIndex(o=>o.name==='boot'+s)
  for(let i=0;i<(g.index??position).count;i++){
   const v=g.index?g.index.getX(i):i
   if(skinIndex.getX(v)!==joint)continue
   point.fromBufferAttribute(position,v).applyMatrix4(skeleton.boneInverses[joint])
   const k=2*Number(point.y>.04)+Number(point.x>0)
   if(!probes[k]||probes[k].z>point.z)probes[k]={v,z:point.z}
   // Include the extreme tread vertices at heel strike and toe-off.
   for(const sign of [-1,1]){
    const i=sign+1+Number(point.x>0),h=point.z+.27*sign*point.y
    if(!edges[i]||h<edges[i].h)edges[i]={v,h}
   }
  }
  // The bearing moved down inside the unchanged boot. Keep the same
  // 10 mm tolerance from the sole in all four parts of the tread.
  assert.equal(probes.filter(a=>a.z<.01-suitFit.ankleHeight).length,4)
  set[s]=probes.concat(edges)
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
 walkers.update(eye,{elapsed:yardZero+t},{density},lod)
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
    // Compare the shared contact across a switch from heel to flat or
    // flat to toe. During a roll only this point is fixed in the soil.
    const last=planted.get(boot)
    if(last&&t>last.t&&t-last.t<.11){
     for(const y of foot.pivot||last.pivot?[foot.pivot||last.pivot]:[-.08,.17]){
      point.set(0,y,-suitFit.ankleHeight)
      slip=Math.max(slip,point.clone().applyMatrix4(last.matrix).distanceTo(point.applyMatrix4(boot.matrixWorld)))
     }
     contacts++
    }
    planted.set(boot,{t,matrix:boot.matrixWorld.clone(),pivot:foot.pivot})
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
  if(p.pair)assert.equal(raised,0)
  limits[0]=Math.min(limits[0],low)
  limits[1]=Math.max(limits[1],low)
 }
}
// Two complete steps at 72 Hz, then the approach and the crossing.
for(let i=0;i<=144;i++)checkFeet(11+i/72,1,1)
for(let i=0;i<=640;i++)checkFeet(i/10,2,1)
for(const t of [6,11.76552,12,12.42])checkFeet(t,2,.28)
assert.ok(contacts>400&&slip<1e-5,'planted boot drift '+slip)
console.log('PASS planted boots and lamp rays, ground offsets (m)',limits,{contacts,slip})

// The two walkers borrow the full passenger cut on the platform.
// They share one indexed template but walk on separate skeletons.
const frames={elapsed:yardZero+43}
// A crossing flood on the opposite shoulder used to fill the solar
// shadow entirely. Both shadows should leave the tread together.
assert.ok(lamp.x-1.04>plan.roads[1][0].x+plan.road.width/2)
{
 const {cone,focus,range}=crossingOptics(lamp)
 assert.ok(Math.abs(range*Math.tan(cone)-13.5)<1e-8)
 // Integrate the lamp's smoothstep emission per unit solid angle.
 // At the original 0.48 rad half-angle, 9.5 times 0.3992459 sr.
 let flux=0
 const n=4096,step=cone/n
 for(let k=0;k<n;k++){
  const angle=(k+.5)*step,edge=Math.cos(cone)
  const t=Math.min(1,(Math.cos(angle)-edge)/(Math.cos(.35*cone)-edge))
  flux+=2*Math.PI*focus*step*Math.sin(angle)*t*t*(3-2*t)
 }
 assert.ok(Math.abs(flux-3.79283605)<1e-6)
}
for(const p of crewAt(plan,43).filter(p=>!p.pair)){
 const x=lamp.x-p.x,y=lamp.y-p.y,z=lamp.z+12.8-p.z
 const angle=Math.atan2(y,x)-Math.atan2(sunlight.y,sunlight.x)
 const reach=suitFit.ankleHeight*Math.hypot(x,y)/(z-suitFit.ankleHeight)
 assert.ok(Math.cos(angle)>0&&Math.abs(reach*Math.sin(angle))<.074)
 for(const side of [-1,1]){
  const {cast,base,h}=soleShadow(p,side,lamp)
  assert.equal(cast.every((v,i)=>v===base[i]),h===0)
 }
}
walkers.update(eye,frames,{density:3},1)
const [left,right,spotter]=walkers.root.children
const detailed=left.geometry
assert.equal(right.geometry,detailed)
assert.notEqual(left.skeleton,right.skeleton)
assert.notEqual(spotter.geometry,detailed)
assert.ok(detailed.index.count>3*detailed.attributes.position.count)
// The transparent bubble and gold coating are a single rigid draw.
// Test the pivot on both walkers as the neck turns. A skin-only model
// would keep the face and opaque housing but lose both optical layers.
function checkVisor(mesh,visible){
 const helmet=mesh.getObjectByName('helmet')
 const visor=helmet.children.find(q=>q.geometry?.userData.film)
 assert.equal(visor.visible,visible)
 const {geometry:g,material:m}=visor
 assert.ok(g.userData.firstGold>0&&g.userData.firstGold<g.attributes.position.count)
 assert.ok(m.transparent&&m.depthWrite&&m.defines.EVA_FILM)
 assert.equal(m.userData.optical.self.value,mesh.material.userData.optical.self.value)
 assert.ok(visor.receiveShadow&&!visor.castShadow)
 const proxy=mesh.children.find(o=>o.isSkinnedMesh)
 assert.ok(proxy.castShadow&&proxy.skeleton===mesh.skeleton)
 assert.equal(proxy.visible,visible)
 if(visible)assert.equal(mesh.castShadow,false)
 const centre=new Vector3(0,-.094,.007).applyMatrix4(helmet.matrixWorld)
 assert.ok(m.userData.optical.pivot.value.clone().applyMatrix4(visor.matrixWorld).distanceTo(centre)<1e-6)
}
const crossingEye=new Vector3(plan.pairs[0].x,plan.pairs[0].y,eye.z+1.6)
for(const t of [37,43,53]){
 walkers.update(crossingEye,{elapsed:yardZero+t},{density:3},1)
 walkers.root.updateMatrixWorld(true)
 for(const person of [left,right])checkVisor(person,true)
}
const signalEye=new Vector3().copy(spotter.position)
walkers.update(signalEye,frames,{density:2},1)
walkers.root.updateMatrixWorld(true)
checkVisor(spotter,true)
checkVisor(left,false)
walkers.update(eye,frames,{density:1,tourVR:true},1)
checkVisor(left,false)
checkVisor(spotter,false)
assert.ok(left.castShadow&&right.castShadow)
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
for(let s=60;s<76;s++){
 const p=rideAt(s),c=Math.cos(p.yaw),d=Math.sin(p.yaw)
 for(let x=Math.floor(p.x)-9;x<p.x+9;x++)for(let y=Math.floor(p.y)-9;y<p.y+9;y++)for(const q of trailStones(x,y)){
  const along=(q.x-p.x)*c+(q.y-p.y)*d,across=(q.y-p.y)*c-(q.x-p.x)*d
  if(along<0||along>=1||Math.abs(across)>7)continue
  if(q.d<.09)candidates++
  if(!cleared(q.x,q.y,false,q)){
   assert.ok(q.d<.09||Math.abs(across)>3)
   assert.ok(Math.abs(Math.abs(across)-1.075)>.21)
   if(q.d<.09)chips++
  }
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
let outer,opposite
trailSection(plan.car,0,0,()=>{},q=>outer=q,q=>opposite=q)
assert.ok(Math.abs(outer-(-.887+.17*.44*.25))<1e-9)
const drift=.41*Math.sin(10.77)+.17*Math.cos(6.4)+.061*Math.sin(19.08)
assert.ok(Math.abs(opposite-(.887+.44*.25*drift))<1e-9)
console.log('PASS graded soil, retained chips and loaded boot texels',{chips,candidates,prints,outer})
for(let y=-2158;y<=-2134;y++){
 const centre=futureGround(652,y)
 for(let x=620;x<=700;x++){
  const fall=.018*Math.sign(x-652)*Math.max(0,Math.abs(x-652)-5)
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
// A loaded shuttle leaves four 10 cm samples across each tyre.
// Two triangular 16 cm lips share its displaced cross-section.
{
 const count=321,mid=(count-1)/2,bytes=new Uint8Array(count*count)
 const image={data:bytes,width:count}
 const trail=workingSurface(g,{texture:{image}})
 const {car}=plan
 const pressure=Math.round(255*car.pressure/trackRange)
 assert.equal(pressure,59)
 assert.ok(Math.abs(.16*lipHeight-.4*car.sink)<1e-7)
 const c=Math.abs(car.wheels[0][1])
 for(let y=-15;y<=15;y++)if(Math.abs(Math.abs(y/SCALE)-c)<car.tread/2)
  bytes.fill(pressure,(mid+y)*count,(mid+y+1)*count)
 trail.begin({...world,treads:{contacts:[],onSlab:()=>false}},0,0,null,false)
 for(const side of [-1,1])for(let x=-10;x<=10;x++){
  const floor=[]
  for(let y=0;y<=15;y++){
   const k=(N*N-1)/2+x-side*y*N
   g.attributes.position.setXYZ(k,x/SCALE,side*y/SCALE,0)
   const dz=trail.write(k,0)
   if(dz<0)floor.push(y)
   assert.ok(dz<=0) // never force the displaced soil onto a 10 cm grid
  }
  assert.deepEqual(floor,[9,10,11,12])
 }
 // Independent check on the first straight, 91 to 123 m from the lock.
 // Test the actual vertex heights of each of the four shoulders.
 const mark=rideAt(107),lips=[]
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)lips.push(...wheelLips(Math.floor(mark.x/10)+i,Math.floor(mark.y/10)+j,10))
 const sideways=s=>(s.y-mark.y)*Math.cos(mark.yaw)-(s.x-mark.x)*Math.sin(mark.yaw)
 const along=s=>(s.x-mark.x)*Math.cos(mark.yaw)+(s.y-mark.y)*Math.sin(mark.yaw)
 const straight=lips.filter(s=>Math.abs(along(s))<6),edges=new Set(),crestEdges=new Set()
 assert.ok(straight.length>60&&straight.length<180,straight.length)
 assert.ok(straight.some(s=>s.d<.06)&&straight.some(s=>s.d>.20))
 for(const s of straight){
  assert.ok(!cleared(s.x,s.y,true))
  const side=sideways(s),offset=Math.abs(side)-c
  assert.ok(Math.abs(offset)>.21&&Math.abs(offset)<.37)
  const edge=2*Math.sign(side)+Math.sign(offset)
  edges.add(edge)
  const mesh=stoneMesh([{...s,near:1,z:0}])
  const crest=Math.max(...mesh.position.filter((_,i)=>i%3===2))
  assert.ok(crest>0&&crest<=.05)
  if(crest>=.03)crestEdges.add(edge)
 }
 assert.equal(edges.size,4)
 assert.deepEqual(crestEdges,edges)
}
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
