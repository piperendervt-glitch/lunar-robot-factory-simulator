import {panel} from './suit-cloth.mjs'
import {section,patch,chalk,rigid} from './suit-cut.mjs'
import {box,group} from './mesh.mjs'
import {webbing} from './suit-weave.mjs'

export function pelvis(far,lean,seated){
 const {n,m,parts,seam}=panel('hips',0,lean>30,far,false,null,undefined,seated)
 // Side seams disappear under the belt. Keep the join of the two
 // trouser fronts low between the thighs, without a bound leg opening.
 for(const i of [1,41,55,71])seam(i,3,m-2)
 for(const i of [n/4,3*n/4])seam(i,0,8,chalk)
 if(lean>30)parts.push(section('cloth',chalk,far?14:n,[
  [.108,.19,.146],[.151,.199,.15],[.187,.191,.139],[.22,.183,.125],[.242,.171,.117],
  [.273,.142,.105],[.291,.092,.084],[.295,.012,.025]],.8))
 return parts
}

export function hut(far,fallen=false){
 const {n,m,parts,point,seam,topstitch}=panel('hut',0,fallen,far)
 for(const i of [12,26,49,65])seam(i,4,m-1)
 // The bottom edge folds back inside the trousers under the belt.
 const count=far?16:n
 parts.push(patch('cloth',chalk,count,1,(u,v)=>{
  const [x,y,z]=point(Math.round(n*u),0)
  return v?[x,y,z,.94]:[x*.8,y*.8,z+.008,.62]
 },true))
 // Fold the actual panel edge back under the seal, starting exactly
 // on its last course. Only the narrow stitched welt clears the weave.
 const lip=far?[[0,0,.8],[-2,4,.9],[-31,1,.5]]:
  [[0,0,.79],[.5,1,.93],[.25,2,.64],[.45,3,.91],[-.4,4,.93],[-2,4.5,.8],[-30,0,.43]]
 parts.push(patch('cloth',chalk,count,lip.length-1,(u,v,j)=>{
  const [d,h,l]=lip[j]
  const [x,y,z]=point(Math.round(n*u),m,d)
  return [x,y,z+.001*h,l]
 },true))
 topstitch(m-.66,.52)
 const rows=far?[[-12.5,4,.82],[12.5,4,1]]:[
  [-12.5,.2,.46],[-12,4.4,.78],[-11,5.6,.96],[-9.5,5.1,.74],[-8.5,5.7,1],
  [0,5.6,1],[8.5,5.7,1],[9.5,5.1,.74],[11,5.6,.96],[12,4.4,.78],[12.5,.2,.46]]
 const lengths=[0]
 for(let i=1;i<=count;i++){
  const [x,y,z]=point(i,2.6),[a,b,c]=point(i-1,2.6)
  lengths.push(lengths[i-1]+1000*Math.hypot(x-a,y-b,z-c))
 }
 const belt=patch(far?'cloth':'webbing','bbbfbe',count,rows.length-1,(u,v,j)=>{
  const [w,lift,shade]=rows[j],i=Math.round(u*n)
  const lap=i>=14&&i<=17?1:0
  const [x,y,z]=point(i,2.6+w/8.32,lift+2.6*lap)
  return [x,y,z,shade*(i===13?.76:1)]
 },true)
 parts.push(far?belt:webbing(belt,count,(i,j)=>[lengths[i],rows[j][0]]))
 parts.push(rigid('metal',()=>group([.018,.162,.006],-.08,()=>{
  for(const d of [-1,1]){
   box(.027*d,0,0,.005,.012,.04,'777975',.002,far?0:.001)
   box(0,0,.018*d,.053,.012,.005,'a7a9a5',.002,far?0:.001)
  }
  box(-.005,.002,0,.014,.013,.032,'555954',.002,far?0:.001)
  if(!far){
   box(.011,.002,.001,.016,.008,.03,'84857e',.001)
   box(.008,.007,.001,.004,.003,.031,'c0c1b9',.001)
  }
 })))
 return parts
}
