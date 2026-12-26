import {parkFootprint} from './park-space.mjs'
// A separate frame is built by the same crew as the town: the furnace fires
// the parts, a rover carries them out with a builder on its deck, and the
// builder sets each part by arm from beside the frame.
import {yardRest,foundation,interfaces,headroom,obstructed,rollBlocked,install,receive,unseat,partInfo,grasp,FRICTION} from './sim.mjs'
import {pose} from './deck-pose.mjs'
import {yardView,yardOf,yardCells} from './yards.mjs'
import {deckGround,buildingInterference} from './building-space.mjs'
import {podBlocked,townBlocked} from './town-space.mjs'
import {driverFootprint} from './driver-physics.mjs'
import {joined} from './frame-links.mjs'
import {ceramicMass,memberMass,shapes,clearance,fitting} from './masonry.mjs'
import {strengthFactor} from './structure.mjs'
import {specs,PLANT} from './power.mjs'
import {freight,footprint,tooClose} from './supply.mjs'
import {spareMass} from './contracts.mjs'
import {portReserved} from './services.mjs'
import {armTime,dock} from './realism.mjs'
import {surveyed} from './lola.mjs'
import {landerWall} from './traverse.mjs'
import {others} from './site-lead.mjs'

export const yardKinds=['yard','yardPart','yardStrip']
// Generation and storage need nothing but the cable. A workshop also needs
// stock moved in and out by the arm that rides the base's own rails.
export const yardModules=['film','solar','pv','battery','block','insulation']
// Two 1.2 m links on a shoulder 1.19 m above the wheels of the crew rover.
export const ARM={reach:2.4,shoulder:1.19}
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const near2=(a,b,r)=>Math.abs(a.x-b.x)<r&&Math.abs(a.y-b.y)<r

// Where the crew parks. The whole footprint, built or planned, stays clear
// of the chassis, and the wrist has to reach the top of the part.
export function yardStand(w,b){
 let best,least=Infinity
 for(const r of [1.3,1.6,1.9,2.2])for(let i=0;i<16;i++){
  const a=i*Math.PI/8,p={x:b.x+r*Math.cos(a),y:b.y+r*Math.sin(a)},d=near(p,dock)
  if(d>=least||!surveyed(p.x,p.y)||landerWall(p.x,p.y))continue
  if(Math.hypot(r,b.top-deckGround(p.x,p.y,w)-ARM.shoulder)>ARM.reach-.1)continue
  if(b.plan.some(c=>near2(c,p,1.2))||townBlocked(w,p.x,p.y,.7)||w.landers.some(l=>near(p,l)<footprint(l.tier)+.8)||
   others(w).some(a=>near(a,p)<1.42))continue
  best=p;least=d
 }
 return best
}
// The site of one frame in world axes.
function obstacle(w,y,p){
 if(!surveyed(p.x,p.y))return 'range'
 if(p.x>=-12&&p.x<=2&&Math.abs(p.y)<=4.5)return 'ship'
 if(podBlocked(w,p.x,p.y,.75)||w.order&&tooClose(w.order,p)||w.landers.some(l=>near(l,p)<footprint(l.tier)+.75)||
  portReserved(w)&&near(p,w.port)<3.2)return 'pad'
 if(driverFootprint(w,p.x,p.y,.75,true)||w.fission&&near(p,w.fission)<2.5||parkFootprint(w,p.x,p.y,.75)||w.winter?.towers.some(t=>near(t,p)<2)||
  w.lines?.some(l=>!l.options?.buried&&l.points.some(a=>near2(a,p,.9))))return 'site'
 if([...w.cells,...w.jobs.map(j=>j.dest)].some(c=>c&&near2(c,p,2))||
  w.yards?.some(a=>a!==y&&a.cells.some(c=>near2({x:c.x+a.x,y:c.y+a.y},p,2))))return 'space'
 // A foundation carries the feet. Walls, rooms and roofs do not.
 if(buildingInterference(w,{...p,z:p.z+.05}))return 'space'
 if(w.debris.some(d=>near2(d,p,.98)&&d.z-d.h<p.z+(p.k?.75:0)&&d.z+(d.h?0:.75)>p.z-p.h))return 'taken'
 return ''
}
// One printed part with its keys and its tolerance, as on the base frame.
function member(w,v,t,a,dir,lot,{shape,tie,metal}){
 if(!w.realism.structure&&!metal&&!tie)return null
 const joint=a?interfaces(v,t,a,dir):{links:[],faces:[],overlaps:[],axis:'x'}
 const localTie=tie==='local'||tie==='fiber',scatter=w.realism.scatter
 Object.assign(t,joint,metal?{metal}:{},localTie?{localTie:true}:{},tie==='fiber'?{fiberTie:true}:{},
  {shape,tie:!!tie,reference:w.temp,factor:scatter&&!metal?strengthFactor(w.seed,lot):1})
 const fit=fitting(memberMass(t),joint.links.length,tie,scatter?clearance(w.seed,lot):undefined,armTime(w))
 t.loose=fit.loose
 return fit
}
// A jammed key is drawn and driven again by the same arm.
const setting=fit=>PLANT.release+(fit?fit.units*(fit.jam?2:1):0)
const wrist=c=>c.k?grasp(c)[1]:.069
const bay=(y,c,plan,kg,loads,seconds)=>({x:y.x+c.x,y:y.y+c.y,top:y.z+c.z+wrist(c),plan,kg,loads,seconds,reach:ARM.reach})
function judge(w,q,view){
 const rest=yardRest(view)
 q.load=rest.stress;q.tilt=rest.tilt;q.critical=rest.critical
 if(rest.stress>1)q.warnings.push('load')
 if(!rest.ok)q.warnings.push('tip')
 if(view.cells.some(c=>c.k)&&Math.tan(rest.tilt)>FRICTION)q.warnings.push('slide')
 return rest
}

