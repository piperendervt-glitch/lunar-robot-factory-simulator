// Replace the aft skin at inspection distances. Keep the load paths, jets,
// deck and hatch kinematics in hardware.mjs and assemblies.mjs.
import {box as B,cyl as C,group,tilt,rod as R,along,lathe,sheet} from './mesh.mjs'
import {ship} from './hardware.mjs'
import {finishes} from './assemblies.mjs'
import {wrap,pipe} from './plant-detail.mjs'
import {RADIUS,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'
import {LEGS} from './sim.mjs'
import {barrelBands,radiatorFrame} from './cinematic-lander.mjs'

const ti='989491',al='bdc4c8',steel='c3c5c1',dark='242d38',wire='292622'
const gold='e8aa42',silver='d9d7cf',cloth='dcdcd8',grey='c2c4c2',paint='dcdddb'
const pi=Math.PI,pair=[-1,1]

// The motor points along -X. All stations here use the same axial coordinate
// as the thrust cone. A 5 mm shell with a returned lip and four brazed bands.
const outer=[[-9.6,.983],[-9.36,.925],[-9.18,.875],[-9.01,.813],
 [-8.84,.73],[-8.67,.63],[-8.53,.51],[-8.43,.402],[-8.37,.31]]
function nozzle(){
 lathe(outer,ti,48)
 lathe(outer.map(([x,r])=>[x,r-.005]).reverse(),'454e56',48)
 lathe([[-9.59,.975],[-9.6,.978],[-9.6,.989],[-9.594,.992],[-9.579,.985],[-9.576,.975]],steel,48)
 for(const i of [1,2,4,6]){
  const [x,r]=outer[i],s=(outer[i+1][1]-outer[i-1][1])/(outer[i+1][0]-outer[i-1][0])
  lathe([[x-.009,r-.009*s-.003],[x-.009,r-.009*s+.008],[x+.009,r+.009*s+.008],[x+.009,r+.009*s-.003]],al,48)
 }
 lathe([[-8.389,.299],[-8.37,.33],[-8.29,.34]],ti,32)
 C(0,0,-8.32,.317,.04,dark,32)
}

function strut(a,[x,y]){
 // Seat the pins inside the sloping shoulder of the thrust cone.
 along(a,[x,y,-7.641],l=>lathe([[0,0],[0,.047],[.072,.047],[.086,.026],[l-.117,.026],
  [l-.103,.047],[l,.047],[l,0]],steel,10))
}

// Join consecutive stations of the bell wall along the meridian. Keeping
// the lip and the straps separate preserves their narrow highlights.
function temperBell({attributes:{position:p,finish,surf,normal}}){
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)
  if(x> -8.369||finish.getX(i)!==2)continue
  const k=outer.findIndex(([z])=>Math.abs(z-x)<1e-5)
  // The flared injector collar meets the throat at the same x.
  if(k<0||Math.abs(Math.hypot(p.getY(i),p.getZ(i)-1.61)-outer[k][1])>1e-5)continue
  const heat=(x+9.6)/1.23
  finish.setZ(i,Math.round(39+178*heat*heat))
  surf.setY(i,.39+.15*heat)
  const a=outer[Math.max(0,k-1)],b=outer[Math.min(outer.length-1,k+1)]
  const slope=(a[1]-b[1])/(b[0]-a[0])
  const scale=Math.hypot(1,slope),r=outer[k][1]*scale
  normal.setXYZ(i,slope/scale,p.getY(i)/r,(p.getZ(i)-1.61)/r)
 }
}

// The bladders sit between the existing truss pairs. Two narrow straps
// tighten the blanket, leaving the turned bosses clear of the insulation.
function bottle(j){
 lathe([[-.328,0],[-.314,.083],[-.282,.143],[-.229,.181],[-.159,.198]],ti,16)
 wrap([[-.16,.199],[-.116,.203],[-.052,.207],[.04,.207],[.102,.203],[.16,.199]],16,.012,gold,2,j)
 lathe([[.159,.198],[.229,.181],[.282,.14],[.31,.084],[.322,0]],al,16)
 for(const z of [-.11,.102])lathe([[z-.014,.187],[z-.014,.207],[z+.014,.207],[z+.014,.187]],steel,16)
}

