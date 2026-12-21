import * as T from 'three'
import {CABLE} from './reactor.mjs'
import {tag} from './selection.mjs'
import {pack} from './assemblies.mjs'
import {cyl as C} from './mesh.mjs'

export function wirePedestal(){
 C(0,0,.03,.0032,.06,'b4a79a',8)
 for(const z of [.042,.048,.054])C(0,0,z,.007,.0015,'d0c1aa',8)
}

// Only the surveyed route is drawn. One ceramic pedestal per conductor
// at metre stations. The unspooled remainder stays inside the transport kit.
export function barePair(scene,id,material,metres=100,kind='cable'){
 const radius=CABLE.diameter/(2000*Math.SQRT2)
 const wire=pack(()=>C(0,0,0,radius,1,'bdc4c8',6))
 const pin=pack(wirePedestal)
 const conductor=tag(new T.InstancedMesh(wire,material,10*metres+40),kind,id)
 const posts=tag(new T.InstancedMesh(pin,material,2*metres+8),kind,id)
 const pair=tag(new T.Group(),kind,id)
 scene.add(pair)
 pair.add(conductor,posts)
 pair.visible=false
 pair.dispose=()=>{
  pair.removeFromParent()
  for(const o of [conductor,posts]){o.dispose();o.geometry.dispose()}
 }
 const segment=new T.Object3D(),up=new T.Vector3(0,0,1),v=new T.Vector3()
 function connect(a,b){
  v.subVectors(b,a)
  const length=v.length()
  if(!length)return
  segment.position.copy(a).lerp(b,.5)
  segment.scale.z=length
  segment.quaternion.setFromUnitVectors(up,v.normalize())
  segment.updateMatrix()
  conductor.setMatrixAt(conductor.count++,segment.matrix)
 }
 pair.route=(line,first,from,to,road)=>{
  conductor.count=posts.count=0
  for(const sign of [-1,1]){
   let prior,m=-1,terminal
   for(let i=first;i<line.length;i++){
    // Place the insulated hose between the two wires in the guest run.
    const p=line[i],a=line[Math.max(i-1,0)],b=line[i+1]||p
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
    const x=p.x+sign*.059*dy/d,y=p.y-sign*.059*dx/d,z=road(x,y)
    const point=new T.Vector3(x,y,z+.061)
    // Separate contacts also inside the two terminal blocks.
    if(!prior)prior=from.clone().add(new T.Vector3(sign*.010*dy/d,-sign*.010*dx/d,0))
    if(i===line.length-1)terminal=to.clone().add(new T.Vector3(sign*.010*dy/d,-sign*.010*dx/d,0))
    connect(prior,point)
    if(m!==Math.floor(p.length||0)){
     posts.setMatrixAt(posts.count++,new T.Matrix4().makeTranslation(x,y,z))
     m=Math.floor(p.length||0)
    }
    prior=point
   }
   if(terminal)connect(prior,terminal)
  }
  for(const item of [conductor,posts]){
   item.instanceMatrix.needsUpdate=true
   item.boundingSphere=null
  }
 }
 return pair
}
