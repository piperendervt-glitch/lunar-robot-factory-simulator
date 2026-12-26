// Linear diffuse reflectance in the actual merged meshes, including
// contact at the seams. No sensor or camera gains enter these checks.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {suitModel,soilSuit} from '../src/suit-model.mjs'
import {gloveParts} from '../src/suit-glove.mjs'
import {suitMeshes} from '../src/suit-material.mjs'

function swatch(mesh,link,rough,lo,hi,q=.5){
 const {surf,color}=mesh.geometry.attributes
 const samples=[]
 for(let i=link.first;i<link.end;i++){
  if(Math.abs(surf.getY(i)-rough)<1e-5)
   samples.push(.2126*color.getX(i)+.7152*color.getY(i)+.0722*color.getZ(i))
 }
 assert.ok(samples.length>20,link.name+' missing material '+rough)
 const value=samples.sort((a,b)=>a-b)[Math.floor(q*samples.length)]
 assert.ok(value>=lo&&value<=hi,link.name+' reflectance '+value)
}
function glove(mesh,link){
 swatch(mesh,link,.99,.06,.10)
 swatch(mesh,link,.57,.45,.55)
 const {surf}=mesh.geometry.attributes
 let fingers=0,was=false
 for(let i=link.first;i<link.end;i+=3){
  const cap=Math.abs(surf.getY(i)-.57)<1e-5
  if(cap&&!was)fingers++
  was=cap
 }
 assert.equal(fingers,5,link.name+' separate caps')
}
for(const side of [-1,1]){
 const root=suitMeshes(gloveParts(false,side,side===1),true)
 const [mesh]=root.children
 glove(mesh,{first:0,end:mesh.geometry.attributes.surf.count,name:'grip'+side})
}
for(const fallen of [false,true]){
 const root=suitModel({fallen})
 const [mesh]=root.children
 const links=Object.fromEntries(root.userData.links.map(l=>[l.name,l]))
 swatch(mesh,links.helmet,.299,.78,.84,.9)
 swatch(mesh,links.helmet,.91,.03,.05,.95)
 swatch(mesh,links.helmet,.43,.03,.05)
 soilSuit(root,.35)
 const {normal,weather,position,surf}=mesh.geometry.attributes
 for(const side of [-1,1]){
  glove(mesh,links['hand'+side])
  swatch(mesh,links['arm'+side],.94,.70,.78,.8)
  const knee=links['knee'+side]
  swatch(mesh,knee,.84,.10,.14,.95)
  if(fallen)continue
  const inverse=knee.matrix.clone().invert(),p=new Vector3()
  let lip=0,face=0,a=0,b=0
  for(let i=knee.first;i<knee.end;i++){
   if(surf.getY(i)>.9)continue
   if(p.fromBufferAttribute(position,i).applyMatrix4(inverse).y<.084)continue
   const z=p.fromBufferAttribute(normal,i).transformDirection(inverse).z
   if(z>.48){lip+=weather.getX(i);a++}
   if(Math.abs(z)<.08){face+=weather.getX(i);b++}
  }
  assert.ok(a>20&&b>20&&lip/a>face/b+.15,'fines on the upper lips of the folds')
 }
}
console.log('PASS enamel, fabric, neck seals, five finger caps in both views and dust on knee pleats')
