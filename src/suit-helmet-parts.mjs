// Hinge coordinates in metres. The polar angle b runs from the chin,
// over the eyes, to the back. a is latitude about the trunnion axis.
const {PI,sin,cos,exp,abs,acos,max,min}=Math
const y0=-.094,z0=.007,half=PI/2,chin=-.716,peak=.68,travel=1.75
const white='e8e9ea',seal='26282b',deep='11171b',rim='c0c7c9',steel='8a949b'
const square=q=>Math.sign(q)*abs(q)**.35
const steps=n=>Array.from({length:n+1},(_,i)=>i/n)
const mix=(x,y,f)=>x+(y-x)*f
const arc={a:-half,b:half}
const polar=(a,b,r=0)=>[(.181+r)*sin(a),y0+(.206+r)*cos(a)*cos(b),z0+(.201+r)*cos(a)*sin(b)]
const gradient=(a,b,r)=>[sin(a)/(.181+r),cos(a)*cos(b)/(.206+r),cos(a)*sin(b)/(.201+r)]
const bend=a=>-.095*sin(a)**2
const height=c=>-.084-.024*c-.031*max(0,c)**2
const seat=(a,h=0,r=0)=>[(.165+r)*sin(a),-.109+(.175+r-.014*max(0,cos(a)))*cos(a),height(cos(a))+h]
const joint=PI-.155
const bell=x=>exp(-x*x)
// Radius of the scallop in the plane of the hub. The long aft lobe
// falls behind the lamp. The rear skirt wraps forward below the stop.
function cut(b){
 return acos(.303+.062*bell((b-.9)/.38)-.077*bell((b-2.16)/.29)+.111*bell((b-2.87)/.32))
}
const skirt=t=>cut(joint)+.109*sin(PI*t)-.075*sin(2*PI*t)+.062*(1-t)
function jaw(a,t,r=0){
 const c=cos(a),f=max(0,c)
 const [x,y,z]=seat(a,0,r-.001)
 const b=c>0?chin+bend(a):joint
 const w=(.174+r)*sin(a),d=y0+(.199+r)*abs(c)*cos(b),h=z0+(.194+r)*abs(c)*sin(b)
 const rise=.005*sin(PI*t)
 // Dish the aft pressing under the keyed socket, leaving the bearing
 // circle and both ends of the lap unchanged.
 const recess=.0065*bell((a-PI)/.29)*sin(PI*t)
 return [mix(x,w,t)+rise*sin(a),mix(y,d,t)+rise*(c-.5*f)+recess,mix(z,h,t)]
}

// A fitting tangent to the substrate. Its two face axes form a right
// handed frame with the outward normal. Profiles use millimetres.
function mount(p,u,v){
 const [a,b,c]=u,[d,e,f]=v,n=[b*f-c*e,c*d-a*f,a*e-b*d]
 return (x,y,h)=>p.map((q,i)=>q+.001*(x*u[i]+y*v[i]+h*n[i]))
}
function pin(sweep,at,x=0,y=0,z=0,r=1){
 const screw=(a,[h,d])=>at(x+r*d*sin(a),y+r*d*cos(a),z+h*r)
 sweep('clasp','43484a',8,[[-.45,4.3],[.48,2.9]],screw)
 sweep('stud',rim,8,[[.35,3.1],[1.28,2.8],[1.66,2.22],[1.66,1.24]],screw)
 sweep('rubber',deep,6,[[1.64,1.44],[.9,0]],screw)
}

