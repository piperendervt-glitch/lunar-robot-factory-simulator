import assert from 'node:assert/strict'
import {directions} from '../src/future-bounce-samples.mjs'
import {sunGrid} from '../src/future-sun-grid.mjs'

// In vehicle coordinates +X points along the rectangular shadow. x=0
// is the rear face. Irradiances are fractions of normal sunlight.
const {abs,PI,atan,hypot}=Math
const length=17,half=2.64/2,open=.015
const hand=[[.4,.81,.0029],[1,.59,.0062],[1.6,.44,.0084]]
function near(actual,expected,tolerance){
 assert.ok(abs(actual-expected)<=tolerance,`${actual} vs ${expected} ± ${tolerance}`)
}
// Exercise the actual terrain and lighting texture on a known slope.
// A 10 m ridge casts a 47.3 m shadow in the east-to-west test light.
const soil=.145,z=2*open/soil,sun={x:Math.sqrt(1-z*z),y:0,z}
const terrain=x=>x===900?10:Math.max(0,Math.min(x-360,440-x))/8
const map=sunGrid(terrain,sun,{lamps:[
 {x:880,y:-2100},{x:874,y:-1987,aimX:6,aimY:-13}
]})
const {data,width}=map.image
const cell=(x,y,c)=>data[4*((x-120)/2+(y+2480)/2*width)+c]
const direct=x=>cell(x,-2100,1),lit=(x,y)=>cell(x,y,2)
near(direct(500),2*open,1e-8)
near(direct(380),soil*(z-sun.x/8)/hypot(1,1/8),1e-8)
near(direct(420),soil*(z+sun.x/8)/hypot(1,1/8),1e-8)
near(direct(840),2*open,1e-8)
near(direct(880),0,1e-8)
near(lit(880,-2100),soil*5000/136000,1e-8)
near(lit(880,-2000),soil*12800/136000,1e-8)
for(const [y,radius] of [[-2100,20],[-2000,14]]){
 for(let r=2;r<=radius;r+=2)assert.ok(lit(880+r,y)<lit(878+r,y))
 near(lit(880+radius,y),0,1e-8)
}
map.dispose()
// Projected angle of one quadrant of a finite ground rectangle. The
// receiver normal points along the "ahead" dimension. Integral of
// x*h/(x*x + y*y + h*h)^2 over x∈[0,ahead] and y∈[0,across],
// divided by the projected angle π/2 of the complete visible ground.
function quadrant(h,ahead,across){
 const r=hypot(h,ahead)
 return (atan(across/h)-h/r*atan(across/r))/PI
}
const fraction=(h,d=length)=>2*quadrant(h,d,half)
for(const [h,shadow,irradiance] of hand){
 const exact=fraction(h)
 near(exact,shadow,.006)
 near(open*(1-exact),irradiance,.00009)
 assert.ok(fraction(h,11)<exact&&exact<fraction(h,23))
}
// A side-facing surface on the centre line sees only one half of the
// rectangle. The outer wall at y=half sees none of its own shadow.
near(open*(1-quadrant(1,half,length)),.01202949,1e-8)

// Direct integration with the rendering sample pattern. A vertical
// surface sees half of an unshadowed ground hemisphere, hence 2*open.
// Each sample covers 2π/n sr, with Lambertian radiance divided by π.
function reflected(rays,position,normal,d){
 const [x,y,h]=position,[nx,ny,nz]=normal
 let sum=0
 for(const [u,v,w] of rays){
  const cosine=nx*u+ny*v+nz*w
  if(cosine<=0)continue
  const t=-h/w,a=x+t*u,b=y+t*v
  if(a>=0&&a<=d&&abs(b)<=half)continue
  sum+=2*open*cosine
 }
 return sum*2/rays.length
}
const rear=[1,0,0],up=[0,0,1],side=[0,1,0]
// Reconstruct the horizontal value from the four texture channels,
// without requiring an additional texture lookup for oblique normals.
function horizontal(rays,p,d,c,s,n){
 const e=reflected(rays,p,[c,-s,0],d),w=reflected(rays,p,[-c,s,0],d)
 const a=reflected(rays,p,[s,c,0],d),b=reflected(rays,p,[-s,-c,0],d)
 const x=c*n[0]-s*n[1],y=s*n[0]+c*n[1]
 return Math.max(0,(e+w+a+b)/4+((e-w)*x+(a-b)*y)/2+(e+w-a-b)*(x*x-y*y)/4)
}
for(const n of [96,48]){
 const source=directions(n)
 assert.deepEqual(source,directions(n))
 assert.equal(source.length,n)
 for(const [u,v,w] of source){
  near(hypot(u,v,w),1,1e-12)
  assert.ok(w<0)
 }
 const worst=[0,0]
 const check=(value,reference,index=0)=>{
  near(value,reference,.25*reference)
  if(reference)worst[index]=Math.max(worst[index],abs(value/reference-1))
 }
 let nominal
 // Rotate the receiver and footprint together. This detects angular
 // aliasing hidden by a rectangle aligned with the sample axes.
 for(let yaw=0;yaw<360;yaw++){
  const a=yaw*PI/180,c=Math.cos(a),s=Math.sin(a)
  const rays=source.map(([x,y,z])=>[x*c+y*s,y*c-x*s,z])
  for(const d of [11,length,23]){
   const back=hand.map(([h,,reference])=>{
    const p=[0,0,h],value=reflected(rays,p,rear,d)
    check(value,reference)
    check(value,open*(1-fraction(h,d)))
    const result=horizontal(rays,p,d,c,s,rear)
    check(result,reference,1)
    check(result,open*(1-fraction(h,d)),1)
    return result
   })
   const top=reflected(rays,[0,0,1],up,d)
   const outer=horizontal(rays,[0,half,1],d,c,s,side)
   const clear=horizontal(rays,[d+1,0,1],d,c,s,rear)
   check(top,0)
   check(outer,open,1)
   check(clear,open,1)
   assert.ok(back[0]<back[1]&&back[1]<back[2]&&back[2]<outer)
   assert.ok(clear>2*back[1])
   if(!yaw&&d===length)nominal=[...back,top,outer,clear]
  }
 }
 console.log('PASS reflected ground',n,'directions, irradiance (%)',
  nominal.map(f=>+(100*f).toFixed(4)),'max error (%)',worst.map(e=>+(100*e).toFixed(2)))
}