// A first rectangle of equal frames. Its height is the player's choice, and
// so is the ground: on a slope the whole frame leans until its feet bear.
function yardQuote(w,p){
 const {nx=2,ny=2,h=1}=p
 const q={err:'',parts:{},kg:0,seconds:0,warnings:[],pieces:[]}
 if(![nx,ny].every(n=>Number.isInteger(n)&&n>0&&n<=6)||!Number.isFinite(h)||h<.3||h>1.5)return {...q,err:'range',incomplete:true}
 const y={id:-1,x:p.x,y:p.y,z:0,cells:[],pitch:0,roll:0,sink:0,tip:null,broken:[]}
 const v=yardView(w,y)
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(const u of [-.445,.445])for(const s of [-.445,.445]){
  if(!surveyed(p.x+i+u,p.y+j+s))return {...q,err:'range',incomplete:true}
  y.z=Math.max(y.z||-Infinity,deckGround(p.x+i+u,p.y+j+s,w))
 }
 const cost=ceramicMass('frame',h),plan=[]
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)plan.push({x:p.x+i,y:p.y+j})
 // Lay them in a snake, so each new frame keys to the one before it.
 for(let i=0;i<nx;i++)for(let n=0;n<ny;n++){
  const j=i%2?ny-1-n:n,last=y.cells.at(-1),t={x:i,y:j,z:h,h,k:'',id:-1-y.cells.length,cost,feet:0}
  q.err||=obstacle(w,y,{...t,x:p.x+i,y:p.y+j,z:y.z+h})
  const fit=member(w,v,t,last,last&&last.x<i?0:last?.y<j?2:3,w.batch+1+y.cells.length,{shape:'frame'})
  y.cells.push(t)
  const b=bay(y,t,plan,cost,[{kg:cost,volume:0,earth:0}],setting(fit))
  b.member=t;b.trips=1
  q.pieces.push(b)
  q.kg+=cost;q.seconds+=b.seconds
 }
 q.parts.feed=cost*y.cells.length
 // The gap is the ground as it lies, before the frame leans into it.
 q.gap=Math.max(...y.cells.map(c=>foundation(c,v,pose(v)).high))
 const rest=judge(w,q,v)
 q.foundation=y.cells.map(c=>foundation(c,v,pose(rest)))
 q.pose={pitch:rest.pitch,roll:rest.roll,sink:rest.sink}
 return {...q,yard:y,bays:q.pieces}
}

