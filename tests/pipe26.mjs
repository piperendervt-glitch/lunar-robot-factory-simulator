import assert from 'node:assert/strict'
import {init,command,rates,advanceTicks,step,dock} from '../src/sim.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {vaporHeat,pipeCapacity,jointLoss,boilingPoint} from '../src/line-physics.mjs'
import {E_MELT} from '../src/industry.mjs'

const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
const mode=(w,m)=>command(w,'dispatchLine',[w.lines[0].id,'mode',m])
const route=[dock,{x:dock.x,y:dock.y-5}]
function setup(o={},T=290){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,tank:1,rfc:1,gasTank:1,rover:1}})
 const l=lineQuote(w,'pipe',route,o)
 w.uid++
 w.lines.push(l)
 Object.assign(l,{built:l.length,ready:true,err:'',commissioned:0,drive:{input:650,output:450},
  probes:[l.points[0],l.points.at(-1)],temperatures:[T,T]})
 return [w,l]
}
function verifyHeat(l,T){
 const stored=pipeCapacity*l.length*((l.temperatures[0]+l.temperatures[1])/2-T)
 close(l.energy,l.heat+(l.lift||0)+l.traceKwh+(l.processed*E_MELT+l.buffer)/3.6e6)
 close(l.exchange+l.traceKwh,(stored+l.vented*vaporHeat)/3.6e6)
}
{
 const [w,l]=setup()
 w.water=3
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,120)
 assert.ok(l.transit>.39&&!l.tank&&!l.delivered)
 assert.equal(mode(w,'in'),'busy')
 const mid=copy(w),fast=copy(w),moving=copy(w)
 for(let i=0;i<1200;i++)step(w)
 for(const n of [1,420,116,663])advanceTicks(mid,n)
 advanceTicks(fast,1200)
 advanceTicks(moving,1200,[1,0])
 assert.deepEqual(copy(fast),copy(w))
 assert.deepEqual(copy(mid),copy(w))
 const running=moving.lines[0]
 assert.ok(Math.abs(moving.rovers[0].x-w.rovers[0].x)>20)
 assert.ok(l.delivered>1.5)
 close(running.delivered,l.delivered);close(running.distance,l.distance)
 close(running.temperatures[0],l.temperatures[0])
 close(w.water+l.tank+l.transit+l.leaked,3)
 close(l.leaked,jointLoss(l.delivered+l.leaked,2))
 verifyHeat(l,290)
}
{
 const [w,l]=setup({pressure:.01},350)
 l.ambient=[350,350];l.minute=0
 w.water=.3
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,30)
 command(w,'configure',['line'+l.id,1,'off'])
 const before=[l.distance,l.transit,l.stroke,l.energy,l.vented]
 advanceTicks(w,300)
 assert.deepEqual([l.distance,l.transit,l.stroke,l.energy,l.vented],before)
 command(w,'configure',['line'+l.id,1,'all'])
 advanceTicks(w,300,undefined,()=>l.delivered>0)
 // Outbound: the far half has lost 1.624 kPa per metre climbed.
 const exitBoil=boilingPoint(.01-.001624*(l.points.at(-1).z-l.points[0].z))
 close(l.temperatures[1],exitBoil)
 close(l.vented,(700-boilingPoint(.01)-exitBoil)*pipeCapacity*l.length/2/vaporHeat)
 assert.ok(l.vented>.02&&l.tank>0)
 close(l.tank+l.leaked+l.vented,.3)
 verifyHeat(l,350)
}
for(const [near,far] of [[330,310],[310,320]]){
 // Send a return charge through one hot half of a line.
 const [w,l]=setup({pressure:.01})
 l.temperatures=[near,far];l.ambient=[near,far];l.minute=0;l.tank=.25
 mode(w,'in')
 advanceTicks(w,300,undefined,()=>l.delivered>0)
 // The returning charge starts at the far end and gains head downhill.
 const hotPressure=near>far?.01+.001624*(l.points.at(-1).z-l.points[0].z):.01
 close(l.vented,(Math.max(near,far)-boilingPoint(hotPressure))*pipeCapacity*l.length/2/vaporHeat)
 close(w.water+l.leaked+l.vented,.25)
 verifyHeat(l,(near+far)/2)
}
{
 const [w,l]=setup({buried:true,insulated:true,heated:true},272)
 w.water=.2
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,30)
 assert.equal(l.blocked,'frozen')
 assert.equal(w.water,.2)
 advanceTicks(w,1200)
 assert.ok(l.traceKwh>0&&l.delivered>0)
 assert.ok(l.temperatures[0]>273.15)
 verifyHeat(l,272)
 assert.equal(command(w,'dispatchLine',[l.id,'heater',false]),'')
 const initial=l.traceKwh
 advanceTicks(w,1800)
 close(l.traceKwh,initial)
}
{
 const [w,l]=setup({pressure:10,wall:.1})
 assert.equal(l.warn,'burst')
 w.water=.1
 mode(w,'out')
 advanceTicks(w,300)
 assert.equal(l.fault,'burst')
 close(l.leaked,.1);close(l.transit+l.tank,0)
 assert.equal(setup({pressure:10,wall:.1,wrap:true})[1].warn,'')
}
{
 const [w,l]=setup({fluid:'hydrogen'})
 l.tank=.02*.4-.00001
 w.hydrogen=.0001
 mode(w,'out')
 advanceTicks(w,480)
 close(l.tank,.008)
 assert.equal(l.blocked,'full')
 assert.ok(l.transit>0)
 close(l.transit+l.leaked+l.delivered+w.hydrogen+w.hydrogenBoiled,.0001)
}
{
 const [w,l]=setup()
 w.realism.wear=true;l.drive.hours=2/3600
 mode(w,'out')
 advanceTicks(w,180)
 assert.equal(l.fault,'motor')
 close(l.runTime,2)
}
for(const fluid of ['hydrogen','oxygen']){
 const [w,l]=setup({fluid})
 const boil=fluid==='oxygen'?'boiled':'hydrogenBoiled'
 w[fluid]=.0001
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,600)
 assert.ok(l.tank>0)
 assert.equal(mode(w,'in'),'')
 advanceTicks(w,600)
 close(l.tank+l.transit,0)
 assert.ok(l.leaked>0&&w[boil]>0&&w[fluid]>0)
 close(l.leaked+w[boil]+w[fluid],.0001)
}
{
 const [w,l]=setup()
 const hopper={kg:.7,ice:.05}
 w.lines.push({id:w.uid++,points:l.points,ready:true,hopper,kind:'rope'})
 assert.equal(mode(w,'rfc'),'')
 const q=rates(w).loads.find(q=>q.id==='line'+l.id)
 close(q.retort,1)
 advanceTicks(w,275)
 const mid=copy(w)
 advanceTicks(w,8025);advanceTicks(mid,8025)
 assert.deepEqual(copy(w),copy(mid))
 assert.ok(w.winter.water>.049)
 close(hopper.kg,.65);close(l.processed,.05)
 close(w.winter.water+l.leaked+l.tank+l.transit,.05)
 verifyHeat(l,290)
}
console.log('PASS pipe travel while driving, schedules, freeze, boiling, energy, leaks, gas storage and ice to RFC')
