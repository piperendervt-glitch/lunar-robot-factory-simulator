import {Group} from 'three'

// All poses are in metres relative to the centre of the foot circle.
// Inverse kinematics keeps the load in one lane while the boom slews.
const pivot=3.2, lane=1.61, run=10.4, deck=7.7, lift=.78, boxHeight=3.6
const reach=Math.hypot(lane,pivot), armZ=13.15, bearing=.52
const sides=[-1,1]
const tau=Math.PI*2
function ease(t,begin,end){
 const u=Math.max(0,Math.min(1,(t-begin)/(end-begin)))
 return u*u*(3-2*u)
}
export function cargoPose(t){
 const boxes=sides.map((sign,i)=>{
  const u=t-81-34.5*i
  return [sign*lane, run*ease(u,7,14.75),
   (deck+lift*ease(u,5,7))*(1-ease(u,14.75,21.75))]
 })
 const i=t<115.5?0:1, u=t-81-34.5*i
 const [x,y,z]=boxes[i]
 const travel=y*(1-ease(u,26.5,32)), radius=Math.hypot(x,pivot+travel)
 const turn=ease(u,.75,3)-ease(u,32,33.75)
 const angle=-Math.atan2(x,pivot+travel)*turn
 // Empty return above the loaded roof. The four sockets dwell at both
 // ends of the lift for the twist locks to engage or release.
 const hookZ=boxHeight+z+lift*(1-ease(u,3,4.5))+(deck+lift)*ease(u,22.25,26.5)
 const hook=[-Math.sin(angle)*radius,Math.cos(angle)*radius-pivot,hookZ]
 const seat=.76*(1-ease(t,81,81.75)+ease(t,149.25,150))
 return {boxes,hook,radius,angle,seat}
}

// Gussets overlap the corner post and spread its shear into the web.
// Keep the upper edge away from the next diagonal on the other face.
function gusset(b,k,s,z,front){
 const path=[[-.072,-.105],[.083,-.105],[.247,-.045],[.247,.041],
  [.087,.189],[-.056,.189],[-.072,.167]]
 const point=(u,v,t)=>{
  const a=(.337-u)*s,r=(.412+t)*k
  return front?[a,r-pivot,z+v]:[r,a-pivot,z+v]
 }
 const flip=(front?1:-1)*k*s<0
 b.grid(path.length,1,(_,v,i)=>b.vert(point(...path[i%path.length],.024*v),'steel'),flip)
 for(const d of [0,.024])
  b.grid(path.length,1,(_,v,i)=>b.vert(point(...(v?[.044,.035]:path[i%path.length]),d),'alloy'),d?flip:!flip)
 for(const [x,y] of [[.01,.134],[.17,.009]])b.rod(point(x,y,.024),point(x,y,.041),.027,'dark',6)
}

// Four corner posts enclose a diagonal shear web. A short centre post
// between the two crates carries the retractable transport saddle.
export function mast(b){
 const tube=(z,h,r,m,n=24)=>b.rod([0,-pivot,z],[0,-pivot,z+h],r,m,n)
 b.box([0,-pivot,7.78],[1.25,1.25,.16],'dark',.036)
 tube(7.86,.16,.605,'steel')
 tube(8.02,.14,.55,'paint')
 for(const x of sides)for(const y of sides){
  const X=x*.337,Y=y*.337-pivot
  b.box([X,Y,10.285],[.147,.147,4.37],'paint',.02)
  b.rod([x*.51,y*.51-pivot,7.85],[X,Y,8.54],.103,'steel')
  if(b.fine){
   const bolt=(x,y)=>b.rod([x,y-pivot,7.85],[x,y-pivot,7.894],.039,'steel',6)
   bolt(x*.55,y*.27);bolt(x*.27,y*.55)
   b.rod([X+.088*x,Y,8.29],[X+.088*x,Y,12.31],.028,'steel')
  }
 }
 for(let j=0;j<5;j++){
  const z=8.11+.84*j
  b.box([0,-pivot,z],[.86,.86,.092],j===0?'accent':'dark',.016)
  for(const k of sides){
   const shift=(j%2?1:-1)*.33*k
   for(const front of [true,false]){
    const pt=t=>{
     const a=shift*(1-2*t),r=.337*k
     return [front?a:r,(front?r:a)-pivot,z+.04+.76*t]
    }
    const r=.061-.004*j
    b.rod(pt(0),pt(1),r,'brushed',10,r,false)
    if(!b.fine)continue
    b.rod(pt(.08),pt(.226),r+.019,'titanium',8,r+.009,false)
    b.rod(pt(.792),pt(.924),r+.009,'alloy',8,r+.019,false)
    gusset(b,k,Math.sign(shift),z,front)
   }
  }
 }
 if(b.fine){
  for(let j=0;j<4;j++){
   const x=.09*j-.135
   b.pipe([[x,-pivot,8.1],[x,-pivot-.20,8.3],[x,-pivot-.23,9],
    [x,-pivot-.23,11.9],[x,-pivot-.20,12.23],[x,-pivot,12.35]],.036,j%2?'black':'gold')
  }
  for(let j=0;j<14;j++){
   const a=j*Math.PI/7,x=.547*Math.cos(a),y=.547*Math.sin(a)-pivot
   b.rod([x,y,12.5],[x,y,12.54],.036,'steel',6)
  }
 }
 b.box([0,-pivot,12.335],[.94,.94,.18],'paint',.03)
 tube(12.425,.075,.607,'dark',32)
 tube(12.5,.095,.485,'steel',32)
 tube(12.595,.045,.54,'black',32)
 b.box([0,-1.50,7.79],[.29,.35,.18],'dark',.02)
 b.rod([0,-1.5,7.88],[0,-1.5,11.76],.105,'paint',12)
 b.rod([0,-1.5,11.71],[0,-1.5,11.8],.125,'dark',12)
}

