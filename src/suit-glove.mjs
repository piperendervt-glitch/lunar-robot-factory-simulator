// Hand axes are fixed to the quick disconnect. +Y points towards the thumb,
// +X towards the knuckles on the right glove. Distances in metres.
import * as T from 'three'
import {patch,section,round,chalk,seal,alloy} from './suit-cut.mjs'
import {panel,sleeve} from './suit-cloth.mjs'
import {courses,weave} from './suit-weave.mjs'

export const forearmLength=.239
const {sin,cos,PI,abs,exp,max,min}=Math,turn=2*PI
const V=(...args)=>new T.Vector3(...args)
// Linear reflectance before contact and dust: knit .063, cap .53.
const charcoal='474747',binding='797875',tips='c2c2bf'
const fade=x=>exp(-x*x)
// A physical knuckle spreads the turn over a finite span. Tangents at
// a single knot would roll the inside of the tube through itself.
const axisAt=(line,t,w)=>line.getPointAt(min(1,t+w)).sub(line.getPointAt(max(0,t-w))).normalize()

// Continue the sleeve above the elbow in first person. Leave the elbow,
// cuff display, service tool and both grips in their original frames.
function raisedSleeve(parts,side){
 const line=new T.CatmullRomCurve3(side<0?[
  V(0,0,-.06),V(-.013,.032,.068),V(-.075,.12,.111),V(-.25,.236,.124),V(-.53,.34,.125)
 ]:[
  V(0,0,-.06),V(0,.01,.124),V(-.073,.103,.27),V(-.14,.22,.355)
 ])
 // Remap the baked upper arm by arc length. Remove the mean radius
 // of each course so that the curve controls the broad silhouette.
 const cut=panel('upper',side,false,false,true)
 const rows=68,frames=Array.from({length:rows+1},(_,j)=>{
  const axis=axisAt(line,j/rows,.14),u=V().crossVectors(V(0,1,0),axis).normalize()
  const row=min(Math.floor(cut.m*.69),max(0,j-9))
  let radius=0
  for(let i=0;i<cut.n;i++){
   const [x,y]=cut.point(i,row)
   radius+=Math.hypot(x,y)/cut.n
  }
  return [line.getPointAt(j/rows),axis,u,V().crossVectors(axis,u),row,radius]
 })
 const edge=t=>(side<0?.6:.86)+.028*sin(13*t+.24)
 function point(a,t,j,lift=0){
  const [c,axis,u,v,row,base]=frames[j],x=cos(a*turn),y=sin(a*turn)
  const [dx,dy,,ao]=cut.point((a-.375)*cut.n,row)
  const fold=(Math.hypot(dx,dy)-base)*T.MathUtils.smoothstep(t,.11,.25)
  const seam=fade((a-edge(t))/.014)
  const r=.057+.027*T.MathUtils.smoothstep(t,0,.12)+.011*t+.92*fold-.0014*seam+lift
  const p=c.clone().addScaledVector(u,x*r).addScaledVector(v,y*r)
   .addScaledVector(axis,.009*sin(PI*t)*(x-.8*y))
  return [...p,max(.24,ao+max(-.035,23*fold)-.23*seam)]
 }
 // Put the UV cut on the same meridian as the rolled upper-arm panel.
 const upper=patch('cloth',chalk,cut.n,rows,(a,t,j)=>point((a+.375)%1,t,j),true)
 parts.push(courses(upper,'upper',side,cut.n,rows))
 const hem=[[-.009,0,.52],[-.008,.002,.85],[-.006,.0029,1],
  [.002,.0028,.93],[.004,.0022,.64],[.007,.0029,1],[.009,.002,.91],[.011,0,.56]]
 parts.push(patch('cloth','d9d7cd',hem.length-1,rows,(u,t,j)=>{
  const [delta,h,l]=hem[Math.round(u*(hem.length-1))]
  const p=point(edge(t)+delta,t,j,h)
  p[3]=l
  return p
 }))
 for(let j=0;j<rows;j++){
  parts.push(patch('cloth','d8d6ce',1,2,(u,v)=>{
   const at=k=>point(edge(k/rows)+.003+.002*u,k/rows,k,.0031)
   const a=at(j),b=at(j+1)
   return [...[0,1,2].map(k=>a[k]+(.14+.64*v)*(b[k]-a[k])),.71+.29*sin(PI*v)]
  }))
 }
}