// Each length of batting has a doubled return on one edge. Pin the tape at
// the two hoop seams, with a little radial slack in the middle. The edges
// follow chords of the 40-sided backing, outside the number and access lid.
function tape(x0,x1){
 for(const j of [2,7,12,16,19,23,28,35]){
  const a=j*pi/20,c=Math.cos(a),s=Math.sin(a)
  const rows=[x0,(x0+x1)/2,x1].map((x,k)=>{
   const r=k===1?1.487:1.48
   return [[-.022,-.046],[-.013,.003],[.009,.001],[.015,-.045]].map(([t,h])=>{
    const y=t+(k===1?.004*(j%3-1):0)
    return [(r+h)*c-y*s,(r+h)*s+y*c,x]
   })
  })
  sheet(rows,grey)
 }
}

// Compressed seams belong to the shell. The exposed foil spans between
// hoops on the tank and sits under the attitude jets and radiator saddles.
function aft(){
 lathe([[-7.6,1.48],[-7.54,1.48],[-7.531,1.47]],ti,40)
 wrap([[-7.531,1.47],[-7.51,1.482],[-7.30,1.476],[-7.19,1.48],[-7.148,1.47]],40,.028,grey,2,3)
 tape(-7.528,-7.152)
 lathe([[-7.148,1.47],[-7.14,1.481],[-7.104,1.481],[-7.099,1.469]],al,40)
 wrap([[-7.099,1.469],[-7.061,1.48],[-6.991,1.48],[-6.84,1.48],[-6.75,1.48],
       [-6.572,1.48],[-6.46,1.48],[-6.287,1.48],[-6.175,1.48],[-6.14,1.467]],40,.034,gold,2,8)
 lathe([[-6.14,1.467],[-6.13,1.48],[-6.09,1.48],[-6.08,1.47]],ti,40)
 lathe([[-6.08,1.47],[-5.99,1.47]],cloth,40)
 lathe([[-5.99,1.47],[-5.98,1.48],[-5.965,1.48]],al,40)
}
// Three spans between the edge rings. Leave the existing hull number on
// the centre span clear, including the flat portion of the cloth below it.
function centre(){
 wrap([[-5.51,1.48],[-5.37,1.48],[-5.255,1.48],[-5.223,1.47]],40,.012,grey,1,6)
 lathe([[-5.223,1.47],[-5.205,1.476]],al,40)
 wrap([[-5.205,1.476],[-5.172,1.483],[-4.961,1.478],[-4.837,1.477],
  [-4.607,1.481],[-4.459,1.48],[-4.443,1.473]],40,.029,cloth,1,13)
 tape(-5.203,-4.445)
 lathe([[-4.443,1.473],[-4.427,1.48]],al,40)
 wrap([[-4.427,1.48],[-4.266,1.48],[-4.15,1.48]],40,.014,grey,1,4)
}
const jacket={nozzle,bottle,aft,centre,strut}
function stage(){
 ship({jacket})
 // Shallow heat shield on the forward bulkhead, clear of the moving rail.
 along([-3.329,0,1.61],[-2,0,1.61],()=>{
  lathe([[0,1.466],[.012,1.436],[.012,1.38],[.007,1.371]],al,40)
  lathe([[.007,1.371],[.007,1.157]],gold,40)
  lathe([[.007,1.157],[.015,1.143],[.015,1.097],[0,1.089]],ti,40)
 })
}

