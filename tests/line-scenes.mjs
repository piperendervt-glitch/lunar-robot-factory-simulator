// Camera fixtures only. Credit fabricated parts at the dock, then use the
// regular delivery, assembly, dig, dispatch and travel code for every shot.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,command,advanceTicks,ground} from '../src/sim.mjs'
import {dock} from '../src/realism.mjs'
import {towerQuote} from '../src/ridge.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {routeAt} from '../src/line-chart.mjs'

const out='logs/lines26/'
mkdirSync(out,{recursive:true})
const save=(name,w)=>writeFileSync(out+name+'.json',JSON.stringify(w))
save('initial',init())
const poses={}
const issue=(w,cmd,...args)=>assert.equal(command(w,cmd,args),'',cmd+' '+args[0])
function until(w,done){
 const r=w.rovers[0]
 if(!done())advanceTicks(w,30*300000,undefined,()=>done()||r.stalled||w.tip)
 assert.ok(done(),JSON.stringify([String(done),w.t,w.events,r.stalled,w.lineWork]))
}
const route=[dock,{x:11,y:-36}]
const tower={x:11,y:-38,height:4}
const scenes={}
for(const kind of ['grid','road','rail','rope','pipe']){
 const w=init(),options=kind==='grid'?{overhead:true,ac:true,protect:true}:kind==='rail'?{signals:true}:
  kind==='pipe'?{insulated:true,heated:true,wrap:true}:{}
 if(kind==='grid'){
  Object.assign(w.metal.stock,towerQuote(w,tower).parts)
  issue(w,'tower',tower)
  until(w,()=>!w.rovers[0].service)
  assert.ok(w.winter.towers[0].ready)
 }
 const q=lineQuote(w,kind,route,options)
 for(const [k,n] of Object.entries(q.parts)){
  if(k==='feed')w.feed+=n
  else if(vitaminMass[k])w.equipment[k]+=n
  else w.metal.stock[k]+=n
 }
 issue(w,'line',kind,route,options)
 const l=w.lines[0]
 if(kind==='road'){
  until(w,()=>w.lineWork?.phase==='seat'&&l.built>25&&w.lineWork.q>.41)
  save('install',w)
  const {x,y}=w.rovers[0]
  poses.install=[x,y,ground(x,y,w)+.87]
 }
 until(w,()=>!w.lineWork)
 assert.ok(l.ready&&!l.fault)
 if(l.hopper){
  issue(w,'dispatchLine',l.id,'survey')
  issue(w,'dispatchLine',l.id,'collect',0)
  issue(w,'dispatchLine',l.id,'mode','timed')
  until(w,()=>l.carts[0].load&&l.carts[0].s<25)
 }
 const point=routeAt(l.points,l.carts[0]?.s??(kind==='grid'?l.length:25))
 if(kind==='rope'){
  const span=l.spans[0],t=point.s/l.length
  point.z=span.a.z+(span.b.z-span.a.z)*t+4-4*t*(1-t)*span.sag-.62
 }else point.z+=({grid:1.36,rail:.43,road:.13,pipe:.18})[kind]
 poses[kind]=[point.x,point.y,point.z]
 console.log(kind,l.length,l.grade,w.t,poses[kind])
 save(kind,w)
 scenes[kind]=w
}
save('poses',poses)

// The performance stress fixture uses completed geometry without playing
// years of launch and fabrication. Match the requested length in 3D.
const w=init()
w.winter.towers=scenes.grid.winter.towers
function extend(kind,waypoints,metres,adjust){
 const completed=scenes[kind].lines[0]
 let low=0,high=620,l
 for(let i=0;i<41;i++){
  const value=(low+high)/2
  adjust(value)
  l=lineQuote(w,kind,waypoints,completed.options)
  if(l.length>metres)high=value
  else low=value
 }
 assert.ok(Math.abs(l.length-metres)<1e-6)
 console.log('stress',kind,l.length,l.spans.length)
 w.lines.push({...completed,id:w.uid++,points:l.points,corners:l.corners,length:l.length,spans:l.spans,
  probes:l.points.filter((_,i)=>i%10===0),temperatures:l.points.filter((_,i)=>i%10===0).map(()=>290),
  grid:l.grid,built:l.length,commissioned:0})
}
const rail=[dock,{x:8,y:-36},{x:60,y:-550},{x:500,y:-550}]
extend('rail',rail,1000,x=>rail[3].x=x)
const grid=[{x:-4,y:-4},{x:10,y:-36},{x:42,y:-570},{x:-490,y:-570},{x:-490,y:-47},{x:11,y:-36}]
extend('grid',grid,2000,x=>grid[3].x=grid[4].x=-x)
save('stress',w)
const cameras=loaded=>({
 rover:['initial',{focus:[1.38,-3.55,.5],az:2.07,alt:.245,dist:2.83},"lab.cmd('collect'); lab.advance(390);"],
 corridor:[loaded?'stress':'initial',{focus:[5,-25,1.5],az:.45,alt:.22,dist:11},''],
 survey:[loaded?'stress':'initial',{focus:[0,-205,0],az:.4,alt:.73,dist:840},'']
})
save('perf-before',cameras(false))
save('perf-after',cameras(true))
