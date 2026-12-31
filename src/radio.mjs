// The service bus carries the command receiver. Commercial data use a
// separate 100 W amplifier (industry.mjs). Nothing here reads a UI clock.
import {MOON,sky} from './physics.mjs'
import {earthVisible} from './solar.mjs'
import {ground} from './terrain.mjs'
import {draw,record} from './incidents.mjs'
import {pillarAwake} from './pillar.mjs'
import {PILLAR} from './mapping-spec.mjs'
import {repeaters} from './mapping-feed.mjs'

export const DIRECT_MBPS=10,RELAY_MBPS=4
const altitude=1e6,radius=MOON.radius+altitude
export const relayPeriod=2*Math.PI*Math.sqrt(radius**3/MOON.mu)
export const relayPrice=w=>15*w.economy.multipliers.price
export const flightTicks=(metres,relay=false)=>Math.ceil((metres/299792458+(relay?.1:0))*30)
const delay=mbps=>flightTicks(MOON.distance,mbps===RELAY_MBPS)
const slot=mbps=>mbps===RELAY_MBPS?2:1

// One opportunity per Earth day. Integer minutes are also slow-solver
// boundaries, including when only particle damage is switched on.
export function solarStorm(seed,t){
 const day=Math.floor(t/86400)
 if(draw(seed,'flare',day)>=.08)return false
 const start=day*86400+3600+60*Math.floor(1260*draw(seed,'flareTime',day))
 return t>=start&&t<start+3600
}

// Circular polar orbit in the site's vertical plane. Use the same roof
// feed as the direct link. The Moon itself can mask either leg of the call.
export function relayOrbit(t,earthDir){
 const phase=2*Math.PI*t/relayPeriod
 const y=radius*Math.sin(phase),z=radius*Math.cos(phase)
 const range=Math.hypot(y,z-MOON.radius)
 const elevation=Math.atan2(z-MOON.radius,Math.abs(y))
 const along=y*earthDir[1]+z*earthDir[2]
 const earth=along>=0||radius**2-along**2>MOON.radius**2
 return {range,elevation,earth,dir:[0,y/range,(z-MOON.radius)/range]}
}
function channel(w,sun,t,preview=false){
 const direct=earthVisible(w,sun)
 const owned=!!w.radio?.owned
 const flare=solarStorm(w.seed,t)
 let relay=false,elevation
 if(preview||owned&&!direct){
  const satellite=relayOrbit(t,w.earthDir??sun.earthDir)
  elevation=satellite.elevation
  if(elevation>0&&satellite.earth){
   // A test-site override of the Earth direction or elevation mask
   // describes the direct path only. Trace this second ray independently.
   const station=Object.create(w)
   station.earthDir=satellite.dir
   station.earthHorizon=undefined
   relay=earthVisible(station,sun)
  }
 }
 const mbps=flare?0:direct?DIRECT_MBPS:owned&&relay?RELAY_MBPS:0
 if(!preview)return mbps
 const route=flare?'flare':direct?'direct':mbps?'relay':'horizon'
 return {direct,owned,relay,flare,mbps,route,elevation,period:relayPeriod}
}

