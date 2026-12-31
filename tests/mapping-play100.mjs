import assert from 'node:assert/strict'
import {advanceTicks,command} from '../src/sim.mjs'
import {surveyTrial} from '../src/mapping-trial.mjs'
import {surveyCamera,surveyLabel,surveyRobot} from '../src/mapping-focus.mjs'
import {machines} from '../src/mapping-fleet.mjs'
import {phase,trainSize,sight} from '../src/mapping-next.mjs'
import {breakCar} from '../src/mapping.mjs'
import {mapTrip} from '../src/mapping-trip.mjs'
import {groundObservation} from '../src/atlas-route.mjs'
import {tripNote} from '../src/rover-readout.mjs'

const start=performance.now()
const en=a=>a,ja=(_,a)=>a
const w=surveyTrial(),m=w.mapping,t=m.worms[0],q=m.tenders[0],p=m.pillars[0]
const tick=s=>advanceTicks(w,s*30)
const send=a=>assert.equal(command(w,'mapping',[a]),'')
const view=(D=en)=>machines(w,{},false,{D,button:(key,s)=>'<button data-key="'+key+'">'+s+'</button>'})
const initial=JSON.stringify(w)
assert.deepEqual([t.id,p.id,q.id,m.stock.length],[1,4,8,5])
for(const [key,robot,dist,name] of [['worm:1',t,11,'Train 1'],['pillar:4',p,9,'Tower 1'],['tender:8',q,5,'Service robot 1']]){
 assert.equal(surveyRobot(w,key).t,robot)
 const camera=surveyCamera(w,key)
 assert.equal(camera.dist,dist)
 assert.ok(Object.values(camera.inspectFocus).every(Number.isFinite))
 assert.ok(surveyLabel(w,key,en).startsWith(name))
 assert.match(surveyLabel(w,key,ja),/[ぁ-んァ-ヶ一-龠]/)
 assert.ok(view().includes('surveyView:'+key))
}
assert.ok(surveyCamera(w,'worm:1',390/844).dist>22)
assert.equal(surveyCamera(w,'worm:8'),undefined)
assert.equal(surveyRobot(w,'left:1'),undefined)
assert.doesNotMatch(view(),/NaN|undefined|[ぁ-んァ-ヶ一-龠]/)
assert.match(view(ja),/長くしても測る速さは変わりません/)
assert.deepEqual([1.8,3,5].map(h=>+sight(h).toFixed(1)),[19,24.5,31.6])
for(const [n,l,h,d] of [[10,7.2,42,3.2],[20,15.2,51,7.2],[30,23.2,55,11.2]]){
 const {length,hours,overhang}=trainSize(n)
 assert.deepEqual([+length.toFixed(1),Math.round(hours),+overhang.toFixed(1)],[l,h,d])
}
const dest={x:120,y:0}
assert.equal(groundObservation(w,dest).unknown,true)
assert.equal(Math.round(mapTrip(w,w.rovers[0],dest).unknown),60)
assert.match(tripNote(w,0,dest,en,mapTrip),/unsurveyed/i)
assert.equal(JSON.stringify(w),initial)

send({do:'area',x0:16,y0:1,x1:36,y1:31,worms:m.worms.map(t=>t.id)})
const before=surveyCamera(w,'worm:1')
tick(300)
assert.notDeepEqual(surveyCamera(w,'worm:1').inspectFocus,before.inspectFocus)
assert.equal(breakCar(w,t.id,5),'')
tick(110)
assert.match(surveyLabel(w,'worm:1',en),/Reconnecting/)
tick(190)
assert.equal(t.cars.length,9)
const detached='left:'+m.left[0].id
assert.match(surveyLabel(w,detached,en),/Awaiting recovery/)
tick(300)
send({do:'post',id:p.id,x:16,y:1})
for(const [s,tower,action] of [[50,'post','attach'],[50,'raise','attach'],[310,'watch','pick'],[490,'watch','fix']]){
 tick(s)
 assert.equal(p.phase,tower)
 assert.equal(q.job.kind,action)
 assert.ok(view(ja).includes(phase(q,ja)))
}
tick(1200)
assert.equal(t.cars.length,10)
assert.equal(surveyCamera(w,detached),undefined)
assert.equal(m.stock.length,5)
const elapsed=Math.round(performance.now()-start)
console.log('PASS 100i survey camera, service, recovery and route warnings in',elapsed,'ms')
