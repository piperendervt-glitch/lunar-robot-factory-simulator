import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,order,service,dock,shippingQuote,rates,restorePower} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {scour,startPlume} from '../src/deposition.mjs'
import {hydroPlan,liquidEnergy} from '../src/port-physics.mjs'
import {orbitalSale,orbitalStock,marketQuote,withdrawOrbital,marketPeriod} from '../src/orbit-market.mjs'
import {spaceportHTML} from '../src/port-ui.mjs'
import {finalRisk} from '../src/port-traffic.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {portScene} from './port29-scenes.mjs'
const mission=()=>init({tier:'heavy',items:{reactor:1,battery:1,rover:1,furnace:1,cable:1,earthCooler:1,earthSeam:1,earthBeacon:1,earthHydro:1}})
const act=(w,...args)=>executeCommand(w,{cmd:'spaceport',args})
const wait=(w,seconds,done)=>advanceTicks(w,Math.round(seconds*30),undefined,done)
const clone=w=>restorePower(JSON.parse(JSON.stringify(w)))
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const html=w=>spaceportHTML(w,{D:(a,b)=>b,ja:true,elapsed:String,credits:String,button:(k,v)=>v,cargoList:JSON.stringify})
{
 const w=mission(),p=w.port
 assert.equal(act(w,'survey',{x:1,y:-10}),'site')
 assert.equal(act(w,'survey',{x:23,y:-12.8}),'')
 assert.equal(act(w,'survey',{x:23,y:-12.8}),'site')
 assert.equal(act(w,'liquefy'),'')
 assert.equal(rates(w).loads.find(l=>l.id==='liquefier').kw,0)
 w.ice=90
 configure(w,'liquefier',1,'off');wait(w,60)
 close(w.ice,90);close(p.cryo.made,0)
 configure(w,'liquefier',1,'all');wait(w,11)
 const a=clone(w)
 wait(w,3600)
 for(const s of [9,13,33,420,3125])wait(a,s)
 assert.deepEqual(clone(a),clone(w))
 const c=p.cryo
 close(c.kwh,3611*6/3600)
 close(c.made,90-w.ice);close(c.kwh,liquidEnergy(c.made).kwh)
 close(c.heat,c.kwh-16*c.made/3.6)
 close(c.hydrogen+c.oxygen+c.ventH+c.ventO,c.made)
 assert.equal(act(w,'liquefy'),'')
 const before=c.hydrogen
 wait(w,86400)
 close(c.hydrogen,before*.99)
 assert.equal(withdrawOrbital(w,'propellant',900),false)
 assert.equal(withdrawOrbital(w,'propellant',.1),true)
 close(orbitalStock(w,'propellant'),before*.99*9-.1)
 assert.equal(withdrawOrbital(w,'people',1),false)
 const price=marketQuote(w,'orbit','metal',1).price
 close(orbitalSale(w,'orbit','metal',3999).net,3999*price)
 close(orbitalSale(w,'orbit','metal',2).net,price)
 close(marketQuote(w,'orbit','metal',1).net,0)
 close(marketQuote({...w,t:marketPeriod},'orbit','metal',1).net,price)
 assert.ok(marketQuote(w,'leo','metal',1).net<0)
 assert.match(html(w),/冷器/)
}
{
 const w=mission(),p=w.port
 assert.equal(act(w,'seal',{pad:-1}),'unpaved')
 w.metal.stock.plate=180
 assert.equal(act(w,'steel',{pad:-1}),'')
 assert.equal(w.metal.stock.plate,0)
 assert.equal(service(w,'lay'),'')
 wait(w,500,()=>p.tiles===1)
 assert.equal(p.tiles,1);assert.ok(scour(w,p)>0)
 wait(w,500,()=>!p.work)
 assert.ok(p.paved&&p.sealed&&p.localKg===180)
 assert.equal(scour(w,p),0)
 startPlume(w,p)
 assert.equal(p.cleanLandings,1);assert.ok(!w.plumes)
 assert.equal(act(w,'guide',{pad:-1}),'stock')
 Object.assign(w.metal.stock,{plate:2,cable:1})
 assert.equal(act(w,'guide',{pad:-1}),'')
 assert.ok(!p.guide)
 wait(w,600,()=>!p.work)
 assert.ok(p.guide.path.length>20)
 assert.equal(w.equipment.cable,1);assert.equal(w.metal.stock.cable,0)
 assert.equal(act(w,'beacon',{pad:-1}),'')
 wait(w,2)
 close(finalRisk(w,p,.07),.035)
 configure(w,'beacon'+p.guide.id,1,'off');wait(w,3)
 close(finalRisk(w,p,.07),.07)
 p.damage=true
 assert.equal(scour(w,p),1)
}
{
 const w=mission(),p=w.port
 w.aprons=[{x:-9,y:-23,paved:true,tiles:9,sealed:true,berm:[],localKg:180}]
 w.landing={x:7,y:-22}
 assert.equal(order(w,'small',{feed:2}),'')
 assert.equal(act(w,'schedule',{kind:'cargo',pad:0,count:2,delay:0,days:7}),'')
 wait(w,1)
 assert.ok(w.order&&p.extra&&w.order!==p.extra)
 assert.ok(p.slots.every(s=>s.overlap))
 close(finalRisk(w,p.extra,.07),.22)
 const a=clone(w)
 wait(w,w.order.left)
 wait(a,2);wait(a,a.order.left)
 assert.deepEqual(clone(a),clone(w))
 assert.equal(w.landers.length,2)
 assert.equal(w.port.cleanLandings,1)
 assert.equal(act(w,'drop',{id:p.timetable[0].id}),'')
 assert.equal(p.timetable[0].left,0)
}
{
 const w=mission(),p=w.port
 const l={x:-3,y:-15,tier:'small',left:0,items:{}}
 w.landers.push(l)
 assert.equal(act(w,'fuel',l),'pod')
 assert.equal(act(w,'retrofit',l),'')
 assert.ok(!l.hydro);assert.equal(w.equipment.earthHydro,0)
 wait(w,600,()=>!p.work)
 assert.ok(l.hydro)
 w.metal.stock.plate=10
 assert.equal(act(w,'export',{...l,dest:'orbit',key:'metal',kg:10}),'')
 wait(w,600,()=>!p.work)
 assert.equal(w.metal.stock.plate,0);assert.ok(!p.exports)
 const q=hydroPlan(100,w.economy,10)
 assert.equal(act(w,'fuel',l),'lox')
 act(w,'liquefy');act(w,'liquefy')
 Object.assign(p.cryo,{hydrogen:q.hydrogen+2,oxygen:q.oxygen+10})
 assert.equal(act(w,'fuel',l),'')
 wait(w,9000)
 assert.ok(p.pumping&&p.own.oxygen>0&&!p.own.ready)
 const a=clone(w)
 wait(w,22000)
 wait(a,37);wait(a,21963)
 assert.deepEqual(clone(a),clone(w))
 assert.ok(p.own.ready)
 close(p.own.hydrogen,q.hydrogen)
 close(p.transferred,q.up)
 assert.equal(service(w,'disconnect'),'')
 wait(w,600,()=>!p.work)
 assert.equal(service(w,'fly'),'')
 close(shippingQuote(w,'small',{feed:100}).discount,q.discount)
 assert.equal(shippingQuote(w,'small',{feed:250}).err,'mass')
 assert.equal(order(w,'small',{feed:100}),'')
 assert.equal(w.landers.length,0)
 wait(w,3599);assert.ok(!p.exports)
 wait(w,1);assert.equal(p.exports,10)
 wait(w,w.order.left)
 assert.equal(p.hydroReused,1)
 assert.ok(w.landers[0].hydro&&w.landers[0].items.feed===100)
}
{
 const w=portScene('corridor')
 assert.ok(w.port.bridge.open&&w.port.bridge.extension===1&&w.crew.transfer.bridge)
 wait(w,80)
 assert.ok(!w.port.bridge.open&&w.port.bridge.cycles===1&&w.crew.arrivals===1)
}
{
 // Supplied parts fixture. The hoist, rail, motor and unloading arm
 // must all work before a manifest item can occupy a factory socket.
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,builder:1,furnace:1,rails:1}})
 const route=[dock,{x:dock.x,y:-12}]
 const q=lineQuote(w,'rail',route)
 for(const [k,n] of Object.entries(q.parts)){
  if(k==='feed')w.feed+=n
  else if(vitaminMass[k])w.equipment[k]+=n
  else w.metal.stock[k]+=n
 }
 assert.equal(executeCommand(w,{cmd:'line',args:['rail',route,{}]}),'')
 wait(w,30000,()=>!w.lineWork)
 const l=w.lines[0]
 assert.ok(l.ready&&!l.fault)
 const site=architectureQuote(w,{kind:'crane',x:0,y:-11})
 assert.equal(site.err,'')
 installArchitecture(w,site.pieces)
 const c=w.buildings[0]
 w.aprons=[{x:dock.x,y:-16,paved:true,sealed:true,tiles:9,berm:[],localKg:180}]
 assert.equal(act(w,'crane',{pad:0,crane:c.id,line:l.id}),'')
 w.landers.push({x:dock.x,y:-16,tier:'small',left:0,items:{earthSeam:1}})
 assert.equal(executeCommand(w,{cmd:'dispatchLine',args:[l.id,'mode','timed']}),'')
 wait(w,400,()=>l.carts[0].freight)
 assert.ok(c.hoistJ>0&&l.carts[0].freight?.earthSeam&&!w.equipment.earthSeam&&!w.landers[0].items.earthSeam)
 wait(w,300,()=>w.equipment.earthSeam===1)
 assert.ok(w.equipment.earthSeam===1&&l.delivered===6&&!l.carts[0].load,JSON.stringify([w.rovers[0],l.carts,l.fault,l.blocked,l.delivered]))
}
console.log('PASS spaceport inventory, crane transfer, schedules, guidance, occupied slots, crew bridge, reuse, orbital sales and replay')
