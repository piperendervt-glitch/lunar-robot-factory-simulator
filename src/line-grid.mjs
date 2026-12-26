// A radial feeder replaces the selected source's dedicated pair. The
// original reel stays physically in place for a manual transfer back.
import {MOON} from './physics.mjs'
import {CABLE,wire} from './reactor.mjs'
import {dock} from './realism.mjs'
import {chargedTau} from './reliability.mjs'
import {draw,record} from './incidents.mjs'
import {magneticProperties} from './drives.mjs'
import {relaySpec} from './element-physics.mjs'
import {newRelay,pulse,relayCommand} from './switchboard.mjs'
import {yardSource,yardLine} from './yards.mjs'

const spanLimit=40,post=3,ampsLimit=12.5,damageJ=2000
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const diameter=CABLE.diameter/Math.SQRT2
const flag=x=>x===true||x===1||x==='1'||x==='true'||x==='on'
export const spanSag=metres=>.0135*MOON.g*metres**2/(8*15)
// 200 V, 205 turns of mean length 24 cm. Both windings use 2 kg Al.
// Refer secondary current and its resistance to the low-voltage side.
const windingOhms=4e-8*2700*(205*.24)**2
export function transformer(watts,lot){
 const core=Math.min(watts,4*(lot?magneticProperties(lot).loss:6))
 const winding=Math.min(watts-core,windingOhms*(watts/200)**2)
 return {core,winding,out:watts-core-winding}
}

// I²R for a source-limited pair. At a short the fault contact disposes
// of everything left after the lead and sending conversion losses.
export function transfer(kw,metres,volt,ac=false,cores=[],short=false){
 const sent=ac?Math.min(kw,8):kw
 const step=ac?transformer(sent*920,cores[0]):null
 const input=ac?step.out/1000:sent
 const cable=wire(metres,volt,diameter,input)
 const line=Math.min(input,cable.loss),amps=Math.min(cable.amps,
  cable.ohms?Math.sqrt(input*1000/cable.ohms):cable.amps)
 const arc=short?input-line:0,receive=short?0:cable.net
 const down=ac?transformer(receive*1000,cores[1]):null
 const net=ac?down.out*.00092:receive
 const core=ac?(step.core+down.core)/1000:0
 const winding=ac?(step.winding+down.winding)/1000:0
 const conversion=ac?.08*(sent+down.out/1000):0
 return {sent,net,amps,ohms:cable.ohms,line,core,winding,conversion,arc,loss:sent-net}
}

// Keep every change of direction and add intermediate supports to clear
// the sampled ground. A conductor never cuts diagonally across a waypoint.
function supports(l){
 const p=l.points
 let first=0,length=2*post
 function span(last){
  const a=p[first],b=p[last],d=gap(a,b),sag=spanSag(d)
  for(let i=first+1;i<last;i++){
   const u=gap(a,p[i])/d
   if(post+a.z+(b.z-a.z)*u-4*sag*u*(1-u)-p[i].z<.5){
    span(i);span(last)
    return
   }
  }
  l.spans.push({a,b,sag})
  length+=Math.hypot(d,b.z-a.z)+8*sag*sag/(3*d)
  first=last
 }
 for(let i=1;i<p.length-1;i++){
  const a=p[first],b=p[i],c=p[i+1]
  if(gap(a,c)>spanLimit||gap(a,b)+gap(b,c)-gap(a,c)>1e-8)span(i)
 }
 span(p.length-1)
 return length
}

