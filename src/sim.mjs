// World coordinates in metres. Z points up. Fixed time step, no rendering dependencies.
export const DT=1/30,G=1.624, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const shoes=(x,gap,pitch)=>Number(Math.abs(x+pitch/2)>gap/2)+Number(Math.abs(x-pitch/2)>gap/2)
export const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
export const dock={x:-2.7,y:-2.38}
export const specs={ // feed, kW (+ draw, - generation), imported cores, installed mass (kg)
 belt:[2,.5,0,46],coil:[3,1,0,86],fab:[3,2,0,110],solar:[3,-7,0,55],battery:[3,0,0,160],
 ai:[5,4,1,110],mine:[5,4,0,140],driver:[12,8,2,260],hotel:[15,6,3,320],reactor:[9,-17,2,240],mill:[5,2,0,90]
}
export const kits=['belt','coil','fab']
export const prices={feed:45,core:70,rover:110}
export const crater=[[-6,-7,2.3,.63],[5,-6,1.72,.45],[6,3.8,1.95,.7],[1,6,2.3,.5],[-10,4,2.5,.54],[13,-3,3.5,1.2]]
export function ground(x,y){
 const r=Math.hypot(x+2,y),k=clamp((Math.max(Math.abs(y)-1.9,x-1.4,-x-8)-.2)*.48)
 let v=.135*Math.sin(.72*x+.4*y)+.09*Math.cos(y*1.7)+.05*Math.sin(2*x-y*2)+.23*Math.sin(x*.32+y*.47)+.018*Math.sin(6*x+2*y)*Math.cos(5*y)
 for(const [a,b,r,h] of crater){const q=((x-a)**2+(y-b)**2)/(r*r);if(q<2)v+=h*(.28*Math.exp(-((q-1)**2)*12)-Math.max(0,1-q)**1.3)}
 return k*(v+clamp((r-9)/11)*(.8+1.4*Math.sin(.44*x+.21*y)*Math.sin(y*.38)+.26*Math.sin(x*2+y)))
}
const rnd=w=>(w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0)/4294967296
const rover=(x,y)=>({x,y,a:0,vx:0,vy:0,load:0,goal:null,grip:0,wheel:0})
export const cell=(w,id)=>w.cells.find(c=>c.id===id)
export const count=(w,k)=>w.cells.filter(c=>c.k===k).length
const patch=(w,x,y,n)=>({x,y,id:w.uid++,n,born:w.t})
export function init(){
 const w={v:9,t:0,seed:7612,uid:1,rovers:[rover(-1.15,-2.85)],rocks:[],fall:null,next:9,
 cells:[{x:0,y:0,z:1.18,h:1,id:0,k:'',cost:0}],jobs:[],turn:0,feed:0,raw:0,refine:0,
 power:60,cap:60,gen:10,draw:1,grid:1,credits:0,cores:1,he:0,sent:0,score:0,order:null,
 made:0,free:false,delivered:0,finish:0,aiAuto:false,progress:0,export:0,last:0,
 roll:0,pitch:0,dr:0,dp:0,stress:0,pulse:0,rev:0,events:[],assembly:false}
 w.rocks=[patch(w,1.7,-3.55,12),patch(w,-4.45,-4.6,12),patch(w,4.3,-4.5,16)]
 return w
}
function event(w,s){w.events.push(s);if(w.events.length>10)w.events.shift()}
const abs=Math.abs,eq=(a,b)=>abs(a-b)<.001,near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const touch=(a,b)=>{const d=abs(a.x-b.x)+abs(a.y-b.y)
 return d===0?(eq(a.z,b.z-b.h)||eq(b.z,a.z-a.h)):d===1&&Math.min(a.z,b.z)-Math.max(a.z-a.h,b.z-b.h)>.01}