// Inner wrist facing. Gather the extra length below the turn-back
// where the wearer flexes the hand and presses a tool into the palm.
function wristFacing(parts,side){
 const cut=panel('fore',side,false,false,true)
 // Start just under the outer cuff. A small triangular tuck feeds
 // excess fabric from the seam to both sides of the flexing wrist.
 // The first 35 mm beside the bayonet carry most of the compression.
 // Give them the denser courses so the fold can turn up towards the cuff.
 const joint=t=>.386+.063*sin(5*t-.15)
 function coords(u,t){
  const x=2*u-1
  return [(side>0?.38:.63)+x*.184,(.25+t*(.4+.6*t)*(13.6-3*x*x+1.9*x))/cut.m]
 }
 function welt(u,t,thread=0){
  const [a,b]=coords(u,t),x=2*u-1,y=b*cut.m*7.8
  const lip=(d,w)=>fade(d/w)-.41*fade(d/(.55*w)-1.98)
  const gather=10.3*lip(y-16-25*x+9*x*x,4.52)*fade((x-.33)/.43)
   +9.6*lip(y-10+23*x-6*x*x,4.87)*fade((x+.38)/.46)
   +7.4*lip(y-32+15*x-14*x*x,4.95)*fade((x+.085)/.31)
   +5.6*lip(y-57-19*x,6.9)*fade((x+.25)/.58)
   +5.4*lip(y-15+22*x,3.31)*fade((x-.43)/.29)
  const d=u-joint(t)-.033
  const pucker=1.6*fade(d/.12)*sin(y*.54-5*d+1.4*sin(14*t))
  const edge=max(abs(x),abs(2*t-1))
  const lift=(1-edge**12)*(5+gather+pucker)-2*edge**24
  const light=max(.22,1+max(-.037,.093*min(2,gather+pucker))-.37*edge**16-.26*fade((edge-.91)/.035))
  return cut.point(a*cut.n,b*cut.m,lift+thread,light)
 }
 const n=60,m=44,x=[0,1,1,0,1,0],y=[0,0,1,0,1,1]
 const facing=patch('cloth',chalk,n,m,(u,v)=>welt(u,v))
 parts.push(weave(facing,'fore',side,i=>{
  const cell=Math.floor(i/6)
  return coords((cell%n+x[i%6])/n,(Math.floor(cell/n)+y[i%6])/m)
 }))
 const turnback=[[0,-1.1,.69],[.015,1.44,.85],[.05,2.13,1.1],[.059,1.65,.58],[.077,-.74,.8]]
 parts.push(patch('cloth','d5d4cd',4,m,(u,t)=>{
  const [a,h,l]=turnback[Math.round(4*u)]
  const p=welt(joint(t)+a,t,h)
  p[3]*=l
  return p
 }))
 for(let j=0;j<17;j++)parts.push(patch('cloth','a9aaa1',1,1,(u,v)=>{
  const t=.064+.05*j+.032*v
  return welt(joint(t)+.05+.006*u,t,2.38)
 }))
}

export function forearmParts(far,side,tape,raised=false,fallen=false){
 const parts=sleeve(far,side,tape,fallen)
 if(raised){
  raisedSleeve(parts,side)
  wristFacing(parts,side)
 }
 // Insulated outer cuff covers the bayonet. Only the turned lip and
 // the black elastomer gasket are exposed on the hand side.
 const n=far?10:40
 parts.push(section('rubber',seal,n,far?[[-.24,.056],[-.231,.063],[-.202,.065]]:[
  [-.241,.046],[-.24,.056],[-.237,.0595],[-.232,.0595],
  [-.231,.063],[-.219,.063],[-.205,.063],[-.201,.055]]),
 section('cloth',chalk,n,far?[[-.224,.064],[-.22,.071],[-.203,.072]]:[
  [-.224,.062],[-.224,.068],[-.223,.071],[-.221,.0725],[-.219,.072],
  [-.218,.0715],[-.217,.072],[-.214,.073],[-.212,.073],[-.21,.067],[-.205,.064]],1,
  ([x,y,z],a)=>{
   const p=far?0:sin(a*6+side)*.0008+sin(a*11-41*z)*.0005
   return [x+p*cos(a),y+p*sin(a),z+.77*p,z===-.218?.52:.93+p*89]
  }))
 if(!far)parts.push(section('metal',alloy,n,[
  [-.233,.058],[-.232,.064],[-.231,.0655],[-.227,.0655],[-.226,.064],
  [-.225,.063],[-.224,.064],[-.222,.0655],[-.22,.063]]))
 return parts
}

