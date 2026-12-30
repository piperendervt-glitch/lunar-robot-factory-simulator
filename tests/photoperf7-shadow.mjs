import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {daylightAt,rideDay,setSeen,seenUtc} from '../src/future-date.mjs'
import {plan} from '../src/future-plan.mjs'
import {area} from '../src/trial-ground.mjs'
import {drives} from '../src/trial-path.mjs'
import {solarShader} from '../src/shadows.mjs'
import {wearerReceiver} from '../src/wearer-shadow.mjs'
import {groundReceiver} from '../src/future-ground-sun.mjs'
import {centre,solarRadius,visibleDisc,surveySun,discPoints} from '../src/future-sun-survey.mjs'
import {samples,span} from '../src/future-sun-bake.mjs'

const saved=seenUtc()
try{
 setSeen(rideDay)
 const {sky,edge}=daylightAt(seenUtc())
 const {el}=sky
 assert.ok(Math.abs(el*180/Math.PI-.61)<.002)
 assert.equal(visibleDisc(0),.5)
 assert.equal(visibleDisc(-1),0)
 assert.equal(visibleDisc(1),1)
 // Place a long box on the tangent plane of a 512 m survey. Include
 // lunar curvature in the independent height-angle calculation.
 const n=512
 for(const [u,v] of [[1,0],[0,-1],[-1,0],[0,1]])for(const H of [.5,1,2]){
  const field=surveySun({u,v,el,edge},(x,y)=>u*(x-centre[0])+v*(y-centre[1])>=.5?H:0,n)
  const points=discPoints(samples)
  for(const d of [12,35,56,70,80,95,110,135,180,230]){
   const angle=Math.atan(H/d-d/(2*1737400))
   const expected=visibleDisc((el-angle)/solarRadius)
   const got=field[2*(n/2-d)+1]
   assert.ok(Math.abs(got-expected)<.0002)
   const vote=points.filter(([x,y])=>el+solarRadius*y>angle).length
   assert.ok(Math.abs(vote/samples-expected)<=.5/samples)
  }
 }
 for(const p of discPoints(samples,.17)){
  assert.ok(Math.hypot(...p)<=1&&p[1]>=.17)
 }
 setSeen('2038-05-12T06:00:00Z')
 assert.notDeepEqual(daylightAt(seenUtc()).direction,daylightAt(rideDay).direction)
}finally{setSeen(saved)}

// All cells walked in the recorded visit, including the lander's
// terminal, must be inside the map even before taking a first step.
for(const x of [area.x0,area.x1])for(const y of [area.y0,area.y1]){
 assert.ok(Math.abs(x-centre[0])<span[0]/2&&Math.abs(y-centre[1])<span[1]/2)
}
for(const line of [plan.route,...drives.map(d=>d.line)])for(const {x,y} of line){
 assert.ok(Math.abs(x-centre[0])<span[0]/2-10&&Math.abs(y-centre[1])<span[1]/2-10)
}
for(const defines of [{TOUR_SOFT_SUN:1},{TOUR_PAIRED_SUN:1},{}]){
 const shader={...ShaderLib.standard,uniforms:{},defines}
 solarShader(shader,true)
 wearerReceiver(shader)
 assert.ok(!shader.fragmentShader.includes('surveyLight'))
 const slot={value:null}
 shader.fragmentShader+='\n// min(bankDisc,1.-grainShadow)'
 groundReceiver(shader,slot)
 assert.ok(shader.fragmentShader.includes('min(inSurvey('))
 assert.equal(shader.uniforms.surveyLight,slot)
 assert.ok(!shader.fragmentShader.includes("texelFetch(rayAtlas"))
 assert.match(shader.vertexShader,/gradePlane=float/)
 assert.match(shader.fragmentShader,/min\(daylight,solarVisibility\(\)\)/)
 assert.match(shader.fragmentShader,/casterDepth\(sunDepth/)
 assert.match(shader.fragmentShader,/world=min\(world,groundVisibility/)
}