export function casework(sweep,far,visor){
 const m=far?16:48,n=m*2,top=visor?peak:chin+travel-.04
 const shade=(a,b)=>1-.37*exp(-19*(1-abs(sin(a))))-.13*bell((b-joint)/.046)
  -.31*bell((abs(a)-cut(b))/.097)
 // Continuous pressure liner, with a separate overlapping crown and
 // nape plate. Both open edges have a 3.6 mm return and a dark rebate.
 sweep('shell','d8dcda',m,steps(far?7:13),(a,t)=>polar(a,mix(top,joint,t),-.007),{
  ...arc,normal:(a,t)=>gradient(a,mix(top,joint,t),-.007),light:(a,t)=>shade(a,mix(top,joint,t))})
 sweep('shell','e0e3df',n,steps(far?3:7),(a,t)=>jaw(a,t),{smooth:true,
  light:(a,t)=>.98-.2*bell(t/.175)-.28*bell((1-t)/.39)*abs(sin(a))**15
   -.23*bell((a-PI)/.19)*bell((t-.32)/.25)-.43*bell((abs(a-PI)-skirt(t))/.086)})
 const start=top+.026
 const crown=(u,b,r)=>polar(u*cut(b),b,r)
 const rear=(u,t,r)=>jaw(PI+u*skirt(t),t,.006+r)
 const unit={a:-1,b:1}
 const roof=steps(far?8:27).map(t=>mix(start,joint,t))
 // U follows the scallops at both ends. V measures radians from the
 // actual brow in either visor position, with a separate strip below
 // the lap. These coordinates stay attached when the suit changes pose.
 const coat=far?undefined:(u,b)=>[.5+.5*u,.25+.25*(b-start)]
 sweep('shell',white,m,roof,(u,b)=>crown(u,b,0),{...unit,coat,normal:(u,b)=>gradient(u*cut(b),b,0),
  light:(u,b)=>1-.086*abs(u)**12-.046*bell((b-start)/.025)})
 const tail=t=>t*.935
 sweep('shell',white,m,steps(far?2:10),(u,t)=>rear(u,tail(t),0),{...unit,smooth:true,
  coat:far?undefined:(u,t)=>[.5+.5*u,.05+.1*t],
  light:(u,t)=>.97-.27*bell(t/.16)-.22*bell((1-t)/.14)-.29*bell(u/.14)*bell((t-.36)/.35)})
 for(const s of [-1,1]){
  for(const back of [false,true]){
   const border=(a,r)=>back?rear(s,a,r):crown(s,a,r)
   const [a,b]=back?[0,tail(1)]:[start,joint]
   const detail=back?(far?2:10):(far?8:27)
   const side=(v,h)=>border(v,h*.001)
   // Opposite handedness on the two edges of each plate.
   const outward=back?s<0:s>0
   const lip=(kind,col,profile)=>sweep(kind,col,detail,outward?profile:profile.reverse(),side,{a,b})
   lip('shell','c7c8be',far?[0,-6]:[0,-.8,-3.6])
   if(!far){
    lip('rubber','393a35',[-3.6,-7.4])
    // Flared inner seal. Extend slightly inboard of the cut so the
    // step still reads when looking straight down the axle.
    const gasket=(v,k)=>back?rear(s*(1+k*.019),v,-.0045):crown(s*(1+k*.014),v,-.005)
    sweep('rubber','303739',detail,s<0?[0,1]:[1,0],gasket,{a,b})
   }
  }
 }
 // The 3 mm cut at the brow has a slight draft. Split its normals
 // from the rolled corner and recess the black seal against the liner.
 const brow=(u,[b,r])=>polar(u*cut(start),start+b,r)
 if(far)sweep('shell',white,m,[[-.021,-.006],[0,0]],brow,unit)
 else{
  // Leave 3 mm of the inner shell exposed above the glazing bead.
  const heel=[-.011,-.003],edge=[-.005,0]
  sweep('rubber',deep,m,[[-.011,-.0074],heel],brow,unit)
  sweep('shell','d3d3ca',m,[heel,edge],brow,{...unit,light:(u,[b])=>b===heel[0]?.55:1})
  sweep('shell',white,m,[edge,[-.003,.00022],[0,0]],brow,
   {...unit,smooth:true,coat:(u,[b])=>coat(u,start+b),light:(u,[b])=>b===0?1-.086*abs(u)**12-.046:1})
 }
 for(const s of [-1,1]){
  const stop=a=>s>0?top:chin+bend(a)
  const section=far?[[-.010,-.011],[0,-.006]]:[[-.012,-.011],[-.014,-.008],[-.011,-.005],[-.005,-.004],[0,-.007]]
  sweep('rubber',seal,m,s>0?section:section.reverse(),(a,[v,r])=>polar(a,stop(a)+s*v,r),{...arc,smooth:true})
  if(!far&&(visor||s>0)){
   // Laminate thickness measured radially from the optical surface.
   const lip=[[-.026,-.008],[-.016,-.0077],[-.013,-.008],[-.013,-.0108]]
   sweep('foil','ebc273',m,s>0?lip:lip.reverse(),(a,[v,r])=>polar(a,stop(a)+s*v,r),arc)
  }
 }
 if(visor){
  sweep('gold','ffffff',m,steps(far?8:24),(a,t)=>polar(a,mix(chin+bend(a)+.013,peak-.013,t),-.008),{
   ...arc,normal:(a,t)=>gradient(a,mix(chin+bend(a)+.013,peak-.013,t),-.008)})
 }
 if(!visor||!far){
  const bubble=(a,b)=>[.127*sin(a),y0+.175*cos(a)*cos(b),z0+.165*cos(a)*sin(b)]
  sweep('glass','ffffff',far?16:32,steps(far?10:16),(a,t)=>bubble(a,PI*t-half),{
   ...arc,normal:(a,t)=>[sin(a)/.127,cos(a)*sin(PI*t)/.175,-cos(a)*cos(PI*t)/.165]})
  for(const s of [-1,1]){
   sweep('lining',deep,m,s>0?[0,1]:[1,0],(a,t)=>{
    const b=s>0?top:chin+bend(a),inner=bubble(a,b+s*.048)
    return polar(a,b,-.011).map((q,i)=>mix(inner[i],q,t))
   },arc)
  }
  sweep('lining',deep,m,steps(4),(a,t)=>bubble(-a,mix(top+.048,2*PI+chin+bend(a)-.048,t)),{...arc,smooth:true})
  if(!far&&!visor)sweep('gold','ffffff',m,[top-.042,top-.014],(a,b)=>polar(a,b,-.008),arc)
 }
 if(!far){
  // The overlap is recessed at the top of the lower pressing. There
  // are five flush retainers and no continuous bright decorative stripe.
  const lap=(u,[t,r])=>rear(u,t,r*.001)
  sweep('rubber','3c4140',m,[[.935,-.3],[.96,-1.7],[1,-1.8]],lap,unit)
  sweep('shell','d3d5cf',m,[[.981,-1.6],[.987,1],[1,1]],lap,unit)
  for(const a of [-.98,-.52,0,.52,.98]){
   const p=polar(a,joint-.059,0),k=joint-.059
   pin(sweep,mount(p,[cos(a),-sin(a)*cos(k),-sin(a)*sin(k)],[0,sin(k),-cos(k)]),0,0,0,1.04)
  }
 }
 neckRing(sweep,far)
 arm(sweep,far,visor)
 ports(sweep,far)
}

