import assert from 'node:assert/strict'
import {Matrix4} from 'three'
import {helmetParts} from '../src/suit-helmet.mjs'
import {clearAbove,clearBelow,openView,projectOpening,helmetOpening} from '../src/helmet-opening.mjs'

// Independently slice the exterior model with vertical planes through a
// pupil. An extremum of Z/Y is on a triangle edge (no raster sampling).
export function outline(model,pupil,left,right,width){
 const upper=new Float64Array(width).fill(Infinity),lower=upper.slice()
 for(const [kind,g] of model){
  if(['skin','pad','cloth','gold','glass'].includes(kind))continue
  const p=g.attributes.position.array
  for(let i=0;i<p.length;i+=9){
   if(Math.max(p[i+1],p[i+4],p[i+7])<=0)continue
   // The comms boom is worn on the head inside the pressure vessel.
   if(kind==='rubber'&&p[i+2]>-.08&&p[i+2]<0)continue
   const up=[i,i+3,i+6].every(j=>p[j+2]>=clearAbove*p[j+1])
   const down=[i,i+3,i+6].every(j=>p[j+2]<=-clearBelow*p[j+1])
   assert.ok(up||down,kind+' enters the clear view')
   for(let j=i;j<i+9;j+=3){
    const k=j===i+6?i:j+3
    const x=p[j]-pupil,y=p[j+1],z=p[j+2],dx=p[k]-p[j],dy=p[k+1]-y,dz=p[k+2]-z
    if(Math.max(y,y+dy)<=0)continue
    const pixel=t=>(t-left)*width/(right-left)-.5
    const a=pixel(x/Math.max(1e-8,y)),b=pixel((x+dx)/Math.max(1e-8,y+dy))
    const last=Math.min(width-1,Math.floor(Math.max(a,b)))
    for(let h=Math.max(0,Math.ceil(Math.min(a,b)));h<=last;h++){
     const slope=left+(h+.5)*(right-left)/width,t=(slope*y-x)/(dx-slope*dy)
     if(!(t>=0&&t<=1&&y+t*dy>0))continue
     const v=(z+t*dz)/(y+t*dy)
     if(v>0)upper[h]=Math.min(upper[h],v)
     else lower[h]=Math.min(lower[h],-v)
    }
   }
  }
 }
 return [upper,lower]
}

const width=1651,height=1766,session=new EventTarget(),maps=[]
const select=helmetOpening({xr:{getSession:()=>session},initTexture:m=>maps.push(m)})
const narrow=helmetOpening({xr:{getSession:()=>session},initTexture:()=>assert.fail('late allocation')})
for(const down of [false,true]){
 const model=helmetParts(false,down)
 for(const eye of [0,1]){
  const pupil=eye?.032:-.032,left=eye?-.84:-1.38,right=eye?1.38:.84
  const frustum=(top,bottom)=>new Matrix4().makePerspective(left,right,top,bottom,1,100).elements
  const quest=frustum(1,-1.43),wide=frustum(2.6,-2.6)
  const [up,low]=outline(model,pupil,left,right,width)
  assert.ok(openView(quest)&&!openView(wide))
  assert.equal(narrow(quest,{pupil,eye},down?2:1),null)
  assert.equal(narrow(wide,{pupil,eye},down?2:1),null)
  assert.ok(Math.min(...up)>1&&Math.min(...low)>1.43)
  assert.ok(Math.abs(Math.atan(Math.min(...low))*180/Math.PI-(down?60.13:63.79))<.06)
  const map=select(wide,{pupil,eye,width,height},down?2:1)
  assert.equal(select(wide,{pupil,eye,width,height},down?2:1),map)
  const a=map.image.data
  let max=0
  for(let i=0;i<width;i++){
   for(const sign of [1,-1]){
    let j=0
    for(;j<height/2;j++){
     const v=sign>0?height/2+j:height/2-j-1
     if(a[4*(i+v*width)+3])break
    }
    const expected=Math.min(2.6,(sign>0?up:low)[i])
    max=Math.max(max,Math.abs(j-height*expected/5.2))
   }
  }
  assert.ok(max<=6,'vertical contour error '+max+' px')
  console.log('F1 opening',down?'down':'up',eye?'R':'L','wide maximum',max.toFixed(2),'px')
  const mask=projectOpening(helmetParts(false,down,true),quest,pupil,128,128)
  assert.ok(!mask.some(Boolean))
 }
}
assert.equal(maps.length,4)
let disposed=0
for(const m of maps)m.addEventListener('dispose',()=>disposed++)
session.dispatchEvent(new Event('end'))
assert.equal(disposed,4)
console.log('PASS F1 · both pupils, both visor stops, clear frustum and wide projection')