// Follow the twelve existing stations of the ogive. Each cut piece spans
// several of its chords. The edge folds back down onto the original shell,
// so that both faces stay closed when the two halves separate.
function gores(s,cinematic=false){
 const cuts=[0,3,7,10,14,17,20,22],rings=[2,5,8,10,11]
 for(let u=1;u<cuts.length;u++)for(let v=1;v<rings.length;v++){
  const start=cuts[u-1],end=cuts[u],a=rings[v-1],b=rings[v]
  const key=(u*17+v*11+u*v+s+1)%13
  const grade=(key%2?1:-1)*(.2+.025*key)*pi/180
  // A formed tip ring and fabric panels. These are not separate pieces
  // of machinery with an individual serial number on every gore.
  const color=b===11?al:cinematic?paint:key%4===1?grey:cloth
  const row=(k,edge)=>{
   const dx=k===a?.004:k===b?-.004:0
   const x=k*NOSE_LENGTH/12,r=noseRadius(x)
   const lift=.014+grade*(x-(a+b)*NOSE_LENGTH/24)
   const rim=[]
   for(let j=start;j<=end;j++){
    const side=j===start||j===end
    const slip=(j===start?.004:j===end?-.004:0)/r
    const angle=s*(j*pi/22+slip)
    const h=edge?.001:lift+(side?.001:.004*(key%3-1))
    const R=r+h
    rim.push([NOSE_BASE+x+dx+h*x/NOSE_LENGTH,R*Math.sin(angle),R*Math.cos(angle)])
   }
   return s>0?rim.reverse():rim
  }
  const top=Array.from({length:b-a+1},(_,k)=>row(a+k,false))
  sheet(top,color)
  sheet([row(a,true),top[0]],al)
  sheet([top.at(-1),row(b,true)],ti)
  for(const j of [0,end-start])sheet(top.map(p=>{
   const [x,y,z]=p[j],k=1-.015/Math.hypot(y,z)
   const edge=[x-.01,y*k,z*k]
   return j?[p[j],edge]:[edge,p[j]]
  }),ti)
 }
}

// Keep the camber of a cloth panel between its cut edges. At a grazing
// incidence the change from one chord to another must not show as a stair.
function camber({attributes:{position:p,normal,finish}},cinematic=false){
 const radius=(NOSE_LENGTH**2+RADIUS**2)/(2*RADIUS)
 for(let i=0;i<p.count;i++)if(finish.getX(i)===10||cinematic&&finish.getX(i)===6){
  const x=(p.getX(i)-NOSE_BASE)/radius,y=p.getY(i),z=p.getZ(i)
  const tilt=Math.sqrt(1-x*x)/Math.hypot(y,z)
  const a=.82*x+.18*normal.getX(i),b=.82*tilt*y+.18*normal.getY(i),c=.82*tilt*z+.18*normal.getZ(i)
  const r=Math.hypot(a,b,c)
  normal.setXYZ(i,a/r,b/r,c/r)
 }
}

function sleeves(s,front){
 const dy=s*(front?.276:.23),dz=front?-.785:-.935
 for(const i of pair)along([i*.124,0,0],[i*.084,dy*.496,dz*.496],l=>{
  const p=[.05,.076,.102,.225,l-.066,l-.047]
  wrap(p.map((z,j)=>[z,j&&j<p.length-1?.058:.054]),10,.0035,i===s?silver:gold,2,front?4:7)
  for(const z of [.09,l-.089])lathe([[z-.009,.052],[z-.009,.059],[z+.009,.059],[z+.009,.052]],ti,10)
 })
 // A separate sensor lead follows the fixed link down to the ankle pin.
 pipe([[0,s*.053,-.04],[0,dy*.23+s*.076,dz*.23],[0,dy*.79+s*.069,dz*.79],[0,dy+s*.042,dz]],.009,wire)
 for(const t of [.28,.73])B(0,dy*t+s*.059,dz*t,.037,.055,.019,al)
}

