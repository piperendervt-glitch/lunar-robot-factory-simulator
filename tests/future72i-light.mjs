import assert from 'node:assert/strict'
import {Scene,DirectionalLight,Vector3} from 'three'
import {printAim} from '../src/exposure.mjs'
import {solarMaps,penumbra} from '../src/shadows.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {serviceRows} from '../src/future-terraces.mjs'
import {lightingLayout} from '../src/future-network.mjs'
import {wallVolume} from '../src/future-wall-light.mjs'
import {DataUtils} from 'three'
import {directions} from '../src/future-bounce-samples.mjs'
import {sunGrid,screenedAlbedo} from '../src/future-sun-grid.mjs'
import {footprint,returnApron} from '../src/future-apron-light.mjs'

const sun=lunarSky(plan.utc),beam=new Vector3(sun.x,sun.y,sun.z)
const close=(v,w,tol)=>assert.ok(Math.abs(v-w)<tol,`${v} vs ${w}`)
// A diffuse white card at 30, 300 or 3000 lx records at .09, .14
// or the unmodified daylight value. A small highlight cannot raise it.
for(const [lux,level] of [[30,.09],[300,.14],[600,.1550515]]){
 const radiance=lux/(136000*Math.PI)
 close(radiance*2**printAim(11,lux,2*lux),level,.000001)
}
close(printAim(8,3000,3000),8,1e-9)
close(printAim(7,600,3000),7,1e-9)
close(printAim(7,0,0),7,1e-9)
const flux=136000,flat=flux*sun.z
close(flat,3474,1)
const bank=flux*Math.sin(Math.asin(sun.z)+Math.PI/60)
close(bank,10584,2)
for(const n of [48,96]){
 // An infinite horizontal reflector fills exactly half the projected
 // hemisphere of any vertical plate, irrespective of its azimuth.
 const view=directions(n).reduce((s,[,y])=>s+Math.max(0,-y)*2/n,0)
 close(view,.5,.008)
 close(view*flat*.12,208.44,3.5)
 close(view*bank*.12,635.04,10.5)
}

// A 1000 lx diffuse patch at the SW survey corner falls to 375 lx
// two metres east and four metres north (3/4 by 1/2 of the weights).
const site={terraces:[],homes:[],greenhouses:[],lamps:[],
 hall:{x:640,y:-2140,width:10,length:12,height:10,z:0}}
const survey=sunGrid(()=>0,beam,site)
const levels=new Float32Array(footprint.w*footprint.h)
levels[0]=1000
returnApron(survey,site,levels)
function read(x,y,c=1){
 const i=(x-120)/2+512*(y+2480)/2
 return survey.image.data[4*i+c]*flux
}
close(read(202,-2276,2),375*.12,.001)
close(read(208,-2276,2),0,.0001)
close(read(202,-2276),flat*.12,.001)
close(read(558,-2120),flat*screenedAlbedo,.001)
assert.equal(read(640,-2140),0)
survey.dispose()

// Sun diameter on the observed machine-to-store light path.
close(penumbra(25.797),.24,.003)
// 36 circuits at 30 kW. The four shared circuits feed eight 11.25 kW
// stands plus 8 x (1500 + 225) W and 9 x (500 + 1300) W fixtures.
const layout=lightingLayout(plan,futureGround)
assert.equal(layout.lamps.length,44)
assert.equal(plan.lamps.length,40)
const rows=serviceRows(layout)
assert.equal(rows.filter(r=>r.span===6).reduce((s,r)=>s+r.n,0),8)
assert.equal(rows.filter(r=>r.span===5).reduce((s,r)=>s+r.n,0),9)
const fixtures=rows.reduce((s,r)=>s+r.n*(r.watts+(r.span===6?225:1300)),0)
assert.equal(fixtures,30000)
assert.equal(layout.lamps.reduce((s,p)=>s+p.watts,0)+fixtures,1200000)
for(const p of layout.lamps.slice(40)){
 close(futureGround(p.x,p.y),p.z,.001)
 assert.equal(p.watts,11250)
 for(const q of plan.lanes.filter(q=>q.junction||q.width===2)){
  for(let i=1;i<q.points.length;i++){
   const a=q.points[i-1],b=q.points[i],x=b.x-a.x,y=b.y-a.y
   const t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y)))
   assert.ok(Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y)>q.width/2+1.04)
  }
 }
}
const first={...layout.lamps[40],x:520,y:-2000,z:-200}
const setup={...site,lamps:[first,{...first,x:560}]}
const table=sunGrid(()=>-200,beam,setup)
const axis=4*((520-120)/2+512*240)
close(table.image.data[axis+2]*flux/screenedAlbedo,60*5000/160,.001)
const sampleHeads=rows=>{
 const v=wallVolume({...setup,terraces:rows},[],table)
 const {data,width,height}=v.image
 const key=4*(35+width*(19+height*2))+3 // (536,-2000,-200)
 const value=[key,key+2*width].map(i=>DataUtils.fromHalfFloat(data[i]))
 v.dispose()
 return value
}
assert.deepEqual(sampleHeads([]),[1,2])
assert.deepEqual(sampleHeads([{x:526,y:-2000,z:-200,width:4,length:10,height:16}]),[2,0])
table.dispose()
const scene=new Scene(),sunlight=new DirectionalLight()
scene.add(sunlight,sunlight.target)
const map=solarMaps(scene,sunlight,8192,true)
sunlight.target.position.set(plan.stop.x,plan.stop.y,plan.stop.z+2)
map(beam,true,{shadow:3,distance:800,solarDisc:true})
scene.updateMatrixWorld()
const far=scene.children.find(q=>q.isDirectionalLight&&q!==sunlight)
far.shadow.updateMatrices(far)
for(const t of plan.terraces)for(const z of [t.z,t.z+t.height]){
 const p=new Vector3(t.x,t.y,z).applyMatrix4(far.shadow.matrix)
 for(const v of p.toArray())assert.ok(v>0&&v<1,'uncovered terrace at '+t.x+' / '+z)
}
console.log('PASS solar cone, projected soil, second reflection, station shadow coverage')