// A pressed side web with through holes. The perimeter of each cell
// is rectangular, turning inwards around a rounded, flanged opening.
function web(b,s,i,tail,nose,w,h){
 const x=w*.5, start=i?tail+.15:.402, end=nose-.196
 const colour=i?'dark':'paint'
 for(const [a,c] of [[tail,start],[end,nose]])
  b.box([s*(x-.018),(a+c)*.5,armZ],[.036,c-a,h],colour,.003)
 // Stagger the cuts across the telescopic joints. This keeps full
 // webs under the next sleeve's openings when the arm is folded.
 const count=[4,6,4,5,3][i], pitch=(end-start)/count
 const steps=i?2:4, n=4*(steps+1)
 for(let j=0;j<count;j++){
  const mid=start+(j+.5)*pitch
  const ry=.5*pitch-(i?.102:.058)-.011*j,rz=h*(i?.187-.015*j:.255-.027*j)
  const radius=Math.min(ry,rz)*.74
  function band(depth,outer,inner,m,back=false){
   b.grid(n,1,(_,v,k)=>{
    const corner=Math.floor(k/(steps+1))%4
    const a=(corner+(k%(steps+1))/steps)*Math.PI*.5
    const u=corner===0||corner===3?1:-1,t=corner<2?1:-1,r=(v?inner:outer)+radius
    const flat=!v&&outer===null
    const q=(k+.5)*tau/n, edge=2*Math.max(Math.abs(Math.cos(q)),Math.abs(Math.sin(q)))
    const y=flat?pitch*Math.cos(q)/edge:(ry-radius)*u+r*Math.cos(a)
    const z=flat?h*Math.sin(q)/edge:(rz-radius)*t+r*Math.sin(a)
    b.vert([s*(x+depth[v]),mid+y,armZ+z],m)
   },back?s>0:s<0)
  }
  const rise=i?.007:.013
  band([0,0],null,.027,colour)
  band([0,rise],.027,.012,i?'titanium':'brushed')
  band([rise,-.036],.012,0,'titanium')
  // Back of the web, visible through the opposing cut-out at extension.
  band([-.036,-.036],null,0,'black',true)
 }
}

// The bearing cavity stays parallel for extension. The external flange
// tapers in both height and width towards the last shoe on the root.
function flange(b,s,k,w,h,nose){
 const section=[[0,0],[.084,0],[.084,.026],[.077,.034],
  [-.018,.034],[-.026,.026],[-.026,-.095],[-.02,-.103],[0,-.103],[0,0]]
 const point=([a,c],v)=>{
  const scale=1-.71*v
  return [s*(w*.5-scale*a),.397+(nose-.53)*v,armZ+k*(h*.5+c*scale)]
 }
 b.grid(section.length-1,1,(_,v,j)=>b.vert(point(section[j],v),'brushed'),s*k<0)
 for(const d of [0,1])b.grid(section.length-1,1,(_,v,j)=>
  b.vert(point(v?[-.011,.013]:section[j],d),'alloy'),d?s*k<0:s*k>0)
}

