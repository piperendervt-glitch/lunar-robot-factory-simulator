// Camera fixtures only. Start with completed civil works and stocked
// cabinets. The flight sequence itself uses the normal clock and power bus.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,executeCommand,advanceTicks,ground} from '../src/sim.mjs'
import {pilot,segmentBill} from '../src/driver-work.mjs'
import {driverSurvey,driverPoint,driverMotion} from '../src/driver-physics.mjs'
import {shotPlan} from '../src/driver.mjs'

export function driverScene(length=100,az=128,design={}){
 const w=init()
 w.free=true
 w.feed=30
 const d=w.driver={...pilot,az,z0:ground(pilot.x,pilot.y,w),...design,length,local:0,energy:0,loss:0,
  heat:0,hot:0,shots:0,shipments:[],cargo:{},customers:{},received:0,lost:0,fees:0,casks:[]}
 const q=driverSurvey(w,d,length)
 assert.ok(q.ok)
 d.sections=q.segments.map((s,i)=>({...segmentBill(s,d,i===0),commissioned:0}))
 return w
}
// Retain the previous speeds, flight paths, charging loads and deadlines
// for the independent flight checks. The unreinforced rig remains available
// for the structural overload and actual crash tests.
export function ratedScene(length=100,az=128){
 return driverScene(length,az,{supports:3,fillHeight:800,bucket:10})
}
function shoot(w,target){
 const options={target}
 if(target==='orbit')assert.equal(executeCommand(w,{cmd:'driver',args:['receiver',options]}),'')
 assert.equal(executeCommand(w,{cmd:'driver',args:['fire',options]}),'')
 advanceTicks(w,30*12000,undefined,()=>w.driver.shot?.phase==='pulse')
 const d=w.driver,a=d.shot
 assert.equal(a?.phase,'pulse')
 const ticks=target==='test'?Math.round(30*.237):Math.ceil(30*a.release)
 advanceTicks(w,ticks)
 const motion=driverMotion(w,d,a,w.t-a.launch)
 if(target==='orbit')assert.ok(a.flight.capture&&d.orbital)
 return motion
}

if(process.argv[1]?.endsWith('driver-scenes.mjs')){
 const folder='logs/port29/'
 mkdirSync(folder,{recursive:true})
 const save=(name,data)=>writeFileSync(folder+name+'.json',JSON.stringify(data))
 const camera=(p,az,alt,dist)=>({focus:[p.x,p.y,p.z],az,alt,dist})
 const poses={}
 const test=ratedScene(),d=test.driver
 save('hundred',test)
 const hazard=driverScene()
 hazard.driver.switching='local'
 const impact=shotPlan(hazard,{target:'surface'}).prediction.failure
 // Occupied fall zone for the warning overlay. No launch is commanded.
 hazard.aprons=[{x:Math.round(impact.x)+16,y:Math.round(impact.y)+4,tiles:9,paved:true,
  localKg:180,berm:[],guide:{id:hazard.uid++,on:true},lit:false}]
 assert.ok(shotPlan(hazard,{target:'surface'}).hazards.some(a=>a.kind==='pad'))
 save('hazard',hazard)
 poses.section=camera(driverPoint(test,d,4),3.93,.465,13)
 const trial=shoot(test,'test')
 save('test',test)
 poses.test=camera(trial.bucket,2.23,.58,3.34)
 const orbit=ratedScene(5000,45)
 save('orbit-ready',orbit)
 const shot=shoot(orbit,'orbit')
 save('orbit',orbit)
 poses.orbit=camera(shot.payload,1.37,.74,6.5)
 console.log('orbit',shot,orbit.driver.shot.flight)
 const full=driverScene(10000,45)
 save('full',full)
 save('control',init())
 const front=driverPoint(full,full.driver,5)
 poses.overview=camera({x:1.2,y:-11.2,z:1.23},3.6,.85,35)
 poses.corridor=camera({x:5.03,y:-11,z:1.86},3.53,.34,11.6)
 poses.transfer=camera({x:-3,y:-13.5,z:1.24},2.63,.44,8.6)
 save('cameras',poses)
 save('perf',{
  'Control · 0 m':['control',camera(front,2.16,.28,8),''],
  'Track · 10 km':['full',camera(front,2.16,.28,8),''],
  'Survey · 10 km':['full',camera(driverPoint(full,full.driver,5000),2.25,.49,1080),'']
 })
 console.log(poses)
}