// Three bending zones. The compressed side gathers, but the facing
// stretches uninterrupted over the back of each knuckle.
function digit(parts,far,side,curve,radius,index,roll=0){
 const first=parts.length
 const thumb=index===4,n=far?6:thumb?36:28
 const frame=t=>{
  const axis=axisAt(curve,t,index===3?.18:.13),u=V().crossVectors(axis,V(0,1,0)).normalize()
  return {c:curve.getPointAt(t),axis,u,v:V().crossVectors(axis,u)}
 }
 function point(f,a,r,depth,light){
  const p=f.c.clone().addScaledVector(f.u,radius*r*cos(a)).addScaledVector(f.v,radius*r*sin(a))
   .addScaledVector(f.axis,depth)
  return [side*p.x,p.y,p.z,light]
 }
 const phase=1.7*index+.34*side
 const pip=.401+.032*sin(phase),dip=.626+.018*cos(phase)
 // Arc length, fitted radius, local excess at flexion. Keep a straight
 // length of the fourchette between the articulations even when bent.
 const textile=far?[[0,.79],[.44,1],[.79,1.06]]:[
  [0,thumb?1.06:.48],[.078,thumb?1.34:1.11],[.14,thumb?1.31:1.09,.053],
  [.169,thumb?1.27:1.085,-.088],[.2,thumb?1.19:1.081,.061],[.251,1.063],
  [pip-.071,1.035],[pip-.04,1.038,.105],[pip-.016,1.04,.024],
  [pip+.009,1.04,-.129],[pip+.036,1.037,.046],[pip+.065,1.027],
  [dip-.071,.995],[dip-.028,.996,.05],[dip,.997,-.087],
  [dip+.024,.996,.062],[dip+.049,.998],[.718,1.012],[.737,.985],
  [.756,1.081],[.774,1.069],[.787,.917]]
 const clothFrames=textile.map(([t])=>frame(t))
 function skin(a,j,h=0,offset=0){
  const [t,r,ease=0]=textile[j],back=cos(a+roll),f=clothFrames[j]
  if(far)return point(f,a,r,0,1)
  // The inner dart takes up most of the slack. The outside stretches
  // over the knuckle, so the pinch fades before it reaches the back.
  const flex=max(0,-back)
  const gather=(.47+.77*flex**1.4-.31*back)*(.91+.16*sin(a+phase+8*t))*(thumb?.65:.91)
  const seam=back-.437-.053*sin(5*t+phase)
  const cord=fade(seam/.137),channel=fade((seam-.187)/.118)
  const w=r+ease*gather+(thumb?.042:.066)*cord-.034*channel+.028*sin(4*a+4*t+phase)
  const bias=(thumb?.0023:.0032)*sin(a+roll)*sin(7*t+phase)+.00062*cos(2*a+phase+10*t)
  const lip=.00041*sin(a*7+phase)+.00027*sin(a*12-phase)
  const shade=j===18?.71:j===21?.4:1
  const light=(1+max(-.08,min(0,ease)*.6*gather)+.21*cord-.07*channel)*shade
  return point(f,a,w+h,bias+(j>=17?lip:0)+offset,light)
 }
 parts.push(patch('glove',charcoal,n,textile.length-1,(u,v,j)=>skin(u*turn*side,j),true))
 // Each resin cap has a slightly flattened contact face. Its base
 // is tucked under the fabric, with a narrow dark line at the lip.
 const dome=far?[[.72,.94],[1,.93],[1,.36,.87],[1,.025,.95]]:[
  [.69,.81],[.76,.95],[.82,.973],[1,.945],[1,.86,.31],[1,.68,.6],
  [1,.47,.8],[1,.25,.908],[1,.025,.942]]
 const capFrames=dome.map(([t])=>frame(t))
 parts.push(patch('resin',tips,n,dome.length-1,(u,v,j)=>{
  const [,r,h=0]=dome[j],a=u*turn*side
  const inside=max(0,-cos(a+roll))
  const contact=inside**2*(.5+.5*cos(3*a+index))
  const occlusion=thumb?0:max(0,index===0?-sin(a):index===3?sin(a):abs(sin(a)))**5
  return point(capFrames[j],a,r*(1-.113*inside**3),radius*(h-.088*inside*r),
   far?.96:j<2?.48:j===2?.95+.046*sin(5*a+index):1+.025*sin(4*a+index)-.07*inside-.12*contact-.19*occlusion*r)
 },true,'end'))
 parts[first][1].userData.digit=index
 if(far)return
 // Locate the return on the actual polygon edge. At the raised side
 // seam, sampling a smooth arc can leave a yarn above the cloth.
 function returnedEdge(a,lift,offset=0){
  const k=a*n/turn,j=Math.floor(k)
  const p=skin(j*turn/n,19,lift,offset),q=skin((j+1)*turn/n,19,lift,offset)
  return p.map((v,i)=>v+(q[i]-v)*(k-j))
 }
 for(let i=0;i<n;i++){
  parts.push(patch('glove','797875',2,1,(u,v)=>{
   const a=turn*side*(i+.14+.69*u)/n
   const p=returnedEdge(a,.048*sin(u*PI)-.012,.00086*(v-.5))
   p[3]=.9
   return p
  }))
 }
 // Fraying is strongest beside the two long seams. Give paired fibres
 // a common root and split the broken ends in different directions.
 for(let k=0;k<14;k++){
  const theta=k<2?(k?1:-1)*1.12-roll:k*2.4+.63*phase
  for(let l=0;l<(k<2?4:1+k%2);l++){
   const seed=8.34*k+2.79*l+phase,drift=sin(seed)
   // The thumb welt is folded tightly under the cap. Long, straight
   // wisps here used to project tiny spikes onto the trouser front.
   const length=(thumb?.28:1)*(.0033+.00156*cos(1.7*seed)+(k<2?.002:0))
   const a=theta+l*.023,root=V(...returnedEdge(a,-.024))
   const axis=V(...returnedEdge(a+.095*drift,.051+.035*drift,length)).sub(root)
   const radial=V(...returnedEdge(a,.1)).sub(root)
   const tangent=V().crossVectors(axis,radial).normalize()
   radial.crossVectors(tangent,axis).normalize()
   parts.push(patch('cloth',binding,5,2,(u,t)=>{
    const thickness=.000235*(1-.77*t)
    const bow=t*(1-t)*.49*axis.length()
    const p=root.clone().addScaledVector(axis,t)
     .addScaledVector(radial,bow+thickness*cos(turn*u))
     .addScaledVector(tangent,thickness*sin(turn*u))
    return [...p,1.2+.44*t]
   },true))
  }
 }
}