const headroom=(w,c)=>!w.cells.some(b=>b!==c&&b.x===c.x&&b.y===c.y&&b.z>c.z&&b.z-b.h<c.z+.74)
// Top rails run over frames. On a vertical chain the outside face serves as a climbing rail.
export function route(w,id){
 let end=cell(w,id);if(!end||end.k)return null
 let paths=new Map([[0,[0]]]),q=[w.cells[0]]
 for(let a of q){
  if(a===end)return paths.get(id)
  for(let b of w.cells){
   if(paths.has(b.id)||b.k||!touch(a,b))continue
   if(a.x!==b.x||a.y!==b.y){
    if(!eq(a.z,b.z))continue // outside clamps can reach a stacked column
   }
   q.push(b);paths.set(b.id,paths.get(a.id).concat(b.id))
  }
 }
 return null
}
export function foundation(c){
 const levels=[]
 for(let i of [-.45,.45])for(let j of [-.45,.45])levels.push(c.z-c.h-ground(c.x+i,c.y+j))
 return {low:Math.min(...levels),high:Math.max(...levels),feet:levels.filter(z=>z>=-.025&&z<.32).length}
}
export function quote(w,id,dir,h=1,k=''){
 const a=cell(w,id),b=specs[k],cost=k?b[0]:h===.5?1:h===1?2:3,core=b?.[2]||0
 const m={id,dir,h,k,cost,core,err:''},fail=err=>({...m,err})
 if(!a)return fail('missing')
 const [x,y,z]=dirs[dir]
 const t=m.dest=k?{...a,k}:{x:a.x+x,y:a.y+y,z:a.z+(z>0?h:z<0?-a.h:0),h,k:'',cost}
 if(k){
  if(!a.id||a.k)return fail('taken')
  if(!w.free&&!kits.includes(k))return fail('lock')
  if(!headroom(w,a))return fail('space')
 }else{
  if(t.x<0&&t.x>=-9&&abs(t.y)<=2&&t.z-t.h<3.65||!t.x&&!t.y&&t.z-t.h<3.1)return fail('ship')
  if(Math.max(abs(t.x),abs(t.y),t.z)>14)return fail('range')
  if(w.cells.some(c=>t.x===c.x&&t.y===c.y&&Math.min(c.z+(c.k?.75:0),t.z)-Math.max(c.z-c.h,t.z-t.h)>.001))return fail('taken')
  if(foundation(t).low<-.025||t.z-t.h<ground(t.x,t.y)-.025)return fail('soil')
  if(w.cells.length>=180)return fail('range')
 }
 m.path=route(w,id)
 if(!m.path)return fail('blocked')
 if(!k&&z===0&&!headroom(w,a))return fail('space')
 if(w.cores<core)return fail('cores')
 if(w.feed<cost)return fail('stock')
 return m
}
export function future(w){
 let f={...w,cells:w.cells.map(x=>({...x}))}
 for(let j of w.jobs)if(!j.fixed)install(f,j)
 return f
}
function install(w,j){
 if(j.k)cell(w,j.id).k=j.k
 else w.cells.push({...j.dest})
}
export function request(w,id,dir=0,h=1,k='',who=-1){
 const m=quote(future(w),id,dir,h,k)
 if(m.err)return m.err
 if(w.jobs.length>=2)return 'busy'
 if(who<0)who=w.jobs.length?1-w.jobs[0].who:w.turn
 if(w.jobs.some(j=>j.who===who))return 'busy'
 if(!k)m.dest.id=w.uid++
 w.feed-=m.cost;w.cores-=m.core;w.turn=1-who
 w.jobs.push({...m,who,p:0,duration:1.25+.24*m.cost,road:.36*m.path.length+.35,time:0,fixed:false})
 return ''
}
export function remove(w,id){
 if(w.jobs.length)return 'busy'
 const c=cell(w,id)
 if(!c||!id)return 'ship'
 if(c.k){w.feed+=specs[c.k][0];w.cores+=specs[c.k][2];c.k=''}
 else{
  let list=w.cells.filter(q=>q!==c),seen=new Set([list[0]])
  for(let a of seen)for(let b of list)if(touch(a,b))seen.add(b)
  if(seen.size!==list.length)return 'bridge'
  w.feed+=c.cost;w.cells=list
 }
 w.rev++;event(w,'reclaim');return ''
}
// Static projected moment about each edge of the base, plus a damped angular response.
export function balance(w){
 let mx=0,my=0,load=0
 const anchors=[{x:-1,y:1.6},{x:-1,y:-1.6},{x:-7,y:1.6},{x:-7,y:-1.6}]
 for(let c of w.cells){
  let m=24+22*c.h+(specs[c.k]?.[3]||0)
  const feet=foundation(c).feet
  if(feet>=2)anchors.push(c)
  m*=1-feet*.225
  mx+=m*(c.x+4);my+=m*c.y;load+=m
 }
 const j=w.jobs[0],t=j?.dest
 if(j&&j.p>=1&&!j.fixed){mx+=55*(t.x+4);my+=55*t.y;load+=55}
 let x=mx/(load+1120),y=my/(load+1120)
 let reach=3
 // Radial support in the direction of the projected centre of mass.
 const L=Math.hypot(x,y)||.001
 reach=Math.max(...anchors.map(a=>((a.x+4)*x+a.y*y)/L),1.4)
 const stress=L/reach
 return {stress,pitch:-.135*clamp(stress-.51,0,1)*x/L,roll:.135*clamp(stress-.51,0,1)*y/L}
}
export function order(w,type){
 if(w.order)return 'busy'
 if(!w.free)return 'lock'
 if(w.credits<prices[type])return 'fund'
 w.credits-=prices[type];w.order={type,left:12};return ''
}
export function target(w,i,type='rock',id=null){
 const r=w.rovers[i]
 if(type==='dock'){r.goal={...dock,id:-1};return true}
 const a=w.rocks.filter(o=>(id==null||o.id===id)&&!w.rovers.some(b=>b!==r&&b.goal?.id===o.id)).sort((a,b)=>near(r,a)-near(r,b))[0]
 if(a&&!r.load){r.goal={x:a.x,y:a.y,id:a.id};return true}
 return false
}
export function deposit(w,i){
 const r=w.rovers[i]
 if(!r.load||near(r,dock)>1.12)return false
 w.raw+=r.load;w.delivered+=r.load;r.load=0;r.goal=null;r.grip=1;event(w,'unload');return true
}
function drive(w,r,i,keys){
 let [x,y]=i?[0,0]:keys
 const auto=i>0||w.aiAuto
 if(!auto&&Math.hypot(x,y))r.goal=null
 if(auto&&!r.goal)target(w,i,r.load?'dock':'rock')
 const d=r.goal
 if(d){
  x=d.x-r.x;y=d.y-r.y;let len=near(r,d)
  if(len<(d.id===-1?.75:.67)){
   x=y=0;r.goal=null
   if(d.id===-1)deposit(w,i)
   else{
    const a=w.rocks.find(a=>a.id===d.id)
    if(a&&!r.load){r.load=a.n;r.grip=1;w.rocks.splice(w.rocks.indexOf(a),1);if(!i)event(w,'pickup')}
   }
  }else{let scale=clamp((len-.38)*.92,.32,1)/len;x*=scale;y*=scale}
 }
 const slopeX=(ground(r.x+.16,r.y)-ground(r.x-.16,r.y))/.32,slopeY=(ground(r.x,r.y+.16)-ground(r.x,r.y-.16))/.32
 let speed=(r.load?2:2.5)/(1+.55*Math.max(0,x*slopeX+y*slopeY))
 let dx=x*speed-r.vx,dy=y*speed-r.vy,scale=Math.min(1,DT*1.35*G/Math.max(.0001,Math.hypot(dx,dy)))
 r.vx+=dx*scale;r.vy+=dy*scale
 let v=Math.hypot(r.vx,r.vy)
 if(v>.065)r.a+=clamp(Math.atan2(Math.sin(Math.atan2(r.vy,r.vx)-r.a),Math.cos(Math.atan2(r.vy,r.vx)-r.a)),-.115,.115)
 r.x=clamp(r.x+r.vx*DT,-10,11);r.y=clamp(r.y+r.vy*DT,-11,-2.04)
 r.grip=Math.max(0,r.grip-DT);r.wheel+=v*DT/.17
 if(!r.goal&&!r.load&&v>.15&&!auto){let a=w.rocks.find(o=>near(r,o)<.68);if(a)target(w,i,'rock',a.id)}
}
export function nextKit(w){return kits.find(k=>!count(w,k))}
export function step(w,keys=[0,0]){
 w.t+=DT;w.pulse=Math.max(0,w.pulse-DT)
 if(w.t>=w.next&&!w.fall&&w.rocks.length<12){
  w.fall=patch(w,-7+rnd(w)*14,-3.6-rnd(w)*5.4,10+Math.floor(rnd(w)*3)*2)
 }
 if(w.fall&&w.t-w.fall.born>=1.5){
  w.rocks.push({...w.fall,born:w.t});w.fall=null;w.next=w.t+Math.max(3.5,11-w.sent*.75-w.made*.8)
  if(w.rocks.length<4)event(w,'impact')
 }
 let n={}
 for(let c of w.cells)if(c.k)n[c.k]=(n[c.k]||0)+1
 w.gen=10+(n.solar||0)*7*(.72+.28*Math.sin(w.t*.062))+(n.reactor||0)*17
 w.cap=60+(n.battery||0)*100
 if(!n.ai)w.aiAuto=false
 w.draw=1+(w.jobs.length?3:0)+(w.raw?2:0)
 for(let k in n)w.draw+=n[k]*Math.max(0,specs[k][1])
 w.grid=clamp((w.power/DT+w.gen)/w.draw)
 w.power=clamp(w.power+(w.gen-w.draw*w.grid)*DT,0,w.cap)
 const dt=DT*w.grid
 for(let [i,r] of w.rovers.entries())drive(w,r,i,keys)
 if(w.raw>=2){w.refine+=dt*(1+(n.mill||0)*.6);if(w.refine>=.32){w.raw-=2;w.refine-=.32;w.feed+=1;if(!w.raw)event(w,'refined')}}
 
 const j=w.jobs[0]
 if(j){
  // Only one builder owns the common rail. The other can stage a print in its dock.
  for(let b of w.jobs){if(b.p>=1)continue;b.p=clamp(b.p+dt/b.duration);break}
  if(j.p>=1){
   // Nominal two-shoe rail. During a crossing at least one shoe must be live.
   const from=(j.time-.65)*j.path.length/j.road
   const phase=(from+.5)-Math.floor(from+.5)
   j.contacts=shoes(phase-.5,.074,.25)
   if(j.contacts)j.time+=dt/(1+w.stress*.38)
   if(!j.fixed&&j.time>=1.58+j.road){
    install(w,j);j.fixed=true;w.rev++;w.pulse=.48;w.dp-=.021
    event(w,j.k?'installed':'joined')
   }
   if(j.time>=1.98+j.road*2)w.jobs.shift()
  }
 }
 const b=balance(w);w.stress=b.stress
 w.dp+=(18*(b.pitch-w.pitch)-2.95*w.dp)*DT;w.pitch+=w.dp*DT
 w.dr+=(18*(b.roll-w.roll)-2.95*w.dr)*DT;w.roll+=w.dr*DT
 if(w.order&&(w.order.left-=DT)<=0){
  if(w.order.type==='feed')w.feed+=12
  if(w.order.type==='core')w.cores+=2
  if(w.order.type==='rover')w.rovers.push(rover(-2,-3))
  w.order=null;event(w,'arrival')
 }
 if(n.belt&&n.coil&&n.fab&&(!w.free||w.assembly)&&w.rovers.length<9){
  if(w.feed>=2||w.progress>0){
   if(!w.progress)w.feed-=2
   w.progress+=dt*Math.min(n.belt,n.coil,n.fab)/6
   if(w.progress>=1){
    w.progress=0;w.made++;w.rovers.push(rover(-2.2,-3.1));w.credits+=w.free?10:125
    if(!w.free)w.finish=w.t
    w.free=true;w.assembly=false;w.score+=50;event(w,'newbot')
   }
  }
 }
 if(w.free){
  w.credits+=dt*((n.ai||0)*(w.aiAuto?.42:1.15)+(n.hotel||0)*3.5+.24)
  w.he+=(n.mine||0)*dt*.14
  if(n.driver&&w.he>=1){
   w.export+=dt*n.driver
   if(w.export>=4){w.export=0;w.he-=1;w.sent++;w.credits+=90;w.score+=250;event(w,'launch');w.last=w.t}
  }
 }
}
