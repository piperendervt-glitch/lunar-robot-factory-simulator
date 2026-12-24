// Pattern pieces on a joint's local axes. Arc goes counterclockwise
// from +X, courses run from hem to shoulder. Positions in metres.
import * as T from 'three'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'

export const chalk='e8e7e1',piping='c5c4bd',ivory='f0eee6',alloy='a7afb2',seal='36383f',slate='484953',red='a31b28'
const {sin,cos,PI}=Math,turn=2*PI
export const rad=PI/180
export const rigid=(kind,fn)=>[kind,withDetail(()=>pack(fn))]

// Closed rows share the first vertex across the cut. Split the rows
// explicitly at hard creases instead of welding unrelated pieces.
export function patch(kind,tint,n,m,point,wrap=false){
 const pos=[],index=[],colour=[],w=wrap?n:n+1,c=new T.Color('#'+tint)
 for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
  const [x,y,z,light=1]=point(i/n,j/m,j)
  pos.push(x,y,z)
  colour.push(c.r*light,c.g*light,c.b*light)
  if(j<m&&i<n){
   const a=j*w+i,b=j*w+(i+1)%w
   index.push(a,b,b+w,a,b+w,a+w)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setIndex(index)
 g.computeVertexNormals()
 return [kind,g.toNonIndexed()]
}

// A signed power gives a soft transition from oval cloth to the
// flatter walls and radiused corners of a moulded housing.
export const round=(v,p)=>Math.sign(v)*Math.abs(v)**p
export function section(kind,tint,n,rows,p=1,adjust){
 return patch(kind,tint,n,rows.length-1,(u,v,i)=>{
  const a=turn*u,[z,r,s=r,y=0,x=0,l=1]=rows[i]
  const pt=[x+r*round(cos(a),p),y+s*round(sin(a),p),z,l]
  return adjust?adjust(pt,a,v):pt
 },true)
}

// A tuck has a narrow valley and a broader lip on the unloaded side.
// Its centre line can terminate at a seam rather than circling the limb.
export function tuck(t){
 return .64*Math.exp(-.52*(t-1.47)**2)-Math.exp(-t*t)
}
const fade=t=>Math.exp(-t*t)
export function sleeve(far,side,start,end,r0,r1,part){
 const arm=part==='arm',shin=part==='shin',thigh=part==='thigh'
 const rows=far?4:arm?26:38,n=far?10:32
 function at(a,v){
  const sn=sin(a),cs=cos(a),x=cs*side
  // Ease the last part of the thigh panel into the canted hip race.
  // Keep all rows level through the lower bearing and the role tape.
  const rise=thigh?Math.max(0,(v-.69)/.31):0
  const z=start+(end-start)*v+.058*x*rise
  // The arm bends forward and inwards. The leg compresses behind
  // the knee. Measure along the grain from the flexure towards the cuff.
  const y=arm?.8*sn-.6*x:-sn,t=shin?1-v:v
  const slack=(1+y)*.5,edge=sin(PI*v)
  const bias=x*(arm?-.11:.12)+.042*y
  const bunch=slack**1.45
  let r=r0+(r1-r0)*v+.003*edge,light=.96
  if(!far){
   const fold=
    .0073*bunch*tuck((t-.22+bias)/.058)+
    .0074*slack*fade((x-.45)/.94)*tuck((t-.405-.09*x+.071*y)/.048)+
    .0055*bunch*tuck((t-.53+.085*x+.056*y)/.068)+
    .0051*(1-.67*slack)*fade((x+.25)/1.05)*tuck((t-.36+.146*x-.03*y)/.053)+
    (shin?.0059*fade((y+.24)/.90)*tuck((.826+.126*x+.052*y-t)/.056)
      +.0039*fade((x-.62)/.61)*tuck((t-.657+.14*x-.102*y)/.054):
     .0047*fade((y-.23)/.95)*tuck((t-.76-.098*x-.07*y)/.071))
   // Narrow radial gathers pulled out of the fixed hems. Ease the
   // fullness into the clamp before either lip of the race.
   const gather=.0023*sin(7*a+2*t)*cos(3*a-3*t)*(.42+fade((t-.8)/.19))
   const ease=1-(2*v-1)**8
   const dr=ease*(fold+gather)
   r+=dr
   light+=Math.max(-.45,Math.min(.07,dr*78))-.11*(2*v-1)**8
   if(arm)r-=(.007+.009*bunch)*(1-v)**2
   if(thigh){
    const drag=fade((x-.76)/.64)*tuck((rise-.64-.21*sn)/.135)
    r+=.0039*drag-.006*fade((z+.154)/.027)
    light+=.23*drag
   }
  }
  return [r*cs,r*sn,z,light]
 }
 // Cut the seam and the rear tape into the same surface. The extra
 // narrow columns share normals with the cloth and cannot poke through.
 const seam=(side<0?PI:0)
 const cols=far?[]:[-.041,0,.041]
 let strip
 if(!far)for(let i=1;i<n;i++){
  const a=i*turn/n
  if(shin&&i===(side<0?1:3)*n/4){
   strip=cols.length
   cols.push(a-.114,a+.114)
  }
  else cols.push(a)
 }
 const count=far?n:cols.length
 const body=patch('cloth',chalk,count,rows,(u,v)=>{
  if(far)return at(turn*u,v)
  const i=Math.round(u*count),a=seam+cols[i]+side*.086*sin(PI*v)*cos(cols[i])**4
  const p=at(a,v)
  if(i===1){
   p[0]+=.0016*cos(a)
   p[1]+=.0016*sin(a)
   p[3]*=.58
  }
  return p
 },true)
 if(shin&&!far){
  const colors=body[1].attributes.color,c=new T.Color('#'+red)
  for(let j=1;j<Math.round(.71*rows);j++)for(let k=0;k<6;k++){
   const i=6*(j*count+strip)+k,l=colors.getX(i)
   colors.setXYZ(i,c.r*l,c.g*l,c.b*l)
  }
 }
 return [body]
}

// Stepped ferrule, with the seal recessed behind the turned lips.
export function bearing(far,z,r,width,n=24){
 const a=z-width/2,b=z+width/2,k=width*.16
 return far?[section('metal',alloy,10,[[a,r-.028],[a,r],[b,r],[b,r-.028]])]:[
  section('metal',alloy,n,[[a,r-.028],[a,r-.006],[a+k,r],[z-k,r],[z-.55*k,r-.002],
   [z+.55*k,r-.002],[z+k,r],[b-k,r],[b,r-.006],[b,r-.028]]),
  section('rubber',seal,n,[[z-.68*k,r-.0011],[z+.68*k,r-.0011]])]
}