function plumbing(){
 for(const s of pair){
  tilt([0,0,1.61],1.29*s,()=>{
   for(const j of pair){
    const y=j*.061
    // Keep each union local to the bend. The ferrule does not grow with
    // the three-metre free span between these two clamps.
    const col=j<0?wire:steel
    R([-6.85,y,1.54],[-3.705,y,1.54],.012,col,8)
    for(const [x,into] of [[-6.85,1],[-3.705,-1]]){
     C(x,y,1.479,.043,.056,ti,8)
     C(x,y,1.525,.022,.059,steel,6)
     R([x,y,1.54],[x+.044*into,y,1.54],.016,ti,8)
    }
   }
   for(let k=0;k<12;k++){
    const x=-6.60+.248*k
    B(x,0,1.52,.025,.176,.023,ti)
    for(const j of pair)C(x,.061*j,1.54,.018,.03,al,6)
   }
  })
  // The insulated line ends at the actuator housing. Service nuts and
  // cable ties are omitted at distances where they project below one pixel.
  tilt([0,0,1.61],1.125*s,()=>{
   for(const x of [-7.33,-6.99])for(const y of [-.141,.141]){
    C(x,y,1.622,.025,.011,ti,10)
    C(x,y,1.632,.016,.014,steel,6)
   }
   B(-7.16,-.196,1.512,.18,.023,.093,al,.006)
   for(let j=0;j<5;j++)B(-7.17,-.209,1.481+.014*j,.132-.019*(j%2),.004,.006,wire)
  })
 }
 along([0,0,1.61],[1,0,1.61],()=>{
  for(let j=1;j<8;j+=2)group([0,0,0],j*pi/4,()=>{
   for(const x of [-8.13,-7.918]){
    B(1.331,0,x,.031,.079,.028,ti)
    R([1.328,0,x],[1.359,0,x],.013,steel,6)
   }
   for(const x of [.645,.851,1.072])R([x-.021,0,-8.368],[x+.021,0,-8.368],.039,al,8)
  })
  // Rolled longitudinal joints on the vacuum nozzle run across the
  // brazed stays and pick up light independently of the conical wall.
  for(let i=0;i<12;i++)group([0,0,0],i*pi/6+.13,()=>{
   sheet(outer.map(([x,r])=>[[r-.003,-.005,x],[r+.005,0,x],[r-.003,.005,x]]),al)
  })
 })
 // Service cover on the starboard side, opposite the hull number.
 tilt([-4.83,0,1.61],-pi/2,()=>{
  B(0,0,1.479,.462,.35,.019,dark,.031)
  B(0,0,1.49,.442,.329,.019,paint,.027,.004)
  for(const s of pair){
   for(const x of [-.188,0,.188])C(x,s*.134,1.502,.009,.007,steel,6)
   B(s*.128,0,1.5,.014,.073,.01,ti)
  }
 })
}

// An annulus of displaced fines, in the ankle frame. Sink is cosmetic.
// It must disappear with a lifted pad or a lost contact on excavated soil.
function berm(front,s){
 const r=LEGS[front?0:1].r,n=39
 let state=(front?9589:13127)+s
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const rings=[[],[],[],[]]
 for(let i=0;i<n;i++){
  const a=2*pi*(i+.39*rand())/n,c=Math.cos(a),d=Math.sin(a)
  const top=.030+.016*rand()
  const p=[[r*.78,-.066],[r-.009,top],[r+.014+.033*rand(),.77*top],[r+.055+.111*rand(),-.027]]
  p.forEach(([x,h],k)=>rings[k].push([c*x,d*x,h-.10]))
 }
 for(const row of rings)row.push(row[0])
 sheet(rings.reverse(),'646362')
}

// Hysteresis keeps the new meshes out of repeated BVH rebuilds when the eye
// straddles a transition. The two close sets are built once and retained.
export function landerLOD(previous,distance,density){
 if(density<2||distance>(previous?35:32))return 0
 return distance<(previous===2?13:11)?2:1
}

