import {MathUtils,Matrix4,Vector3} from 'three'
import {patch,tuckedCloth,chalk,ivory,rad} from './suit-cut.mjs'
import {panel,thread} from './suit-cloth.mjs'
import {weave} from './suit-weave.mjs'
export {boot} from './suit-boot.mjs'

const {PI,cos,sin}=Math
export const thighLength=.402,shinLength=.405,ankleHeight=.104,upperLength=.304
// The overshoe was drafted around the cuff, above the ankle pivot.
export const cuffRise=.15-ankleHeight

// The standing trouser is one surface, divided into three UV charts
// and transforms. Bring both copies of a cut edge to the very same
// positions and slopes, then ease back into the simulated fabric.
// Convert to the bisector frame of the actual bent knee, including the
// shin's lateral inclination. No trim or sleeve is needed at the join.
export function legFit(side,thigh,shin,lateral){
 const upper=new Matrix4().makeRotationX((thigh-shin)*rad/2)
 const lower=new Matrix4().makeRotationX(-(thigh+shin)*rad/2)
  .multiply(new Matrix4().makeRotationY(lateral))
  .multiply(new Matrix4().makeRotationX(shin*rad))
 const v=new Vector3()
 return (name,u,j,m,p)=>{
  const joint=name==='knee',top=joint?j>m/2:name==='thigh'
  const fromEdge=joint?(top?m-j:j):(top?j:m-j)
  const t=fromEdge/(joint?10:15)
  if(!joint&&t>=1)return p
  const a=2*PI*u,x=cos(a),y=sin(a)
  if(joint&&y<0){
   // Take up the shortening behind a bent knee along the central
   // diagonal of the pressed pattern. Move material into the upper
   // lip and let the tuck narrow to nothing on either side.
   const across=side*(u-.75)
   const d=(j/m-.381-.345*across-.48*across**2)/(.021-.019*y)
   const depth=(.0031+.00019*(thigh-shin))*y*y
   const pleat=depth*(.61*Math.exp(-.65*(d-1.4)**2)-Math.exp(-d*d))
   p[0]+=x*pleat
   p[1]+=y*pleat
  }
  if(t>=1)return p
  const d=fromEdge*(joint?-.0078:.005)
  if(top){
   v.set(.002*side+x*(.097+.124*d),-.003+y*(.1+.115*d),
    .105+.006*side*x-.004*y+d)
  }else{
   v.set(x*(.089-.045*d),-.004+y*(.094-.056*d),
    -.102+.004*side*x+.003*y-d)
  }
  if(joint)v.applyMatrix4(top?upper:lower)
  else if(top)v.z-=thighLength
  const blend=t*t*(3-2*t)
  const out=[v.x,v.y,v.z,.974].map((c,k)=>c+(p[k]-c)*blend)
  if(!joint){
   // The original ends were drawn in to slip under a separate
   // bearing. Restore the lost width as the cloth leaves the knee.
   const ease=(top?.011:.0075)*(.5+t)*sin(PI*t)**2*(.88+.12*y)
   out[0]+=x*ease
   out[1]+=y*ease
  }
  if(!fromEdge){
   // The two one-sided normal estimates disagree even on a smooth
   // patch, especially at distance. Use the common surface tangents.
   if(top)v.set(-.097*y,.1*x,-.006*side*y-.004*x).cross(new Vector3(.124*x,.115*y,1))
   else v.set(-.089*y,.094*x,-.004*side*y+.003*x).cross(new Vector3(.045*x,.056*y,1))
   if(joint)v.transformDirection(top?upper:lower)
   else v.normalize()
   out.push(v.x,v.y,v.z)
  }
  return out
 }
}

