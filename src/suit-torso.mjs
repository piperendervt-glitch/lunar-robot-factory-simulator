import * as T from 'three'
import {box as B,cyl as C,tilt,group,rod as R} from './mesh.mjs'
import {rigid,patch,alloy,seal} from './suit-cut.mjs'
import {inlet} from './suit-pack.mjs'
export {backpack,hatch} from './suit-pack.mjs'

const {PI,sin,cos,exp,abs,max}=Math
const fall=x=>exp(-x*x)
const graphite='303233'
// Move the plate, both ends of each supply line and the console together.
// Keep the route and all of the couplers in their shared fitting frame.
const boxY=.202,boxZ=.223,rise=.05
export const consoleMount=[0,boxY,boxZ+rise],hatchMount=[0,-.177,.025+rise]

// A pair of continuous lines from the side glands to the underside of
// the chest panel. Follow the ribs beneath the elbows, emerging from
// the webbing very close to the ports. Coordinates in the fitting frame.
function routeCurve(s,fallen){
 const head=inlet(s)
 // Bending deeply moves the lap up under the quick disconnects.
 const waypoints=fallen?[
  [276,-229,42],[258,-183,49],[236,-141,54],[225,-69,65],
  [231,-5,76],[228,45,86],[213,98,96],[177,148,112],[133,177,130],
  [96,194,133],[72,199,131],[56,201,134],[47,202,143],[44,202,155]
 ]:[
  [276,-229,40],[255,-181,39],[227,-136,36],[211,-72,35],
  [200,-8,38],[195,45,56],[187,91,85],[168,137,112],[132,170,125],
  [94,184,126],[68,194,128],[54,199,133],[46,201,143],[44,202,155]
 ]
 const route=[
  head.clone().setX(s*.229),head.clone().setX(s*.25),
  ...waypoints.map(([x,y,z])=>new T.Vector3(s*x*.001,y*.001,z*.001))]
 return new T.CatmullRomCurve3(route)
}
function line(s,far,fallen){
 const curve=routeCurve(s,fallen)
 const rings=far?32:192,n=far?6:16
 const g=new T.TubeGeometry(curve,rings,s>0?.014:.013,n,false)
 const {position:p,normal:d}=g.attributes
 const base=new T.Color('#aaaead'),colors=[]
 for(let i=0;i<p.count;i++){
  // A broad bias wrap. Each turn has a shallow raised selvage and a
  // narrow shaded return. Preserve the hose's smooth, round bore.
  const row=Math.floor(i/(n+1)),j=i%(n+1)%n
  const t=row/rings,turn=s*j/n+17.75*t+.095*sin(19*t+s)
  const seam=turn-Math.round(turn)
  const low=fall((seam+.084)/.06),high=fall((seam-.018)/.112)
  const shade=(far?.91:.93-.32*low+.085*high)*(row<2||row>rings-3?.65:1)
  colors.push(shade*base.r,shade*base.g,shade*base.b)
  if(!far){
   const lift=.00092*high-.00032*low
   p.setXYZ(i,p.getX(i)+lift*d.getX(i),p.getY(i)+lift*d.getY(i),p.getZ(i)+lift*d.getZ(i))
  }
 }
 if(!far){
  // TubeGeometry supplies the normal of a smooth cylinder. Resolve
  // the actual overlapping tape and weld the duplicated meridian.
  g.computeVertexNormals()
  const v=new T.Vector3(),w=new T.Vector3()
  for(let i=0;i<p.count;i+=n+1){
   v.fromBufferAttribute(d,i).add(w.fromBufferAttribute(d,i+n)).normalize()
   for(const k of [i,i+n])d.setXYZ(k,v.x,v.y,v.z)
  }
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return ['cloth',g.translate(0,-boxY,-boxZ).toNonIndexed()]
}

// Sew an anti-chafe channel over the side run. The two webbing keepers
// grip its ends against the back pad and the front shoulder harness.
function channel(parts,s,fallen,far){
 const curve=routeCurve(s,fallen)
 const profile=far?[[-25,-8],[-19,14],[0,20],[19,14],[25,-8]]:
  [[-32,-16,.56],[-29,-1,.79],[-26,5,.96],[-23,5,.68],[-21,8,.89],
   [-16,13],[-9,17],[3,19],[12,16],[19,11],[23,6,.74],[26,6],[31,-12,.61]]
 const low=.194,high=.807
 function strip(a,b,steps,keeper){
  // Carry both edges of the aft keeper back into the waist pad. Use
  // the same vertices at the mouth so there is no gap as the hose
  // rises in the kneeling pose.
  const tail=keeper&&a<low?(far?2:4):0,last=profile.length-1
  return patch('cloth',keeper?'a7a699':'d4d3ca',steps,last+2*tail,(u,_,row)=>{
   const j=T.MathUtils.clamp(row-tail,0,last),v=j/last
   const t=a+(b-a)*(s>0?u:1-u),p=curve.getPointAt(t),d=curve.getTangentAt(t)
   const n=new T.Vector3(d.y*s,-d.x*s,0).normalize()
   const z=n.clone().cross(d).multiplyScalar(s)
   const [h,w,l=1]=profile[j]
   const roll=keeper?Math.sin(PI*u)**.5:0
   // The mouths roll around the pipe, narrowing from a flat sewn
   // channel to a round binding where the insulated wrap emerges.
   const fit=1-T.MathUtils.smoothstep(Math.min(t-low,high-t),.0,.067)
   const angle=4.94*(v-.5)
   const depth=w+fit*((far?19:16.4)*cos(angle)-w)+(keeper?-2.5+5.3*roll:1.1*sin(23*t+v*3))
   const height=h+fit*((far?19:16.4)*sin(angle)-h)+(keeper?(-2.5+5.3*roll)*sin(angle):0)
   p.addScaledVector(n,.001*depth).addScaledVector(z,height*.001)
   const reach=Math.abs(row-tail-j)
   if(reach){
    const r=reach/tail
    p.lerp(new T.Vector3(s*.168,-.169+.45*(t-low),(fallen?.05:.039)+.004*(v-.5)),r)
    p.z-=.0024*sin(PI*r)
   }
   return [p.x,p.y-boxY,p.z-boxZ,l*(keeper?.67+.33*roll:1)]
  })
 }
 parts.push(strip(low,high,far?12:55,false))
 for(const t of [low,high])parts.push(strip(t-.022,t+.022,far?2:9,true))
}

// Face the instrument panel along +Y. The end stops and bars project
// less than the guards. The small pressure window has an unmarked dial.
export function consoleParts(far,fallen=false){
 const parts=[
  rigid('rubber',()=>B(0,-.038,0,.157,.047,.096,seal,.008,far?0:.004)),
  rigid('paint',()=>{
   B(0,-.002,0,.154,.037,.093,'929693',.005,far?0:.002)
   if(!far)tilt([0,.0165,0],-PI/2,()=>B(0,0,0,.148,.087,.004,'a6aaa7',.004,.001))
  }),
  rigid('metal',()=>{
   for(const s of [-1,1]){
    // The two different diameter unions are both keyed to their lines.
    C(s*.044,0,-.058,.019,.029,alloy,far?6:8)
    if(!far){
     C(s*.044,0,-.049,.021,.009,'747975',20,.001)
     C(s*.044,0,-.072,.017,.009,alloy,24,.0015)
    }
   }
  }),
  rigid('resin',()=>{
   for(const s of [-1,1]){
    C(s*.044,0,-.076,.0155,.012,graphite,far?7:18)
    tilt([s*.046,.018,-.003],-PI/2,()=>{
     C(0,0,.005,.018,.013,graphite,far?9:24,far?0:.001)
     group([0,0,.019],s<0?-.56:.27,()=>{
      B(0,0,0,.013,.043,.019,'535556',.004,far?0:.002)
      if(!far)B(0,-.014,.009,.004,.011,.0025,'dedbd0',.001)
     })
    })
   }
   R([0,.016,.014],[0,.025,.014],.018,graphite,far?9:28)
  }),
  line(-1,far,fallen),line(1,far,fallen)]
 for(const s of [-1,1])channel(parts,s,fallen,far)
 if(far)return parts
 parts.push(rigid('metal',()=>{
  for(const s of [-1,1]){
   const x=s*.046
   R([x,.017,-.003],[x,.022,-.003],.021,'8b8f8e',24)
   // Bent guards take a blow on the side and brace against the flange.
   const stops=[[.018,-.037],[.044,-.029],[.05,-.021],[.05,.021],[.044,.029],[.018,.037]]
   for(let i=1;i<stops.length;i++){
    R([s*.069,...stops[i-1]],[s*.069,...stops[i]],.0038,alloy,10)
   }
   for(const j of [-1,1]){
    R([s*.069,.016,j*.037],[s*.069,.023,j*.037],.005,alloy,10)
    R([s*.02,.017,j*.035],[s*.02,.02,j*.035],.0025,graphite,6)
   }
   for(const j of [-1,1])B(x+j*.021,.022,-.003,.003,.008,.013,'767978',.001)
  }
  R([0,.023,.014],[0,.026,.014],.016,alloy,32)
 }),rigid('resin',()=>{
  R([0,.025,.014],[0,.027,.014],.0145,'223032',32)
  for(let j=-4;j<=4;j++){
   const a=j*.48
   tilt([.0117*sin(a),.027,.014+.0117*cos(a)],-PI/2,()=>{
    group([0,0,0],a,()=>B(0,0,0,.0008,j%2?.0016:.003,.0008,'d7d8d1'))
   })
  }
  R([0,.028,.014],[.008,.028,.02],.00074,'ebe9d7',6)
  R([0,.027,.014],[0,.029,.014],.002,'c8b69a',10)
 }))
 return parts
}

// Contact darkening follows the new mounting flange and webbing.
export function lining(parts){
 for(const [kind,g] of parts){
  if(kind!=='cloth')continue
  const {position:p,color:c}=g.attributes
  for(let i=0;i<p.count;i++){
   const x=abs(p.getX(i)),y=p.getY(i),z=p.getZ(i)
   let shade
   if(y>0){
    const dx=max(0,x-.072),dz=max(0,abs(z-consoleMount[2])-.042)
    const edge=max(0,Math.hypot(dx,dz)-.006)
    const web=max(0,abs(x-.135-.23*max(0,z-.29))-.016)
    shade=.49*fall(edge/.016)+.27*fall(web/.011)*fall((z-.222)/.23)
   }else{
    shade=.54*fall(max(0,y+.14)/.062)*fall(max(0,z-.322)/.047)
   }
   const a=1-shade
   c.setXYZ(i,c.getX(i)*a,c.getY(i)*a,c.getZ(i)*a)
  }
 }
 return parts
}
