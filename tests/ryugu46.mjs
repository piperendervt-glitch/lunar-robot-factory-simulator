import assert from 'node:assert/strict'
import {init,restorePower} from '../src/sim.mjs'
import {loadMission} from '../src/save.mjs'
import {createSurface,advanceSurface,enqueue,forces} from '../src/ryugu-surface.mjs'
import {height,normal,oldGround,radius,distance,positionAt,nearby} from '../src/ryugu-world.mjs'
import {shapeReport} from '../src/ryugu-ui.mjs'

const close=(x,y,e=1e-9)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)
const ground=s=>radius(s.lat,s.lon)+height(s)
const json=JSON.stringify
const copy=x=>JSON.parse(json(x))
const robot=()=>createSurface({time:0,mass:200,fuel:2})
const zero={lat:0,lon:0}
const former={lat:-29.79246656673163,lon:146.4183054305613} // #1, v38
close(oldGround(former),495.1561901628)
const landed={phase:'landed',z:0}
const fixed={phase:'fixed',z:0,fixed:true,rock:691}
const v38=init()
v38.v=38
const lunar=json(v38)
function resume(state,check,phase='surface'){
 const s={...robot(),...state,pits:{'g234-0':10},pitPoints:{'g234-0':zero},
  visits:[{...zero,t:100}],closed:true,raw:state.raw??9,cargo:1.1,
  queue:[{action:'open'},{action:'mine',kg:2}]}
 const mission={phase,surface:s,back:{start:10000,end:60000},sample:{cargo:.5}}
 const packet={t:250,mission}
 const w={...v38,ryugu:{...mission,buffer:packet,downlink:[packet],uplink:[{action:'plan',orders:s.queue}]},
  ryuguReport:{...packet,schedule:[{seq:1,action:'mine'}]},ryuguLog:{visits:s.visits,pits:s.pits,pitPoints:s.pitPoints}}
 const bytes=json(w)
 const {world:next,source}=loadMission(k=>k==='lrfs38.world'?bytes:null)
 assert.equal(source,38)
 const {v,ryugu:m,ryuguReport:r,ryuguLog,...moon}=next
 assert.equal(v,39)
 assert.ok(json({v:38,...moon})===lunar,'lunar state changed')
 assert.deepEqual(ryuguLog,w.ryuguLog)
 assert.deepEqual(m.back,mission.back)
 assert.deepEqual(m.sample,mission.sample)
 assert.deepEqual(m.uplink,w.ryugu.uplink)
 assert.deepEqual(r.schedule,w.ryuguReport.schedule)
 assert.equal(m.phase,phase)
 for(const saved of [m,r.mission,m.buffer.mission,m.downlink[0].mission]){
  const q=saved.surface
  for(const k of ['lat','lon','vx','vy','vz','battery','fuel','mass','closed','raw','cargo','pits','pitPoints','visits','queue'])
   assert.deepEqual(q[k],s[k],k)
  check(q)
 }
 assert.ok(json(restorePower(copy(next)))===json(next),'second migration')
}
resume(landed,s=>assert.equal(s.z,0))
for(const phase of ['surface','back'])resume(fixed,s=>{
 assert.ok(s.fixed&&s.rock===691&&!s.releasedRock)
 assert.equal(s.z,0)
},phase)
resume({...fixed,...former,rock:1},s=>{
 assert.ok(!s.fixed&&s.rock===null&&s.phase==='landed'&&s.z===0)
 assert.equal(s.releasedRock,1)
 assert.match(shapeReport(s,(en,ja)=>ja),/#1.*爪/)
})
// Old reach to #691 was 3.998 m. At 4.026 m a new grip is out of
// reach, but one already latched still supplies the full reaction.
resume({...fixed,lon:-.073,raw:0},s=>{
 assert.ok(!nearby(s,s.kit.reach).some(b=>b.id===691))
 assert.ok(forces(s).hold>forces(s).reaction)
 const q=copy(s)
 advanceSurface(q,150)
 assert.equal(q.results.at(-1).reason,'')
 assert.ok(q.fixed&&q.rock===691&&q.raw>1.79)
})
resume({...former,phase:'grip',z:0,rock:1,job:{order:{action:'grip',id:1},start:0,electric:0,fuel:2}},s=>{
 assert.ok(!s.fixed&&s.rock===null&&s.closed)
 assert.equal(s.results.at(-1).reason,'removed')
 const q=copy(s)
 advanceSurface(q,1)
 assert.equal(q.results[1].action,'open')
 assert.equal(q.results[1].t,s.at)
})
resume({phase:'hover',z:20},s=>{
 close(s.z,18.56)
 close(ground(s)+s.z,522)
 assert.ok(!s.raised)
})
resume({...former,z:20},s=>close(ground(s)+s.z,515.1561901628))
resume({phase:'descent',z:10,vz:-.02,progress:.5},s=>{
 close(ground(s)+s.z,512)
 close(1-s.z/s.descentHeight,.5)
})
resume({lat:-43,lon:21,z:20},s=>{
 assert.ok(s.raised&&s.z===20)
 assert.match(shapeReport(s,en=>en),/20 m/)
})
// The old itinerary must not drive the craft through the new ground.
for(const z of [0,1,10]){
 const flight={start:-15,seconds:30,path:[]}
 resume({phase:'hop',z,vx:.02,vy:.01,vz:-.04,flight},s=>{
  assert.equal(s.flight.start,s.at)
  const p=positionAt(s.flight,0)
  assert.deepEqual([p.east,p.north,p.up],[.02,.01,-.04])
  close(p.z,z===0?0:z===1?20:8.56)
  assert.equal(!!s.raised,z===1)
  assert.ok(s.flight.path.length>1&&s.flight.path.every(q=>q.z>=0))
  assert.equal(s.flight.end.z,0)
 })
}
{
 const flight={start:0,seconds:50,path:[zero]}
 const s={...robot(),phase:'hop',z:10,vx:.02,flight,sequence:1,job:{start:0,order:{action:'jet'}}}
 const previous={seq:1,reported:true,path:[zero]}
 const active={seq:2,receivedPath:true,action:'jet',path:[zero],target:former,end:50}
 const w=restorePower(copy({...v38,ryugu:{surface:{...s,lon:12}},
  ryuguReport:{mission:{surface:s},schedule:[previous,active]}}))
 const {mission,schedule:[past,row]}=w.ryuguReport
 assert.deepEqual(past,previous)
 assert.deepEqual(row.target,former)
 const a=mission.surface.flight
 assert.deepEqual(row.path,a.path.map(({lat,lon,z})=>({lat,lon,z})))
 assert.equal(row.path[0].lon,0) // The current location has not arrived by radio.
 assert.equal(row.end,a.start+a.seconds)
}
console.log('PASS 46 v38 ground, claw, hover, flight, sample return, reports and unchanged lunar bytes')

// Actual powered descents. The normal velocity is absorbed at 2 cm/s
// and halved on rebound at 5 cm/s. The 30° slope also causes sliding.
for(const [lat,lon,degrees] of [[24.25,-133.75,.45937],[1.25,-144.75,30.00110],
 [3.25,-110.75,18.71610],[5.25,-76.75,19.36546],[6.25,-59.75,13.61112]]){
 const p={lat,lon},n=normal(p)
 assert.equal(height(p),0)
 close(Math.acos(n.up)*180/Math.PI,degrees,.00001)
 for(const speed of [.05,.02]){
  const s=Object.assign(robot(),p)
  enqueue(s,[{action:'touch',speed}])
  const t=20/speed
  advanceSurface(s,t-1)
  assert.equal(s.phase,'descent')
  close(s.z,speed)
  advanceSurface(s,t)
  assert.equal(s.z,0)
  close(s.vx*n.east+s.vy*n.north+s.vz*n.up,speed===.05?.025*n.up:0)
  if(speed===.05||degrees>30){
   assert.ok(s.flight&&s.flight.path.every(p=>p.z>=0))
   if(speed===.05)assert.ok(s.flight.maxHeight>0)
   else assert.ok(s.vz<0&&Math.hypot(s.vx,s.vy)>0)
  }else assert.equal(s.phase,'landed')
  advanceSurface(s,9200)
  assert.equal(s.phase,'landed')
  assert.equal(s.visits.length,1)
  assert.equal(distance(s,s.visits[0]),0)
  assert.deepEqual([s.z,s.vx,s.vy,s.vz],[0,0,0,0])
  if(speed===.02&&degrees>30)assert.ok(distance(p,s)>1)
 }
}
console.log('PASS 46 ten descents on flat ground and four slopes, rebound, friction and rest')