// Off-road LOS uses the terrain that the wheels actually traverse.
// The chord sinks by x(L-x)/(2R) relative to an unrolled surface.
export const chordHeight=(a,b,u,length)=>a+(b-a)*u-u*(1-u)*length**2/(2*MOON.radius)
export function localLine(w,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
 const n=Math.ceil(d/(d>60?1:.25))
 for(let i=1;i<n;i++){
  const u=i/n
  if(chordHeight(a.z,b.z,u,d)<=ground(a.x+dx*u,a.y+dy*u,w))return false
 }
 return true
}
const lines=new WeakMap()
const centimetre=x=>Math.round(100*x)/100
export function station(w){
 const x=-.43,y=-2.7,z=1.75+(w.equipment.mast?4:0)
 const cp=Math.cos(w.pitch),sp=Math.sin(w.pitch),cr=Math.cos(w.roll),sr=Math.sin(w.roll)
 const h=cp*z-sp*x
 return {x:centimetre(cp*x+sp*z),y:centimetre(cr*y-sr*h),z:centimetre(sr*y+cr*h-w.sink)}
}
function aerial(w,r){
 const x=Math.round(2*r.x)/2,y=Math.round(2*r.y)/2
 return {x,y,z:ground(x,y,w)+.6}
}
// The ground inspector asks about an antenna at the selected position,
// not the state of a receiver or the availability of relay vehicles.
export function baseSight(w,r,base=station(w)){
 const rev=w.terrain.rev,x=Math.round(r.x*2),y=Math.round(r.y*2)
 let a=lines.get(r)
 if(!a||a.terrain!==w.terrain||a.rev!==rev||a.x!==x||a.y!==y||
   a.base.x!==base.x||a.base.y!==base.y||a.base.z!==base.z){
  a={x,y,base,rev,terrain:w.terrain,clear:localLine(w,base,aerial(w,r))}
  lines.set(r,a)
 }
 return a.clear
}
// Peers repeat packets only while their controllers are already awake.
// A cold receiver can wake its own pack, but cannot relay to its neighbour.
function repeat(w,r,i){
 const h=w.health?.['rover'+i]
 return r.spec?.relay!==false&&!h?.failed&&!h?.stripped&&!(h?.until>w.t)&&r.kwh!==0&&
  (!w.realism.battery||r.goal||r.service||r.dig||r.grade||r.loading||r.ramp||r.v||r.w||w.camera===i)
}
export function radioLinks(w,extra=[]){
 const base=station(w)
 const local=w.rovers.map(r=>baseSight(w,r,base))
 const n=local.length
 if(!extra.length&&!local.includes(false))return local
 const peers=w.mapping?.pillars?.filter(p=>pillarAwake(w,p)).map(p=>({x:p.x,y:p.y,z:ground(p.x,p.y,w)+(p.size??PILLAR.height)}))||[]
 if(w.mapping?.feeds)peers.push(...repeaters(w))
 peers.push(...extra)
 for(const p of peers)local.push(localLine(w,base,p))
 if(!local.includes(false))return local
 const reached=local.flatMap((ok,i)=>ok?[i]:[])
 const antenna=i=>i<n?aerial(w,w.rovers[i]):peers[i-n]
 for(const i of reached){
  if(i<n&&!repeat(w,w.rovers[i],i))continue
  for(let j=0;j<local.length;j++)if(!local[j]&&localLine(w,antenna(i),antenna(j))){
   local[j]=true
   reached.push(j)
  }
 }
 return local
}
export function localNetwork(w){
 if(!w.rovers.length)return []
 const local=radioLinks(w)
 local.length=w.rovers.length
 return local
}

export function initRadio(w){
 if(!w.realism.radio)return
 return {owned:false,queue:[],next:0,input:[0,0],steer:[0,0],
  power:true,mbps:channel(w,w.sun,w.t),flare:solarStorm(w.seed,w.t),
  local:localNetwork(w),since:0,last:0}
}
export function radioStatus(w){
 const a=channel(w,w.sun,w.t,true)
 const r=w.radio
 if(w.tip||r?.power===false){a.mbps=0;a.route='power'}
 return {...a,delay:delay(a.mbps)/30,age:w.t-(r?.last??w.t),local:localNetwork(w)}
}
// Geometric pass only. Do not reveal a future random storm or assume the
// player will buy service. The current terrain and roof attitude are frozen.
export function relayWindow(w){
 const visible=dt=>channel(w,sky(w.t+dt,undefined,w),w.t+dt,true).relay
 let rise=visible(0)?0:null
 for(let t=60;t<=2*relayPeriod+60;t+=60){
  if(visible(t)===(rise!==null))continue
  let lo=t-60,hi=t
  while(hi-lo>1){
   const mid=Math.floor((hi+lo)/2)
   if(visible(mid)===(rise!==null))lo=mid
   else hi=mid
  }
  if(rise!==null)return {rise,set:hi}
  if(hi>relayPeriod)return null
  rise=hi
 }
 return null
}
// A terrestrial contract for capacity on an already orbiting spacecraft.
// A purchase cannot send a pre-existing command backwards in time.
export function buyRelay(w){
 const r=w.radio
 if(!r||r.owned)return 'state'
 const cost=relayPrice(w)
 if(w.credits<cost)return 'fund'
 w.credits-=cost
 w.accounts.freight+=cost
 r.owned=true
 w.span=null
 record(w,'relay','relay','',cost)
 return ''
}

// Freeze command arguments at submission, including form values and points.
// No callbacks, closures or references to mutable UI objects enter a save.
export function sendCommand(w,cmd,args=[],rover=null){
 if(!w.radio)return 'state'
 const q=w.radio.queue
 if(cmd==='steer'){
  const i=q.findIndex(c=>c.cmd==='steer'&&c.stage==='queued')
  if(i>=0)q.splice(i,1)
 }
 q.push({cmd,args:structuredClone(args),rover,sent:w.t,stage:'queued'})
 w.span=null
 return ''
}
export function radioSteer(w,keys){
 const r=w.radio
 if(!r)return keys
 if(keys[0]!==r.input[0]||keys[1]!==r.input[1]||(keys[2]||0)!==(r.input[2]||0)){
  r.input=[...keys]
  sendCommand(w,'steer',r.input,keys[2]||0)
 }
 return r.steer
}

