import assert from 'node:assert/strict'
import {Scene,Vector3,Box3,Raycaster} from 'three'
import {townView} from '../src/town-view.mjs'
import {walkStep} from '../src/town-walk.mjs'
import {init,advanceTicks} from '../src/sim.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {habitatQuote,finishHabitat,habitatCommand} from '../src/habitat.mjs'

const scene=new Scene(),draw=townView(scene)
const bounds=()=>new Box3().setFromObject(scene,true)
const f=init()
const build=(kind,x,y,rot=0)=>{
 const q=architectureQuote(f,{kind,x,y,rot})
 assert.equal(q.err,'')
 installArchitecture(f,q.pieces)
}
build('hangar',8,-14)
const start=f.buildings.find(p=>p.kind==='base'),eye={id:start.id}
const move=(a,b)=>{for(let j=0;j<20;j++)walkStep(f,eye,0,.05,a,b)}
move(0,1)
assert.ok(eye.y>-13.3&&eye.y<-13.16)
move(.35,0)
move(0,-1)
assert.ok(eye.x>8.3&&eye.y<-14)
draw(f)
assert.ok(Math.abs(bounds().max.z-start.z-3.071)<.03)
const old=scene.children.at(-1).children[0].geometry
draw(structuredClone(f))
assert.equal(scene.children.at(-1).children[0].geometry,old)
build('crane',4,-14)
build('tower',4,-18)
draw(f)
assert.ok(bounds().max.z>12)
Object.assign(eye,{id:f.buildings.find(p=>p.x===4&&p.kind==='floor').id,x:null})
move(0,-.63);move(-.35,0);move(0,1);move(0,.26);move(.7,0);move(0,-1);move(0,-.26)
assert.ok(Math.abs(eye.z-f.buildings.find(p=>p.level===2).z)<1e-8)
draw(null)
assert.ok(bounds().isEmpty())

const w=init(),q=habitatQuote(w,{x:-13,y:-16,kind:'pod',window:true})
draw(w,{...q,plan:{kind:q.kind,x:q.x,y:q.y}})
assert.ok(bounds().max.z>q.z+2.7)
const a=finishHabitat(w,q)
draw(w)
assert.ok(bounds().max.z<q.z+.72)
const b=finishHabitat(w,{kind:'tunnel',x:-11,y:-16,window:true})
a.inflate=b.inflate=1
draw(w)
assert.ok(bounds().max.z>q.z+2.7)
const ray=new Raycaster(new Vector3(a.x,a.y,a.z+1.34),new Vector3(1,0,0))
function range(){
 scene.updateMatrixWorld(true)
 return ray.intersectObject(scene,true)[0].distance
}
assert.ok(range()<1)
const observer={id:a.id,keys:{KeyW:true}}
const march=()=>{for(let i=0;i<12;i++)walkStep(w,observer,-Math.PI/2,.2)}
march()
assert.equal(observer.id,a.id)
assert.equal(habitatCommand(w,a.id,'open',b.id),'')
advanceTicks(w,59)
draw(w)
assert.ok(range()<1)
advanceTicks(w,1)
draw(w)
assert.ok(range()>2.5)
const saved=JSON.stringify(w)
march()
assert.equal(observer.id,b.id)
assert.ok(observer.x<-10.3)
assert.equal(JSON.stringify(w),saved)
assert.equal(habitatCommand(w,b.id,'close',a.id),'')
advanceTicks(w,60)
draw(w)
assert.ok(range()<1)
draw(null)
assert.ok(bounds().isEmpty())

