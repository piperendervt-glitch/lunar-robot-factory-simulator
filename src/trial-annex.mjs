import {SENSOR} from './exposure.mjs'
import {plan} from './future-plan.mjs'
import {between,passage} from './trial-pass.mjs'

// West wall of Hall 1, in the clear span between crane rail posts.
// The pass-through is at the spring line, one lift above the open bay.
export const office={x:plan.hall.x-17.1,y:plan.hall.y-15,z:plan.hall.z+6}
const shed=plan.terraces.find(q=>q.hangar&&q.width>30)
export const deck={x:shed.x+10.4,y:shed.y-shed.length/2,z:shed.z+shed.height-22.5}
const up=Math.PI/2
const rails=(a,x,y)=>[-.57,.57].map(t=>[a.x+x+t,a.y+y,a.z+1.12,2])
const officeName=['Hall 1 · Service office','第1格納庫・整備事務所']
const deckName=['Hangar 2 · Vacuum lift','第2格納庫・減圧して荷扱い階へ']
export const annexStops=[
 {room:'office',name:officeName,stop:'B1'},
 {room:'kiln',name:deckName,stop:'B2'}
]
export const officeLift={...annexStops[0],at:'lock',
 rails:[-.57,.57].map(t=>[621.3,office.y+2.23+t,plan.hall.z+1.12,2]),
 out:{x:622.84,y:office.y+2.23,z:plan.hall.z,yaw:0}}
export function liftWall(x,y,r){
 return x>619-r&&x<621.43+r&&Math.abs(y-office.y-2.23)<1.06+r
}
export const officeRails=rails(office,0,-3.18),airRails=rails(office,0,3.18)
export const kilnRails=rails(deck,0,6.8)
export const annexRoom=name=>name==='office'||name==='kiln'
export function transfer(inside,next,off,bare){
 const from=!!inside&&!inside.scene.vacuum,to=!!next&&next.room!=='kiln'
 return from&&to?between:passage(!to,from?off:bare)
}
export function annexScene(kind,arrival,light,ground){
 const vacuum=kind==='kiln',a=vacuum?deck:office
 const exit={name:['Indoor passage · Homes','連絡通路・住まいへ'],
  to:{room:arrival?'arrival-passage':'passage',name:['Indoor passage','連絡通路'],at:vacuum?'B2':'B1'},
  rails:vacuum?kilnRails:officeRails}
 if(vacuum)exit.name=['Lift · Pressurise for the passage','昇降機・加圧して連絡通路へ']
 const exits=vacuum?[exit]:[exit,{to:null,name:['Hall 1 · Vent to bay','第1格納庫・減圧して整備床へ'],rails:airRails,out:officeLift.out}]
 function free(x,y,r){
  x-=a.x;y-=a.y
  if(vacuum)return Math.abs(x)+r<1.44&&y-r> -4.67&&y+r<6.9
  if(Math.abs(x)+r>=1.56||Math.abs(y)+r>=3.24)return false
  // Two workstations and their chairs. Keep the inspection aisle clear.
  return !(x-r<-.98&&Math.abs(y)<2.15+r||x-r<-.12&&Math.abs(Math.abs(y)-1.22)<.34+r)
 }
 return {model:{network:true},exits,vacuum,light:vacuum?null:{key:105,share:.66},
  ground:{support:(x,y)=>free(x,y,0)?a.z:null,solid:(x,y,z,r)=>!free(x,y,r)},
  door(at){
   if(vacuum)return {...deck,y:deck.y+5.34,yaw:-up}
   const fromLock=at==='lock'
   return {...office,x:office.x+.36,y:office.y+(fromLock?1.97:-1.97),yaw:fromLock?-up:up}
  },
  enter(){},update(){
   if(vacuum)return
   ground.value=.1
   light.value[0].set(.92,.95,1).multiplyScalar(92*SENSOR/136000)
   light.value[3].set(.92,.95,1).multiplyScalar(56*SENSOR/136000)
  },
  leave(){
   if(vacuum)return
   for(const v of light.value)v.set(0,0,0)
   ground.value=1
  }}
}
