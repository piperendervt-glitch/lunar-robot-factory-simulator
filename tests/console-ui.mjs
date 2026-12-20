import assert from 'node:assert/strict'
import {init,command} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {defaults,defaultBar,categories,permitted,rebind,searchIndex,nextFace,goals,guide} from '../src/console-ui.mjs'
import {noticeRows,locate,canAssign,fleet,inspector} from '../src/dispatch-ui.mjs'
import {masonryUI} from '../src/masonry-ui.mjs'

const map=rebind(defaults,'m:drive',defaults['m:build'])
assert.equal(map['m:drive'],'KeyQ')
assert.equal(map['m:build'],'KeyG')
assert.equal(new Set(Object.values(map)).size,Object.keys(defaults).length)
for(const code of ['Escape','Digit1','ArrowLeft','ControlLeft','Tab'])assert.equal(rebind(map,'up',code),null)
assert.equal(rebind(map,'unknown','KeyZ'),null)
assert.deepEqual([0,2,1,3,4,5].map(nextFace),[2,1,3,0,5,4])
assert.deepEqual(Object.keys(categories),['structure','production','power','logistics','communications','maintenance','observation','architecture','living','spaceport'])
const w=init()
for(const k of defaultBar)assert.ok(permitted(w,k))
assert.ok(!permitted(w,'shape:arch')&&!permitted(w,'kit:solar'))
assert.ok(permitted({...w,free:true},'kit:solar'))
assert.ok(!permitted(init(presets.minimum),'shape:frame'))
assert.ok(!permitted(w,'kit:bogus'))
for(const preset of ['intro','standard','realistic']){
 const current=init({...presets.standard,realism:{preset}})
 const shown=current.downlink?{...current.downlink.report,realism:current.realism}:current
 const copy=JSON.stringify(current)
 assert.equal(permitted(shown,'shape:arch'),preset!=='intro')
 assert.equal(permitted({...shown,free:true},'kit:reactor'),preset==='intro')
 for(const ja of [true,false]){
  const D=(en,jp)=>ja?jp:en
  const button=(k,s)=>'<button data-key="'+k+'">'+s+'</button>'
  const ui={D,button,ja,key:k=>defaults[k],name:k=>k||'cell',profile:preset,elapsed:String,duration:String,reading:()=>'',onSupplyRun:()=>false}
  ui.stone=masonryUI(ui)
  const list=searchIndex(shown,ui)
  for(const id of ['inspect:rover:0','inspect:cell:0','item:core','inspect:equipment:sieve','inspect:builder:0','inspect:site:1'])
   assert.ok(list.some(row=>row.cmd===id),id)
  assert.ok(list.find(row=>row.cmd==='item:core').match.includes('精密'))
  assert.ok(guide(shown,ui).includes(ja?'分野別':'Reference by topic'))
  assert.ok(!guide(shown,ui).includes('nextOptions'))
  assert.ok(goals(shown,'','',ui).includes('contracts'))
  assert.ok(fleet(shown,[],ui).includes('locate:builder:0'))
  for(const [kind,id] of [['rover',0],['builder',0],['cell',0],['site',1],['equipment','radio'],['equipment','sieve'],['base','base']]){
   const info=inspector(shown,{kind,id},ui)
   assert.ok(info.includes('deselect')&&!info.includes('undefined')&&!info.includes('NaN'),info)
  }
 }
 assert.equal(JSON.stringify(current),copy)
}
assert.ok(canAssign(w,0)&&!canAssign(w,1))
const busy={...w,rovers:[{...w.rovers[0],service:'reactor'}]}
assert.ok(!canAssign(busy,0))
assert.equal(locate(w,{kind:'site',id:1}),w.sites[0])
assert.equal(command(w,'target',[0,'rock',1],0),'')
const tick=world=>simulate(world,{ticks:9000,steer:[0,0],speed:100,off:{process:true}})
const harvest=tick(w)
assert.equal(harvest.reason,undefined)
assert.ok(harvest.notifications.some(n=>n.type==='pickup'&&n.where==='rover:0'))
assert.ok(!('notifications' in w))
w.accounts.paid.sieve={t:w.t+1,cr:42}
w.history.push({type:'failure',id:'rover0',t:w.t+2})
const rows=noticeRows(w,harvest.notifications)
assert.deepEqual(rows.slice(0,2).map(e=>e.where),['rover:0','equipment:sieve'])
assert.ok(rows.every((e,i)=>!i||rows[i-1].t>=e.t))
const delayed=init({...presets.standard,realism:{preset:'realistic'}})
// Leave the t=0 handover before injecting a new surface event.
simulate(delayed,{ticks:1,steer:[0,0],speed:1})
delayed.events.push('pickup')
const held=simulate(delayed,{ticks:1,steer:[0,0],speed:1})
assert.deepEqual(held.notifications,[])
assert.deepEqual(noticeRows(delayed.downlink.report,[]),[])
console.log('PASS console navigation, unlocks, multilingual inspection, dispatch and received events')
