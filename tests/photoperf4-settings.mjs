import assert from 'node:assert/strict'
import {preset} from '../src/graphics.mjs'
import {headsetPictures,vrCard} from '../src/vr-demo.mjs'
import {vrOptions,vrFilmTone,loadWalk,chooseWalk} from '../src/vr-options.mjs'
import {trialDesk} from '../src/trial-desk.mjs'
import {excursionDesk} from '../src/future-ui.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'
import {prepareVisit} from '../src/visit-warm.mjs'

const ui={D:(en,ja)=>ja,button:(k,s)=>'<button data-key="'+k+'">'+s+'</button>'}
const device={vrWalk:{mode:'arms',stickSpeed:1.2},graphics:preset('high')}
const original={vrWalk:{...vrOptions},vrFilmTone}
const read=()=>loadWalk(k=>device[k],(k,v)=>{device[k]=JSON.parse(JSON.stringify(v))})
const globals={__QA__:true,window:{addEventListener(){}},document:{
 addEventListener(){},getElementById:()=>({}),body:{classList:{remove(){}}}
}}
const saved=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
const previousDay=seenUtc()
try{
 Object.assign(globalThis,globals)
 const visit=()=>headsetPictures.smooth('visit')
 read()
 const plain=headsetPictures.smooth()
 assert.equal(plain.filmTone,false)
 assert.deepEqual(visit(),{...plain,tourVR:true,reach:8,aa:4,shadow:2,soft:true,filmTone:true,rideCab:true,rideCrew:true,exteriorScale:1})
 const arrival=()=>headsetPictures.smooth('visit',true)
 assert.deepEqual(arrival(),{...visit(),rideCab:false,rideCrew:false})
 assert.equal(vrOptions.mode,'arms')
 assert.doesNotMatch(vrCard(ui,{}),/vrWalk:filmTone/)
 assert.match(vrCard(ui,{more:true}),/ヘッドセットの絵.*vrWalk:filmTone.*映画の色調 · 入/)
 chooseWalk('vrWalk:filmTone')
 assert.equal(device.vrFilmTone,false)
 assert.deepEqual(device.vrWalk,{mode:'arms',stickSpeed:1.2})
 assert.deepEqual(device.graphics,preset('high'))
 loadWalk(()=>({}))
 assert.equal(visit().filmTone,true)
 read()
 assert.equal(visit().filmTone,false)
 assert.match(vrCard(ui,{more:true}),/映画の色調 · 切/)
 assert.match(vrCard({...ui,D:en=>en},{more:true}),/Film colour · Off/)

 const noop=()=>{},screen=()=>device.graphics
 const trial=trialDesk(ui,{}, {},noop,noop,screen)
 await trial.action()
 assert.deepEqual(trial.u.graphics,visit())
 assert.doesNotMatch(trial.card()[1],/vrWalk:filmTone/)
 await trial.action('more')
 assert.match(trial.card()[1],/ヘッドセットの絵.*映画の色調 · 切/)
 assert.match(trial.card()[1],/100%（標準）/)
 assert.doesNotMatch(trial.card()[1],/72%（標準）/)
 for(const n of [85,100,72]){
  assert.ok(trial.card()[1].includes('vrWalk:exterior:'+n))
  chooseWalk('vrWalk:exterior:'+n)
  read()
  assert.equal(device.vrExterior,n)
  for(const g of [visit(),arrival()])assert.equal(g.exteriorScale,n/100)
  assert.deepEqual(headsetPictures.smooth(),plain)
  assert.deepEqual(device.graphics,preset('high'))
 }
 device.vrExterior=125
 read()
 assert.equal(visit().exteriorScale,1)
 chooseWalk('vrWalk:bare')
 read()
 assert.equal(vrOptions.bare,true)
 assert.equal(visit().filmTone,false)
 assert.match(trial.card()[1],/室内でヘルメットを外す · 入/)
 trial.stop()
 await trial.action('arrive')
 assert.deepEqual(trial.u.graphics,{...visit(),rideCab:false,rideCrew:false})
 assert.equal(trial.u.frame.arrival.inside,'cabin')
 assert.equal(trial.u.graphics.filmTone,false)
 trial.stop()

 // The first cabin link cannot release a live headset during exterior preparation.
 // The trial can start while the cabin is being linked. Finish the
 // hidden objects, room queue and both sample counts before revealing it.
 const order=[]
 let polls=0
 const gl={TIMEOUT_EXPIRED:1,fenceSync:()=>({}),flush:()=>order.push('flush'),
  clientWaitSync:()=>++polls<3?1:2,deleteSync:()=>order.push('drained')}
 const host={renderer:{xr:{isPresenting:true},getContext:()=>gl,info:{programs:[]}},detector:{
  *link(xr){assert.ok(xr);order.push('start');yield;order.push('ready')}
 }}
 const trialView={host,*prepare(u,desktop,entry,job){
   assert.ok(job.collect&&job.submit)
   assert.equal(entry,null)
   order.push('outdoor');yield
  },
  *prepareLighting(){order.push('light');yield},
  draw(u){order.push(u.primeAA??0)}
 }
 const queue=function*(){order.push('rooms');yield}
 const waiting={preview(fn){order.push('preview');fn()}}
 const state={}
 for(const _ of prepareVisit(trialView,state,()=>waiting,queue())){}
 assert.deepEqual(order,['start','outdoor','rooms','light','ready','preview',4,0,'flush','drained'])
 assert.equal(polls,3)
 assert.equal('primeAA' in state,false)
 const linked=[]
 const view={preload(){},*prepare(u,g,entry){
  assert.deepEqual(u.graphics,visit())
  linked.push('cab');entry();yield
  linked.push('outside')
 }}
 const stage={excursion:()=>view}
 const enter=({prepare})=>{stage.xr=true;stage.session={};return prepare(()=>true)}
 const ride=excursionDesk(ui,stage,{},noop,noop,screen,null,enter)
 await ride.action()
 await ride.action('vr')
 assert.ok(ride.entered&&ride.ready)
 assert.deepEqual(linked,['cab','outside'])
 assert.deepEqual(ride.u.graphics,visit())
 ride.key({code:'KeyF',preventDefault(){}})
 assert.equal(ride.u.graphics.filmTone,true)
 assert.equal(visit().filmTone,false)
 ride.stop()
 chooseWalk('vrWalk:filmTone')
 read()
 assert.equal(visit().filmTone,true)
 assert.equal(vrOptions.bare,true)
 device.vrFilmTone='false'
 read()
 assert.equal(visit().filmTone,true)
}finally{
 setSeen(previousDay)
 loadWalk(k=>original[k])
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
}
console.log('PASS P4 · headset picture, detailed cards, local film preference and tour entry')
