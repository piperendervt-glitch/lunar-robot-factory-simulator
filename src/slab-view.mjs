// Fired paving. One mesh per lane, laid in squares of the seven sources, so
// a round pad has the stepped rim that the machine really leaves. Only the
// lane being fired is rebuilt, once per metre.
import * as T from 'three'
import {box as B} from './mesh.mjs'
import {lane,thickness,cooled} from './slabs.mjs'
import {soilGeometry} from './heavy-view.mjs'
import {glow} from './metal-view.mjs'

const tints=['6b6c6d','6f7071','68696a','6d6e6f','717273'],cells=7
const hash=(a,b)=>Math.abs(Math.sin(a*127.1+b*311.7)*43758.5453)%1
const inside=(e,u,v)=>e.shape==='circle'?u*u+v*v<e.width*e.width/4:Math.abs(u)<e.length/2&&Math.abs(v)<e.width/2
function strip(e,i,s,l){
 const {v,half,pitch}=lane(e,i),n=Math.ceil(s-1e-6),w=pitch/cells
 for(let k=0;k<n;k++){
  const a=-half+k,b=-half+Math.min(s,k+1),mid=(a+b)/2
  // Neighbouring sources fire together. Join equal cells into one slab.
  let from=null
  for(let c=0;c<=cells;c++){
   const on=c<cells&&inside(e,mid,v+(c+.5)*w-pitch/2)
   if(on&&from==null)from=c
   if(!on&&from!=null){
    const lo=v-pitch/2+from*w,hi=v-pitch/2+c*w,y=(lo+hi)/2
    const thin=thickness(e,mid,y)<e.thick,t=tints[Math.floor(hash(i*17+k,from)*tints.length)]
    // Each metre shrinks a few millimetres as it cools and leaves a joint.
    B(mid,y,-.034+.004*hash(k,i),b-a-.003,hi-lo-.003,.1,thin?'858686':t,l===2?.009:0)
    from=null
   }
  }
 }
}
export function slabView({scene,looseSoil}){
 const live=new Map()
 // Fused soil keeps its grain. The skin is darker and less rough.
 const skin=looseSoil.clone()
 skin.onBeforeCompile=looseSoil.onBeforeCompile
 skin.vertexColors=true
 skin.color.multiplyScalar(1.5);skin.roughness=.74
 skin.normalScale.multiplyScalar(.45)
 const hot=Array.from({length:3},()=>new T.MeshStandardMaterial({color:0x2b221d,roughness:.7}))
 const bands=hot.map(m=>{
  const o=new T.Mesh(new T.PlaneGeometry(1,1),m)
  o.visible=false;o.matrixAutoUpdate=false;scene.add(o)
  return o
 })
 return (w,cam,road,density)=>{
  const list=w?.terrain?.slabs||[],seen=new Set()
  for(const o of bands)o.visible=false
  for(const e of list){
   if(e.stage==='grade')continue
   const far=Math.hypot(cam.x-e.x,cam.y-e.y)-Math.max(e.width,e.length)/2,l=density>=2&&far<25?2:1
   const lift=new T.Matrix4().makeBasis(new T.Vector3(Math.cos(e.a),Math.sin(e.a),e.gu).normalize(),
    new T.Vector3(-Math.sin(e.a),Math.cos(e.a),e.gv).normalize(),new T.Vector3(0,0,1)).setPosition(e.x,e.y,e.z)
   for(let i=0;i<e.lanes;i++){
    const s=e.stage==='done'||i<e.lane?2*lane(e,i).half:i===e.lane?e.shown:0
    if(!s)continue
    const id=e.id+':'+i,key=[Math.ceil(s),l].join()
    seen.add(id)
    let a=live.get(id)
    if(a?.key!==key){
     const g=soilGeometry(()=>strip(e,i,s,l))
     if(a){a.o.geometry.dispose();a.o.geometry=g;a.key=key}
     else{
      const o=new T.Mesh(g,skin)
      o.receiveShadow=true;o.matrixAutoUpdate=false;o.name='slab-'+id
      scene.add(o);live.set(id,a={o,key})
     }
     a.o.matrix.copy(lift);a.o.matrixWorldNeedsUpdate=true
    }
   }
   if(e.stage!=='sinter'||!e.log.length)continue
   // Incandescence only shows in the first hand's breadth behind the shoe.
   const {v,half,pitch}=lane(e,e.lane),[,at,time]=e.log.at(-1),prev=e.log.at(-2)
   const speed=prev&&prev[0]===e.lane?Math.max(1e-6,(at-prev[1])/Math.max(1,time-prev[2])):2e-4
   for(const [k,o] of bands.entries()){
    const back=.06+.12*k,T0=cooled(back/speed,e.thick)
    if(T0<750||e.s<back+.1)continue
    glow(hot[k],T0,1)
    o.matrix.copy(lift).multiply(new T.Matrix4().makeTranslation(-half+e.s-back,v,.025)).multiply(new T.Matrix4().makeScale(.12,pitch*.98,1))
    o.matrixWorldNeedsUpdate=true;o.visible=true
   }
  }
  for(const [id,{o}] of live)if(!seen.has(id)){scene.remove(o);o.geometry.dispose();live.delete(id)}
 }
}