function inseams({n,seam},side,lo,hi,fork=false){
 seam(side<0?n/2-2:2,lo,hi)
 // Carry the join to the inner meridian before it enters the fork.
 seam(row=>{
  const offset=fork?3-2.35*MathUtils.smoothstep(row,14,29):3
  return side<0?offset:n/2-offset
 },lo,hi)
}
export function shin(far,side,fallen=false,fit=null){
 const cut=panel('shin',side,fallen,far,false,fit)
 const {parts,n,m,point,topstitch}=cut
 inseams(cut,side,1,m)
 // Double back under the hem to overlap the upper edge of the overshoe.
 const rows=far?[[0,-27,.57],[0,0,.81],[1,.2,.96]]:
  [[0,-27,.54],[0,-9,.66],[0,.1,.81],[.24,1.68,.99],[.69,1.94,.55],[1,1.94,.94],[1.39,1.89,.98],[1.61,.23,.59]]
 parts.push(patch('cloth',ivory,far?12:n,rows.length-1,(u,v,j)=>{
  const [row,lift,l]=rows[j]
  return point(Math.round(u*n),row,lift,l)
 },true))
 topstitch(.64,2.19)
 return parts
}

export function thigh(far,side,tape,fallen=false,fit=null,legFrame){
 const cut=panel('thigh',side,fallen,far,false,fit,legFrame)
 const {parts,m,stripe}=cut
 stripe(tape)
 inseams(cut,side,0,m-10,true)
 return parts
}

// Keep the working face darker than the grey regolith rubbed into it.
const kneeCanvas='5a5a5a',elbowCanvas='696969'
// A load-bearing knee opens out over a much larger arc when folded.
// The outward normal at floor contact is independent of calf inclination.
function grounded(far){
 // Both poles of the bearing can be exposed when viewed over the
 // folded thigh. Close each end with a fan, keeping its own normal.
 const parts=[patch('cloth',chalk,far?12:38,far?8:23,(u,v)=>{
  const a=2*PI*u,b=(v-.5)*3.11
  return [.101*cos(a)*cos(b),.105*sin(a)*cos(b),.105*sin(b)]
 },true,'both')]
 // Spread the same sewn facing around the folded knee. Compress the
 // padding to the 112 mm bearing radius wherever it takes the load.
 function point(i,j,h,l=1){
  const a=(i-12)*1.305/9.12,b=(j-14)*1.41/10.68-.031
  const d=.105+.001*Math.min(7,h*1.56)
  return [-(d-.005)*sin(a),d*cos(a)*cos(b),d*cos(a)*sin(b),l]
 }
 return {parts,n:48,m:28,point}
}

