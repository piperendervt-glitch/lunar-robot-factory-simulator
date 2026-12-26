import * as T from 'three'
import {box as B,rod as R,group} from './mesh.mjs'
import {chartsBack} from './suit-folds.mjs'
import {webbing} from './suit-weave.mjs'
import {patch,rigid,section,ivory,alloy} from './suit-cut.mjs'

const {PI,sin,cos,exp,abs,max,min}=Math
const bell=x=>exp(-x*x)
const graphite='333737'
const point=(x,y,z)=>new T.Vector3(x,y,z)

// Locations on the pressure hatch are in its own frame. The enclosed
// supply couplers and the load straps have to reach the upper torso.
const hinge=new T.Matrix4().makeRotationX(-PI/120).setPosition(0,-.177,.025)
export const inlet=s=>point(s*.213,-.081,.012).applyMatrix4(hinge)

// One unbroken webbing strap, clamped to the back plate, folded over
// the shoulder yoke and anchored to the belt at the front. Keep the
// tape's width across the body as it turns over the shoulder.
function brace(far,s){
 const path=new T.CatmullRomCurve3([
  [136,-186,251],[139,-165,331],[154,-138,375],[165,-119,391],
  [174,-89,398],[181,-45,407],[182,10,410],[178,64,407],
  [168,100,402],[160,125,394],[151,144,381],[146,155,357],
  [140,160,316],[133,161,274],[133,159,214],[134,157,140],
  // Let both tails run under the belt. The right-hand web used to
  // end on the chest, 15 mm short of the overlap in the standing cut.
  [127,152,89],[118,146,50+s*6],[111,133,-13]
 ].map(([x,y,z])=>point(s*x,y,z).multiplyScalar(.001)))
 const shape=far?[[-12,-3],[12,-3],[12,3],[-12,3]]:
  [[-11,-3,.58],[11,-3,.58],[12.5,-1.5,.7],[12.5,1.5,.77],[11.7,2.55,.92],
   [10.3,2.8,1],[9.5,2.45,.74],[8.6,2.8,.97],[0,3,1],[-8.6,2.8,.97],
   [-9.5,2.45,.74],[-10.3,2.8,1],[-11.7,2.55,.92],[-12.5,1.5,.77],[-12.5,-1.5,.7]]
 const steps=far?14:88
 const curve=Array.from({length:steps+1},(_,j)=>{
  const u=j/steps,d=path.getTangentAt(u)
  // Camber each edge down along the sloping shoulder and the rib cage.
  const outside=point(s*.47,-d.z,d.y)
  const across=outside.clone().cross(d).normalize()
  return [path.getPointAt(u),across,d.cross(across)]
 })
 const [kind,g]=patch(far?'cloth':'webbing','c2c5c5',shape.length,steps,(u,v,j)=>{
  const [w,h,l=1]=shape[Math.round(u*shape.length)]
  const [p,t,n]=curve[j]
  // Press the welt flat over the padded yoke. A raised channel here
  // casts a second knife-edge shadow at shallow incidence.
  const crown=T.MathUtils.smoothstep(p.z,.26,.37)
  const lap=p.y>.1?T.MathUtils.smoothstep(p.z,.158,.166)*(1-T.MathUtils.smoothstep(p.z,.21,.224)):0
  const height=h>0?h+crown*(2.75-.005*w*w-h)+2.2*lap:h
  const shade=1-.35*bell((p.z-.224)/.018)-.32*bell((p.z-.087)/.017)
   -(p.y>.1?.22*bell((p.z-.158)/.006):0)
  return [...p.clone().addScaledVector(t,w*.001).addScaledVector(n,height*.001).toArray(),l*shade]
 },true)
 // The distant four-sided section has hard corners at its selvedges.
 if(far)g.computeVertexNormals()
 else webbing([kind,g],shape.length,(i,j)=>[1000*path.getLength()*j/steps,shape[i%shape.length][0]])
 return [kind,g.applyMatrix4(hinge.clone().invert())]
}

