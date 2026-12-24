// The pad is a separate installation on the ground. It never loads the
// factory's feet. The reel, pump, insulated hoses and plugs come from Earth.
import {E_SINTER,G0,SUPPLY,clamp} from './physics.mjs'
import {armTime,dock} from './realism.mjs'
import {ground} from './terrain.mjs'
import {launchCost} from './economy.mjs'
import {wire,CABLE} from './reactor.mjs'
import {metalMass} from './metallurgy.mjs'
import {vehicle} from './rover.mjs'
import {lead,leadOnAuto} from './site-lead.mjs'
import {location,apronAt,apronIndex,siteBlocked,bermBlocked,bermArm,embankment,bermSections,BERM_LOADS} from './apron.mjs'
import {townOccupied} from './town-space.mjs'
import {portLoads,portInterval,portTick,hydroPump,productFlow} from './port-plant.mjs'
import {registerSlot} from './port-traffic.mjs'
import {startPlume,supplyDust} from './deposition.mjs'
import {terminalArm,terminalPayout} from './terminal-work.mjs'
import {standing} from './yards.mjs'

export const SERVICE={
 x:3.8,y:-13.5,tier:'small',tile:1.2,paving:180,length:25,
 duration:30*86400,power:1,heat:.5,flow:.01,pump:.5,sale:50
}
export function newPort(){
 return {x:SERVICE.x,y:SERVICE.y,tier:SERVICE.tier,tiles:0,localKg:0,ready:false,paved:false,
  damage:false,guest:null,work:null,pumping:false,own:null,empty:0,reuse:false,receiver:null,
  visits:0,kwh:0,heat:0,gb:0,days:0,shortfall:0,sold:0,donated:0,earned:0,transferred:0,saved:0}
}

// The surface supplies the ascent oxidizer only. An Earth-launched tug
// circularises the cargo and a FULL descent propellant load for rendezvous.
export function roundTrip(cargo=0,dry=SUPPLY.small.dry,dv=1900,isp=360,ratio=3.5){
 const burn=Math.expm1(dv/(isp*G0))
 const up=dry*burn,down=(dry+cargo)*burn,methane=up/(ratio+1)
 return {up,down,methane,oxygen:up-methane}
}
export function reusePlan(cargo,e){
 const f=SUPPLY.small
 const trip=roundTrip(cargo)
 const newTli=(f.dry+cargo)*f.tli/f.landed
 const tugTli=(100+cargo+trip.down)*Math.exp(927.8964/(342*G0))/.996
 const discount=(newTli-tugTli)/f.tli*launchCost(f,e,true)
 return {...trip,newTli,tugTli,discount}
}

export function tileCentre(p,i){
 const row=Math.floor(i/3),column=i%3
 return {x:p.x+(row%2?1-column:column-1)*SERVICE.tile,y:p.y+(row-1)*SERVICE.tile}
}
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const atRamp=ship=>({x:ship.x,y:ship.y+3.45})
const smallPod=w=>w.landers.find(l=>!l.crew&&!l.hydro&&l.tier==='small'&&!Object.values(l.items).some(Boolean)&&
 near(dock,atRamp(l))<=SERVICE.length-3&&!w.rovers.some(r=>r.ramp?.index===w.landers.indexOf(l)))
export const reuseShip=w=>w.port?.own&&w.landers.find(l=>l.x===w.port.own.x&&l.y===w.port.own.y)
export const portReserved=w=>!!(w.port?.paved||w.port?.guest?.crew||['pave','lay'].includes(w.port?.work?.kind)||w.port?.ready)
export const landedGuest=w=>w.port?.guest?.arrived&&!w.port.guest.departure?w.port.guest:null
export function padSlope(w,site=w.port){
 const {x,y}=site,z=ground(x,y,w),r=1.6
 let worst=0
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  worst=Math.max(worst,Math.abs(ground(x+r*Math.cos(a),y+r*Math.sin(a),w)-z)/r)
 }
 return worst
}
const idle=r=>r&&vehicle(r).arm&&!r.remote&&!r.serviced&&!r.hold&&!r.load&&!r.goal&&!r.dig&&!r.grade&&!r.ramp&&!r.loading&&
 !r.installing&&!r.unloading&&!r.recharging&&!r.service&&Math.abs(r.v)<.04