// The same choices as beside the base frame: a face, a height and a shape,
// or a module on a free frame.
export function partQuote(w,id,dir,h=1,k='',shape='frame',tie=false,metal=''){
 const y=yardOf(w,id),a=y?.cells.find(c=>c.id===id),spec=specs[k]
 if(metal)shape=metal==='beam'?'lintel':'column'
 const cost=k?spec?.print:metal?0:ceramicMass(shape,h)
 const q={id,dir,h,k,cost,core:spec?.core||0,spares:spareMass(k),packedFeed:0,err:'',warnings:[],yard:y.id,path:[],shape,tie:!!tie,...(metal?{metal}:{})}
 const fail=err=>({...q,err})
 const v=yardView(w,y),step=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][dir]
 if(!Number.isInteger(dir)||!step||!Object.hasOwn(shapes,shape)||metal&&(k||h!==1)||!w.realism.structure&&!metal&&!k&&(shape!=='frame'||tie))return fail('blocked')
 if(w.tip||y.tip)return fail('down')
 if(k&&!yardModules.includes(k))return fail('yardModule')
 if(!k&&(h<.3||h>1.5||Math.abs(h*100-Math.round(h*100))>1e-8))return fail('height')
 const t=q.dest=k?{...a,k}:{x:a.x+step[0],y:a.y+step[1],z:a.z+(dir===4?h:dir===5?-a.h:0),h,k:'',cost,feet:0}
 const at={...t,x:y.x+t.x,y:y.y+t.y,z:y.z+t.z}
 if(k){
  if(a.k)return fail('taken')
  if(!headroom(v,a))return fail('space')
 }else{
  if(dir===5)return fail('reach')
  if(Math.max(Math.abs(t.x),Math.abs(t.y),t.z)>14||y.cells.length>=180)return fail('range')
  if(y.cells.some(c=>t.x===c.x&&t.y===c.y&&Math.min(c.z+(c.k?.75:0),t.z)-Math.max(c.z-c.h,t.z-t.h)>.001))return fail('taken')
  if(step[2]===0&&!headroom(v,a))return fail('space')
 }
 const err=obstacle(w,y,at)
 if(err)return fail(err)
 if(y.cells.some(c=>c!==a&&obstructed(t,c))||w.cells.concat(yardCells(w)).some(c=>c.id!==a.id&&obstructed(at,c)))return fail('space')
 if(rollBlocked(y.cells,t,k))return fail('space')
 const lot=w.batch+1
 if(!k){
  q.fit=member(w,v,t,a,dir,lot,{shape,tie,metal})
  if(q.fit&&!t.links.includes(a.id))return fail('space')
  if(q.fit?.loose)q.warnings.push('loose')
 }
 const next={...v,cells:k?y.cells.map(c=>c===a?t:c):y.cells.concat({...t,id:-1})}
 const rest=judge(w,q,next)
 q.foundation=foundation(t,next,pose(rest))
 const mass=k?spec.mass:memberMass(t)
 // Machines leave the dock in crates that fit the tray. A cast part is one.
 const crates=k?Math.ceil(mass/w.crewRoom-1e-9):1
 q.kg=mass
 q.seconds=setting(q.fit)+(k==='pv'||k==='film'?PLANT.unroll:0)
 q.parts={...(cost?{feed:cost}:{}),...(metal?{[metal]:1}:{}),...(spec?.lunar?{[k]:1}:{}),
  ...(tie==='local'?{tie:1}:tie==='fiber'?{brace:1}:{})}
 q.takes={cores:q.core,spares:q.spares,ties:tie===true?1:0,...(spec?.imported?{cargo:k}:{})}
 q.earth=q.core*freight.core.mass+q.spares+(tie===true?freight.tie.mass:0)+(spec?.imported?spec.mass-spec.print:0)
 q.bays=[bay(y,t,[...yardCells(w).filter(c=>y.cells.some(o=>o.id===c.id)),at],mass,
  Array.from({length:crates},()=>({kg:mass/crates,volume:0,earth:q.earth/crates})),q.seconds)]
 q.bays[0].member=t
 q.bays[0].trips=crates
 if(k)q.bays[0].deck=y.z+t.z
 if(!crates||mass>w.crewRoom&&!k)q.err='heavy'
 else if(q.takes.cargo&&!w.cargo[k])q.err='cargo'
 else if((metal||spec?.lunar)&&!w.metal.stock[metal||k])q.err='metal'
 else if(q.takes.ties&&!w.ties)q.err='tie'
 else if(w.cores<q.core)q.err='cores'
 else if(w.spares<q.spares)q.err='spares'
 return q
}
// Any piece comes home the way it went out. A frame that holds others
// together stays until they are gone.
function stripQuote(w,id){
 const y=yardOf(w,id),c=y?.cells.find(c=>c.id===id)
 if(!c)return {err:'missing',parts:{}}
 const rest=y.cells.filter(b=>b!==c),v=yardView(w,y)
 const mass=c.k?specs[c.k].mass:memberMass(c),crates=c.k?Math.ceil(mass/w.crewRoom-1e-9):1
 const undo=c.k?0:fitting(memberMass(c),rest.filter(b=>joined(v,c,b)).length,c.tie,.002,armTime(w)).units
 const b=bay(y,c,yardCells(w).filter(b=>y.cells.some(o=>o.id===b.id)),0,[{kg:0,volume:0,earth:0}],PLANT.release+undo)
 b.back=mass/crates
 const err=y.tip?'down':!headroom(v,c)?'space':!c.k&&rest.length&&connected(v,rest)<rest.length?'bridge':mass/crates>w.crewRoom?'heavy':''
 return {err,parts:{},kg:0,seconds:b.seconds*crates,warnings:[],bays:Array.from({length:crates},(_,i)=>({...b,crates,loads:[{kg:0,volume:0,earth:0}],last:i===crates-1}))}
}
function connected(v,cells){
 const seen=new Set([cells[0]])
 for(const a of seen)for(const b of cells)if(!seen.has(b)&&joined(v,a,b))seen.add(b)
 return seen.size
}
export function crewQuote(w,p,room){
 const v={...w,crewRoom:room}
 const q=p.kind==='yard'?yardQuote(v,p):p.kind==='yardPart'?partQuote(v,p.id,p.dir,p.h,p.k,p.shape,p.tie,p.metal):stripQuote(v,p.id)
 // Straight above the wheels the arm still has to clear the frame's side.
 const lift=Math.sqrt((ARM.reach-.1)**2-1.3**2)
 for(const b of q.err?[]:q.bays)if(b.top-deckGround(b.x,b.y,w)-ARM.shoulder>lift&&!yardStand(w,b)){q.err='high';break}
 return q
}