// Split drive. A finned motor on each side meshes with an exposed
// pinion and bull gear; the outer hub and cap screws sit above the teeth.
function reducer(b,s){
 const drive=-.393
 const drum=(a,c,r,m,n=24)=>b.rod([a*s,drive,armZ],[s*c,drive,armZ],r,m,n)
 drum(.306,.509,.116,'titanium')
 drum(.507,.578,.095,'dark')
 drum(.577,.601,.089,'alloy')
 drum(.6,.617,.042,'steel',6)
 for(let j=0;j<9;j++){
  const a=-1.34+j*.335
  const y=drive-.118*Math.cos(a),z=armZ+.118*Math.sin(a)
  b.rod([s*.321,y,z],[s*.499,y,z],.013,'brushed',6,.013,false)
 }
 for(const [centre,r,n] of [[0,.279,22],[drive,.095,8]]){
  const tooth=(i,x,tip)=>{
   const a=tau*(i+(centre?.5:0))/n,d=r+(tip?.016:-.002)
   return [s*x,centre+d*Math.cos(a),armZ+d*Math.sin(a)]
  }
  for(let j=0;j<n;j++){
   const points=[[j-.28,false],[j-.14,true],[j+.14,true],[j+.28,false]]
   const verts=[.511,.569].map(x=>points.map(([i,t])=>b.vert(tooth(i,x,t),'steel')))
   const face=(...ids)=>b.quad(...(s>0?ids:ids.reverse()))
   for(let k=0;k<3;k++)face(verts[0][k],verts[0][k+1],verts[1][k+1],verts[1][k])
   face(...verts[1]);face(...verts[0].reverse())
  }
 }
}

// Rigid supply and return pipes have separate ferrules. The insulated
// control lead runs above them on a loop to the nose sensor.
function services(b,s){
 for(const k of sides){
  const z=armZ-.289+.032*k,x=s*.471
  b.pipe([[s*.501,.27,z+.051],[x,.418,z],[x,.53,z],[x,2.301,z],[s*.451,2.411,z]],.018,k>0?'titanium':'steel',10)
  for(const y of [.493,2.299])b.rod([x,y-.046,z],[x,y+.021,z],.029,'alloy',6)
 }
 for(const y of [.637,1.383,2.133]){
  b.box([s*.46,y,armZ-.289],[.068,.04,.135],'dark',.007)
  b.rod([s*.49,y,armZ-.259],[s*.505,y,armZ-.259],.016,'brushed',6)
 }
 const path=[[.49,.325,.258],[.489,.559,.289],[.459,.743,.278],[.459,2.06,.278],
  [.473,2.19,.306],[.451,2.32,.315],[.43,2.347,.315]]
 b.pipe(path.map(([x,y,z])=>[s*x,y,armZ+z]),.023,'black',10)
 for(const y of [.701,1.625,2.033])b.box([s*.455,y,armZ+.276],[.071,.057,.085],'brushed',.009)
 b.box([s*.454,2.347,armZ+.29],[.074,.115,.159],'dark',.009)
}