// A distant ring still has the footprint of the blanket it stands for.
// Match the stock between LODs using the original lathe stations, with no
// new triangles. Keep the short spans of previous values for medium/VR.
const stock=new WeakMap()
function matchRings(g,enabled){
 const old=stock.get(g)
 if(!!old===enabled||!g.userData.turns)return
 const {color,surf,finish}=g.attributes
 if(enabled){
  const ranges=[]
  for(const {profile,start,n,caps,wrap} of g.userData.turns){
   if(caps||wrap||profile.length!==2)continue
   const [[x,r],[end,r1]]=profile
   const tip=x===NOSE_BASE+10*NOSE_LENGTH/12&&end===NOSE_BASE+11*NOSE_LENGTH/12
   const barrel=r===RADIUS&&r1===RADIUS&&x>=-7.49&&end<=-6.25
   if(!tip&&!barrel)continue
   const hex=tip?al:gold,[m,rgh,e,id]=finishes[hex]
   const rgb=hex.match(/../g).map(c=>(parseInt(c,16)/255)**2.17)
   for(const a of [color,surf,finish])ranges.push([a,start*3,a.array.slice(start*3,(start+6*n)*3)])
   for(let i=start;i<start+6*n;i++){
    color.setXYZ(i,...rgb)
    surf.setXYZ(i,m,rgh,e)
    finish.setX(i,id)
   }
  }
  stock.set(g,ranges)
 }else{
  for(const [a,i,values] of old)a.array.set(values,i)
  stock.delete(g)
 }
 color.needsUpdate=surf.needsUpdate=finish.needsUpdate=true
}

export function landerDetail(base,radiators,make,stain,soil,landerMetal){
 const {hull,legs}=base.parts
 let level=0,motor,lines,metal,bands
 const parts=[],feet=[],covers=[],frames=[],centre=base.position.clone()
 function prepare(){
  motor=make(base,stage)
  metal=motor.material
  motor.userData.selection=hull.userData.selection
  temperBell(motor.geometry)
  for(const [k,o] of radiators.entries()){
   const cover=make(o,()=>gores(k?-1:1))
   camber(cover.geometry)
   covers.push(cover)
  }
  for(const {root,shoe,s,front} of legs){
   const sleeve=make(root,()=>sleeves(s,front)),bank=make(shoe,()=>berm(front,s))
   bank.material=soil
   parts.push(sleeve,bank)
   feet.push({sleeve,bank,root,shoe})
  }
 }
 function fitShells(){
  bands=make(motor,barrelBands)
  bands.material=landerMetal?.()??metal
  for(const [k,o] of radiators.entries()){
   const s=k?-1:1
   const frame=make(o,()=>{gores(s,true);radiatorFrame(s)})
   frame.material=bands.material
   camber(frame.geometry,true)
   frames.push(frame)
  }
 }
 return (eye,density,w,t,road,cinematic=false,projectedScale=1)=>{
  centre.set(-4.4,0,1.61).applyQuaternion(base.quaternion).add(base.position)
  const distance=eye.distanceTo(centre)*projectedScale
  const next=landerLOD(level,distance,density)||(cinematic&&density>=2&&distance<(level?59:55)?1:0)
  matchRings(hull.geometry,density>=2)
  for(const o of radiators)matchRings(o.geometry,density>=2)
  if(next!==level){
   if(next&&!motor)prepare()
   if(next===2&&!lines)lines=make(motor,plumbing)
   hull.visible=!next
   motor.visible=!!next
   for(const o of parts)o.visible=!!next
   if(lines)lines.visible=next===2
   level=next
  }
  if(cinematic&&level&&!bands)fitShells()
  for(const o of covers)o.visible=!!level&&!cinematic
  for(const o of frames)o.visible=!!level&&cinematic
  if(bands){
   bands.visible=!!level&&cinematic
   motor.material=bands.visible?bands.material:metal
  }
  if(!level){
   stain(hull.geometry,'ship',w,{intro:t})
   return
  }
  stain(motor.geometry,'ship',w,{intro:t})
  if(bands?.visible)stain(bands.geometry,'ship',w,{intro:t})
  if(lines?.visible)stain(lines.geometry,'ship',w,{intro:t})
  for(const {sleeve,root,shoe,bank} of feet){
   stain(sleeve.geometry,'leg',w,{...root.position,intro:t})
   bank.visible=false
   if(t<3.85||w.tip)continue
   const p=shoe.localToWorld(shoe.position.clone().set(0,0,-.10))
   const depth=road(p.x,p.y)-p.z
   bank.visible=depth>-.01&&depth<.12
   if(bank.visible)bank.position.z=depth
  }
 }
}
