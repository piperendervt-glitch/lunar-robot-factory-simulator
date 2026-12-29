import assert from 'node:assert/strict'
import {plan,rideAt,futureGround} from '../src/future-plan.mjs'
import {distanceFromTrail} from '../src/future-relief.mjs'
import {powderAtlas,powderBed,powderHeight,powderWeight,powderScale,shoulderArea} from '../src/future-powder.mjs'
import {blockTile} from '../src/future-blocks.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {stoneResponse} from '../src/future-trail-light.mjs'
import {cells} from '../src/future-beds.mjs'
import {ShaderLib} from 'three'

// Physical survey, sampled under both wheels before preparing the optical bed.
function track(){
 const values=[]
 for(let i=0;i<=plan.route.at(-1).s;i+=.5){
  const p=rideAt(i)
  for(const d of [-1.075,1.075])
   values.push(futureGround(p.x-d*Math.sin(p.yaw),p.y+d*Math.cos(p.yaw)))
 }
 return values
}
const contact=track(),bed=powderBed(),atlas=powderAtlas()
assert.equal(powderWeight(3.28),0)
assert.equal(powderWeight(3.83),1)
assert.equal(bed.levels.length,3)
const w=atlas.w+8,texels=new Uint8Array(w*atlas.h*4)
const shader=atlas.write(texels,w,0)
// The same area of loose material is spread over a broader footprint
// as the camera recedes. Check the integral and both buried ends.
assert.equal(shoulderArea,plan.car.sink*plan.car.tread/4)
for(const radius of [.18,.28,.55]){
 let area=0
 for(let i=0;i<100;i++){
  const u=(i+.5)/50-1
  const h=15/16*shoulderArea*(1-u*u)**2/radius
  assert.ok(h>0&&h<plan.car.sink)
  area+=radius*h/50
 }
 assert.ok(Math.abs(area-shoulderArea)<1e-9)
}
assert.match(shader,/stamp=max\(max\(channel,bank\),max\(max\(tr,fade\),footTraffic\)\)/)
assert.match(shader,/traffic\*smoothstep\(\.04,\.94,history.z\)/)
assert.match(shader,/3\.75\*area\*u\*\(1\.-u\*u\)/)
assert.match(shader,/second-\.5\*dot\(grade,grade\)/)
assert.match(shader,/sandShade=mix/)
const stride=cells+32
for(let layer=0;layer<3;layer++){
 const z=bed.levels[layer].z
 let power=0
 for(let i=0;i<z.length;i++)power+=z[i]*z[i]
 assert.ok(power>0)
 // A subpixel tile must converge to the horizon and second moment
 // stored in the resolved layer. Leave out the wrapped border.
 let horizon=0,moment=0
 for(let j=16;j<16+cells;j++)for(let i=16;i<16+cells;i++){
  const k=4*(i+w*(j+layer*stride))
  horizon+=texels[k+2]
  moment+=texels[k+1]
 }
 assert.ok(Math.abs(horizon/(255*cells*cells)-.18)<1/255)
 assert.ok(Math.abs(moment/(255*cells*cells)-.0625)<1/255)
 for(let y=0;y<stride;y+=5){
  const k=4*w*(y+layer*stride)
  assert.deepEqual(texels.subarray(k,k+128),texels.subarray(k+4*cells,k+4*stride))
 }
}
// A slope has no residual after fitting a plane to the 25 by 25 samples.
// The smooth and coarse parts of the same material must both survive.
const windows=[]
let seed=72516
const draw=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
for(let i=0;i<200;i++){
 const offset=(i%2?1:-1)*(1.5+28.5*draw()),p=rideAt(16+(i>>1)*9.7+draw()*9.7)
 const x=p.x-offset*Math.sin(p.yaw),y=p.y+offset*Math.cos(p.yaw)
 assert.ok(powderScale(bed,x,y)>0)
 if(!powderWeight(distanceFromTrail(x,y)))continue
 let s=0,sx=0,sy=0,q=0
 for(let j=-12;j<=12;j++)for(let k=-12;k<=12;k++){
  const h=powderHeight(bed,x+j*.005,y+k*.005)*1000
  s+=h;sx+=j*h;sy+=k*h;q+=h*h
 }
 windows.push(Math.sqrt(q/625-(s*s+(sx*sx+sy*sy)/52)/625**2))
}
windows.sort((a,b)=>a-b)
// A third of the course crosses graded yards, whose loose fraction is thin.
const [low,mid,high]=[.05,.5,.95].map(u=>windows[Math.floor(u*windows.length)])
assert.ok(low>=1&&low<=2&&mid>=3&&mid<=5&&high>=8&&high<=18,[low,mid,high])
assert.deepEqual(track(),contact)
const sun=lunarSky(plan.utc),kinds=new Set()
for(let i=79;i<=87;i++)for(let j=-170;j<=-153;j++){
 let prior
 for(const {kind} of blockTile(plan,sun,i,j)){
  assert.notEqual(kind,prior)
  prior=kind
  kinds.add(kind)
 }
}
assert.equal(kinds.size,12)
for(const src of ['', 'varying vec3 vBed;']){
 const shader=stoneResponse(src+ShaderLib.physical.fragmentShader)
 assert.match(shader,/#define NORMAL_ALBEDO/)
 assert.match(shader,/texture2D\(trailRegolith,soilUV0\)/)
 assert.match(shader,/mineral=clamp\(diffuseColor.g\/.12,1.,1.6\)/)
}
console.log('PASS powder windows, tile seams, 12 fractures, unchanged wheel contacts',windows.length,low,mid,high)
