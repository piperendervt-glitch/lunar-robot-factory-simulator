import {parkFootprint} from './park-space.mjs'
import {MOON,SOIL,footing,settle} from './physics.mjs'
import {ground,stiffness} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {draw} from './incidents.mjs'
import {armTime} from './realism.mjs'
import {metalMass} from './metallurgy.mjs'
import {vitaminMass} from './vitamins.mjs'
import {motor,gearbox} from './drives.mjs'
import {REGOLITH} from './regolith-material.mjs'
import {LUNAR_IRON,FIBER_TENSION,sectionStress,thermalStress,jointStress,skinTemperature,strengthFactor} from './structure.mjs'
import {corners,quarter,memberInterference,blocksEntry} from './building-space.mjs'
import {driverFootprint} from './driver-physics.mjs'
import {podBlocked} from './town-space.mjs'
import {raftLoads,standing} from './yards.mjs'
export {buildingBlocked,shelter} from './building-space.mjs'

const named=(ja,en)=>({ja,en})
export const buildingKinds={
 base:named('基礎・敷板','Foundation'),pile:named('杭基礎','Pile footing'),floor:named('床','Floor'),
 wall:named('壁','Wall'),post:named('柱','Column'),beam:named('梁','Beam'),
 brace:named('筋交い','Diagonal brace'),roof:named('屋根・遮蔽砂','Roof and cover'),
 stairs:named('階段','Stairs'),ramp:named('斜路','Ramp'),door:named('開口部','Opening'),
 crane:named('月で作ったクレーン','Lunar crane'),shield:named('居住区の覆い','Habitat canopy')
}
export const materials={
 ceramic:named('焼結材','Sintered'),iron:named('月で作った鉄','Lunar iron'),
 fiber:named('繊維補強','Reinforced'),glass:named('ガラス','Glass')
}
const sides=[0,1,2,3]
const unit=(kind,rot=0,level=0,extra={})=>({kind,rot,level,...extra})
// The roof rests on a braced, self-supporting frame before the exterior
// is closed. Order matters: each member is accepted by the solver separately.
const shed=[unit('base'),unit('floor'),...sides.map(i=>unit('post',i)),
 unit('beam',1),unit('beam',3),unit('roof'),unit('wall',1),unit('wall',2),unit('wall',3),unit('door')]
export const blueprints={
 hangar:{...named('格納庫','Hangar'),pieces:shed},
 store:{...named('遮蔽つき倉庫','Shielded store'),pieces:shed.map(p=>p.kind==='roof'?{...p,sand:.08}:p)},
 tower:{...named('展望塔','Lookout tower'),pieces:[unit('base'),...[0,1,2].flatMap(h=>[
  unit('floor',0,h,{hole:h>0}),...sides.map(i=>unit('post',i,h)),
  ...sides.map(i=>h===2?unit('wall',i,h,{material:'glass'}):i===0&&!h?unit('door',i,h):unit('brace',i,h)),
  h===2?unit('roof',0,h):unit('stairs',h*2,h)
 ])]}
}

// Bay dimensions in m. Sand is drawn from sieved rejects. Feed and all
// manufactured products use the same names and units as the foundry.
// 500 mm panels, 10 mm thick. The corner posts are hollow and keyed.
export const skinKg=.5*.5*.01*REGOLITH.density
const ceramic={base:32,pile:24,floor:20,wall:24*skinKg,post:30,beam:10,brace:8,roof:16*skinKg,stairs:32,ramp:28,door:12}
const iron={base:{plate:24},pile:{column:4},floor:{plate:32},wall:{plate:24},post:{column:3},beam:{beam:2},brace:{tie:4},
 roof:{plate:48},stairs:{plate:32},ramp:{plate:32},door:{column:6,beam:2}}
const crane={column:12,beam:4,motor:1,driver:1,gears:1,hardware:1,feed:110}
export const canopy=[...sides.map(i=>unit('post',i)),unit('roof')]
const bayKey=p=>p.x+','+p.y
const sameBay=(a,b)=>a.x===b.x&&a.y===b.y
const overlaps=(a,b,r=2)=>Math.abs(a.x-b.x)<r&&Math.abs(a.y-b.y)<r
const occupied=(a,b)=>a.broken||a.kind==='crane'||b.kind==='crane'||a.level===b.level&&
 (a.kind===b.kind&&(!['wall','door','brace','beam','post'].includes(a.kind)||a.rot===b.rot)||
 ['base','pile'].includes(a.kind)&&['base','pile'].includes(b.kind)||
 ['wall','door'].includes(a.kind)&&['wall','door'].includes(b.kind)&&a.rot===b.rot||
 ['brace','door'].includes(a.kind)&&['brace','door'].includes(b.kind)&&a.rot===b.rot||
 ['ramp','stairs'].includes(a.kind)&&['ramp','stairs'].includes(b.kind))
