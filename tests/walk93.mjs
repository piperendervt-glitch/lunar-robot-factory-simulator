// The headset's lean moves the wearer's weight between the boots.
import assert from 'node:assert/strict'
import {neck,headLean,leanShare} from '../src/vr-lean.mjs'
import {feetStep,feetVelocity} from '../src/vr-feet.mjs'
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b)
// A head on a neck at (x, 0, z): turn, then nod, then tilt to the right.
function head(x,z,yaw=0,pitch=0,roll=0){
 const mul=(p,q)=>({w:p.w*q.w-p.x*q.x-p.y*q.y-p.z*q.z,x:p.w*q.x+p.x*q.w+p.y*q.z-p.z*q.y,
  y:p.w*q.y-p.x*q.z+p.y*q.w+p.z*q.x,z:p.w*q.z+p.x*q.y-p.y*q.x+p.z*q.w})
 const turn=(k,a)=>({x:0,y:0,z:0,w:Math.cos(a/2),[k]:Math.sin(a/2)})
 const q=mul(mul(turn('y',yaw),turn('x',pitch)),turn('z',-roll))
 const v=mul(mul(q,{x:0,y:.075,z:-.08,w:0}),{x:-q.x,y:-q.y,z:-q.z,w:q.w})
 const f=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y))
 return neck({x:x+v.x,z:z+v.z,yaw:f},q)
}
// Looking around and at one's boots is not a lean. A tilted head is.
for(const [yaw,pitch] of [[1,0],[-1.2,0],[0,-1],[.7,-.8]]){
 const p=head(.1,-.2,yaw,pitch)
 near(p.x,.1);near(p.z,-.2)
}
near(head(0,0,0,0,Math.asin(1/3)).x,.25/3)
near(head(0,0,Math.PI/2,0,Math.asin(1/3)).z,-.25/3)
// Room to stance: 8 cm to the right, and 8 cm ahead when facing west.
const lean=(from,to,az=0,yaw=0)=>{const s={};headLean(s,from,{az,yaw,dt:0});return headLean(s,to,{az,yaw,dt:0})}
const o={x:0,z:0}
near(lean(o,{x:.08,z:0}).right,.08)
near(lean(o,{x:0,z:-.08},Math.PI/2,Math.PI/2).ahead,.08)
near(lean(o,{x:.08,z:0},0,Math.PI/2).ahead,-.08)
near(leanShare({right:.03,ahead:0},0),0)
near(leanShare({right:.055,ahead:0},0),.5)
near(leanShare({right:-.08,ahead:0},0),-1)
near(leanShare({right:0,ahead:.12},.3),1)
near(leanShare({right:0,ahead:.12},-.3),-1)
near(leanShare({right:0,ahead:.12},0),0)
{
 // Lean for 5 s and come back: no lean to the other side is left over.
 const s={}
 let q
 for(let i=0;i<450;i++)q=headLean(s,{x:i?.09:0,z:0},{az:0,yaw:0,dt:1/90})
 assert.equal(leanShare(q,0)>.6,true)
 assert.equal(leanShare(headLean(s,o,{az:0,yaw:0,dt:1/90}),0),0)
}
function trial(){
 const s={},body={x:0,y:0,z:0},hand=x=>({x,y:1.1,z:-.2,yaw:0,pressed:false})
 const input={body,left:hand(-.25),right:hand(.25),lean:{right:0,ahead:0}},land=[],pulses=[]
 let time=0,m
 const next=()=>{
  time+=1/90
  m=feetStep(s,{...input,time})
  if(m.landing)land.push(m.landing)
  if(m.limit)pulses.push(m.limit)
  const v=feetVelocity(s,body,m.target,1/90)
  body.x+=v.x/90;body.y+=v.y/90
  assert.ok(m.feet.some(f=>f.planted))
 }
 return {input,body,land,pulses,next,run(t){for(let i=0;i<Math.round(t*90);i++)next()},get m(){return m}}
}
{
 // Both boots down: 85 % over the lean, 70 % after coming back up.
 const t=trial();t.run(.2);near(t.m.share[1],.5)
 t.input.lean.right=.08;t.run(1);near(t.m.share[1],.85,.001)
 const {right:r}=t.input
 r.pressed=true;t.next();r.y+=.1;t.run(1)
 assert.ok(t.m.feet[1].planted,'the loaded boot stays');assert.deepEqual(t.pulses,['right'])
 r.y-=.1;t.run(1);t.input.lean.right=0;t.run(1);near(t.m.share[1],.7,.001)
 // Over to the left: now the right boot is free, and the left one is not.
 t.input.lean.right=-.08;t.run(1);near(t.m.share[0],.85,.001)
 r.y+=.1;t.run(.6);assert.equal(t.m.active,'right')
}
{
 // The same foot twice: step, lean back over the other, step again.
 const t=trial(),{right:r}=t.input
 r.pressed=true;t.next();r.z-=.15;t.run(2);assert.deepEqual(t.land,['right'])
 const y=t.body.y
 t.input.lean.ahead=-.12;t.run(1.5);near(t.m.share[0],.85,.01);assert.ok(t.body.y<y-.05)
 t.input.lean.ahead=0;t.run(.2);r.z-=.1;t.run(2)
 assert.deepEqual(t.land,['right','right'])
}
{
 // Pressing a hand far down and letting it come up lifts nothing.
 const t=trial(),{left:l}=t.input
 l.pressed=true;t.next();t.run(.3)
 for(let i=0;i<45;i++){l.y-=.15/45;t.next()}
 t.run(.5);near(t.m.share[0],.85,.001)
 for(let i=0;i<45;i++){l.y+=.15/45;t.next()}
 t.run(.5);near(t.m.share[0],.7,.001)
 assert.deepEqual(t.pulses,[]);assert.deepEqual(t.land,[])
}
// The body sways while the arms swing. Up to 3 cm changes nothing. A sway
// towards the boot that stands goes along with every step.
for(const [sway,late] of [[0,0],[.03,0],[-.03,0],[.05,0],[.08,0],[.05,.25],[.08,.125]]){
 const t=trial(),{left:l,right:r}=t.input
 l.pressed=r.pressed=true
 for(let i=0;i<20*90;i++){
  const q=i/180
  r.z=-.2-.23*(1-Math.cos(2*Math.PI*q));l.z=-.2-.23*(1+Math.cos(2*Math.PI*q))
  t.input.lean.right=-sway*Math.sin(2*Math.PI*(q-late))
  t.next()
 }
 console.log('sway',sway,late,'steps',t.land.length,'distance',t.body.y.toFixed(2))
 assert.ok(t.land.length>=18&&t.body.y>5)
 t.land.forEach((side,i)=>i&&assert.notEqual(side,t.land[i-1]))
}
console.log('PASS 93 · neck, lean, latch, repeat step, press and return, sway')