export function serviceQuote(w,kind){
 const p=w.port,g=p.guest
 if(w.tip)return 'down'
 if(g?.crew&&['book','pave','lay','sell','steel','connect','localLine','depart'].includes(kind))return 'occupied'
 if(kind==='berm'&&!vehicle(lead(w)).width)return 'bucket'
 if(['lay','freightLay'].includes(kind)&&vehicle(lead(w)).cap<SERVICE.paving)return 'payload'
 if((w.maintenance?.active?.phase==='print'||w.lineWork?.phase==='print')&&(kind==='pave'||kind==='freightPrint'))return 'busy'
 if(['freightPrint','freightLay','berm'].includes(kind)){
  const site=location(w),a=apronAt(w)
  if(p.work)return 'busy'
  if(siteBlocked(w,site))return 'site'
  if(kind==='berm'){
   if(bermSections(a)>=BERM_LOADS)return 'busy'
   if(bermBlocked(w,site))return 'site'
  }else{
   if(padSlope(w,site)>.2)return 'steep'
   if(kind==='freightPrint'){
    if(a?.paved&&!a.damage||a?.ready||w.jobs.length)return 'busy'
    if(!w.equipment.furnace)return 'furnace'
    return w.feed<SERVICE.paving?'feed':''
   }
   if(!a?.ready)return 'notReady'
  }
  return idle(lead(w))&&!leadOnAuto(w)?'':'rover'
 }
 if(kind==='book'){
  if(g)return 'occupied'
  if(!p.paved)return 'unpaved'
  if(p.damage)return 'damaged'
  if(padSlope(w)>.2)return 'steep'
  return w.rovers.some(r=>near(p,r)<2.4)?'clear':''
 }
 if(kind==='pave'){
  if(townOccupied(w,p,3.1))return 'site'
  if(p.paved&&!p.damage||p.ready||p.work)return 'busy'
  if(g)return 'occupied'
  if(padSlope(w)>.2)return 'steep'
  if(!w.equipment.furnace)return 'furnace'
  if(w.jobs.length)return 'busy'
  if(w.feed<SERVICE.paving)return 'feed'
  if([...w.landers,...(w.order?[w.order]:[])].some(l=>near(p,l)<3.1+1.6*SUPPLY[l.tier].scale)||
     [...standing(w),...w.jobs.map(j=>j.dest)].some(c=>c&&near(p,c)<3.2))return 'site'
  return ''
 }
 if(kind==='fly')return p.own?.ready&&!p.own.expedition&&!p.receiver&&!p.work?'':'notReady'
 if(kind==='recall')return ['connect','reuse'].includes(p.work?.kind)?'':'notReady'
 if(kind==='pause')return p.pumping?'':'notReady'
 if(kind==='resume')return p.receiver!=='own'||p.own.ready||p.pumping?'notReady':(hydroPump(p)?productFlow(p.cryo):w.oxygen)>0?'':'lox'
 if(kind==='depart'){
  if(!landedGuest(w)||g.oxygen<SERVICE.sale)return 'notReady'
  if(g.connected||p.work)return 'busy'
  return w.rovers.some(r=>near(p,r)<2.4)?'clear':''
 }
 if(p.work||p.pumping)return 'busy'
 if(kind==='sell'){
  if(!g?.connected||g.oxygen>=SERVICE.sale)return 'notReady'
  return w.oxygen>0?'':'lox'
 }
 if(kind==='steel'){
  if(!landedGuest(w)||p.damage||p.receiver==='own'||g.steel)return 'notReady'
  if(w.metal.stock.plate<6)return 'steel'
 }else if(kind==='lay'){
  if(!p.ready)return 'notReady'
 }else if(kind==='connect'||kind==='localLine'||kind==='reuse'){
  if(p.receiver)return 'occupied'
  if(!w.equipment.cable)return 'cable'
  if(kind==='localLine'&&!(w.metal.stock.cable>=1))return 'localLine'
  if(kind!=='reuse'){
   if(!landedGuest(w))return 'notReady'
  }else{
   if(p.own||!smallPod(w))return 'pod'
   if(!w.equipment.methane)return 'methane'
   if(w.oxygen<roundTrip().oxygen)return 'lox'
  }
 }else if(kind==='disconnect'){
  if(!p.receiver||p.receiver==='own'&&!p.own.ready)return 'notReady'
 }else return 'invalid'
 return idle(lead(w))&&!leadOnAuto(w)?'':'rover'
}