export function gridQuote(w,l){
 const {points:p,options:o}=l
 const reverse=gap(dock,p[0])>gap(dock,p.at(-1)),near=reverse?p.at(-1):p[0],far=reverse?p[0]:p.at(-1)
 const sources=(w.winter?.towers||[]).filter(t=>t.ready)
 for(const t of w.park?.units||[])if(t.ready)sources.push({...t.approach,id:t.id,park:true,cell:t.cell})
 if(w.fission?.ready)sources.push({...w.fission,id:'fission'})
 // Any frame of a yard can take the cable. Its bus runs through the keys.
 for(const y of w.yards||[]){
  const id=yardSource(y)
  for(const c of y.cells)sources.push({x:y.x+c.x,y:y.y+c.y,id})
 }
 const station=sources.filter(s=>gap(s,far)<=3).sort((a,b)=>gap(a,far)-gap(b,far))[0]
 l.source=station?.id||''
 o.ac=flag(o.ac);o.protect=flag(o.protect);o.overhead=flag(o.overhead)
 const dc=l.source==='fission'?station.volt:station?.park?2000:200,ac=Number(o.volt??1000)
 if(o.ac&&![1000,2000].includes(ac))return {parts:{},err:'invalid'}
 l.spans=[]
 const metres=(o.overhead?supports(l):l.length)+gap(near,dock)+(station?gap(station,far)+(station.park?5.94:0):0)
 const parts={cable:Math.ceil(metres/100)}
 if(o.overhead)parts.column=post*(1+l.spans.length)
 if(o.ac)Object.assign(parts,{laminations:2,winding:8,inverter:2})
 if(o.protect)parts.relayFe=1
 const serial=l.id??w.uid
 const relay=o.protect?{...newRelay('relayFe',w.seed^serial),closed:true,armed:true}:null
 const maxSag=l.spans.reduce((m,s)=>Math.max(m,s.sag),0)
 const g=l.grid={reverse,metres,maxSag,dc,volt:o.ac?ac:dc,mode:'connect',relay,
  burned:false,dust:0,age:0,damage:0,input:0,heat:0}
 // These are material tolerances, fixed to this physical run. Never draw
 // randomness per call to rates(), render frame or integration interval.
 g.dustLimit=.002+.006*draw(w.seed,'insulator',serial)
 const area=metres*2*diameter*.001*.05
 g.breakAge=-Math.log1p(-draw(w.seed,'cut',serial))*MOON.year/(1.5*area)
 const err=gap(near,dock)>5||!station?'site':
  w.lines?.some(a=>a.kind==='grid'&&a.source===l.source&&a!==l)?'busy':''
 return {parts,err}
}

// The cable of a yard carries the difference between what the yard makes
// and uses. Whatever its batteries take or give goes through it as well.
export function yardFlow(w,y,feeders,kw){
 const l=yardLine(w,y),g=l.grid,ac=l.options.ac
 let q
 if(kw>=0)q=transfer(kw,g.metres,g.volt,ac,l.cores)
 else{
  // The base sends enough to deliver the need at the far end.
  let sent=-kw
  for(let i=0;i<24;i++){
   q=transfer(sent,g.metres,g.volt,ac,l.cores)
   const short=-kw-q.net
   if(Math.abs(short)<1e-9)break
   sent=Math.min(-3*kw+.2,sent+short)
  }
 }
 q.coil=feeders[l.id].coil
 q.overload=q.amps>ampsLimit
 q.faultW=q.overload?(q.amps**2-ampsLimit**2)*q.ohms:0
 feeders[l.id]=q
 return q
}

export function gridCommand(w,id,action){
 const l=w.lines?.find(l=>l.kind==='grid'&&l.id===id&&l.ready)
 if(!l)return 'missing'
 const g=l.grid
 if(w.lineWork?.replace&&w.lineWork.id===id&&w.lineWork.phase!=='return'&&
   (action==='bypass'||action==='connect'))return 'busy'
 if(['open','connect','bypass'].includes(action))g.mode=action
 else{
  if(!['arm','disarm','reset','set'].includes(action))return 'invalid'
  const err=relayCommand(g.relay,action)
  if(err)return err
 }
 w.span=null
 return ''
}

