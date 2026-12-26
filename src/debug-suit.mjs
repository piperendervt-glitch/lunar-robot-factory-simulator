// Only the developer's start screen opens these copies. Keep the packed
// worlds and the file reader out of the simulation worker.
import {starts,trials,arrivals,startWorld} from './starts/index.mjs'
import {MIN_SAVE,SAVE_VERSION,restorePower} from './sim.mjs'
import {newCrew} from './crew.mjs'
import {closePilot} from './teleop.mjs'
import {openSuit} from './eva-physics.mjs'
import {stepSite} from './eva-walk.mjs'
import {deckGround,onDeck} from './building-space.mjs'

export function debugStarts(D){
 const names={
  moonwalk:D('Spacewalk trial base','月面を歩く体験版の基地'),
  advanced:D('Developed base','発展した基地'),
  ready:D('Ready for Ryugu','送り出しの準備が整った基地'),
  arrival:D('Ryugu arrival · from the Moon','リュウグウ到着時の基地（月から）'),
  direct:D('Ryugu arrival · direct from Earth','リュウグウ到着時の基地（地球から直行）'),
  workshop:D('Trial · seed factories','体験版・工場を増やしてみる')
 }
 return [...trials,...starts,...arrivals].map(({id,day})=>({id,day,name:names[id]||id}))
}

async function readWorld(blob){
 const [first,second]=new Uint8Array(await blob.slice(0,2).arrayBuffer())
 const data=first===31&&second===139?blob.stream().pipeThrough(new DecompressionStream('gzip')):blob
 return new Response(data).json()
}

function outside(w,prior){
 if(prior?.phase==='outside'&&[prior.x,prior.y,prior.z].every(Number.isFinite)){
  const p=stepSite(w,{...prior,unlimited:true},prior.x,prior.y)
  if(p&&!p.machine)return p
 }
 // Start south of the first lander, facing the base. Look farther away
 // when the landing area has since been built over. Do not start indoors.
 for(let r=8;r<=128;r+=2)for(let n=0;n<32;n++){
  const a=2*Math.PI*n/32
  const x=r*Math.sin(a),y=-r*Math.cos(a)
  if(onDeck(x,y,w))continue
  const p=stepSite(w,{x,y,z:deckGround(x,y,w),unlimited:true},x,y)
  if(p&&!p.machine&&!p.ladder)return p
 }
 throw Error('No free ground near base')
}

// A file and a packed start already deserialize into private worlds.
// The current mission may still be held by the title page, so copy it first.
export async function debugWorld(source){
 const w=typeof source==='string'?await startWorld(source):
  source instanceof Blob?await readWorld(source):structuredClone(source)
 if(!Number.isInteger(w?.v)||w.v<MIN_SAVE||w.v>SAVE_VERSION||!Number.isFinite(w.t)||
    !w.teleop||!w.terrain||!w.accounts||!Array.isArray(w.rovers)||!Array.isArray(w.cells))throw Error('Invalid mission')
 restorePower(w)
 closePilot(w)
 w.camera=-1
 w.span=null
 const c=w.crew??=newCrew(),prior=c.eva
 const {x,y,z,ladder}=outside(w,prior)
 // An empty base needs no fabricated resident, airlock or cargo. A positive
 // ID also lets the helmet choose the same tape colour on a later visit.
 const wearer=c.people.find(p=>p.id===prior?.person&&p.health!=='dead')
 const person=wearer?.id??1+c.people.reduce((max,p)=>Math.max(max,p.id),0)
 if(wearer)wearer.room=0
 c.enabled=true
 c.warnings=c.warnings.filter(a=>a.person!==person)
 c.eva={unlimited:true,person,phase:'outside',suited:true,suit:openSuit(),
  x,y,z,ladder,move:{x:0,y:0},speed:prior?.unlimited&&prior.speed===3?3:1,
  visor:prior?.visor??true,distance:0,backtrack:0,route:[],trail:[],strain:0,exertion:0,
  left:0,fallen:false,sample:0,task:null,part:null,auto:'',error:''}
 return w
}
