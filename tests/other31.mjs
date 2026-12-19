// Optional contracts on the same clock and accounts. Time flights using
// the forecast, and retain the spent stage, its debris and all wear.
import assert from 'node:assert/strict'
import {impactForecast,shippingQuote} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'

export function demonstrations(w,{order,save,wait,issue,driveUntil,clear,make,mine,form,rod,hardware,motor,iron}){
 const e=w.equipment,paid=w.accounts.paid,p=w.port,stock=()=>w.metal.stock,r=w.rovers[0]
 const service=key=>issue('service',key,null)
 const free=()=>clear()&&Math.abs(r.v)<.04
 if(!e.science){
  order({science:1,cable:1,cameraKit:1,lining:2,ferrite:1,seal:2,chip:2,driver:2,bearing:2},-21,-11)
  save('science')
 }
 if(!paid.transmit||p.guest){
  if(!p.paved){
   service('pave')
   wait(()=>p.ready)
   service('lay')
   driveUntil(()=>p.paved&&!p.work&&free())
   save('guestPad')
  }
  if(!p.guest){
   issue('configure','extractor',1,'all')
   wait(()=>w.oxygen>=55,1500000)
   issue('configure','extractor',1,'off')
   make('cable')
   service('book')
   wait(()=>p.guest.arrived)
   save('visitor')
  }
  if(!paid.transmit){
   service('localLine')
   driveUntil(()=>paid.transmit&&!p.work)
   save('transmit')
  }
  if(p.guest.oxygen<50){
   service('sell')
   wait(()=>p.guest.oxygen>=50)
   service('disconnect')
   driveUntil(()=>free()&&!p.work)
   service('depart')
   wait(()=>!p.guest)
   save('departed')
  }
 }
 if(!paid.survey){
  const items={feed:1}
  const prediction=()=>{
   for(const d of [800,700,600])for(let a=0;a<360;a+=15){
    const point={x:Math.round(d*Math.cos(a*Math.PI/180)),y:Math.round(d*Math.sin(a*Math.PI/180))}
    const q=shippingQuote(w,'small',items,point)
    if(!q.err&&!impactForecast(w,q.stage).reason)return point
   }
  }
  for(let i=0;i<31&&!prediction();i++){
   const t=w.t+86400
   wait(()=>w.t>=t,86401)
  }
  const aim=prediction()
  assert.ok(aim)
  order(items,27,-18,'small',1,aim)
  assert.ok(paid.survey)
  save('survey')
 }
 const wheels=()=>{
  while(stock().wire<metalQuote(w,'wheel').input.wire)form('wire')
  make('wheel')
 }
 if(!paid.rolling){
  if(!stock().wheel)wheels()
  issue('target',0,'dock')
  driveUntil(free)
  issue('maintain',{actor:'builder0',target:'rover0',action:'local',part:'wheel'})
  wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  assert.ok(r.metal?.wheel)
  issue('target',0,'point',null,{x:-7,y:-2.5})
  driveUntil(()=>paid.rolling&&free())
  save('rolling')
 }
 if(!paid.sense){
  rod(6)
  make('lvdtChip')
  assert.ok(paid.sense)
  save('sense')
 }
 if(!paid.trip){
  make('lvdtChip')
  if(!stock().relayFe)make('relayFe')
  make('fitFe')
  issue('switch','relay','set')
  const t=w.t
  wait(()=>w.t>t,1)
  issue('switch','relay','arm')
  issue('request',0,3,1.18)
  wait(()=>paid.trip,60)
  save('trip')
 }
 if(!paid.regulate){
  issue('switch','relay','disarm')
  rod(5)
  if(stock().aluminium<2)make('deep')
  make('inverter');make('fitInverter')
  issue('switch','target','furnace')
  issue('switch','relay','set')
  wait(()=>paid.regulate,60)
  wait(()=>!w.jobs.length)
  issue('switch','target','off')
  save('regulate')
 }
 if(!paid.coldDrive){
  motor()
  if(stock().plate<.15)form('plate')
  make('rackCore')
  motor();hardware();wheels()
  for(let i=0;i<2;i++){iron(4.3);make('mold');make('gearsSolid')}
  issue('design','control','core')
  issue('design','sensor','lvdtChip')
  make('lRover')
  wait(()=>paid.coldDrive)
  issue('standby',3,true)
  const b=w.rovers[3]
  // Standby alone lets the current trip finish. Recall the empty vehicle
  // before it has to return with a 200 kg payload. Park short of the pit.
  const recall=w.realism.preset!=='intro'
  if(recall&&b.goal&&!b.load)issue('target',3,'dock')
  wait(()=>!b.load&&!b.goal&&!b.dig&&!b.unloading)
  issue('target',3,'point',null,recall?{x:-4.5,y:-3.75}:{x:-9,y:-4})
  wait(()=>!b.goal)
  if(recall)assert.ok(!b.stalled)
  issue('configure','rover3',1,'off')
  issue('design','control','chip')
  issue('design','sensor','earth')
  save('coldDrive')
 }
 if(w.tailings<4650)mine(4650)
}