// Nested hollow sections. Collar rollers run on the next sleeve's
// wear strips and stay ahead of the preceding stop during retraction.
function sleeve(b,i){
 const tail=-.46+.105*i, nose=2.6+.14*i
 const y=(tail+nose)/2, d=nose-tail, w=.86-.118*i, h=.8-.118*i
 for(const s of sides){
  if(b.fine)web(b,s,i,tail,nose,w,h)
  else b.box([s*(w/2-.018),y,armZ],[.036,d,h],i?'dark':'paint')
  b.box([0,y,armZ+s*(h/2-.018)],[w-.072,d,.036],i?'steel':'paint',.009)
  const edge=i?'dark':'steel'
  b.box([s*(w/2+.015),nose-.057,armZ],[.03,.114,h+.06],edge,.007)
  b.box([0,nose-.057,armZ+s*(h/2+.015)],[w,.114,.03],edge,.007)
  if(b.fine){
   for(const k of sides){
    const z=armZ+k*(h/2-.075), x=s*(w/2+.03)
    const axle=t=>[x+s*t,nose-.055,z]
    b.rod(axle(-.006),axle(.009),.047,'carbon',16)
    b.rod(axle(.009),axle(.015),.035,'brushed',12)
    b.rod(axle(.015),axle(.021),.021,'dark',6)
    if(i)b.box([s*(w/2+.004),y-.06,z],[.009,d-.14,.036],'brushed',.003)
    else flange(b,s,k,w,h,nose)
    b.box([s*(w/2+.002),nose-.059,armZ+k*(h/2+.008)],[.068,.128,.054],'alloy',.007)
   }
  }
 }
 if(!i){
  b.rod([0,0,12.64],[0,0,12.75],.596,'paint',24)
  b.box([0,tail-.035,armZ],[w+.08,.07,h+.06],'dark',.02)
  b.box([0,0,13.596],[.87,.83,.092],'brushed',.016)
  b.box([0,0,13.656],[.787,.745,.028],'paint',.01)
  if(b.fine){
   // Covered cable trough between the two polished guide rails.
   b.box([0,1.412,13.562],[.278,1.91,.024],'dark',.006)
   for(const x of [-.077,0,.077]){
    b.pipe([[x,.396,13.614],[x,.48,13.618],[x,.62,13.591],
     [x,2.244,13.591],[x,2.339,13.582],[x,2.36,13.56]],.022,x?'carbon':'steel',8)
   }
   for(const y of [.634,1.359,2.231])b.box([0,y,13.591],[.255,.053,.067],'alloy',.008)
  }else b.box([0,1.41,13.584],[.253,1.91,.068],'dark')
  for(const s of sides){
   b.box([s*.473,0,armZ],[.086,.79,.83],'dark',.027)
   b.rod([s*.50,0,armZ],[s*.571,0,armZ],.279,'brushed',40)
   b.rod([s*.571,0,armZ],[s*.597,0,armZ],.191,'alloy',40)
   b.box([s*.446,2.426,armZ],[.032,.111,h],'accent',.005)
   if(!b.fine){
    b.box([s*.307,-.549,armZ-.032],[.085,.108,.365],'dark')
    b.rod([s*.598,0,armZ],[s*.634,0,armZ],.147,'alloy',8)
    b.rod([s*.468,-.393,armZ],[s*.597,-.393,armZ],.106,'titanium',8)
    continue
   }
   b.rod([s*.598,0,armZ],[s*.611,0,armZ],.162,'dark',40)
   b.rod([s*.61,0,armZ],[s*.628,0,armZ],.129,'steel',40)
   b.rod([s*.627,0,armZ],[s*.64,0,armZ],.067,'titanium',6)
   for(const t of sides){
    // Oil ports and drilled cover at the back of the slewing drive.
    b.rod([s*.311,t*.295,13.667],[s*.311,t*.295,13.67],.025,'alloy',6)
    b.box([.331*s,-.506,armZ+.192*t],[.135,.046,.166],'alloy',.009)
    b.rod([.331*s,-.508,armZ+.192*t],[.331*s,-.551,armZ+.192*t],.056,'steel',6)
   }
   b.pipe([[s*.331,-.541,12.95],[s*.331,-.578,12.95],[s*.281,-.594,12.99],
    [s*.27,-.594,13.276],[s*.329,-.561,13.342],[s*.329,-.52,13.342]],.023,'carbon',10)
   const guide=[.48,1.064,1.628,2.185]
   b.box([s*.26,1.392,13.562],[.055,1.928,.022],'dark',.003)
   b.box([s*.26,1.392,13.577],[.038,1.926,.013],'steel',.003)
   for(const y of guide){
    b.box([s*.26,y,13.562],[.08,.226,.023],'steel',.008)
    b.rod([s*.26,y,13.559],[s*.26,y,13.586],.033,'dark',6)
   }
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5,y=.231*Math.cos(a),z=armZ+.231*Math.sin(a)
    b.rod([s*.568,y,z],[s*.591,y,z],.024,'dark',6)
   }
   reducer(b,s)
   services(b,s)
  }
 }
 if(i===4)windlass(b,nose)
}

