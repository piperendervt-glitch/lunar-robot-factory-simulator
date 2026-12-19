// Game layer over the world in physics.mjs. World coordinates in metres: X east, Y north, Z up.
// Fixed 30 Hz step, no rendering dependencies. Masses are kg, power kW, stored energy kWh.
import * as P from './physics.mjs'
export const DT=1/30,G=P.MOON.g,WARP=P.WARP,clamp=P.clamp
export const shoes=(x,gap,pitch)=>Number(Math.abs(x+pitch/2)>gap/2)+Number(Math.abs(x-pitch/2)>gap/2)
export const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
export const dock={x:-2.7,y:-2.38}
// Rover bay on the ground beside the lander. New rovers leave it on their own wheels.
export const BAY={x:-1,y:-2.05}
// print: sintered mass in kg. kw: electric draw (+) or firm output (-). core: imported precision cores.
// mass: installed mass in kg. area: m² of tracking cells. kwh: storage.
export const specs={
 belt:{print:30,kw:.5,core:0,mass:46},coil:{print:45,kw:1,core:0,mass:86},fab:{print:60,kw:2,core:0,mass:110},
 solar:{print:40,kw:0,core:0,mass:55,area:6},battery:{print:30,kw:0,core:1,mass:160,kwh:32},
 ai:{print:50,kw:4,core:1,mass:110},mine:{print:60,kw:4,core:0,mass:140},driver:{print:140,kw:8,core:2,mass:260},
 hotel:{print:180,kw:6,core:3,mass:320},reactor:{print:60,kw:-10,core:4,mass:1500},mill:{print:50,kw:1,core:0,mass:90}
}
export const kits=['belt','coil','fab']
export const prices={feed:45,core:70,rover:110}
export const frameMass=h=>14+16*h
// Hardware and plant figures the rules need. Sources and limits are in MODEL.md.
export const ROVER={mass:180,cap:200,wheels:6,D:.32,b:.144,vmax:1.5,pmax:500,yaw:1.8,scoop:{w:.6,d:.15,v:.15}}
export const PLANT={lander:4200,firm:10,store:20,base:1,print:8,sieve:1.5,yield:.5,site:570,
 kit:60,batch:2,canister:5,launchEff:.5,fusionEff:.5,tariff:.55,compute:1.7,flight:259200,
 joint:3600,carriage:60,adhesion:.3,motor:60,rail:.6,climb:.15,spin:1,grip:4,place:4,release:5.5,hoist:3,design:420}