// Run before RFC dispatch. Keep the solar dose and the absolute thermal
// output of an isolated nuclear set, but never count its old pair twice.
export function gridRates(w,pv,fission,load){
 const feeders={}
 let delta=0,imported=0
 for(const l of w.lines){
  if(l.kind!=='grid'||!l.ready)continue
  const g=l.grid,r=g.relay
  const coil=load('grid'+l.id,'grid',r?.pending?relaySpec(r.part,r.serial).joules*.03:0)
  const nuclear=l.source==='fission',src=nuclear?fission:pv[l.source]
  const live=src&&!g.burned&&coil.enabled&&g.mode==='connect'&&(!r||r.closed)&&
   l.fault!=='break'&&!(nuclear&&w.lunarOnly)
  const kw=!live?0:nuclear?src.kw:src.gross-src.drive
  const short=l.fault==='short',x=l.faultAt??l.length/2
  const metres=short?g.metres*(g.reverse?x/l.length:1-x/l.length):g.metres
  const q=feeders[l.id]={...transfer(kw,metres,g.volt,l.options.ac,l.cores,short),coil}
  q.overload=q.amps>ampsLimit
  q.faultW=short?1000*q.sent:q.overload?(q.amps**2-ampsLimit**2)*q.ohms:0
  if(!src||g.mode==='bypass'&&!g.burned)continue
  const net=q.net*(1-(w.damage||0))
  if(nuclear)Object.assign(src,{ohms:q.ohms,amps:q.amps,loss:q.loss,net:q.net})
  else{
   if(w.park?.units.some(t=>t.id===l.source&&t.cell==='earth'))imported+=net-src.net
   delta+=net-src.net
   // Curtail at the panel. Unconverted light heats the panel locally.
   src.heat+=src.gross-src.drive-q.sent
   Object.assign(src,{gross:q.sent+src.drive,loss:q.loss,busLoss:q.net-net,net})
  }
  q.loss=q.sent-net
  q.net=net
 }
 return imported?{feeders,delta,imported}:{feeders,delta}
}

export function gridInterval(w,s,until){
 const feeders=s.rates.feeders
 if(!feeders)return
 for(const l of w.lines){
  const q=feeders[l.id]
  if(!q)continue
  const g=l.grid,r=g.relay
  const dust=w.realism.charged?chargedTau(w.sun.el-w.sun.horizon,1,l.options.overhead?.15:1):0
  ;(s.feeders??={})[l.id]={delivered:l.delivered||0,input:g.input,heat:g.heat,damage:g.damage,
   age:g.age,dust:g.dust,rate:dust,joules:r?.J||0}
  // A telemetry-only projection has no knowledge of future strikes
  // or individual dielectric tolerances. Never infer them from the seed.
  if(!l.fault){
   if(dust&&Number.isFinite(g.dustLimit))until((g.dustLimit-g.dust)/dust)
   if(w.realism.meteor&&Number.isFinite(g.breakAge))until(g.breakAge-g.age)
  }
  if(q.faultW)until((damageJ-g.damage)/q.faultW)
  if(q.coil.kw&&q.coil.fraction===1||q.faultW&&r?.armed&&!r.pending&&!r.failure)until(1/30)
 }
}

export function gridStep(w,s,dt,end){
 if(!s.feeders)return
 for(const l of w.lines){
  const a=s.feeders[l.id]
  if(!a)continue
  const q=s.rates.feeders[l.id],g=l.grid,r=g.relay
  g.input=a.input+q.sent*dt/3600
  g.heat=a.heat+q.loss*dt/3600
  l.delivered=a.delivered+q.net*dt/3600
  g.age=a.age+dt
  g.dust=a.dust+a.rate*dt
  g.damage=a.damage+q.faultW*dt
  if(q.coil.kw&&q.coil.fraction<1)r.J=a.joules+q.coil.kw*q.coil.fraction*dt*1000
  if(!end)continue
  const id='grid'+l.id
  if(q.coil.kw&&q.coil.fraction===1){
   if(!pulse(r,1,r.pending))record(w,'failure',id,r.failure)
  }else if(q.faultW&&r?.armed&&!r.pending&&!r.failure)r.pending='reset'
  if(!l.fault&&(g.dust>=g.dustLimit||w.realism.meteor&&g.age>=g.breakAge)){
   l.fault=g.dust>=g.dustLimit?'short':'break'
   l.faultAt=l.length*draw(w.seed,'fault:'+l.fault,l.id)
   record(w,'failure',id,l.fault,l.faultAt)
  }
  if(!g.burned&&g.damage>=damageJ){
   g.burned=true
   record(w,'failure',id,'burned',g.damage)
  }
 }
}
