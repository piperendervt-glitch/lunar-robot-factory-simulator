import assert from 'node:assert/strict'
import {ground,rocksAt,rockContact,terrainState,SCALE,STRIDE} from '../src/terrain.mjs'
import {roughState} from '../src/rough.mjs'
import {WORM} from '../src/mapping-spec.mjs'
import {coverage,feel,look} from '../src/mapping-record.mjs'
import {alternative,stripPlan,stripReport} from '../src/mapping-strip.mjs'

const close=(a,b,d=1e-7)=>assert.ok(Math.abs(a-b)<=d,a+' vs '+b)
function unknown(q,metres){
 close(q.unknown,metres)
 close(q.known,q.length-metres)
 for(const k of ['grade','rocks','cut','fill','obstructed'])assert.equal(q[k],null)
 assert.deepEqual(q.work,[])
 assert.deepEqual(q.samples,[])
}

{
 // A missing shoulder invalidates both adjoining metres, even with
 // a complete centreline. Use the real height grid and survey records.
 const w={terrain:terrainState(),t:600},profile=[0,.6,-.2,0]
 const road=[{x:0,y:0},{x:3,y:0}]
 for(let x=0;x<=3;x++)for(let y=-2;y<=2;y++){
  const height=x===1&&y>0?profile[1+y]:profile[x]
  w.terrain.dz[(x+y*STRIDE)*SCALE]=height-ground(x,y)
  if(x!==2||y!==1)feel(w,x,y,{by:2})
 }
 unknown(stripReport(w,road),2)
 feel(w,2,1,{by:2})
 const q=stripReport(w,road)
 close(q.grade,.8)
 assert.deepEqual(q.samples.map(p=>p.z),profile)
 // With a 20% limit the new bed is 0, .2, 0, 0. At the middle
 // metre +40 cm crosses to -20 cm two thirds of the way along it.
 // The two triangles have bases 2/3 and 1/3 m, width 3 m, 1500 kg/m³.
 close(q.cut,1500)
 close(q.fill,600)
 assert.equal(q.work.length,3)
 for(const [i,r] of q.work.entries()){
  close(r.x,i+.5)
  close(r.z,[.1,.1,0][i])
  close(r.cut,[900,600,0][i])
  close(r.fill,[0,150,450][i])
 }
 // Turn through the same four elevations at the peak. The bed at the
 // corner must stay at .2 m instead of restarting from the .6 m crest.
 const bend=stripReport(w,[road[0],{x:1,y:0},{x:1,y:2}])
 assert.deepEqual(bend.samples.map(p=>p.z),profile)
 close(bend.cut,q.cut)
 close(bend.fill,q.fill)
 for(const [i,r] of bend.work.entries())close(r.z,q.work[i].z)
}

const w={terrain:{...terrainState(),rough:roughState(554)},t:600}
const line=[{x:100,y:135},{x:120,y:135}]
function measure(world,route=line){
 const band=stripPlan(route,1)
 const {height,detail,rays}=WORM
 for(const {a:[x,y],b:[end],worm:by} of band.lanes)
  for(let i=0;i<=20;i+=2)look(world,{x:x+i*Math.sign(end-x),y,height,detail,rays,by})
 close(coverage(world,band),1)
}
unknown(stripReport(w,line),20)
assert.equal(alternative(w,line),null)
measure(w)

// Count actual discs, including those centred outside the construction
// width. One rock straddling the join of two legs is still one obstacle.
const rocks=rocksAt(w,110,135,18)
function hits(points,width){
 return rocks.filter(p=>p.d>=.15&&points.slice(1).some((b,i)=>{
  const a=points[i],dx=b.x-a.x,dy=b.y-a.y
  const x=p.x-a.x,y=p.y-a.y
  const gap=x*dx+y*dy<0?Math.hypot(x,y):
   (x-dx)*dx+(y-dy)*dy>0?Math.hypot(x-dx,y-dy):Math.abs(x*dy-y*dx)/Math.hypot(dx,dy)
  return gap<=width/2+p.d/2
 })).length
}

// Start from the actual lunar surface at metre stations. Integrate
// independent 1 mm slices of the centimetre survey to check both masses.
const raw=Array.from({length:21},(_,i)=>ground(100+i,135,w))
const heights=raw.map(z=>Math.round(100*z)/100)
for(const [kind,width,limit,n] of [['road',3,.2,18],['rail',2,.172,14],['grid',1,Math.tan(Math.PI/15),7]]){
 const q=stripReport(w,line,kind)
 close(q.known,20)
 close(q.unknown,0)
 close(q.limit,limit)
 assert.equal(q.rocks,hits(line,width))
 assert.equal(q.rocks,n)
 if(kind==='grid')assert.equal(q.obstructed,rockContact(w,100,135,120,135,.36,.4))
 assert.deepEqual(q.samples.map(p=>p.z),heights)
 close(q.grade,Math.max(...raw.slice(1).map((z,i)=>Math.abs(z-raw[i]))),.01)
 let bed=heights[0],cut=0,fill=0
 for(const [i,z] of heights.slice(1).entries()){
  const dz=z-bed
  const next=bed+Math.sign(dz)*Math.min(limit,Math.abs(dz))
  for(let j=0;j<1000;j++){
   const t=(j+.5)/1000
   const depth=(1-t)*(heights[i]-bed)+t*(z-next)
   const kg=depth*width*1500/1000
   if(kg>0)cut+=kg
   else fill-=kg
  }
  bed=next
 }
 assert.ok(cut>0&&fill>0)
 close(q.cut,cut,.002)
 close(q.fill,fill,.002)
 for(const k of ['cut','fill'])close(q[k],q.work.reduce((sum,r)=>sum+r[k],0))
}

const before=stripReport(w,line),detour=alternative(w,line)
assert.deepEqual(detour.points,[line[0],{x:110,y:140},line[1]])
assert.equal(detour.report.rocks,hits(detour.points,3))
assert.equal(detour.report.rocks,16)
assert.ok(!detour.report.unknown&&detour.report.rocks<before.rocks&&detour.report.cut<before.cut)
assert.ok(detour.report.fill<before.fill)
const restored=JSON.parse(JSON.stringify(w))
delete restored.terrain.rough
assert.deepEqual(stripReport(restored,line),before)
assert.deepEqual(alternative(restored,line),detour)
measure(restored)
assert.equal(stripReport(restored,line).rocks,0)

// Fewer rocks and less excavation alone do not justify extra fill.
const other=[{x:120,y:120},{x:140,y:120}]
measure(w,other)
const direct=stripReport(w,other)
const longer=stripReport(w,[other[0],{x:130,y:125},other[1]])
assert.ok(longer.rocks<direct.rocks&&longer.cut<direct.cut&&longer.fill>direct.fill)
assert.ok(!alternative(w,other))

// Some measured stones in the trench fit under the cart.
const low=[{x:100,y:80},{x:120,y:80}]
measure(w,low)
const route=stripReport(w,low,'grid')
assert.ok(route.rocks>0&&!route.obstructed)
assert.equal(route.obstructed,rockContact(w,100,80,120,80,.36,.4))
console.log('PASS survey strip, measured grades, crossing cut/fill, rock widths, detour and repeat survey')