// "send" is the same terrain-aware path planner used for crate collection.
export function startService(w,kind,send,event){
 const err=serviceQuote(w,kind)
 if(err)return err
 const p=w.port
 w.span=null
 if(kind==='pave'||kind==='freightPrint'){
  const packed=Math.min(w.packedFeed,SERVICE.paving)
  w.packedFeed-=packed;w.feed-=SERVICE.paving;w.fixedRev=-1
  p.work={kind,phase:'print',local:SERVICE.paving-packed,joules:SERVICE.paving*E_SINTER}
  if(kind==='freightPrint')p.work.index=apronIndex(w)
 }else if(kind==='berm'||kind==='freightLay'){
  const r=lead(w)
  const start=kind==='berm'?embankment(location(w),bermSections(apronAt(w))).from:dock
  if(!send(w,r,start))return 'site'
  p.work={kind,phase:'travel',timer:0,index:apronIndex(w)}
  r.service=kind
 }else if(kind==='book'){
  // The visitor brings its detector and all but the last 50 kg of
  // oxidizer for its ascent. Its tank is separate from anything for sale.
  const detector=15,trip=roundTrip(0,SUPPLY[p.tier].dry+detector)
  p.guest={x:p.x,y:p.y,tier:p.tier,left:SUPPLY[p.tier].flight,items:{},oxygen:0,connected:false,
   detector,methane:trip.methane,reserve:trip.oxygen-SERVICE.sale}
  registerSlot(w,p.guest,'guest')
 }else if(kind==='sell'||kind==='resume')p.pumping=true
 else if(kind==='pause')p.pumping=false
 else if(kind==='fly')p.reuse=!p.reuse
 else if(kind==='recall'){
  const r=lead(w)
  if(!send(w,r,dock))return 'site'
  if(p.work.kind==='reuse')p.own=null
  r.service='disconnect'
  p.work={kind:'disconnect',phase:'return'}
 }
 else if(kind==='depart'){
  p.guest.departure=w.t
  registerSlot(w,p.guest,'departure')
  event(w,'departed')
 }else{
  const ship=kind==='reuse'?smallPod(w):kind==='disconnect'&&p.receiver==='own'?p.own:p.guest
  const target=kind==='disconnect'?atRamp(ship):dock
  const r=lead(w)
  if(!send(w,r,target))return 'site'
  if(kind==='localLine'){w.metal.stock.cable--;p.localLine=true;kind='connect'}
  if(kind==='steel')w.metal.stock.plate-=6
  p.work={kind,phase:'travel',timer:0}
  if(kind==='reuse')p.own={x:ship.x,y:ship.y,tier:ship.tier,oxygen:0}
  r.service=kind
 }
 return ''
}