// Sample the radio geometry at the interval origin. Find contact changes
// before the next heat sample. Moving bodies already get 30 Hz boundaries.
export const channelMbps=w=>channel(w,w.sun,w.t)
export function radioInterval(w,s,until,ticks=1){
 const r=w.radio
 if(!r)return
 const power=s.rates.loads.find(l=>l.id==='base').fraction===1
 const mbps=power?s.rates.channel:0
 const a=s.radio={power,mbps}
 const {start}=s
 if(ticks>1){
  const changes=t=>channel(w,sky(t/30,undefined,w),t/30)!==s.rates.channel
  let lo=start,hi=start+ticks
  if(changes(hi)){
   while(hi-lo>1){
    const mid=Math.floor((hi+lo)/2)
    if(changes(mid))hi=mid
    else lo=mid
   }
   until((hi-start)/30)
  }
 }
 if(power!==r.power||mbps!==r.mbps)until(1/30)
 let requests=0
 for(const c of r.queue){
  if(c.stage==='flight')until((c.due-start)/30)
  if(c.stage==='queued')requests++
  if(c.stage==='local'&&power&&r.local[c.rover])until(1/30)
 }
 if(mbps&&requests){
  if(start<r.next)until((r.next-start)/30)
  else{
   a.transmit=true
   until((requests>1?slot(mbps):delay(mbps))/30)
  }
 }
}

function receive(w,tick,execute){
 const r=w.radio
 const pending=[]
 for(const c of r.queue){
  if(c.stage==='flight'&&c.due<=tick){
   delete c.due
   c.stage=r.mbps?'local':'queued'
  }
  if(c.stage!=='local'||!r.power||c.rover!=null&&!r.local[c.rover]&&w.rovers[c.rover]||
   pending.some(p=>p.rover===c.rover)){
   pending.push(c)
   continue
  }
  w.span=null
  if(c.cmd==='steer')r.steer=c.args
  else{
   const error=execute(w,c)
   const receipt=record(w,error?'commandFailed':'command',c.cmd,error||'')
   if(w.fieldControl&&c.rover!=null)Object.assign(receipt,{rover:c.rover,sent:c.sent})
  }
 }
 r.queue=pending
}
export function surfaceReadouts(w){
 const {feed,raw,draw,gen,cells,rovers:[r]}=w
 return {feed,ore:raw+(r&&!r.freight&&!r.service?r.load:0),draw,gen,count:Math.max(0,cells.length-1)}
}
export function radioTick(w,s,tick,execute){
 const r=w.radio,a=s.radio
 if(!r||!a)return
 if(a.transmit){
  const c=r.queue.find(c=>c.stage==='queued')
  c.stage='flight';c.due=s.start+delay(a.mbps)
  r.next=s.start+slot(a.mbps)
  delete a.transmit
 }
 // A packet already in flight can arrive after a loss. A new sample
 // cannot arrive during the first one-way delay after reacquisition.
 if(a.mbps){
  if(tick-r.since>=delay(a.mbps)){
   r.last=Math.max(r.last,(tick-delay(a.mbps))/30)
   if(r.report)delete r.report
  }
 }else if(r.tail)r.last=Math.max(r.last,Math.min(r.since,tick-r.tail)/30)
 if(tick===s.end){
  const flare=solarStorm(w.seed,w.t)
  if(flare!==r.flare)record(w,flare?'flare':'flareEnd','sun')
  const power=!w.tip&&a.power
  const mbps=power?channelMbps(w):0
  if(!!mbps!==!!r.mbps){
   const reason=!power?'power':flare?'flare':mbps===DIRECT_MBPS?'direct':mbps?'relay':'horizon'
   record(w,mbps?'linkUp':'linkDown','earth',reason,mbps)
   r.since=tick
   r.tail=mbps?0:delay(r.mbps)
   // Hold the last surface readouts until the first new downlink arrives.
   if(!mbps)r.report=surfaceReadouts(w)
  }
  const local=localNetwork(w)
  for(const [i,ok] of local.entries())if(ok!==r.local[i]&&r.local[i]!=null)
   record(w,ok?'localUp':'localDown','rover'+i,'terrain')
  r.local=local
  r.power=power;r.mbps=mbps;r.flare=flare
  if(r.queue.length)receive(w,tick,execute)
 }
}