export function hatch(far){
 const parts=[rigid('rubber',()=>B(0,.001,.114,.357,.053,.40,graphite,.018,far?0:.009)),
  rigid('metal',()=>B(0,-.021,.109,.375,.021,.406,alloy,.009,far?0:.004))]
 for(const s of [-1,1]){
  parts.push(brace(far,s))
  // The load spreader bears against the padded back at the waist.
  parts.push(section('cloth','b4b3aa',far?10:20,far?[
   [-.074,.014,.005],[-.051,.031,.052],[.25,.032,.042],[.303,.016,.005]]:[
   [-.074,.014,.005],[-.066,.026,.047],[-.058,.034,.051],[-.04,.036,.052],[-.008,.036,.051],
   [.009,.036,.047],[.015,.034,.044],[.021,.036,.046],[.155,.032,.043],
   [.234,.035,.045],[.251,.034,.043],[.256,.032,.041],[.262,.034,.044],
   [.28,.033,.043],[.296,.027,.037],[.302,.018,.031],[.303,.009,.005]
  ],.6,([x,y,z])=>[x+s*.147,y+.021,z,.97-.26*bell((z-.015)/.005)-.31*bell((z-.256)/.006)]))
  parts.push(rigid('cloth',()=>B(s*.132,.042,-.023,.099,.094,.064,'bcbcb6',.022,far?0:.012)))
  if(!far){
   const [kind,g]=rigid('metal',()=>group([s*.133,.16,.224],-s*.44,()=>{
    for(const z of [-.016,.016])B(0,.008,z,.036,.007,.005,alloy,.002,.001)
    for(const k of [-1,1])B(k*.016,.002,0,.005,.017,.036,alloy,.002,.001)
    B(0,.007,-.002,.032,.006,.007,'797d7b',.002,.001)
   }))
   parts.push([kind,g.applyMatrix4(hinge.clone().invert())])
  }
 }
 return parts
}

