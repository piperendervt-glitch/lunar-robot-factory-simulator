import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rollingBed,fragmentShadows,wallReturn} from '../src/future-road.mjs'
import {footprint,rimGrid,hollowLux} from '../src/future-apron-light.mjs'

// The 4.8 m repeat has 384 increments of 12.5 mm. Across the wrap,
// put a 10 mm lip 10 cm upstream and a 20 mm lip 10 cm downstream.
const n=384,w=n+32,step=.0125,data=new Uint8Array(4*w*w)
const at=(i,j)=>4*((j+16)*w+i+16)
const profile=new Float32Array(n*n)
profile[n-8]=.010/step
profile[8]=.020/step
fragmentShadows(data,w,0,profile,'rolls')
const k=at(0,0)
assert.deepEqual([...data.slice(k,k+4)],[128,91,46,128])
const sun=lunarSky(plan.utc)
const beam=136000*wallReturn(Math.tan(sun.el),.4,.2)
// Half of the projected annulus at atan(0.2), facing a slope of
// atan(0.4) in addition to the surveyed solar elevation.
assert.ok(Math.abs(beam-123.9646)<.001)
assert.ok(Math.abs(beam-136000*.12*.5*Math.sin(Math.atan(.2))**2*Math.sin(sun.el+Math.atan(.4)))<1e-8)

// Independently trace both horizons and both signed slopes, including
// the edges of the filter border. No dependence on the car or camera.
const z=rollingBed()
assert.deepEqual(z,rollingBed())
// The up-sun end of a full sweep from the left filter border
// reaches -400. A single +384 would read the preceding row.
const wrap=i=>((i%n)+n)%n
const height=(i,j)=>z[wrap(i)+n*wrap(j)]
fragmentShadows(data,w,0,z,'rolls')
for(let j=-16;j<n+16;j+=11)for(let i=-16;i<n+16;i+=7){
 const p=at(i,j)
 let near=0,far=0
 for(let d=1;d<=n;d++)near=Math.max(near,(height(i-d,j)-height(i,j))/d)
 for(let d=1;d<=55;d++)far=Math.max(far,(height(i+d,j)-height(i,j))/d)
 const dx=(height(i+1,j)-height(i-1,j))/2
 const dy=(height(i,j+1)-height(i,j-1))/2
 const pack=x=>Math.round(128+127*x/.56)
 const view=x=>Math.round(255*x/.56)
 assert.deepEqual([...data.slice(p,p+4)],[pack(dx),view(far),view(near),pack(dy)])
}
let covered=0,slopes=0
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const h=height(i,j)*step
 if(h>0)covered++
 assert.ok(h>=0&&h<=.03)
 const dx=(height(i+1,j)-height(i-1,j))/2
 const dy=(height(i,j+1)-height(i,j-1))/2
 assert.ok(Math.hypot(dx,dy)<Math.tan(35*Math.PI/180))
 slopes+=dx*dx
}
assert.ok(Math.abs(covered/z.length-.80)<.01)
assert.ok(Math.abs(Math.sqrt(slopes/z.length)-.1278)<.0001)
console.log('PASS graded and loose undulations, visible and opposing horizons',{covered,beam})

// A 2 m survey of a wider hollow. From a level bottom the neighbouring
// 4 m² patch rises 0.2 m and faces inwards on a 1-in-4 gradient.
const ground=new Float32Array(4*512*640),top=new Float32Array(512*640)
const bottom=512*240+140 // (400, -2000)
const receiver=(400-footprint.x)/2+rimGrid.w*(-2000-footprint.y)/2
ground[4*(bottom-1)]=ground[4*(bottom+1)]=.2
ground[4*(bottom+2)]=1
ground[4*(bottom+1)+1]=.02
const expected=136000*.02*4*.2*.3/(4.04*(Math.PI*4.04+4*Math.hypot(1,.25)))
const measured=hollowLux(ground,top,()=>false)[receiver]
assert.ok(Math.abs(measured-expected)<1e-5)
assert.equal(hollowLux(ground,top,()=>true)[receiver],0)
top[bottom+1]=1
assert.equal(hollowLux(ground,top,()=>false)[receiver],0)
console.log('PASS survey-scale rim reflection, shade and cover',{expected,measured})