function windlass(b,nose){
 const drum=(x1,x2,r,m,n=36)=>b.rod([x1,reach,armZ],[x2,reach,armZ],r,m,n)
 b.box([0,nose+.073,armZ],[.52,.146,.401],'dark',.025)
 drum(-.271,.271,.098,'black')
 // Reduction gear and normally engaged brake on opposite shaft ends.
 drum(.305,.347,.175,'dark')
 drum(.347,.51,.148,'paint')
 drum(.51,.539,.138,'steel')
 drum(-.305,-.385,.15,'dark')
 drum(-.385,-.417,.122,'steel')
 if(b.fine){
  for(const s of sides){
   const x=s>0?.539:-.417
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4,y=reach+.102*Math.cos(a),z=armZ+.102*Math.sin(a)
    b.rod([x,y,z],[x+s*.014,y,z],.012,'alloy',6)
   }
  }
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8,y=reach+.145*Math.cos(a),z=armZ+.145*Math.sin(a)
   b.rod([.356,y,z],[.503,y,z],.014,'steel',6)
  }
 }
 b.pipe([[.19,nose+.08,armZ+.18],[.19,nose+.08,armZ+.245],
   [.39,nose+.11,armZ+.245],[.46,reach-.13,armZ+.194],[.46,reach-.07,armZ+.11]],.023,'black')
 for(const s of sides){
  b.box([s*.237,(nose+reach+.128)/2,armZ],[.064,reach+.128-nose,.368],'paint',.03)
  drum(s*.271,s*.305,.133,'steel')
  drum(s*.056,s*.164,.114,'steel')
  if(b.fine){
   for(const x of [.045,.17])drum(s*x,s*(x+.012),.171,'dark')
   for(let j=0;j<6;j++){
    const x=.058+j*.017
    drum(s*x,s*(x+.012),.126,j%2?'brushed':'titanium',24)
   }
   // The two falls are tangent to this sheave at ±124 mm. Wind the
   // cable continuously across its visible crown, inside the cheeks.
   b.grid(22,8,(u,v)=>{
    const a=Math.PI*u,t=v*tau,r=.124+.013*Math.cos(t)
    b.vert([s*.11+.013*Math.sin(t),reach+r*Math.cos(a),armZ+r*Math.sin(a)],
     'steel',.88+.12*Math.cos(3*t+41*a),u*.39,.013*t)
   })
   const hub=s>0?.539:.417
   drum(s*hub,s*(hub+.018),.072,'accent',12)
   for(const k of sides){
    const y=nose+.08,z=armZ+k*.125
    b.rod([s*.26,y,z],[s*.29,y,z],.034,'steel',6)
   }
  }
 }
}

function spreader(b){
 const hub=(z,h,r,m)=>b.rod([0,0,z],[0,0,z+h],r,m,20)
 hub(.234,.151,.159,'steel')
 hub(.385,.059,.202,'black')
 hub(.444,bearing-.444,.214,'paint')
 for(const s of sides){
  b.box([s*.55,0,.104],[.088,1.44,.092],'steel',.01)
  b.box([0,s*.72,.125],[1.207,.103,.123],'paint',.016)
  for(const k of sides){
   const x=s*.55,y=k*.72
   b.box([x,y,.031],[.16,.155,.062],'accent',.013)
   b.rod([x,y,.161],[.08*s,.08*k,.305],.044,'dark',8)
   if(!b.fine)continue
   b.rod([x-.074,y,.165],[x+.074,y,.165],.049,'steel',12)
   b.rod([x-.084,y,.165],[x+.084,y,.165],.024,'black',6)
   b.rod([x*.90,y*.90,.178],[x*.74,y*.74,.205],.062,'steel',12)
  }
 }
}

export function crane(make,root){
 const jib=new Group()
 jib.name='cargo-jib'
 jib.position.set(0,-pivot,0)
 root.add(jib)
 const sections=Array.from({length:5},(_,i)=>make('boom-'+i,b=>sleeve(b,i)))
 const cradle=make('cradle',b=>{
  b.rod([0,0,-1.12],[0,0,-.105],.069,'steel',12)
  b.box([0,0,-.086],[.30,.36,.092],'dark',.015)
  b.box([0,0,-.02],[.264,.328,.04],'black',.01)
 })
 const cables=make('winch',b=>{
  for(const s of sides)for(const k of sides){
   const x=s*.11,y=k*.124
   b.rod([x,y,0],[x,y,1],.013,'brushed',8)
  }
 })
 const rig=make('spreader',spreader)
 jib.add(...sections,cradle,cables,rig)
 return t=>{
  const pose=cargoPose(t),{radius,angle,seat,hook}=pose
  jib.rotation.z=angle
  for(let i=1;i<5;i++)sections[i].position.y=(radius-reach)*i/4
  cradle.position.set((pivot-1.5)*Math.sin(angle),(pivot-1.5)*Math.cos(angle),11.99+seat)
  cradle.rotation.z=-angle
  cables.position.set(0,radius,hook[2]+bearing)
  cables.scale.z=armZ-cables.position.z
  rig.position.set(0,radius,hook[2])
  rig.rotation.z=-angle
  return pose
 }
}
