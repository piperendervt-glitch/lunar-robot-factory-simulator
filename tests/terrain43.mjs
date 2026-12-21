import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {pilot,segmentBill,driverPlan} from '../src/driver-work.mjs'
import {driverFlight,driverFootprint,driverMotion,driverOptions,driverPoint,driverShot,driverSurvey} from '../src/driver-physics.mjs'
import {driverStructure} from '../src/driver-structure.mjs'
import {arcPoint} from '../src/driver-profile.mjs'

const w=init({tier:'heavy',items:{solar:2},realism:{preset:'intro'}})
assert.ok(driverOptions(w,pilot).some(a=>a.length>12000))
assert.equal(driverSurvey(w,pilot,NaN).err,'range')
assert.equal(driverSurvey(w,{...pilot,follow:true,rc:999},100).err,'model')
assert.equal(driverSurvey(w,{...pilot,follow:true,levelAt:100,pitch:20},100).err,'model')

// The request 39 straight line. Compare the old cart's loads even
// though it cannot hold the requested payload under the new rules.
{
 const d={...pilot,az:45,banks:8,bucket:10,storage:'capacitor',length:4200}
 const s=driverSurvey(w,d,d.length)
 d.sections=s.segments.map((a,i)=>segmentBill(a,d,!i))
 const shot=driverShot({...d,line:d,target:'asteroid',kg:212.025,g:90,built:4200})
 const dead=driverStructure(w,d,d.sections),pulse=driverStructure(w,d,d.sections,shot)
 assert.equal(dead.first.at,300)
 assert.equal(dead.first.mode,'buckling')
 assert.equal(dead.first.phase,'dead')
 assert.ok(dead.first.stress>1.05&&dead.first.stress<1.06)
 assert.equal(dead.high.toFixed(1),'465.3')
 assert.equal(Math.round(pulse.stress),22616)
 assert.equal(pulse.mode,'joint')
 assert.equal(pulse.first.at,0)
 // Bracing the moving load cannot cure buckling under static weight.
 assert.deepEqual(driverStructure(w,d,d.sections.map(a=>({...a,supports:1000}))).first,dead.first)
 // Retain the wreckage in a shorter test forecast, without applying
 // static load a second time to the collapsed 300–400 m section.
 const short={...d,length:400,banks:8,sections:d.sections.slice(0,4).map(a=>({...a,supports:2}))}
 const trial=driverShot({...short,line:short,built:400})
 assert.equal(driverStructure(w,short,short.sections,trial).first.at,300)
 short.sections[3].broken=dead.first
 const again=driverStructure(w,short,short.sections,trial)
 assert.equal(again.first,null)
 assert.equal(again.rows[3].broken,true)
 assert.equal(again.rows[3].at,300)
 assert.ok(again.stress<1)
 assert.equal(driverShot({...short,line:short,built:400}).err,'')
 assert.equal(driverShot({...short,line:short,built:400,speed:320}).err,'broken')
}

// A measured arc chain must be unchanged by extension or a round trip
// through JSON. The last horizontal tangent is also used for flight.
{
 const d={...pilot,x:12,y:-18,az:39,pitch:-2,follow:true,rc:9000,levelAt:3800,fillHeight:100,
  length:4200,bucket:21,banks:5,supports:4}
 const short=driverSurvey(w,d,300),full=driverSurvey(w,d,d.length)
 assert.ok(full.ok&&full.cut>6000&&full.fill>3e6&&!full.pier)
 assert.deepEqual(short.segments,full.segments.slice(0,3))
 assert.deepEqual(driverSurvey(w,{...d,sections:JSON.parse(JSON.stringify(short.segments))},4200),full)
 d.sections=full.segments.map((a,i)=>segmentBill(a,d,!i))
 for(let i=1;i<d.sections.length;i++){
  const left=arcPoint(d.sections[i-1].arc,100),right=arcPoint(d.sections[i].arc,0)
  assert.ok(Math.abs(left.beta-right.beta)<1e-10)
  assert.equal(left.d,right.d)
  assert.equal(left.z,right.z)
  assert.ok(Math.abs(right.k)<=1/d.rc)
 }
 const p=driverPoint(w,d,3800)
 assert.ok(Math.abs(p.beta)<1e-9&&p.d<3800)
 const shot=driverShot({...d,line:d,target:'asteroid',kg:210,g:90,built:4200})
 assert.equal(shot.err,'')
 const q=driverStructure(w,d,d.sections,shot)
 assert.equal(q.first,null)
 assert.ok(q.curve>740&&q.payloadG>117&&q.payloadG<118)
 assert.ok(Math.abs(q.payloadG-shot.payloadG)<1e-8)
 assert.equal(q.rows.length,42)
 const result=driverFlight(w,d,shot)
 assert.ok(result.capture&&result.escape)
 const launch=driverMotion(w,d,shot,shot.release)
 assert.deepEqual(launch.bucket,launch.payload)
 assert.ok(Math.abs(driverMotion(w,d,shot,shot.release+result.time).payload.range-result.range)<1e-3)
 // A berm blocks the ground, including its side slopes.
 const a=full.points.find(a=>a.shoulder>10),az=d.az*Math.PI/180
 const obstacle=m=>driverFootprint({...w,driver:d},a.x+m*Math.cos(az),a.y-m*Math.sin(az),0)
 assert.equal(obstacle(1+a.shoulder-.1),true)
 assert.equal(obstacle(1+a.shoulder+.1),false)
 const noFill=driverSurvey(w,{...d,sections:null,fillHeight:1},4200)
 assert.ok(noFill.pier>0&&noFill.fill<full.fill)
}

// A descending launch reaches the edge of this DEM above terrain, but
// intersects the last sampled spherical shell before periapsis.
{
 const line={...pilot,az:28,pitch:-3}
 const flight=driverFlight(w,line,driverShot({...line,target:'asteroid',kg:210,g:90,built:4200}))
 assert.ok(flight.impact&&!flight.capture&&flight.err==='survey')
 assert.ok(flight.range>14800&&flight.range<14900)
}

// An embankment requires room during construction as well.
{
 const d={...pilot,pitch:8,fillHeight:50},q=driverPlan(w,d)
 const point=q.points.find(a=>a.shoulder>6),az=d.az*Math.PI/180
 const blocked={...w,buildings:[...w.buildings,{x:point.x+5*Math.cos(az),y:point.y-5*Math.sin(az)}]}
 assert.equal(driverPlan(blocked,d).err,'site')
 assert.notEqual(driverPlan(blocked,{...d,fillHeight:1}).err,'site')
}
console.log('PASS measured track extension, curvature, load failures, fill footprint and launch tangent')