const span=k=>['wall','door','brace','beam'].includes(k)
export function partsFor(kind,material,sand){
 if(kind==='crane')return {...crane}
 const parts=material==='iron'?{...iron[kind]}:{feed:ceramic[kind]}
 if(material==='glass')parts.glass=1
 if(material==='fiber')parts.brace=kind==='roof'||kind==='floor'?2:1
 if(sand)parts.tailings=sand*SOIL.rho*4
 return parts
}
export const sandLoad=(sand,area=4)=>area*SOIL.rho*sand*MOON.g
export const bucklingLoad=(E,I,L,K=1)=>Math.PI**2*E*I/(K*L)**2
export const padSettlement=(N,r=.18,reload=1)=>N/(footing(r)*reload)
export const vibration=(mass,acceleration,height)=>({shear:mass*acceleration,moment:mass*acceleration*height})
// The builder's auxiliary circuit supplies the hoist via the service lead.
// Pulse the motor at its rated operating point, recording hot-shaft time.
export function lift(kg,height,drive=motor(),gear=gearbox()){
 const work=kg*MOON.g*height
 const joules=work/(drive.efficiency*gear.efficiency)
 const hours=joules/(drive.input*3600)
 return {work,joules,seconds:joules/100,hours,wear:hours/Math.min(gear.hours,drive.hours)}
}

// Grade is taken up by the four adjustable shoes. The original corner
// elevations remain attached to the shoes, even after later excavation.
function survey(w,x,y){
 const feet=corners.map(([u,v])=>ground(x+u,y+v,w))
 let bottom=Math.min(...feet),top=Math.max(...feet)
 for(const dx of [-1,-.5,0,.5,1])for(const dy of [-1,-.5,0,.5,1]){
  const h=ground(x+dx,y+dy,w)
  bottom=Math.min(bottom,h);top=Math.max(top,h)
 }
 return {z:top+.10,bottom,feet,grade:top-bottom}
}

