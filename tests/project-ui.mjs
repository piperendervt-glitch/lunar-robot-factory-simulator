import assert from 'node:assert/strict'
import {projectFrame,projectPlans} from '../src/future-project.mjs'
import {projectCard,projectImage,projectLink} from '../src/project-ui.mjs'

for(const ja of [true,false]){
 const ui={D:(en,jp)=>ja?jp:en,button:(k,s,style,off)=>'['+k+(off?' disabled':'')+']'+s}
 const empty={},running={project:{months:6,plan:'limited'}}
 assert.match(projectLink(empty,ui),/\[project\]/)
 assert.match(projectCard(empty,ui,'standard')[1],/\[projectStart disabled\]/)
 assert.ok(projectCard(empty,ui,'priority')[1].includes(ui.D('13 y 1 mo','13年1か月')))
 const continuing=projectCard(running,ui,'standard')[1]
 assert.doesNotMatch(continuing,/projectPlan:/)
 assert.ok(continuing.includes(ui.D('15 y 3 mo','15年3か月')))
 assert.ok(continuing.includes(ui.D('0 y 6 mo','0年6か月')))
 assert.ok(projectCard(running,ui,'standard',true)[1].includes(ui.D('Trial','体験中')))
 assert.ok(projectCard({project:{months:161}},ui)[1].includes(ui.D('View the finished base','完成した基地を見る')))
}

for(const plan in projectPlans){
 const project={plan,months:0}
 const frames=Array.from({length:projectFrame({project}).total+1},(_,months)=>projectFrame({project:{months,plan}}))
 const before=JSON.stringify(frames)
 for(const [i,m] of frames.entries()){
  assert.equal(projectImage(project,i),m)
  if(m.complete)continue
  const halfway=projectImage(project,i+.5),after=frames[i+1]
  assert.equal(halfway.t,i+.5)
  assert.equal(halfway.tower,(m.tower+after.tower)/2)
  for(const {id,progress} of halfway.active){
   assert.ok(Number.isFinite(halfway[id]))
   assert.ok(progress>=0&&progress<=1)
  }
 }
 assert.equal(project.months,0)
 assert.equal(JSON.stringify(frames),before)
}
console.log('PASS monthly construction controls and fractional rendering without modifying the ledger')