// Set the part down for good. A yard exists from its first frame on.
export function placeMember(w,j,b){
 const t=b.member
 let y=w.yards?.find(y=>y.id===j.yard)
 if(!y&&j.plan.kind==='yard'){
  y={...j.frame,cells:[]}
  ;(w.yards??=[]).push(y)
 }
 if(!y||y.tip||j.plan.kind==='yardPart'&&!y.cells.some(c=>c.id===j.plan.id))return false
 if(t.k){
  if(y.cells.some(c=>c.id===t.id&&c.k))return false
  install(w,{...j.kit,id:t.id,k:t.k,packedFeed:0},true)
 }else y.cells.push({...t,reference:w.temp})
 y.fixed=null
 w.rev++
 return true
}
// Nothing stays behind and nothing appears at the dock: the part is off the
// frame when the last crate of it is on the rover.
// If the frame fell while a part was on its way, the crew brings home what
// it already set down. The rest never left the dock.
export function abandon(w,j,b){
 const part=b=>({...j.kit,...b.member,k:b.member.k,cost:specs[b.member.k]?.print??b.member.cost,core:specs[b.member.k]?.core??0})
 for(const c of j.bays.slice(1)){receive(w,part(c));j.stored-=c.kg}
 const n=b.trips||1
 j.taken=part(b)
 j.bays=[b,...Array.from({length:n-1},()=>({...b,member:undefined,kg:0,staged:0,seconds:PLANT.release,left:true,back:b.kg/n,loads:[{kg:0,volume:0,earth:0}]}))]
 return b.kg/n
}
export function liftMember(w,j,b){
 if(b.left)return true
 const y=yardOf(w,j.plan.id),c=y?.cells.find(c=>c.id===j.plan.id)
 if(!c)return false
 if(!b.last)return true
 const spec=specs[c.k]
 j.taken={...(c.k?{}:partInfo(c)),...(b.crates>1?{crates:b.crates}:{}),salvage:c.id,k:c.k,h:c.h,cost:spec?.print??c.cost,core:spec?.core??0}
 if(c.k)unseat(w,j.taken)
 else{
  if(c.dust)j.taken.dust=c.dust
  y.cells=y.cells.filter(b=>b!==c)
  y.broken=y.broken.filter(id=>!id.split('/').includes(String(c.id)))
  if(!y.cells.length)w.yards=w.yards.filter(a=>a!==y)
  w.rev++
 }
 y.fixed=null
 return true
}
// The preview counts its parts from -1 down. Number them as they are paid for.
export function register(w,j,q){
 if(q.yard?.cells){
  const {cells,...site}=q.yard,ids=new Map(cells.map(c=>[c.id,w.uid++]))
  for(const c of cells){
   c.id=ids.get(c.id)
   if(c.links)c.links=c.links.map(i=>ids.get(i))
   if(c.anchor!=null)c.anchor=ids.get(c.anchor)
  }
  // The first frame is let down until its own feet bear.
  const first=yardRest({...yardView(w,site),cells:cells.slice(0,1)})
  j.frame={...site,id:w.uid++,pitch:first.pitch,roll:first.roll,sink:first.sink}
  j.yard=j.frame.id
  if(cells[0].links)w.batch+=cells.length
 }else{
  j.yard=q.yard
  if(!q.k)q.dest.id=w.uid++
  if(q.fit)w.batch++
 }
}

// What the arm on the rover holds, for the drawing: a part on its way out,
// one that is being set or taken off, or one on its way home. Goods in
// several crates ride in the tray like any other cargo.
export function inHand(w){
 const j=w.lineWork,b=j?.bays?.[0]
 if(!j?.town||!yardKinds.includes(j.plan.kind)||!w.rovers.some(r=>r.lineBuilder===j.who))return null
 const y=w.yards?.find(y=>y.id===j.yard)||j.frame
 if(j.phase==='return')return j.taken&&!j.taken.crates?{part:j.taken,step:0}:null
 if(!b||(b.trips||1)>1||!['unload','assemble'].includes(j.phase))return null
 if(b.member)return {part:b.member,yard:y,step:j.phase==='assemble'?j.q:0}
 const at=yardOf(w,j.plan.id)
 const c=at?.cells.find(c=>c.id===j.plan.id)
 return b.crates===1&&c?{part:c,yard:at,step:j.phase==='assemble'?1-j.q:1,off:true}:null
}