// Blueprints carry relative geometry only. Never copy mass, anchor heights,
// condition, installation IDs or calculated material bills from an archive.
export function architectureQuote(w,options){
 const q={err:'',pieces:[],parts:{},kg:0,local:0,seconds:0,crane:false,stress:0,mpa:0,buckling:0,tilt:0,settlement:0}
 const fail=err=>({...q,err,incomplete:true})
 if(!options||typeof options!=='object')return fail('invalid')
 const {kind,x,y,rot=0,nx=1,ny=1,material='ceramic',level=0,index}=options
 if(![x,y,rot,nx,ny,level].every(Number.isSafeInteger)||nx<1||ny<1||rot<0||rot>3||nx*ny>1000||
   !Object.hasOwn(materials,material)||options.sand!=null&&(!Number.isFinite(options.sand)||options.sand<0||options.sand>3))return fail('range')
 const custom=kind==='blueprint',shield=kind==='shield'
 const source=custom?w.blueprints?.[index]?.pieces:shield?canopy:Object.hasOwn(blueprints,kind)?blueprints[kind].pieces:
  Object.hasOwn(buildingKinds,kind)?[unit(kind)]:null
 if(!Array.isArray(source)||!source.length||source.length*nx*ny>1000)return fail('range')
 const spanX=2+Math.max(...source.map(s=>s.x||0))-Math.min(...source.map(s=>s.x||0))
 const spanY=2+Math.max(...source.map(s=>s.y||0))-Math.min(...source.map(s=>s.y||0))
 const old=w.buildings||[],cranes=old.filter(p=>p.kind==='crane'&&!p.broken)
 const sites=new Map(),seen=new Map()
 for(const p of old){
  const key=bayKey(p)
  if(!seen.has(key))seen.set(key,[])
  seen.get(key).push(p)
 }
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(const s of source){
  const k=s.kind
  if(k!=='crane'&&!Object.hasOwn(ceramic,k))return fail('invalid')
  const [dx,dy]=quarter(i*spanX+(s.x??0),j*spanY+(s.y??0),rot)
  const p={kind:k,x:x+dx,y:y+dy,rot:(rot+(s.rot??0))%4,level:level+(s.level??0),
   material:k==='crane'?'iron':s.material||material,sand:k==='roof'?(custom?s.sand??0:options.sand??s.sand??(shield?.125:0)):0}
  if(!Object.hasOwn(materials,p.material)||![p.x,p.y,p.rot,p.level].every(Number.isSafeInteger)||p.rot<0||
   p.level<0||p.level>3||['base','pile','crane'].includes(k)&&p.level||!Number.isFinite(p.sand)||p.sand<0||p.sand>3||
   !surveyed(p.x,p.y))return fail('range')
  if(w.workshop&&overlaps(w.workshop,p))return fail('taken')
  if(p.material==='glass'&&source.length>1&&k!=='wall'&&k!=='roof'&&!custom)p.material='ceramic'
  if(p.material==='glass'&&!['wall','roof','floor','door'].includes(k))return fail('invalid')
  const key=bayKey(p)
  let site=sites.get(key)
  if(!site){
   site=survey(w,p.x,p.y);sites.set(key,site)
   if(w.habitats?.some(h=>blocksEntry(h,p)))return fail('site')
   const hab=w.habitats?.find(h=>overlaps(h,p))
   const root=seen.get(key)?.find(a=>!a.broken)
   if(shield&&!hab)return fail('missing')
   if(hab){
    if(hab.method||!sameBay(hab,p))return fail('taken')
    site.hab=hab;site.z=hab.z
   }else if(root)site.z=(root.datum??root.z)-3*root.level
   // Keep the full area visible (and fully priced) on an ungraded site.
   // The shoes still cannot be installed beyond their adjustment travel.
   if(site.grade>.40&&!root&&!hab)q.err||='grade'
   if(podBlocked(w,p.x,p.y,1.42)||driverFootprint(w,p.x,p.y,1.42,true)||p.x>=-11&&p.x<=1&&Math.abs(p.y)<4||
    w.landers?.some(l=>overlaps(l,p,3))||w.order&&overlaps(w.order,p,3)||
    w.fission&&overlaps(w.fission,p,2.5)||parkFootprint(w,p.x,p.y,1.42)||w.winter?.towers.some(t=>overlaps(t,p,2))||
    (w.port?.paved||w.port?.ready)&&overlaps(w.port,p,4)||
    w.lines?.some(l=>!l.options?.buried&&l.kind!=='road'&&l.points.some(a=>overlaps(a,p,1.3))))return fail('site')
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
    if((a||b)&&seen.has((p.x+a)+','+(p.y+b)))return fail('taken')
   if(!seen.has(key))seen.set(key,[])
  }
  if(site.hab&&!['post','roof','beam'].includes(k))return fail('taken')
  if(seen.get(key).some(a=>occupied(a,p)||a.kind==='roof'&&a.level<p.level||k==='roof'&&p.level<a.level))return fail('taken')
  seen.get(key).push(p)
  p.z=site.z+3*p.level;p.bottom=site.bottom
  if(k==='door'&&!p.level){
   const [u,v]=quarter(0,-2,p.rot)
   p.approach=ground(p.x+u,p.y+v,w)
   q.rampGrade=Math.max(q.rampGrade||0,Math.abs(p.z-p.approach))
  }
  if(k==='base'||k==='pile'||k==='crane'||site.hab&&k==='post')p.feet=site.feet
  if(site.hab)p.habitat=site.hab.id
  if(s.hole)p.hole=true
  if(w.cells&&standing(w).some(c=>memberInterference(p,c))||w.jobs?.some(j=>j.dest&&memberInterference(p,j.dest)))return fail('space')
  if(k!=='crane'&&p.level>0){
   q.crane=true
   // Legacy cranes predate the proof ledger. A staged tower must have
   // passed its test even if the motor is otherwise available.
   const hoist=cranes.find(c=>!(c.wear>=1)&&(!c.stages||c.test?.ok&&c.rating>0)&&
    Math.hypot(c.x-p.x,c.y-p.y)<=4&&c.z+12>=p.z+3)
   if(hoist)p.crane=hoist.id
   else q.err||='crane'
  }
  p.kg=0
  p.parts=partsFor(k,p.material,p.sand)
  if(p.parts.feed&&p.material!=='glass'&&(k==='wall'||k==='roof'))p.panels=k==='wall'?24:16
  for(const [key,n] of Object.entries(p.parts)){
   q.parts[key]=(q.parts[key]||0)+n
   p.kg+=n*(metalMass[key]||vitaminMass[key]||1)
  }
  p.local=p.kg-(k==='crane'?vitaminMass.driver+.5:0)
  if(k==='roof'){
   q.roofLoad=Math.max(q.roofLoad||0,p.kg*MOON.g)
   q.sandWeight=Math.max(q.sandWeight||0,sandLoad(p.sand))
  }
  p.seconds=(k==='crane'?29*24:k==='base'?10:k==='pile'?14:span(k)?5:6)+2*p.level+Math.ceil((p.parts.tailings||0)/20)
  if(p.panels)p.seconds+=p.panels*4
  if(p.crane!=null){
   const c=cranes.find(a=>a.id===p.crane)
   p.lift=lift(p.kg,p.z+3-c.z,motor('earth',1,c.core))
   p.seconds=Math.max(p.seconds,p.lift.seconds/armTime(w))
   q.hoistJ=(q.hoistJ||0)+p.lift.joules
  }
  q.kg+=p.kg;q.local+=p.local;q.seconds+=p.seconds
  q.pieces.push(p)
 }
 // An opening for each ascending stair or ramp is cut in the next floor.
 for(const p of q.pieces)if(p.kind==='floor'&&seen.get(bayKey(p)).some(a=>a.level+1===p.level&&['stairs','ramp'].includes(a.kind)))p.hole=true
 for(const [key] of sites){
  const r=checkBay(w,seen.get(key).filter(a=>!a.broken),0)
  if(r.stress>q.stress)q.mode=r.mode
  for(const k of ['stress','mpa','buckling','settlement','tilt'])q[k]=Math.max(q[k],r[k])
 }
 return q
}