// The back protector is a second piece of cloth. Its edges turn
// down inside the dark glove along two parallel lines of stitching.
function palm(parts,far,side,holding){
 const profile=far?[[99,11,51],[79,28,58],[39,37,54],[1,48,52],[-20,47,51]]:[
  [99,10,51],[93,19,55],[87,24,57],[82,28,58],[75,30,58],[69,32,57],[64,33,57],
  [58,32,56],[52,34,56],[46,35,55],[38,38,54],[32,37,53],[26,40,53],
  [22,41,53],[18,44,52],[14,43,51],[11,46,52],[7,47,53],[-4,48,52],[-24,46,47]]
 function surface(j,a,h=0){
  const [d,w,b]=profile[j],x=cos(a),y=sin(a),knuckle=max(0,d-44)/55
  const shift=holding?max(0,min(d*.19,9)):0
  const fold=far?0:sin(PI*j/(profile.length-1))*(1.36*sin(4*a+d*.11)+.78*cos(7*a-d*.075))
  const z=-d+(8*y*y-6*y)*knuckle+fold+3*y*sin(d*.082)
  return [.001*side*(shift+(w+h+fold)*round(x,.79)),.001*(b+h+fold)*round(y,.79),.001*z,.91+fold*.08]
 }
 parts.push(patch('glove',charcoal,far?10:40,profile.length-1,(u,v,j)=>surface(j,u*turn*side),true,'start'))
 const n=far?6:26,m=far?2:14
 function shield(u,v,offset=0){
  const p=2*u-1,q=2*v-1
  const a=side*p*(1.013-.206*q**4-.049*q)
  const edge=max(abs(p),abs(q))
  // A dart drawn in from the thumb side lets the hand close without
  // stretching the reinforcement. Leave the hem tight on all sides.
  const dart=q+.23*side*p-.22*p*p+.1
  const pinch=fade((side*p-.31)/.76)*(4.6*fade((dart-.18)/.22)-3.6*fade(dart/.122))
  const pull=2.9*fade((q+.4-.24*p*side)/.14)*fade((side*p+.53)/.47)
  const relief=pinch-pull+1.3*sin(7*a+q*2)*sin(5*q-a)
  const height=far?3.5:5.1+relief*(1-edge**8)-6*edge**14+offset
  const result=surface(far?Math.round(v*2)+1:Math.round(m*v)+3,a,height)
  result[2]+=(.0032*(1-p*p)**2*(-q)+.0015*sin(4*a-q))*(1-edge**8)
  result[3]*=far?.91:.98-.32*fade((edge-.88)/.046)-.62*edge**26
  return result
 }
 parts.push(patch('pad','d5d3ce',n,m,(u,v)=>shield(u,v)))
 if(far)return
 // Fold the binding under each long edge from knuckles to cuff.
 const welt=[[0,-.32],[.015,1.1],[.032,1.7],[.052,.75],[.069,-.25]]
 for(const sign of [-1,1])parts.push(patch('glove','898784',4,m-2,(u,v,j)=>{
  const [inset,h]=welt[Math.round((sign<0?u:1-u)*4)]
  return shield(sign<0?inset:1-inset,(1+j)/m,h-2*(2*v-1)**12)
 }))
 for(const row of [1,m-1])for(let i=0;i<23;i++){
  const start=(i+.65)/24,end=start+.023
  parts.push(patch('cloth','9b9996',2,2,(u,v)=>{
   const p=shield(start+(end-start)*u,row/m,.31+.62*sin(v*PI))
   p[2]+=(v-.5)*.00106
   return p
  }))
 }
}