function neckRing(sweep,far){
 const n=far?32:64
 const ring=(a,[z,r])=>seat(a,z*.001,r*.001)
 sweep('band','777f81',n,far?[[-16,2],[0,2]]:
  [[-16,0],[-15.3,2],[-14.4,2.5],[-1.4,2.5],[-.8,2.2],[.2,0],[.4,-2]],ring,
  {light:(a,[z])=>z< -14.5||z> -1?.52:1})
 sweep('porcelain','e2e5e0',n,far?[[-35,5],[-16,4]]:[
  [-35,0],[-34,5],[-32.5,6],[-30,6],[-29,5],[-28,3.6],[-19,3.6],[-17,4.4],[-15.6,4],[-15.3,2]],ring,
  {smooth:true,light:(a,[z])=>z===-29?.64:z< -32?.72:1})
 sweep('rubber','202123',n,far?[[-49,3],[-35,6]]:
  [[-50,-6],[-47,5],[-45,6],[-39,6],[-37,5],[-35,5],[-34.5,0]],ring,{smooth:true})
 if(far)return
 for(let j=0;j<30;j++){
  const a=(j+.5)*PI/15,c=cos(a),s=sin(a)
  const base=mount(seat(a,-.0079,.0025),[-c,s,0],[0,0,1])
  pin(sweep,base,0,0,0,1.12)
 }
 // Over-centre catch at the neck seal split. Wrap the lever around the
 // inclined seat so that its heel stands clear of the fabric overlap.
 const catchAt=(x,h,d)=>seat(.37-x/171,(h-41)*.001,(6+d)*.001)
 const plate=(x,w,h)=>(a,[d,k])=>catchAt(x+w*k*square(sin(a)),h*k*square(cos(a)),d)
 sweep('rubber',deep,12,[[-3,1],[1,1],[1,0]],plate(0,26,6.6))
 sweep('clasp','696b68',12,[[.8,1],[4.5,1],[5,.91],[5,0]],plate(-14,10.5,6.3))
 sweep('alloy','a9aca6',12,[[.5,1],[4.9,1],[5.6,.92],[5.6,.67],[1,.67]],plate(16,9,6))
 sweep('clasp','81837f',12,[[4.4,1],[7.6,1],[8.3,.93],[8.3,0]],plate(-1.5,17.5,5))
 sweep('stud',rim,8,[[4.7,1],[8.9,1],[9.2,.8],[9.2,0]],plate(14.2,2.3,5.5))
 pin(sweep,catchAt,-13,0,8.3,.84)
}