// The pad sites are fixed even when upper members move. Cache only the
// surveyed heights and soil stiffness. Recompute the gaps on every use.
const surveys=new WeakMap()
function bearingSites(w,base,x,y){
 const t=w.terrain
 let a=surveys.get(base)
 if(!a||a.x!==x||a.y!==y||a.terrain!==t||a.rev!==t?.rev||a.trackRev!==t?.trackRev||a.estimated!==t?.estimated){
  const feet=corners.map(([u,v])=>{
   const X=x+u,Y=y+v
   return {x:u,y:v,k:footing(.18)*stiffness(X,Y,w,.18,.36),height:ground(X,Y,w),gap:0}
  })
  a={x,y,terrain:t,rev:t?.rev,trackRev:t?.trackRev,estimated:t?.estimated,feet}
  surveys.set(base,a)
 }
 for(let i=0;i<a.feet.length;i++)a.feet[i].gap=base.feet?base.feet[i]-a.feet[i].height:0
 return a.feet
}

// A bay has a rigid perimeter sill. Resolve the reactions at the four
// corners separately, transferring each down the stack. Adjacent bays have
// independent foundations. A diagonal shortens the unsupported column
// length but is never a substitute for a missing vertical bearing.
export function checkBay(w,pieces,acceleration=0){
 const out={stress:0,mpa:0,tilt:0,settlement:0,buckling:0,failed:[],mode:''}
 if(!pieces.length)return out
 const {x,y}=pieces[0],core=w.temp??0,skin=skinTemperature(w)
 const base=pieces.find(p=>p.kind==='base'||p.kind==='pile'||p.kind==='crane')||
  pieces.find(p=>p.habitat!=null&&p.feet&&w.habitats?.some(h=>h.id===p.habitat&&!h.broken))
 const mobile=pieces.some(p=>p.kind==='base'||p.kind==='floor'&&!p.level)?
  w.rovers?.filter(r=>Math.abs(r.x-x)<1&&Math.abs(r.y-y)<1)||[]:[]
 const mass=r=>(r.machine?.mass||180)+r.load
 // Feet of a separate frame bear on the same slab as a parked rover.
 const feetOn=w.yards&&pieces.some(p=>p.kind==='base'||p.kind==='floor'&&!p.level)?raftLoads(w,x,y):[]
 const payload=mobile.reduce((kg,r)=>kg+mass(r),0)+feetOn.reduce((kg,f)=>kg+f.n/MOON.g,0)
 const total=pieces.reduce((v,p)=>v+p.kg,payload),N=total*MOON.g
 let cx=0,cy=0
 for(const r of mobile){cx+=(r.x-x)*mass(r);cy+=(r.y-y)*mass(r)}
 for(const f of feetOn){cx+=(f.x-x)*f.n/MOON.g;cy+=(f.y-y)*f.n/MOON.g}
 function test(p,ratio,mode){
  if(ratio>out.stress){out.stress=ratio;out.mode=mode}
  if(ratio>1&&!out.failed.includes(p))out.failed.push(p)
 }
 for(const p of pieces){
  const vertical=p.kind==='post'||span(p.kind)
  const [u,v]=quarter(p.kind==='post'?-1:0,vertical?-1:0,p.rot)
  const height=3*p.level+(p.kind==='crane'?5:p.kind==='roof'||p.kind==='beam'?3:vertical?1.5:0)
  cx+=p.kg*u+vibration(p.kg,acceleration,height).moment/MOON.g
  cy+=p.kg*v
  if(!base)test(p,2,'foundation')
 }
 if(!base)return out
 const feet=bearingSites(w,base,x,y)
 const foundation=settle(feet,N,cx/total,cy/total)
 if(!foundation.ok)test(base,2,'tilt')
 else{
  out.sink=foundation.z
  out.tilt=Math.atan(Math.hypot(foundation.a,foundation.b))*180/Math.PI
  out.settlement=Math.max(...foundation.forces.map((f,i)=>f/feet[i].k))
  test(base,out.settlement/.06,'settlement')
  test(base,out.tilt/3,'tilt')
 }
 const upper=[0,0,0,0]
 const height=Math.max(...pieces.map(p=>p.level))
 for(let h=height;h>=0;h--){
  const layer=pieces.filter(p=>p.level===h)
  const posts=sides.map(i=>layer.filter(p=>p.kind==='post'&&p.rot===i||
   (p.kind==='wall'||p.kind==='door')&&(p.rot===i||(p.rot+1)%4===i)))
  const beams=layer.filter(p=>p.kind==='beam')
  const braces=layer.filter(p=>p.kind==='brace'||p.kind==='wall')
  const lost=posts.some(a=>!a.length)
  const roof=layer.find(p=>p.kind==='roof'),floor=layer.find(p=>p.kind==='floor')
  // A free-standing post transfers its weight to its own foot. A deck
  // requires all four seats. A beam only needs the two at its ends.
  if(lost){
   if(roof)test(roof,2,'support')
   for(const p of pieces)if(p.level>h)test(p,2,'support')
  }
  for(const p of [...beams,...braces])if(p.kind!=='wall'&&(!posts[p.rot].length||!posts[(p.rot+1)%4].length))test(p,2,'support')
  if(roof)for(const i of sides)upper[i]+=roof.kg/4
  for(const p of beams){
   upper[p.rot]+=p.kg/2
   upper[(p.rot+1)%4]+=p.kg/2
  }
  const next=[...upper]
  for(const p of layer){
   const k=p.kind
   if(k==='base'||k==='pile'||k==='crane')continue
   const metal=p.material==='iron',reinforced=p.material==='fiber'
   // A glazed module uses a ceramic load frame. The glazing itself is
   // dead load only. A composite tie contributes tensile area only.
   const m=metal?LUNAR_IRON:REGOLITH
   const vertical=k==='post'||k==='wall'||k==='door',beam=k==='beam'
   const kg=metal?p.kg-(p.parts.tailings||0):p.parts.feed
   const A=kg/m.density/(vertical?3:2)
   const Z=vertical?A*.03:A*(beam?.08:.03)
   const {thermal,shock}=thermalStress(p.reference??core,core,skin,m)
   const supported=sides.filter(i=>posts[i].includes(p))
   const load=vertical?supported.reduce((a,i)=>a+upper[i]/posts[i].length,0):
    beam?(upper[p.rot]+upper[(p.rot+1)%4])/2:0
   const moving=vibration(load+p.kg*.5,acceleration,vertical?3:1)
   const axial=vertical?(load+p.kg)*MOON.g:0
   const live=vertical?0:(p.kg+load+(k==='floor'&&!h?payload:0))*MOON.g
   const moment=live*2/8+moving.moment/(1+braces.length)
   const shear=live/2+moving.shear
   const factor=metal?1:p.factor??1
   const mat=reinforced?{...m,bending:m.bending+FIBER_TENSION*.000157*p.parts.brace/A}:m
   const s=sectionStress({area:A,Z},axial,moment,shear,thermal,shock,factor,mat)
   const joint=jointStress(axial,moving.moment,shear,.12,false,reinforced,factor,0,FIBER_TENSION)
   out.mpa=Math.max(out.mpa,s.tension/1e6,s.compression/1e6,s.shear/1e6)
   test(p,s.ratio,s.mode)
   test(p,joint.ratio,'joint')
   if(k==='post'){
    const braced=braces.some(b=>b.rot===p.rot||(b.rot+1)%4===p.rot)
    const I=metal?A*.03**2:A**2/12
    const critical=bucklingLoad(m.modulus,I,3,braced?1:2)
    const ratio=Math.max(0,axial-thermal*A)/critical
    out.buckling=Math.max(out.buckling,ratio)
    test(p,ratio,'buckling')
   }
   if(k==='post')next[p.rot]+=p.kg
   else if(k==='door'||k==='wall'||k==='brace'){
    next[p.rot]+=p.kg/2;next[(p.rot+1)%4]+=p.kg/2
   }else if(!beam&&k!=='roof')for(const i of sides)next[i]+=p.kg/4
  }
  if(h>0&&!floor)for(const p of layer)if(!['post','beam','roof'].includes(p.kind))test(p,2,'support')
  for(const i of sides)upper[i]=next[i]
 }
 return out
}