// Track the payout route at 20 cm intervals. The deployed umbilical ends
// at the ramp socket and stays in place until the collector removes it.
// The same collector carries the unused coil back when it reels the line in.
const localReel=p=>metalMass.cable*(1-(3+(p.line.at(-1).length||0))/100)
export function payOut(w,r){
 const p=w.port,a=p?.line
 if(r.service==='terminal')return terminalPayout(w,r)
 if(!a||p.receiver||!r.service||!r.goal||r.service==='steel')return
 if(r.service==='disconnect'){
  // The spring reel takes up slack as the arm returns the plug.
  while(a.length>1&&near(a.at(-2),r)<near(a.at(-1),r))a.pop()
 }else if(near(a.at(-1),r)>=.2){
  const last=a.at(-1)
  const length=(last.length||0)+Math.hypot(near(last,r),ground(last.x,last.y,w)-ground(r.x,r.y,w))
  if(length>SERVICE.length-3){
   p.work.taut=true
   return false
  }
  a.push({x:r.x,y:r.y,length})
 }
 if(p.localLine)r.load=localReel(p)
}
export function serviceArm(w,r,seconds,send,event){
 const p=w.port,j=p.work,kind=j.kind
 if(kind==='terminal')return terminalArm(w,r,seconds,send,event)
 const apron=j.index==null?p:w.aprons[j.index],lay=kind==='lay'||kind==='freightLay'
 if(r.stalled)return
 const finish=key=>{
  delete r.service;r.watts=60;p.work=null
  if(key)event(w,key)
 }
 const go=point=>{
  j.phase='travel';j.timer=0
  if(!send(w,r,point))event(w,'stalled')
 }
 r.pull=r.v=r.w=0
 if(j.phase==='return'){
  if(kind==='berm')return finish('graded')
  if(lay)return finish('paved')
  if(kind==='steel'){
   if(j.rejected){w.metal.stock.plate+=r.load;r.load=0}
   return finish(j.rejected?'portDamage':'steelSold')
  }
  if(p.localLine){w.metal.stock.cable++;delete p.localLine;r.load=0}
  delete p.line
  return finish('unplugged')
 }
 const home=()=>{go(dock);j.phase='return'}
 if(kind==='berm')return bermArm(w,r,seconds,j,apron,vehicle(r),go,home)
 const loading=!j.loaded&&kind!=='disconnect'
 const ship=kind==='reuse'||p.receiver==='own'?p.own:p.guest
 if(!loading&&!lay){
  // Face the socket before extending the arm.
  const delta=Math.atan2(Math.sin(-Math.PI/2-r.a),Math.cos(-Math.PI/2-r.a))
  const turn=seconds*(w.realism?.drive?.3:1.8)
  r.a+=clamp(delta,-turn,turn)
  if(Math.abs(delta)>turn)return
 }
 r.watts=560;j.phase='arm';j.timer+=seconds
 j.progress=clamp(j.timer/(4*armTime(w)))
 if(j.progress<1-1e-10)return
 j.progress=0
 if(loading){
  j.loaded=true
  if(lay){
   r.load=SERVICE.paving;apron.ready=false
   if(apron.damage&&apron.paved){
    // New sheets overlay the damaged apron. Buried fragments have no
    // resale, reclamation or further contribution to in-service mass.
    apron.buried=(apron.buried||0)+SERVICE.paving
    apron.paved=false;apron.sealed=false;apron.localKg=0;apron.tiles=0
   }
   j.ground=w.terrain.impacts?.length||0
   go(tileCentre(apron,0))
  }else{
   if(kind==='steel')r.load=6
   else{
    p.line=[{...dock}]
    if(p.localLine)r.load=localReel(p)
   }
   go(atRamp(ship))
  }
 }else if(lay){
  apron.tiles++;r.load-=SERVICE.paving/9
  apron.localKg=apron.local*apron.tiles/9
  if(apron.tiles<9)return go(tileCentre(apron,apron.tiles))
  apron.paved=true
  if(apron.steelDeck){apron.sealed=true;delete apron.steelDeck}
  if((w.terrain.impacts?.length||0)===j.ground)apron.damage=false
  home()
 }else if(kind==='steel'){
  // Steel stays at the customer's surface station, outside the ascent mass.
  if(p.damage)j.rejected=true
  else{
   const cr=r.load*w.economy.service.steel
   p.steel=(p.steel||0)+r.load;ship.steel=r.load
   p.earned+=cr;w.credits+=cr;r.load=0
  }
  home()
 }else if(kind==='disconnect'){
  if(p.localLine){
   r.load=p.lineReserve
   delete p.lineReserve
  }
  if(p.receiver==='guest')ship.connected=false
  p.receiver=null
  go(dock);j.phase='return'
 }else{
  p.receiver=kind==='reuse'?'own':'guest'
  if(kind==='reuse'){
   if(!ship.hydro){w.equipment.methane--;w.fixedRev=-1;p.empty++;ship.methane=0}
   p.pumping=true
  }else{
   if(p.localLine)p.lineReserve=r.load
   ship.connected=true;r.load=0
  }
  finish('connected')
 }
}