function arm(sweep,far,visor){
 const b=chin+(visor?0:travel),c=cos(b),s=sin(b)
 // The pressed channel is a rigid half hoop. Its centre line is outside
 // even the crown's largest radius throughout the 100 degree travel.
 const point=(a,[w,d])=>{
  const l=sin(a),r=max(.0098,(.210+d*.001)*cos(a)),theta=b+bend(a)
  const c=cos(theta),s=sin(theta)
  const cam=max(0,(cos(a)-.27)/.73)
  const x=Math.sign(l)*.1885*Math.sqrt(1-cam**1.43)+d*.001*l
  return [x,y0+r*c-.001*w*s,z0+r*s+.001*w*c]
 }
 const silver='a09f9a'
 if(far)sweep('armature',silver,16,[[-5.5,0],[5.5,0]],point,arc)
 else{
  // A 1.2 mm web between two rolled edges. The detents interrupt the
  // upper flange only. Use denser stations at the hinge, in mm from
  // the spindle, to cut three notches without subdividing the hoop.
  const wall=[[-5.5,-1.5],[-5.5,.98],[-4.95,1.5],[-3.9,1.5],[-3.4,-.3]]
  const lip=wall.map(([w,d])=>[-w,d]).reverse()
  const channel=[...wall,...lip,wall[0]]
  const light=(_,[w,d])=>d< -1?.45:d<0?.42:1
  const end=acos(55/210)
  sweep('armature',silver,48,channel,point,{a:-end,b:end,light})
  for(const side of [-1,1]){
   const marks=[10,14,15,17,18,21,22,24,25,28,29,31,32,34]
   const station=(t,p)=>{
    const j=side<0?t:marks.length-1-t
    const [w,d]=p
    const notch=w>3.4&&d>0&&(j%4===2||j%4===3)
    return point(side*acos(marks[j]/210),notch?[w,-.12]:p)
   }
   sweep('armature',silver,marks.length-1,channel,station,{b:marks.length-1,light})
   // Two through slots with rounded ends. Sweep the flanges, leaving
   // the web open, then return each aperture down to the back face.
   for(const r of [34,44.5]){
    const a=side*acos(r/210),b=side*acos((r+10.5)/210)
    for(const rail of [wall,lip])sweep('armature',silver,1,rail,point,{a:min(a,b),b:max(a,b),light})
    const slot=(u,[d,k])=>{
     const w=square(sin(u)),h=square(cos(u))
     const along=k?4*h:5.25*Math.sign(h)
     const edge=abs(w)>.9?Math.sign(w):w*.68
     const width=k?w*1.55:edge*(d< -1?5.5:3.4)
     return point(side*acos((r+5.25-side*along)/210),[width,d])
    }
    sweep('armature',silver,8,[[-.3,0],[-.3,1],[-1.5,1],[-1.5,0]],slot,
     {a:PI/8,b:PI/8+2*PI,light:(_,[d,k])=>d< -1?.16:k?.25:.42})
   }
  }
 }
 // Weld the tangs to bored eyes underneath the retaining washers.
 // Even the flat of the polygonal bore clears the 8.5 mm spindle.
 if(!far)for(const side of [-1,1]){
  sweep('armature',steel,14,[[187,11.45],[190,11.45],[190,9.4],[187,9.4],[187,11.45]],
   (a,[x,r])=>[side*x*.001,y0+r*.001*cos(b-side*a),z0+r*.001*sin(b-side*a)])
 }
 if(visor&&!far){
  // The flexible lower glazing bead seats in the channel when shut.
  // At the temples the pressure plate takes over from the bead.
  sweep('rubber','303736',48,[[0,-4],[.5,-3.5],[1,-2],[1,2],[0,3]],(a,[t,w])=>{
   const inside=polar(a,b+bend(a)+w*.005,-.006)
   return point(a,[w,-2.35]).map((q,i)=>mix(inside[i],q,t))
  },{a:-1.40,b:1.40})
 }
 // Spring cassette, keeper and a folded claw on the moving hoop.
 const base=mount(point(0,[0,0]),[-1,0,0],[0,-s,c])
 function block(kind,col,w,h,y,z,d){
  sweep(kind,col,far?8:12,far?[[z,1],[d,1],[d,0]]:[[z,.86],[z+.7,1],[d-.75,1],[d,.9],[d,0]],
   (a,[depth,k])=>base(k*w*square(sin(a)),y+k*h*square(cos(a)),depth))
 }
 block('clasp','666c6b',14,9,-2,1.72,6)
 if(far)return
 // The tongue fits between the rails and enters the spring box.
 block('clasp','777a77',18,2.35,0,.05,2.65)
 block('stud','c1c4bf',10.5,2.2,5,5.4,8.2)
 block('rubber',deep,4.6,5,-2,5.8,6.7)
 block('alloy','a0a9ab',3.45,8,-4,6.3,9.6)
 block('stud',rim,4.9,2.8,-11.8,2,10)
 for(const k of [-1,1])pin(sweep,base,9*k,-3.5,6,.77)
}