// Use the world minute and independent random stream. Cargo and guest
// touchdowns are impulses even when two flights happen in the same minute.
export function tremor(seed,minute,metres=Infinity){
 const quake=draw(seed,'moonquake',minute)<1/43200?.025:0
 return quake+.12/(1+(metres/10)**2)
}
function evaluate(w,landing,event){
 const groups=new Map()
 for(const p of w.buildings)if(!p.broken){
  const key=bayKey(p)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(p)
 }
 let broken=false,moved=false
 for(const stock of groups.values()){
  const {x,y}=stock[0],distance=landing?Math.hypot(landing.x-x,landing.y-y):Infinity
  const accel=tremor(w.seed,Math.floor(w.t/60),distance)
  let remaining=stock
  while(remaining.length){
   const state=checkBay(w,remaining,accel)
   for(const p of remaining){
    p.datum??=p.z
    if(p.z!==p.datum-(state.sink||0))moved=true
    p.z=p.datum-(state.sink||0)
    p.tilt=state.tilt
    p.settlement=state.settlement
   }
   if(!state.failed.length)break
   for(const p of state.failed){
    p.broken=true;p.failure=state.mode;p.fell=w.t
    // Collapse is a sub-minute event. Keep rubble, mass and shield sand
    // at the contact surface. It can no longer carry load or afford cover.
    const hab=w.habitats?.find(h=>h.id===p.habitat)
    p.z=hab?hab.z+.75+2.05*hab.inflate:ground(x,y,w)
    broken=true
   }
   remaining=remaining.filter(p=>!p.broken)
  }
 }
 if(broken||moved)w.rev++
 if(broken)event?.(w,'broken')
}
export function installArchitecture(w,pieces,event){
 for(const piece of pieces){
  const p={...piece,datum:piece.z,id:w.uid++,reference:w.temp}
  if(p.kind==='crane'){
   p.core=w.lineWork?.motor?.shift()??null
   p.hours=p.wear=p.hoistJ=0
  }
  if(p.crane!=null){
   const c=w.buildings.find(a=>a.id===p.crane)
   if(c&&!c.broken){
    c.hours+=p.lift.hours;c.hoistJ+=p.lift.joules
    if(w.realism?.wear)c.wear+=p.lift.wear
   }
   if(!c||c.broken||c.wear>=1){
    p.broken=true;p.failure='crane';p.fell=w.t;p.z=ground(p.x,p.y,w)
    event?.(w,'broken')
   }
  }
  if(w.realism?.scatter&&w.realism.structure)p.factor=strengthFactor(w.seed,p.id)
  ;(w.buildings??=[]).push(p)
 }
 w.rev++
 w.buildingTouchdowns=w.landers?.length||0
 w.buildingGuest=!!w.port?.guest?.arrived
 evaluate(w,null,event)
}

export function architectureStep(w,dt,event){
 if(!w.buildings?.length)return
 const count=w.landers?.length||0,guest=!!w.port?.guest?.arrived
 const landing=count>w.buildingTouchdowns?w.landers.at(-1):guest&&!w.buildingGuest?w.port.guest:null
 w.buildingTouchdowns=count;w.buildingGuest=guest
 if(!landing&&Math.floor(w.t/60)===Math.floor((w.t-dt)/60))return
 evaluate(w,landing,event)
}
