// Independent design survey. No credits, stock or completed line added
// to the world. Run manually with node tests/terrain43-search.mjs.
import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {pilot,driverPlan,segmentBill} from '../src/driver-work.mjs'
import {driverSurvey,driverShot,driverFlight,driverPoint} from '../src/driver-physics.mjs'
import {driverStructure} from '../src/driver-structure.mjs'

const world=init({tier:'heavy',items:{solar:2},realism:{preset:'intro'}})
const plans=[
 {target:'escape',length:3200,kg:3000,g:100,levelAt:2800,rc:9000,bucket:295,banks:80,supports:42,limit:300},
 {target:'escape',length:3200,kg:3000,g:100,levelAt:2800,rc:2200,bucket:684,banks:80,supports:105,limit:300},
 {target:'asteroid',length:4200,kg:210,g:90,levelAt:3800,rc:9000,bucket:21,banks:5,supports:4,limit:120}
]
for(const config of plans){
 const {length,limit}=config
 const count={tried:0,measured:0,clear:0,flight:0,pass:0}
 let best
 for(const [x,y] of [[12,-18],[17,-12]])for(let az=0;az<360;az++)for(const pitch of [-5,-2,-1,0,1]){
  const line={...pilot,...config,x,y,az,pitch,follow:true,fillHeight:100}
  count.tried++
  const q=driverSurvey(world,line,length)
  if(!q.ok)continue
  count.measured++
  if(driverPlan(world,line).err==='site')continue
  count.clear++
  line.sections=q.segments.map((s,i)=>segmentBill(s,line,!i))
  const shot=driverShot({...line,line,built:length})
  if(shot.err||shot.payloadG>limit)continue
  const nominal=driverFlight(world,line,shot)
  if(!nominal.capture||!nominal.escape)continue
  count.flight++
  const structure=driverStructure(world,line,line.sections,shot)
  if(structure.first)continue
  count.pass++
  if(best&&q.cut+q.fill>=best.cut+best.fill)continue
  const work=line.sections.reduce((sum,s)=>sum+s.work,0)
  const p=driverPoint(world,line,shot.length)
  best={x,y,az,pitch,cut:q.cut,fill:q.fill,high:q.high,pierHeight:q.column,
   deep:q.deep,work,hours:work/6,ratio:structure.stress,combinedG:shot.payloadG,
   releaseAngle:p.beta+p.d/1737400*180/Math.PI,perilune:nominal.perilune}
 }
 assert.ok(best)
 console.log(JSON.stringify({config,count,best},null,2))
}