export const crater=[[-6,-7,2.3,.63],[5,-6,1.72,.45],[6,3.8,1.95,.7],[1,6,2.3,.5],[-10,4,2.5,.54],[13,-3,3.5,1.2]]
// Mare surface: gentle metre-scale relief (about 5° RMS between craters), fresh bowl craters with
// raised rims, a low ejecta mound east of the nose, and hills beyond the work zone.
export function ground(x,y){
 const r=Math.hypot(x+2,y),k=clamp((Math.max(Math.abs(y)-1.9,x-1.4,-x-8)-.2)*.48)
 let v=.06*Math.sin(.72*x+.4*y)+.035*Math.cos(y*1.7)+.02*Math.sin(2*x-y*2)+.16*Math.sin(x*.32+y*.47)+.006*Math.sin(6*x+2*y)*Math.cos(5*y)
 v+=.36*Math.exp(-((x-3.4)**2+(y-.1)**2)/3.2)
 for(const [a,b,r,h] of crater){const q=((x-a)**2+(y-b)**2)/(r*r);if(q<2)v+=h*(.28*Math.exp(-((q-1)**2)*12)-Math.max(0,1-q)**1.3)}
 return k*(v+clamp((r-12)/12)*(.8+1.4*Math.sin(.44*x+.21*y)*Math.sin(y*.38)+.08*Math.sin(x*2+y)))
}
const bayFree=w=>w.rovers.every(r=>Math.hypot(r.x-BAY.x,r.y-BAY.y)>1.5)
const rover=(x,y,hold=0)=>({x,y,hold,a:hold?-Math.PI/2:0,v:0,w:0,load:0,goal:null,path:null,dig:0,grip:0,wheel:0,sink:0,slip:0,pull:0,watts:60})
export const cell=(w,id)=>w.cells.find(c=>c.id===id)
export const count=(w,k)=>w.cells.filter(c=>c.k===k).length
const site=(w,x,y)=>({x,y,id:w.uid++,m:PLANT.site})
export function init(){
 const w={v:10,t:0,uid:1,rovers:[{...rover(-1,-3.6),a:-Math.PI/2}],sites:[],
 cells:[{x:0,y:0,z:1.18,h:1,id:0,k:'',cost:0,feet:0}],jobs:[],turn:0,feed:0,raw:0,fresh:0,
 store:PLANT.store,cap:PLANT.store,gen:PLANT.firm,draw:1,grid:1,cool:1,temp:0,sun:null,
 credits:0,cores:1,he:0,sent:0,energy:0,score:0,order:null,
 made:0,free:false,delivered:0,finish:0,aiAuto:false,progress:0,export:0,last:0,
 roll:0,pitch:0,dr:0,dp:0,stress:0,pulse:0,rev:0,events:[],assembly:false}
 w.sites=[site(w,1.7,-3.55),site(w,-4.45,-4.6),site(w,4.3,-4.5)]
 w.sun=P.sky(0);w.temp=P.equilibrium((1-P.SOIL.albedo)*P.insolation(w.sun)+P.SOIL.deep)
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
const feet=c=>c.id?c.feet??(c.feet=foundation(c).feet):0
const pads=[[-1.4,1.69],[-1.4,-1.69],[-6.88,1.69],[-6.88,-1.69]]
// Structure. Frames with two or more feet, and the lander deck, carry load to the ground.
// Every other frame hangs from the shortest chain of joints back to a support, and each joint
// on that chain takes the weight times the horizontal arm. extra maps a cell id to added kg.
export function loads(w,extra){
 const mass=c=>frameMass(c.h)+(specs[c.k]?.mass||0)+(extra?.get(c.id)||0)
 const up=new Map(),q=[]
 for(const c of w.cells)if(!c.id||feet(c)>=2){up.set(c,null);q.push(c)}
 for(const a of q)for(const b of w.cells)if(!up.has(b)&&touch(a,b)){up.set(b,a);q.push(b)}
 let peak=0,sum=0,mx=0,my=0
 const moment=new Map()
 for(const c of w.cells){
  const m=mass(c);sum+=m;mx+=m*c.x;my+=m*c.y
  for(let b=c,a=up.get(b);a;b=a,a=up.get(b)){
   // Joint between b and its parent a, on their shared face.
   const jx=(a.x+b.x)/2,jy=(a.y+b.y)/2,M=(moment.get(b)||0)+m*G*Math.hypot(c.x-jx,c.y-jy)
   moment.set(b,M);peak=Math.max(peak,M)
  }
 }
 return {stress:peak/PLANT.joint,mass:sum,mx,my}
}
// Whole-base statics on the regolith: four landing pads and every grounded foot act as soil springs.
export function balance(w){
 const j=w.jobs[0],extra=j&&j.p>=1&&!j.fixed?new Map([[j.id,PLANT.carriage+j.cost]]):null
 const L=loads(w,extra),k=P.footing(.29),kf=P.footing(.085)
 const springs=pads.map(([x,y])=>({x,y,k}))
 for(const c of w.cells){const n=feet(c);if(n)springs.push({x:c.x,y:c.y,k:kf*n})}
 const total=L.mass+PLANT.lander,s=P.settle(springs,total*G,(L.mx-4.14*PLANT.lander)/total,L.my/total)
 return {stress:L.stress,pitch:s.a,roll:-s.b,sink:s.z,ok:s.ok}
}
export function quote(w,id,dir,h=1,k=''){
 const a=cell(w,id),b=specs[k],cost=k?b.print:frameMass(h),core=b?.core||0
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
 // The finished structure, with the carriage parked on the anchor, must stay inside the joint rating.
 const next={cells:k?w.cells.map(c=>c===a?t:c):w.cells.concat({...t,id:-1})}
 m.load=loads(next,new Map([[id,PLANT.carriage]])).stress
 if(m.load>1)return fail('load')
 if(!balance({cells:next.cells,jobs:[]}).ok)return fail('tip')
 if(w.cores<core)return fail('cores')
 if(w.feed<cost-1e-6)return fail('stock')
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
// Rail polyline of a job. The carriage leaves its cradle along the deck rails, crosses on the
// traverser at the nose, then follows the frame-top rails. It parks one frame short when the work
// goes on top of the anchor, so it never stands where the new part lands.
export const HOME=.79
export function track(w,j){
 const y=(j.who?1:-1)*HOME,pts=[[-1.23,y,1.19],[0,y,1.19]]
 let ids=j.path
 if(j.k||dirs[j.dir][2]>0)ids=ids.slice(0,-1)
 for(const id of ids){const c=cell(w,id);if(c)pts.push([c.x,c.y,c.z+.017])}
 return pts
}
const vertical=(a,b)=>abs(b[2]-a[2])>.02&&abs(b[0]-a[0])+abs(b[1]-a[1])<.01
export function request(w,id,dir=0,h=1,k='',who=-1){
 const m=quote(future(w),id,dir,h,k)
 if(m.err)return m.err
 if(w.jobs.length>=2)return 'busy'
 if(who<0)who=w.jobs.length?1-w.jobs[0].who:w.turn
 if(w.jobs.some(j=>j.who===who))return 'busy'
 if(!k)m.dest.id=w.uid++
 w.feed-=m.cost;w.cores-=m.core;w.turn=1-who
 w.jobs.push({...m,who,p:0,phase:'print',q:0,s:0,v:0,a:0,len:0,fixed:false})
 return ''
}
export function remove(w,id){
 if(w.jobs.length)return 'busy'
 const c=cell(w,id)
 if(!c||!id)return 'ship'
 if(c.k){w.feed+=specs[c.k].print;w.cores+=specs[c.k].core;c.k=''}
 else{
  let list=w.cells.filter(q=>q!==c),seen=new Set([list[0]])
  for(let a of seen)for(let b of list)if(touch(a,b))seen.add(b)
  if(seen.size!==list.length)return 'bridge'
  w.feed+=c.cost;w.cells=list
 }
 w.rev++;event(w,'reclaim');return ''
}
export function order(w,type){
 if(w.order)return 'busy'
 if(!w.free)return 'lock'
 if(w.credits<prices[type])return 'fund'
 // Three days from trans-lunar injection to touchdown.
 w.credits-=prices[type];w.order={type,left:PLANT.flight/WARP};return ''
}
// Route planning on a 0.5 m grid of the southern work zone. Edges steeper than the traction
// limit are closed, so the path follows what the wheels can actually climb.
const GX=-10,GY=-11,GS=.5,NX=43,NY=19,LIMIT=.2
let heights
const lane=(u,v)=>u===18&&v>=15,wall=(u,v)=>u>=16&&u<=19&&v>=16&&u!==18
function plan(a,b){
 if(!heights){heights=new Float64Array(NX*NY);for(let i=0;i<NX*NY;i++)heights[i]=ground(GX+(i%NX)*GS,GY+Math.floor(i/NX)*GS)}
 const node=p=>clamp(Math.round((p.x-GX)/GS),0,NX-1)+NX*clamp(Math.round((p.y-GY)/GS),0,NY-1)
 const start=node(a),end=node(b),cost=new Float64Array(NX*NY).fill(Infinity),from=new Int32Array(NX*NY).fill(-1),open=new Set([start])
 const est=i=>Math.hypot(i%NX-end%NX,Math.floor(i/NX)-Math.floor(end/NX))*GS
 cost[start]=0
 while(open.size){
  let i=-1,best=Infinity
  for(const k of open){const f=cost[k]+est(k);if(f<best){best=f;i=k}}
  if(i===end)break
  open.delete(i)
  const x=i%NX,y=Math.floor(i/NX)
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const u=x+dx,v=y+dy;if(!dx&&!dy||u<0||v<0||u>=NX||v>=NY)continue
   // The rover bay is a building. Its door lane is one cell wide and is driven straight.
   if(wall(u,v)||dx&&(lane(u,v)||lane(x,y)))continue
   const k=u+NX*v,len=Math.hypot(dx,dy)*GS,grade=abs(heights[k]-heights[i])/len
   if(grade>LIMIT)continue
   const c=cost[i]+len*(1+4*grade)
   if(c<cost[k]-1e-9){cost[k]=c;from[k]=i;open.add(k)}
  }
 }
 if(from[end]<0)return null
 const path=[]
 for(let i=end;i!==start&&i>=0;i=from[i])path.unshift({x:GX+(i%NX)*GS,y:GY+Math.floor(i/NX)*GS})
 // Drop collinear waypoints.
 return path.filter((p,i)=>!i||i===path.length-1||abs((p.x-path[i-1].x)*(path[i+1].y-p.y)-(p.y-path[i-1].y)*(path[i+1].x-p.x))>1e-6)
}
function go(r,goal){r.goal=goal;r.dig=0;r.path=plan(r,goal)}
// Regolith is everywhere, so a new dig site is surveyed when the marked ones are claimed or empty:
// the closest gentle spot on a 2 m triangular grid, clear of the dock and of other sites.
export function survey(w,from=dock){
 let best=null,d=Infinity
 for(let j=0;j<5;j++)for(let i=0;i<10;i++){
  const p={x:-9+i*2+(j%2),y:-3.4-j*1.73}
  const slope=Math.hypot(ground(p.x+.3,p.y)-ground(p.x-.3,p.y),ground(p.x,p.y+.3)-ground(p.x,p.y-.3))/.6
  if(slope>.12||near(p,dock)<2.2||w.sites.some(s=>near(s,p)<1.7))continue
  const l=near(p,from);if(l<d){d=l;best=p}
 }
 if(!best)return null
 const s=site(w,best.x,best.y);w.sites.push(s);return s
}
export function target(w,i,type='rock',id=null,point=null){
 const r=w.rovers[i]
 if(type==='dock'){go(r,{...dock,id:-1});return true}
 if(type==='point'){go(r,{x:point.x,y:point.y,id:-2});return true}
 if(r.load>=ROVER.cap-.5)return false
 const free=o=>o.m>0&&!w.rovers.some(b=>b!==r&&(b.goal?.id===o.id||b.dig===o.id))
 let a=w.sites.filter(o=>(id==null||o.id===id)&&free(o)).sort((a,b)=>near(r,a)-near(r,b))[0]
 if(!a&&id==null)a=survey(w,r)
 if(!a)return false
 go(r,{x:a.x,y:a.y,id:a.id});return true
}
export function deposit(w,i){
 const r=w.rovers[i]
 if(!r.load||near(r,dock)>1.12)return false
 w.raw+=r.load;w.delivered+=r.load;if(count(w,'mine'))w.fresh+=r.load
 r.load=0;r.goal=r.path=null;r.grip=1;event(w,'unload');return true
}
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
function drive(w,r,i,keys){
 if(r.hold>0){r.hold=Math.max(0,r.hold-DT);return} // still on the hoist
 let [kx,ky]=i?[0,0]:keys
 const auto=i>0||w.aiAuto,manual=!auto&&Math.hypot(kx,ky)>0
 if(manual){r.goal=r.path=null;r.dig=0}
 if(auto&&!r.goal&&!r.dig)target(w,i,r.load?'dock':'rock')
 let tx=kx,ty=ky,throttle=manual?Math.min(1,Math.hypot(kx,ky)):0
 const d=r.goal
 if(d&&!r.dig){
  const len=near(r,d)
  if(len<(d.id===-1?.75:.67)){
   // Brake, then act once the rover has stopped.
   if(abs(r.v)<.12){
    r.goal=r.path=null
    if(d.id===-1)deposit(w,i)
    else if(d.id>0&&w.sites.some(s=>s.id===d.id&&s.m>0)&&r.load<ROVER.cap-.5)r.dig=d.id
   }
  }else{
   while(r.path?.length&&near(r,r.path[0])<.55)r.path.shift()
   const p=r.path?.length?r.path[0]:d
   tx=p.x-r.x;ty=p.y-r.y;throttle=clamp((len-.35)*.9,.22,1)
  }
 }
 if(r.dig){
  // Scoop passes. The blade needs less push than the wheels can hold, or the cut slows down.
  const s=w.sites.find(s=>s.id===r.dig),c=ROVER.scoop
  if(!s||s.m<=0||r.load>=ROVER.cap-1e-6){
   if(s&&s.m<=0)w.sites.splice(w.sites.indexOf(s),1)
   r.dig=0;r.grip=1;if(!i)event(w,'pickup')
  }else{
   const hold=ROVER.wheels*P.wheel((ROVER.mass+r.load)*G/ROVER.wheels,1,ROVER.D,ROVER.b).Hmax
   const dm=Math.min(c.w*c.d*c.v*P.SOIL.rho*Math.min(1,hold/P.blade(c.d,c.w))*DT,s.m,ROVER.cap-r.load)
   r.load+=dm;s.m-=dm;r.grip=r.grip>DT?r.grip-DT:1
  }
 }else r.grip=Math.max(0,r.grip-DT)
 if(throttle){
  const err=turn(r.a,Math.atan2(ty,tx))
  r.a+=clamp(err,-ROVER.yaw*DT,ROVER.yaw*DT);throttle*=Math.max(0,Math.cos(err))**2
 }
 // Longitudinal dynamics: wheel thrust from slip, compaction resistance and the weight component on the grade.
 const m=ROVER.mass+r.load,hx=Math.cos(r.a),hy=Math.sin(r.a),n=ROVER.wheels
 const th=Math.atan((ground(r.x+hx*.3,r.y+hy*.3)-ground(r.x-hx*.3,r.y-hy*.3))/.6)
 const rim=Math.min(throttle*ROVER.vmax,.8*ROVER.pmax/Math.max(60,abs(r.pull)))
 r.w+=clamp(rim-r.w,-3*DT,2*DT)
 r.slip=clamp((r.w-r.v)/Math.max(abs(r.w),abs(r.v),.15),-1,1)
 const c=P.wheel(m*G*Math.cos(th)/n,r.slip,ROVER.D,ROVER.b)
 let F=n*c.H-m*G*Math.sin(th)
 const R=n*c.Rc
 if(abs(r.v)<.02&&abs(F)<=R&&r.w<.02)r.v=0
 else{
  const before=r.v
  r.v+=(F-Math.sign(r.v||F)*R)/m*DT
  if(before*r.v<0&&r.w<.02)r.v=0
 }
 let x=r.x+hx*r.v*DT,y=r.y+hy*r.v*DT
 // The bay walls stop a rover that is not on the door lane.
 if(y>-3.45&&abs(x-BAY.x)<1.2&&abs(x-BAY.x)>.12){if(r.y<=-3.45)y=-3.45;else x=BAY.x+1.2*Math.sign(x-BAY.x)}
 r.x=clamp(x,-10,11);r.y=clamp(y,-11,-2.04)
 if(r.x!==x||r.y!==y)r.v*=.5
 r.pull=n*c.H;r.sink=c.z;r.watts=60+Math.max(0,r.pull*r.w)/.8
 r.wheel+=r.w*DT/(ROVER.D/2)
 if(!r.goal&&!r.dig&&!auto&&abs(r.v)>.15&&r.load<ROVER.cap-.5){let a=w.sites.find(o=>o.m>0&&near(r,o)<.68);if(a)target(w,i,'rock',a.id)}
}
export function nextKit(w){return kits.find(k=>!count(w,k))}
function build(w,dt){
 // One sintering head. The first unfinished job prints, the other waits in its cradle.
 const j=w.jobs[0]
 for(let b of w.jobs){if(b.p>=1)continue;b.p=clamp(b.p+PLANT.print*1000*dt*WARP/(b.cost*P.E_SINTER));break}
 if(!j||j.p<1)return
 if(j.phase==='print'){j.phase='grip';j.q=0}
 const pts=track(w,j),at=[0]
 for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]))
 j.len=at.at(-1)
 if(j.phase==='grip'){if((j.q+=dt)>=PLANT.grip){j.phase='out';j.q=0}}
 else if(j.phase==='lock'){
  j.q+=dt
  if(!j.fixed&&j.q>=PLANT.place){install(w,j);j.fixed=true;w.rev++;w.pulse=.48;event(w,j.k?'installed':'joined')}
  if(j.q>=PLANT.release){j.phase='back';j.q=0}
 }else{
  // Two-shoe pickup: at least one shoe must be on a live rail to drive the motors.
  const u=j.s-at[2];j.contacts=u<0?2:shoes(u-Math.floor(u)-.5,.074,.25)
  const out=j.phase==='out'
  let k=1;while(k<pts.length-1&&at[k]<=j.s+(out?1e-6:-1e-6))k++
  const unit=i=>{const l=at[i]-at[i-1]||1;return [0,1,2].map(n=>(pts[i][n]-pts[i-1][n])/l)}
  const d=unit(k),up=vertical(pts[k-1],pts[k])
  // Flanged wheels cannot steer. At a corner the carriage stops and turns on the spot to the next rail pair.
  if(!up){
   const want=Math.atan2(d[1],d[0]);let e=turn(j.a,want)
   if(Math.abs(e)>Math.PI/2)e=turn(j.a,want+Math.PI)
   if(Math.abs(e)>1e-4){if(j.contacts)j.a+=clamp(e,-PLANT.spin*dt,PLANT.spin*dt);return}
  }
  // Run to the next corner or the next change between rail and climbing face.
  let goal=out?j.len:0
  for(let i=out?k+1:k-1;out?i<pts.length:i>0;i+=out?1:-1){const n=unit(i);if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<.999){goal=at[out?i-1:i];break}}
  const mass=PLANT.carriage+(j.fixed?0:j.cost),a=j.contacts?Math.min(PLANT.adhesion*G,PLANT.motor/mass):1e-3
  ;[j.s,j.v]=P.cruise(j.s,j.v,goal,j.contacts?up?PLANT.climb:PLANT.rail:0,a,dt)
  if(out&&j.s>=j.len-1e-9&&!j.v){j.phase='lock';j.q=0}
  if(!out&&j.s<=1e-9&&!j.v)w.jobs.shift()
 }
}
export function step(w,keys=[0,0]){
 w.t+=DT;w.pulse=Math.max(0,w.pulse-DT)
 // Sky and ground temperature on the mission clock.
 const dts=DT*WARP,hours=dts/3600,was=w.sun.vis>0
 const sun=w.sun=P.sky(w.t*WARP);w.temp=P.heat(w.temp,sun,dts)
 if(was!==sun.vis>0)event(w,was?'dusk':'dawn')
 let n={}
 for(let c of w.cells)if(c.k)n[c.k]=(n[c.k]||0)+1
 // Supply: lander fission unit, added reactors, tracking arrays. Radiators lose capacity over hot ground.
 const cool=w.cool=clamp(P.radiator(w.temp,sun)/PLANT.design)
 w.gen=PLANT.firm+(n.reactor||0)*-specs.reactor.kw+(n.solar||0)*specs.solar.area*P.panel(sun)
 w.cap=PLANT.store+(n.battery||0)*specs.battery.kwh
 if(!n.ai)w.aiAuto=false
 // Demand from what is actually running.
 const sets=Math.min(n.belt||0,n.coil||0,n.fab||0)
 const line=sets&&(!w.free||w.assembly)&&w.rovers.length<9&&(w.progress>0||w.feed>=PLANT.kit-1e-6)
 const sieve=w.raw>0?PLANT.sieve+(n.mill||0)*specs.mill.kw:0
 const degas=w.fresh>0?(n.mine||0)*specs.mine.kw:0
 const charge=w.free&&n.driver&&w.he>=PLANT.batch?n.driver*specs.driver.kw:0
 const lineKw=line?sets*(specs.belt.kw+specs.coil.kw+specs.fab.kw):0
 const live=(n.ai||0)*specs.ai.kw+(n.hotel||0)*specs.hotel.kw
 w.draw=PLANT.base+w.cells.length*P.heater(w.temp)/1000+(w.jobs.some(j=>j.p<1)?PLANT.print:0)+(w.jobs[0]?.p>=1?.3:0)
  +sieve+degas+charge+(lineKw+live)*cool+w.rovers.reduce((s,r)=>s+r.watts,0)/1000
 w.grid=clamp((w.store/hours+w.gen)/w.draw)
 w.store=clamp(w.store+(w.gen-w.draw*w.grid)*hours,0,w.cap)
 const dt=DT*w.grid,joule=1000*dts*w.grid // J delivered per kW this tick
 for(let [i,r] of w.rovers.entries())drive(w,r,i,keys)
 if(w.raw>0){
  const dm=Math.min(w.raw,sieve*joule/P.E_SIEVE)
  w.raw-=dm;w.feed+=dm*PLANT.yield;w.fresh=Math.min(w.fresh,w.raw)
  if(w.raw<=1e-9){w.raw=0;event(w,'refined')}
 }
 build(w,dt)
 const b=balance(w);w.stress=b.stress
 w.dp+=(18*(b.pitch-w.pitch)-8.5*w.dp)*DT;w.pitch+=w.dp*DT
 w.dr+=(18*(b.roll-w.roll)-8.5*w.dr)*DT;w.roll+=w.dr*DT
 if(w.order&&(w.order.left=Math.max(0,w.order.left-DT))<=0&&(w.order.type!=='rover'||bayFree(w))){
  if(w.order.type==='feed')w.feed+=100
  if(w.order.type==='core')w.cores+=2
  if(w.order.type==='rover')w.rovers.push(rover(BAY.x,BAY.y,PLANT.hoist))
  w.order=null;event(w,'arrival')
 }
 if(line){
  if(!w.progress){w.feed-=PLANT.kit;w.progress=1e-9}
  w.progress=Math.min(1,w.progress+lineKw*cool*joule/(PLANT.kit*P.E_ASSEMBLE))
  if(w.progress>=1&&bayFree(w)){
   w.progress=0;w.made++;w.rovers.push(rover(BAY.x,BAY.y,PLANT.hoist));w.credits+=w.free?10:125
   if(!w.free)w.finish=w.t
   w.free=true;w.assembly=false;w.score+=50;event(w,'newbot')
  }
 }
 if(w.free){
  // Income follows delivered service: compute energy, guest time, a small data contract.
  w.credits+=(n.ai||0)*specs.ai.kw*cool*joule/3.6e6*PLANT.compute*(w.aiAuto?.37:1)+dt*((n.hotel||0)*3.5*cool+.24)
  if(degas){
   const dm=Math.min(w.fresh,degas*joule/P.E_DEGAS)
   w.fresh-=dm;w.he+=dm*P.HE3_YIELD*1e6 // mg
  }
  if(charge){
   w.export+=charge*joule
   if(w.export>=P.launch(PLANT.canister)/PLANT.launchEff){
    const kwh=PLANT.batch*1e-6*P.HE3_FUSION*PLANT.fusionEff/3.6e6
    w.export=0;w.he-=PLANT.batch;w.sent++;w.energy+=kwh;w.credits+=kwh*PLANT.tariff;w.score+=Math.round(kwh)
    event(w,'launch');w.last=w.t
   }
  }
 }
}