export function gloveParts(far,side,holding=false){
 const parts=[]
 palm(parts,far,side,holding)
 for(let i=0;i<4;i++){
  const y=.0435-i*.029,r=[.0146,.0149,.0145,.0132][i]
  const length=(holding?[.09,.1,.094,.08]:[.09,.102,.095,.08])[i]
  const d=.082-i*.002,arc=.025+r*1.05
  // Hold the 50 mm handle with the palm, then wrap the PIP and DIP
  // around it. In free space the little finger closes first.
  const bend=(side>0?[[0,17,36],[4,30,48],[17,54,79],[30,68,98]]:
   [[10,23,41],[6,34,57],[9,49,69],[15,56,83]])[i]
  const controls=holding?[0,.23,.5,.75,1].map(u=>{
   const a=length*u/arc
   return V(arc*cos(a)-.044,y,-.084-arc*sin(a))
  }):[V(.003,.9*y,-d)]
  if(!holding)for(let j=0;j<3;j++){
   const a=bend[j]*PI/180
   const extent=length*[.405,.27,.325][j]
   const splay=y*[.24,.14,.16][j]
   controls.push(controls[j].clone().add(V(-extent*sin(a),splay,-extent*cos(a))))
  }
  digit(parts,far,side,new T.CatmullRomCurve3(controls),r,i)
 }
 const thumb=holding?[
  [-.008,.025,-.025],[-.041,.049,-.042],[-.073,.047,-.048],[-.086,.033,-.066]
 ]:[
  [-.01,.028,-.03],[-.021,.059,-.054],[-.039,.081,-.077],[-.059,.085,-.101]
 ]
 digit(parts,far,side,new T.CatmullRomCurve3(thumb.map(p=>V(...p))),.0175,4,PI*(holding?.75:.5))
 return parts
}

// Local contact mask before either the arm transform or the first-person
// grip is applied. +X (mirrored for the left glove) is the protected back.
export function gloveDust(x,y,z,side,resin){
 const palm=T.MathUtils.smoothstep(-side*x,-.009,.032)
 const reach=T.MathUtils.smoothstep(-z,.012,.085)
 const grain=.76+.16*sin(195*x+97*y-120*z)+.08*cos(347*y-241*z)
 // Keep most of the crown clean. The thumb and fingertips rub at
 // their ends, the base of the palm at the heel of the hand.
 const tip=T.MathUtils.smoothstep(-z,.135,.18)
 const thumb=T.MathUtils.smoothstep(y,.055,.079)
 const rub=palm*(.14+.86*max(tip,thumb))
 return reach*grain*(resin?.018+.35*rub**2:.014+.27*palm**2)
}