// The three overlapping garment pieces form one closed outer envelope.
// Courses are specified in mm at the pressure hatch. Roll the far edge
// down towards the emergency oxygen cowl, out of the helmet's sweep.
function skin(far){
 const mirrored=list=>[...list.slice(1).reverse().map(x=>-x),...list]
 const back=far?[-190,0,190]:mirrored([0,18,20,22,24,27,30,35,42,50,57,69,80,92,102,110,117,124,130,136,142,148,
  153,156,158,159.3,160,160.7,162,165,174,182,190])
 const side=far?[0,1]:[0,.065,.11,.127,.14,.15,.16,.18,.21,.24,.31,.4,.52,.62,.71,.8,.89,.95,.98,1]
 const levels=far?[-299,-264,-172,-158,-147,-65,37,146,160,171,248,304,343]:
  [-299,-298,-295,-289,-282,-273,-265,-249,-230,-227,-225,-223,-220,-212,-198,-186,-179,-172,-168,-165,
  -162,-159,-156,-154,-152,-149,-145,-140,-134,-127,-119,-109,-96,-80,-70,-60,-48,-36,-24,-12,0,
  14,23,32,40,46,50,61,70,78,91,101,111,119,126,132,137,141,145,148,151,154,157,159,161,163,166,
  171,177,183,191,200,211,224,239,247,255,271,283,289,292,294,296,298,302,310,318,325,331,335,339,342,343]
 const ring=[]
 function corner(s,t,quadrant){
  const steps=far||t===1?3:6
  for(let i=1;i<steps;i++){
   const a=PI/2*(quadrant+i/steps)
   ring.push([s,t,cos(a),sin(a),100])
  }
 }
 for(const x of back)ring.push([x/190,0,0,-1,abs(x)-160])
 corner(1,0,3)
 for(const v of side)ring.push([1,v,1,0,(v-.15)*140])
 corner(1,1,0)
 for(const x of far?[1,0,-1]:[1,.75,.5,.25,0,-.25,-.5,-.75,-1])ring.push([x,1,0,1,100])
 corner(-1,1,1)
 for(const v of side.slice().reverse())ring.push([-1,v,-1,0,(v-.15)*140])
 corner(-1,0,2)
 const n=ring.length,m=levels.length-1
 const cut=T.MathUtils.smoothstep
 function skinPoint(i,j){
  const [u,v,nx,ny,seam]=ring[i],z=levels[j]
  // The spine side keeps the close fit through the plate, then curls
  // in at the shoulder and the lumbar edge. The opposite side bows out.
  const lumbar=cut(-z,100,285),cowl=cut(z,151,335)
  const front=-23-3*bell((z-151)/96)+15*lumbar+14*cut(z,241,335)
  const rear=-243+.00025*(z+54)**2+7*lumbar+9*cowl
  const width=227-8*lumbar-4*cut(z,60,156)-16*cowl
  const end=max(0,z-309,-265-z)
  const turn=34-Math.sqrt(max(0,34*34-end*end))
  const x=u*(width-39)+nx*(39-turn)
  const y=rear+39+v*(front-rear-78)+ny*(39-turn)
  // Offset the lower battery surround from the cowl's overlap. Each
  // narrow return casts its own shadow onto the next piece of cloth.
  const edge=z>0?z-156:z+158
  const blend=(1-cut(end,0,23))*(1-max(0,ny))
  const border=min(294-z,z+225)
  const line=min(abs(border),border>0?abs(seam):99)
  const fell=far?0:bell(line/1.25)
  const roll=far?0:bell((line-2.1)/1.1)
  // Roll the edge over a strip of binding. The lower panel recedes
  // gradually beneath it, keeping its outside face clear of the lip.
  const overlap=6.7*bell((edge-5)/7)-2.4*bell((edge+4)/6.5)
  const contact=bell((edge+3)/6)
  const pull=abs(x)-(z>0?124:134)
  const hem=abs(edge)
  // Pin the facing under the two fasteners. Folds develop on either
  // side of the fastening and die before meeting the panel seam.
  let loft=0,shade=0,bias=0
  if(ny===-1){
   const d=abs(x)/width
   const a=pull+(x<0?.43:.61)*hem
   const b=pull-.17*hem+9
   const darts=cut(hem,3,21)*bell(hem/76)
   const pinch=bell(pull/23)*bell(hem/31)
   loft=6.2*(1-d*d)*(1-bell(edge/30))-6*pinch+darts*
    (6.6*bell(a/11)-3.8*bell((a+13)/9)+4.1*bell(b/10)-2.6*bell((b-11)/9))
   // Overlapping centre flap opens the thermal blanket for servicing.
   // Both edges terminate under the two horizontal returns.
   if(!far){
    const flap=1-cut(abs(z),149,157)
    const k=abs(u)*190
    const selvedge=bell((k-22)/1.6)
    const field=1-cut(k,19,24)
    const swell=bell((k-82)/45)*bell((z-(x<0?-29:10))/108)
    const gather=bell((k-149)/13)*sin(.22*z+sin(.083*z+u))*cut(border,0,21)
    // A little excess cloth between the tape and each pair of clips.
    // Tension falls off into the centre of the cover. Offsetting the
    // two sides prevents each fold continuing across the opening.
    const r=k-22,t=z+(x<0?11:-9)
    let set=0
    for(const [h,slope,drag,reach] of x<0?
      [[107,-.36,3,66],[78,-.22,1.7,31],[-79,.54,2.6,46],[-107,.41,1.6,29]]:
      [[97,-.51,2.4,43],[116,-.4,1.9,49],[-49,.21,2.1,41],[-89,.36,3.4,58]]){
     const delta=t-h+slope*r+.002*r*r
     const b=delta/(6.5+abs(r)*.12)
     set+=drag*cut(r,0,17)*bell(r/reach)*(bell(b-.62)-.75*bell(b+.55))
    }
    const cap=bell((294-z)/28)*bell((k-146)/23)*sin(.23*k+.026*z)*cut(294-z,1,15)
    bias=flap*bell(k/37)*(1.7*sin(.027*z)+.75*cos(.081*z))
    // The upper charging port pulls across the bias of the cloth.
    // A broad crease decays into the seam under the cowl.
    const tug=(z-243+.42*(x+63))/15
    const portFold=bell((x+104)/45)*(bell(tug)-.65*bell(tug-1.1))
    loft+=flap*(field*(2.55+.45*sin(.06*z))-.85*selvedge+6*swell+1.77*set)
     +1.93*gather+1.7*cap+5*portFold
    shade=.62*pinch+flap*(.24*field+.20*selvedge)
     +.26*bell((x+64)/30)*bell((z-238)/37)
   }
  }else if(!far&&abs(nx)===1){
   const port=bell((y+81)/27)*bell((z-12)/27)
   const window=(1-cut(abs(z-91),41,52))*(1-cut(abs(y+121),48,57))
   // The louver frame and the hose gland stretch the side panel.
   const fold=(z+24+(y+88)*(nx<0?-.48:-.64))/17
   const tension=bell((y+118)/47)*(bell(fold-.42)-.69*bell(fold+.72))
   const run=(y+143+nx*.34*(z+154))/12
   const hemFold=bell((z+126)/35)*(bell(run)-.62*bell(run+1.68))
   const crown=(y+119-.29*(z-156))/10
   const tuck=bell((z-185)/24)*(bell(crown)-.61*bell(crown+.99))
   loft=sin(PI*v)*(1-bell(edge/18))*(2.1+7*tension+6*hemFold+4*tuck)-2.4*port-11*window
   shade=.39*port+.62*window
  }
  const h=blend*(overlap+loft+.64*fell-.35*roll)
  const level=z+.255*(y+23)*cut(z,168,309)+.12*(-y-23)*lumbar
  const light=(.83+.13*cut(z,154,166)-.11*cut(-z,157,168))*
   (1-.53*contact-.19*roll-.08*fell-.1*bell((edge-12)/2))*(1-shade)
  return [(x+nx*h+bias)*.001,(y+ny*h)*.001,level*.001,light]
 }
 const tint='dfdeda'
 const parts=[patch('cloth',tint,n,m,(u,v,j)=>skinPoint(Math.round(u*n),j),true)]
 // Unwrap only the flat-cut rear panel. The side walls, rolled corners
 // and end caps have no map. Each triangle belongs to one cut.
 if(!far){
  const [x,y]=chartsBack
  const g=parts[0][1],uv=new T.BufferAttribute(new Uint16Array(g.attributes.position.count*2),2,true)
  const di=[0,1,1,0,1,0],dj=[0,0,1,0,1,1]
  for(let j=0;j<m;j++)for(let i=0;i<back.length-1;i++)for(let k=0;k<6;k++){
   const u=x+.5+299+levels[j+dj[k]],v=y+.5+190-back[i+di[k]]
   uv.setXY(6*(j*n+i)+k,u/2048,v/2048)
  }
  g.setAttribute('clothUV',uv)
 }
 // End caps tilt with the terminal courses.
 const {position,normal}=parts[0][1].attributes
 for(const top of [false,true]){
  const g=new T.CircleGeometry(1,n),j=top?m:0
  const p=g.attributes.position,c=new T.Color('#'+tint).multiplyScalar(top?.96:.72),rgb=[]
  const slope=top?.255:-.12
  const out=point(0,-slope,1).normalize().multiplyScalar(top?1:-1)
  for(let i=0;i<n+2;i++){
   const [x,y,z]=skinPoint((n+(top?i-1:1-i))%n,j)
   p.setXYZ(i,i?x:0,i?y:-.12,i?z:z+slope*(-.12-y))
   rgb.push(c.r,c.g,c.b)
  }
  for(let i=0;i<position.count;i++){
   if(abs(position.getZ(i)-slope*(position.getY(i)+.023)-levels[j]*.001)<1e-6)
    normal.setXYZ(i,out.x,out.y,out.z)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  parts.push(['cloth',g.toNonIndexed()])
 }
 // Run the thread through the vertices of the two turned edges, so
 // stitches follow the ridges even where a fastener gathers the fabric.
 if(!far)for(let i=0;i<ring.length;i++){
  const [,,nx,ny,seam]=ring[i]
  if(abs(seam)>.001)continue
  const path=[]
  const first=levels.indexOf(-225),last=levels.indexOf(294)
  let length=0
  for(let j=first;j<last;j++){
   const a=point(...skinPoint(i,j)),b=point(...skinPoint(i,j+1))
   const span=a.distanceTo(b),count=Math.ceil(span/.0018)
   for(let k=0;k<count;k++){
    path.push([a.clone().lerp(b,k/count),length+span*k/count])
   }
   length+=span
  }
  path.push([point(...skinPoint(i,last)),length])
  parts.push(patch('cloth',ivory,1,path.length-1,(t,v,j)=>{
   const [q,d]=path[j],stitch=.5+.5*cos(2*PI*d/.0042)
   const w=(t-.5)*.00082,h=.00021+.00014*stitch
   return [q.x+nx*h-ny*w,q.y+ny*h+nx*w,q.z,.38+.58*stitch]
  }))
 }
 // Round the crown in the transverse direction as well. Transform the
 // normals with the inverse transpose of the same local deformation.
 for(const [,g] of parts){
  const {position:p,normal:n}=g.attributes,out=new T.Vector3()
  for(let i=0;i<p.count;i++){
   const z=p.getZ(i)
   if(z<=.176)continue
   const x=p.getX(i),t=min(1,(z-.176)/.141),r=t*t*(3-2*t)
   p.setZ(i,z-.48*x*x*r)
   const nz=n.getZ(i)/(1-.48*x*x*6*t*(1-t)/.141)
   out.set(n.getX(i)+.96*x*r*nz,n.getY(i),nz).normalize()
   n.setXYZ(i,out.x,out.y,out.z)
  }
 }
 return parts
}

// Open side exhausts. Louver blades stand forward of the dark grey
// heat exchanger but below the protective rolled rim of its frame.
function vents(far){
 const parts=[rigid('paint',()=>{
  for(const s of [-1,1]){
   B(s*(far?.224:.216),-.121,.091,.015,.109,.093,'4e5050',.005,far?0:.003)
   if(far)continue
   for(const k of [-1,1]){
    B(s*.224,-.121+k*.054,.091,.014,.011,.099,'bdbdb6',.002,.001)
    B(s*.224,-.121,.091+k*.045,.014,.109,.009,'bdbdb6',.002,.001)
   }
  }
 })]
 if(!far)parts.push(rigid('metal',()=>{
  for(const s of [-1,1]){
   for(let i=-5;i<=5;i++)B(s*.226,-.121,.091+.0075*i,.008,.105,.00165,'b5bbb9')
   for(const k of [-1,1]){
    B(s*.227,-.121+k*.017,.091,.004,.0019,.089,'929a99')
    for(const t of [-1,1]){
     const y=-.121+k*.054,z=.091+t*.041
     R([s*.230,y,z],[s*.232,y,z],.0026,'747a79',8)
    }
   }
  }
 }))
 return parts
}

export function backpack(far){
 const parts=skin(far)
 parts.push(...vents(far))
 parts.push(rigid('rubber',()=>{
  for(const s of [-1,1])R([s*.219,-.081,.012],[s*.234,-.081,.012],.024,graphite,far?6:24)
  if(!far)B(0,-.229,-.203,.306,.035,.097,'656865',.009,.005)
 }))
 parts.push(rigid('paint',()=>{
  B(0,-.243,-.203,.302,.017,.091,'b4b4ab',.007,far?0:.004)
  if(!far){
   for(const s of [-1,1]){
    B(s*.124,-.229,.158,.035,.024,.054,'aeafa9',.005,.003)
    B(s*.133,-.242,-.153,.031,.024,.041,'bbc0bb',.004,.002)
   }
  }
 }))
 parts.push(rigid('metal',()=>{
  for(const s of [-1,1]){
   R([s*.231,-.081,.012],[s*.244,-.081,.012],.019,alloy,far?6:8)
   if(far)continue
   R([s*.121,-.25,-.221],[s*.121,-.255,-.221],.011,graphite,20)
   R([s*.121,-.254,-.221],[s*.121,-.257,-.221],.0085,alloy,16)
   B(s*.121,-.257,-.221,.011,.0018,.002,graphite)
   for(const [w,y,z] of [[.124,-.242,.155],[.133,-.255,-.161]]){
    B(s*w,y,z,.026,.008,.03,'666a68',.003,.002)
    B(s*w,y-.004,z,.018,.006,.022,alloy,.002,.001)
    R([s*w-.014,y-.005,z+.008],[s*w+.014,y-.005,z+.008],.0032,'888e8d',10)
   }
  }
 }))
 if(!far){
  // A double-sided arched pull allows battery exchange in gloves.
  const pull=[[-10,-2],[10,-2],[13,0],[10,2],[8,1.5],[0,2.5],[-8,1.5],[-10,2],[-13,0]]
  parts.push(patch('cloth','8d8c80',pull.length,18,(u,v)=>{
   const [z,h]=pull[Math.round(pull.length*u)],x=v-.5
   return [x*.137,-.242-.031*bell(x/.34)-.001*h,-.211+.001*z-.003*cos(6*x),h<1?.59:.92]
  },true))
  // Capped charge fitting through the reserve cylinder's cover.
  parts.push(rigid('paint',()=>{
   R([-.064,-.211,.201],[-.064,-.234,.205],.026,'999c98',32)
   R([-.064,-.234,.205],[-.064,-.239,.206],.022,'555a58',28)
   R([-.064,-.238,.206],[-.064,-.244,.207],.018,'bbbbb3',10)
   B(-.064,-.245,.207,.028,.007,.009,'a3a7a4',.003,.002)
   for(const s of [-1,1])B(s*.061,-.255,-.211,.011,.012,.032,'8d8e87',.003,.001)
  }))
 }
 return parts
}