export function jointPad(far,knee,flexion,side,fit=null,fallen=false){
 const contact=knee&&flexion>90
 const cut=contact?grounded(far):panel(knee?'knee':'elbow',side,fallen,far,false,knee?fit:null)
 const {parts,n,m,point}=cut
 if(knee&&!contact)inseams(cut,side,0,m)
 const center=(knee?1:3)*n/4,half=knee?9.12:7
 const w=far?(contact?8:6):knee?32:28,h=far?(knee?14:4):knee?58:36
 // A slightly skewed facing, rounded by reducing the width of the last
 // few courses. Turn the cut edge under and sew through both layers.
 function chart(u,v){
  const x=2*u-1,y=2*v-1
  return [center+x*(half-.9*y**6),14+((knee?10.68:10)-.91*x**4)*y+.55*side*x]
 }
 const margin=[0,.008,.017,.026,.044]
 function spacing(t,count){
  const i=Math.round(Math.min(t,1-t)*count)
  if(far)return t
  if(i<margin.length)return t>.5?1-margin[i]:margin[i]
  return .044+.912*(t*count-4)/(count-8)
 }
 // The elbow facing is cut on the bias, with two curved darts.
 const dart=(u,top)=>top?.694+.093*side*(u-.5)-.044*sin(PI*u):
  .305-.083*side*(u-.5)+.035*sin(PI*u)
 // Four transverse box pleats take up canvas during extension. Each
 // lower lip doubles back over the course below it, easing into the
 // stitching at the side. The compressed bearing lies against the floor.
 function pleat(u,v){
  const a=Math.round((v-.044)*50/.912),k=Math.round(a/10),d=a-10*k
  if(k<1||k>4)return [v,0]
  const edge=Math.min(1,u*9,(1-u)*9)*Math.min(1,(5-Math.abs(d))*.5)
  const pull=.5*Math.sin(4*u+side*k)+.22*Math.sin(13*u+.64*k)
  const shift=d===-1?.29:d===0?-.91:d===1?-.74:0
  const y=v+.01824*edge*(pull+(contact?0:shift))
  const crown=1+.17*Math.sin(11*u+1.8*k)+.09*Math.sin(27*u+side)
  const lip=d<=-1?-2.05*Math.exp(-.47*(d+1)**2):5.2*Math.exp(-.15*(d-.88)**2)
  return [y,edge*crown*lip]
 }
 function surface(u,v,stitch=0){
  const [row,fold]=knee&&!far?pleat(u,v):[v,0]
  const [i,j]=chart(u,row)
  if(far){
   // Keep a dark turn and a proud crown even on a distant knee.
   const lip=knee&&v>0&&v<1?[-1.65,3.5,.8][Math.round(v*h)%3]:0
   return point(i,j,contact?4.5:4+lip,v===0||v===1?.47:1)
  }
  const rim=Math.min(u,1-u,v,1-v)
  const d=v-dart(u,v>.5)
  const spread=Math.min(1,rim*8)
  const tuck=spread*(.95*sin(12*u+side*6*v)*Math.exp(-18*(v-.44)**2)
   +(knee?fold:2.08*Math.exp(-((d-.038)**2)/.0017)-2.22*Math.exp(-(d*d)/.00039)))
  const height=rim<.005?.25:rim<.012?1.53:rim<.022?2.59:rim<.034?2.35:3.15+1.5*spread+tuck
  const shade=rim<.005?.42:rim<.012?.74:rim<.022?.98:rim<.034?.61:1
  return point(i,j,height+stitch,stitch?.72:shade)
 }
 const pad=patch('pad',knee?kneeCanvas:elbowCanvas,w,h,(u,v)=>surface(spacing(u,w),spacing(v,h)))
 if(far)return [...parts,pad]
 parts.push(weave(pad,knee?'knee':'elbow',side,k=>{
  const cell=Math.floor(k/6)
  const u=(cell%w+[0,1,1,0,1,0][k%6])/w,v=(Math.floor(cell/w)+[0,0,1,0,1,1][k%6])/h
  const [i,j]=chart(spacing(u,w),spacing(v,h))
  return [i/n,j/m]
 }))
 for(const edge of [.026,.974]){
  const along=(j,t)=>.025+.95*(j+.1+.73*t)/44
  parts.push(thread(44,(j,u,v)=>surface(edge+.003*(u-.5),along(j,v),.8)))
  parts.push(thread(44,(j,u,v)=>surface(along(j,u),edge+.003*(v-.5),.8)))
 }
 return parts
}

export function upperArm(far,side,fallen=false,armFrame){
 const {parts,n,point,sewn,topstitch}=panel('upper',side,fallen,far,false,null,armFrame)
 if(!far){
  // Continue the inner sleeve under the armhole. Its thickness keeps
  // the seam allowance in shade even where sleeve and body touch.
  const inner=side>0?n/2:0,light=.41
  parts.push(tuckedCloth(chalk,24,32,(u,v,j)=>
   point(inner-12+Math.round(u*24),2+j,-8+3.7*(2*u-1)**2,light),light))
  // Both ends of the curved shoulder seam meet the sleeve join. The
  // elbow gusset overlaps the plain lower sleeve at different heights
  // around the arm, so do not run a longitudinal seam into that overlap.
  const cap=(u,d,h,l)=>{
   const a=PI*u,c=cos(a)
   const i=inner+n/2-(12.4+.125*d)*c/Math.sqrt(.09+.91*c*c)
   const p=sewn(i,23+(23.1+.12*d)*sin(a),0,l)
   for(let k=0;k<3;k++)p[k]+=.001*h*p[4].getComponent(k)
   return p
  }
  const edge=[[-1.7,.08,.57],[-1.1,.67,.93],[0,.56,.44],[1.1,.75,.97],[1.7,.06,.55]]
  parts.push(patch('cloth',chalk,80,4,(u,v,j)=>cap(u,...edge[j])))
  parts.push(thread(66,(j,u,v)=>cap((j+.12+.72*u)/66,.64*(v-.5),.84,.89)))
  const roll=[[-.14,.04,.72],[-.09,.27,.95],[0,.24,.67],[.08,.29,.96],[.14,.05,.72]]
  parts.push(patch('cloth',chalk,n,roll.length-1,(u,v,j)=>{
   const [row,h,l]=roll[j]
   return sewn(Math.round(u*n),23+row,h,l)
  },true))
  topstitch(22.94,.42)
 }
 return parts
}