// The Earth plug, DC converter, fibre, pump and cryogenic hose are retained.
// The local conductor pair carries the 1 kW service branch at 2 kV.
export function lineLoss(p){
 return p.localLine?wire(3+(p.line?.at(-1)?.length||0),CABLE.volt,CABLE.diameter/Math.SQRT2,SERVICE.power).loss:0
}
export function serviceLoads(w,sun,load){
 const p=w.port,g=p?.guest
 portLoads(w,sun,load)
 if(g?.connected&&!p.damage){
  const active=w.t<g.arrived+SERVICE.duration
  load('guestPower','guestPower',active?SERVICE.power+lineLoss(p):0)
  load('guestHeat','guestHeat',active&&!sun.vis?SERVICE.heat:0)
 }
 if(p?.receiver)load('guestPump','guestPump',p.pumping&&(hydroPump(p)?productFlow(p.cryo):w.oxygen)>0?SERVICE.pump:0)
}
export const guestMotion=w=>!!(w.port?.guest&&(w.port.guest.left>0&&w.port.guest.left<=7||w.port.guest.departure))
const power=(rates,id)=>{
 const l=rates.loads.find(l=>l.id===id)
 return l?l.kw*l.fraction:0
}
export function serviceInterval(w,s,until){
 const p=w.port,g=p.guest
 portInterval(w,s,until,SERVICE)
 if(!g&&!p.pumping&&p.work?.phase!=='print')return
 // Copy the origin of the meter so partial display ticks and reloads
 // cannot repeat a payment or empty the tank twice.
 s.port={...p,guest:g&&{...g},own:p.own&&{...p.own},work:p.work&&{...p.work}}
 if(p.work?.phase==='print'&&s.rates.print)until(p.work.joules/(1000*s.rates.print))
 if(g?.left>7)until(g.left-7)
 if(g?.arrived&&g.arrived+SERVICE.duration>w.t)until(g.arrived+SERVICE.duration-w.t)
 if(p.pumping&&!hydroPump(p)){
  const rate=SERVICE.flow*power(s.rates,'guestPump')/SERVICE.pump
  if(rate)until(Math.min(w.oxygen,p.receiver==='own'?roundTrip().oxygen-p.own.oxygen:SERVICE.sale-g.oxygen)/rate)
 }
}
export function serviceMeter(seconds,kw,heat,mbps,night,fees){
 const kwh=kw*seconds/3600,heated=heat*seconds/3600
 const live=kw>=SERVICE.power&&(!night||heat>=SERVICE.heat)
 const gb=live?mbps*seconds/8000:0,days=live&&mbps>0?seconds/86400:0
 const earned=kwh*fees.perKwh+gb*fees.perGb+days*fees.perDay
 return {kwh,heat:heated,gb,days,earned}
}
export function serviceTick(w,s,dt,end,event,pose){
 portTick(w,s,dt,end,event,pose)
 const a=s.port
 if(!a)return
 const p=w.port,g=p.guest,r=s.rates,fees=w.economy.service
 const pay=cr=>{p.earned+=cr;w.credits+=cr}
 p.earned=a.earned
 if(a.work?.phase==='print'){
  p.work.joules=a.work.joules-dt*1000*r.print
  if(end&&p.work.joules<=1e-5){
   const target=p.work.index==null?p:w.aprons[p.work.index]
   target.local=p.work.local;target.ready=true;p.work=null;event(w,'portReady')
  }
 }
 if(g?.departure){
  if(w.t-g.departure>=7)p.guest=null
 }else if(g?.left){
  if(g.left<3&&pose&&SUPPLY[g.tier])supplyDust({...w,order:g},pose(w),a.guest.left,dt)
  g.left=Math.max(0,Math.round((a.guest.left-dt)*30))/30
  if(!g.left){
   g.arrived=w.t
   if(SUPPLY[g.tier])startPlume(w,g)
   if(!g.crew){
    p.visits++
    if(!p.damage)pay(fees.landing*(w.crew?.trust??1))
    event(w,'hosted')
   }
  }
 }else if(g&&!g.crew&&s.start/30<g.arrived+SERVICE.duration){
  const delivered=power(r,'guestPower')/(SERVICE.power+lineLoss(p))*SERVICE.power
  if(delivered>0&&p.localLine)w.metal.transmitted=true
  const q=serviceMeter(dt,delivered,power(r,'guestHeat'),r.guestMbps||0,!s.day,fees)
  for(const key of ['kwh','heat','gb','days'])p[key]=a[key]+q[key]
  p.shortfall=a.shortfall+(q.days?0:dt)
  pay(q.earned*(w.crew?.trust??1))
 }
 if(a.pumping&&!hydroPump(p)){
  const own=a.receiver==='own',limit=own?roundTrip().oxygen:SERVICE.sale
  const old=(own?a.own:a.guest).oxygen,to=own?p.own:g
  const kg=Math.max(0,Math.min(limit-old,w.oxygen,dt*SERVICE.flow*power(r,'guestPump')/SERVICE.pump))
  w.oxygen-=kg;to.oxygen=old+kg
  p.transferred=a.transferred+kg
  if(own)to.methane=to.oxygen/3.5
  if(!own){
   if(p.damage)p.donated=a.donated+kg
   else{p.sold=a.sold+kg;pay(kg*fees.perKg)}
  }
  if(end&&to.oxygen>=limit-1e-9){
   to.oxygen=limit;p.pumping=false
   if(own){to.methane=roundTrip().methane;to.ready=true}
   event(w,'fuelled')
  }
 }
}