function ports(sweep,far){
 // Quarter-turn dust cap in an indexed flange on the aft access panel.
 const at=mount([0,-.286,-.023],[1,0,0],[0,-.19,.982])
 const socket=(a,[d,r])=>at(r*sin(a),r*cos(a),d)
 if(far){
  sweep('metal',steel,10,[[-5,22],[9,21],[9,0]],socket)
  return
 }
 sweep('shell','cfd2d0',32,[[-8,27],[3,27],[5,24],[5,22]],socket,{smooth:true})
 sweep('rubber',deep,32,[[5,22],[6,21],[6,0]],socket)
 for(let i=0;i<3;i++){
  const a=i*2*PI/3+.17
  sweep('alloy','adb6ba',12,[[5.6,21],[8,21],[9,20],[9,17],[6,16]],socket,{a,b:a+1.84})
 }
 sweep('clasp','505559',24,[[5.9,14],[10,14],[11,13],[11,0]],socket)
 sweep('stud','9ea6a7',12,[[10.5,1],[12,1],[13,.82],[13,0]],
  (a,[z,k])=>at(10*k*sin(a),3*k*cos(a),z))
 for(const s of [-1,1]){
  // An oval counterbore with a narrow rolled rim. Derive both axes
  // on the curved cheek rather than projecting the fitting onto a plane.
  function pad(a,t,r=0){
   const A=s*a,p=jaw(A,t,r)
   const unit=q=>{const v=q.map((x,i)=>x-p[i]);return v.map(x=>x/Math.hypot(...v))}
   return mount(p,unit(jaw(A-.0001,t,r)),unit(jaw(A,t+.0001,r)))
  }
  const port=pad(.953,.32)
  const hole=(a,[z,r])=>port(1.81*r*sin(a),r*cos(a),z)
  sweep('clasp','666c70',20,[[-2,7],[.8,7],[1.5,6.5],[1.5,5.9]],hole)
  sweep('alloy',rim,20,[[1.5,5.9],[3.6,5.6],[4,5],[4,4.3],[3.4,3.9]],hole)
  sweep('rubber',deep,20,[[3.4,3.9],[.64,3.3],[.64,0]],hole)
  for(const k of [-1,1])pin(sweep,port,k*15.5,0,-.36,.78)
  const plug=pad(s>0?1.29:1.19,s>0?.31:.55)
  const tap=(a,[z,r])=>plug(r*sin(a),r*cos(a),z)
  sweep('rubber',seal,16,[[-1,7],[1.2,7],[1.2,0]],tap)
  sweep('stud',rim,12,[[1,6.1],[2.8,5.9],[3.6,5.2],[3.6,0]],tap)
  sweep('clasp','535755',6,[[3.5,2.8],[3.8,2.4],[3.8,0]],tap)
  // A square spring clip secures each lower corner of the overlap.
  const clip=pad(PI-skirt(.26)-.076,.26)
  const plate=(a,[h,k])=>clip(9.5*k*Math.sign(sin(a))*abs(sin(a))**.36,
   7.3*k*Math.sign(cos(a))*abs(cos(a))**.36,h)
  sweep('clasp','525b5d',12,[[-1,1],[1,1],[1.6,.87],[1.6,0]],plate)
  sweep('alloy','b2b9b9',12,[[1.5,.78],[3,.76],[3.5,.65],[3.5,0]],plate)
  pin(sweep,clip,0,0,3.5,.76)
  // Black gasket around a recessed blanking plug on the aft pressing.
  const vent=pad(1.969,.48,.006)
  const blank=(a,[h,r])=>vent(r*sin(a),r*cos(a),h)
  sweep('clasp','73746f',20,[[-2.5,14.5],[.6,14.1],[1.1,13.3],[1.1,11]],blank)
  sweep('rubber',deep,20,[[1,13],[2.4,12.3],[2.5,11],[1,9.8]],blank,{smooth:true})
  sweep('clasp','565855',20,[[.9,10.2],[1.3,9.4],[1.3,0]],blank)
 }
}
