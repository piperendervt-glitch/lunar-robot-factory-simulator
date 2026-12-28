// Z up, metres. The tour uses the same deck and occupant positions as
// the outdoor view. The badge colour identifies a work assignment only.
import * as T from 'three'
import {box as B,cyl as C,rod as R,lathe} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {tapes} from './suit-material.mjs'
import {wearer,survey} from './suit-optics.mjs'
import {suitModel,soilSuit} from './suit-model.mjs'
import {suitRig} from './suit-rig.mjs'

const white='f2f0e6',fabric='bdc4c8',blue='284862',edge='586574',black='17202c'
function body(tape){
 for(const i of [-1,1]){
  const a=i*.118
  B(a,.038,.07,.149,.264,.14,black,.03,.018)
  R([a,0,.11],[a,.014,.45],.092,blue)
  R([a,.014,.45],[a,-.02,.83],.103,blue)
  C(a,.015,.43,.096,.123,edge,12,.02)
  R([i*.19,0,1.23],[i*.254,.032,1],.078,blue)
  R([i*.254,.032,1],[i*.223,.122,.82],.067,blue)
  C(i*.219,.128,.793,.062,.129,fabric,10,.018)
  C(i*.218,0,1.156,.081,.063,tape,12)
 }
 B(0,0,1.029,.433,.304,.572,blue,.075,.046)
 B(0,0,.89,.447,.316,.071,black,.05)
 B(0,.152,1.16,.367,.016,.078,tape,.008)
 B(-.085,.165,1.16,.072,.012,.04,white)
 C(0,0,1.304,.157,.089,fabric)
 // Plain neutral headform. No face, injury state or reaction poses.
 lathe([[1.315,.068],[1.371,.103],[1.515,.108],[1.581,.081],[1.601,0]],'ad9988',16)
 C(0,0,1.546,.114,.085,edge,16,.024)
 for(const i of [-1,1])R([i*.097,0,1.459],[i*.125,0,1.459],.051,black)
}
// Pressurised ascent module on the landing deck. Its footprint fits
// between the tank pods and clears the folded ramp and aft handling post.
export function ascentCabin(){
 B(0,-.245,.677,1.178,1.84,.154,edge,.041)
 B(0,-.245,1.515,1.194,1.797,1.57,white,.18,.12)
 B(0,-.245,1.097,1.206,1.808,.17,blue,.18)
 B(0,-.245,1.246,1.21,1.812,.058,'e8aa42',.18)
 B(0,-.245,1.95,1.208,1.805,.278,black,.18,.036)
 B(0,-.245,2.276,.966,1.546,.128,fabric,.092,.036)
 for(const i of [-1,1]){
  B(0,-.245+.906*i,1.348,.768,.058,1.088,edge,.028)
  B(0,-.245+.94*i,1.35,.656,.04,.997,white,.02)
  B(0,-.245+.966*i,1.58,.418,.028,.25,blue,.017)
  B(0,-.245+.979*i,1.58,.336,.021,.173,'081722',.01)
  B(.228,-.245+.976*i,1.246,.09,.035,.21,'de511b',.011)
  for(const j of [-1,1])B(.598*i,-.243+.41*j,1.91,.034,.058,.467,fabric,.01)
 }
 C(0,-.241,2.346,.378,.059,edge,28)
 C(0,-.241,2.383,.279,.044,white,28)
}
function cabin(){
 B(0,0,.669,.845,1.256,.969,white,.145,.1)
 B(0,0,.896,.861,1.269,.219,blue,.15)
 B(0,0,.693,.866,1.274,.064,'e8aa42',.15)
 for(const i of [-1,1]){
  B(0,.64*i,.47,.244,.044,.353,edge,.018)
  for(const j of [-1,1])R([.366*i,.39*j,.168],[.5*i,.39*j,.168],.168,black)
 }
}
export function residentView(scene,paint){
 const people=[],geometries=new Map()
 const suits=new Map(),rigs=new WeakMap()
 let exterior,assignment,environment
 function place(n,key,make,x,y,z,angle){
  if(!geometries.has(key))geometries.set(key,pack(make))
  const g=geometries.get(key)
  if(!people[n]){
   const mesh=new T.Mesh(g,paint)
   mesh.castShadow=mesh.receiveShadow=true
   scene.add(mesh);people.push(mesh)
  }
  const node=people[n]
  node.geometry=g;node.visible=true
  node.position.set(x,y,z);node.rotation.z=angle
 }
 return (w,eye,ground,wearerFrame)=>{
  const frame=wearerFrame?.pose?wearerFrame:null
  const firstPerson=frame?.firstPerson??!!wearerFrame
  const c=w?.crew
  if(exterior)exterior.visible=false
  let n=0
  if(c?.enabled){
   const j=c.transfer
   if(j?.path&&!j.bridge&&j.cruiser==null&&ground)place(n++,'cabin',cabin,j.x,j.y,ground(j.x,j.y),0)
   const index=new Map()
   for(const p of c.people){
    if(p.health==='dead')continue
    const h=w.habitats.find(a=>a.id===p.room)
    const e=c.eva?.person===p.id?c.eva:null
    const tape=tapes[(p.id-1)%4]
    if(e?.phase==='outside'){
     if(!frame?.hidden&&(!firstPerson||frame&&!e.fallen)){
      if(assignment!==e.person){
       for(const root of suits.values()){
        scene.remove(root)
        rigs.get(root)?.dispose()
        root.children[0].material.userData.optical.self.value?.dispose()
        for(const m of root.children){m.geometry.dispose();m.material.dispose()}
       }
       suits.clear()
       assignment=e.person
      }
      const far=firstPerson||Math.hypot(e.x-eye.x,e.y-eye.y,e.z+.9-eye.z)>10
      const key=[firstPerson,far,firstPerson||!!e.visor,!!e.fallen].join()
      if(!suits.has(key)){
       const root=suitModel({far,tape,firstPerson,visor:firstPerson||!!e.visor,fallen:e.fallen,person:e.person})
       if(firstPerson)for(const m of root.children)m.userData.debugGuide=true
       if(!far){
        const texture=wearer(root)
        for(const mesh of root.children)mesh.material.userData.optical.self.value=texture
       }
       scene.add(root)
       suits.set(key,root)
      }
      exterior=suits.get(key)
      if(!far){
       environment??=survey()
       environment(exterior,w,e,ground)
      }
      soilSuit(exterior,e.suit?.grit??0)
      exterior.visible=true
      if(frame&&!e.fallen){
       if(!rigs.has(exterior))rigs.set(exterior,suitRig(exterior,{firstPerson}))
       frame.display=rigs.get(exterior).pose(frame.pose,frame).display
       if(firstPerson)frame.caster=exterior.children[0]
      }else{
       exterior.position.set(e.x,e.y,e.z)
       exterior.rotation.z=Math.atan2(-e.move.x,e.move.y)
      }
     }
    }else if(h&&!h.broken&&h.inflate===1&&h.kind==='pod'){
     const k=index.get(h.id)||0
     index.set(h.id,k+1)
     const x=h.x+(k%2?.294:-.294),y=h.y+(k<2?.278:-.278)
     if(Math.hypot(eye.x-x,eye.y-y)>.254)
      place(n++,tape,()=>body(tape),x,y,h.z+.338,Math.atan2(x-h.x,h.y-y))
    }
   }
  }
  for(let i=n;i<people.length;i++)people[i].visible=false
 }
}
