import assert from 'node:assert/strict'
import {init,request,dumpPreview,rates,outlook} from '../src/sim.mjs'
import {newLesson,lessons,fieldPoints,drivePanel,fieldLaunch,instruction} from './legacy-field33.mjs'
import {powerPanel} from '../src/energy-ui.mjs'

for(const step of [0,3,5,7,lessons-1])assert.deepEqual(Object.keys(fieldPoints({step})),['A','B','H'])
for(const end of [{step:lessons},null,undefined])assert.deepEqual(Object.keys(fieldPoints(end)),['H'])

const w=fieldLaunch(init()),r=w.rovers[0]
const button=(id,label)=>'['+id+'] '+label
const ja={D:(en,jp)=>jp,key:k=>'key-'+k,button,elapsed:String}
const en={...ja,D:en=>en}
for(const ui of [ja,en]){
 const text=drivePanel(w,r,dumpPreview(w,r),ui)
 assert.match(text,ui===ja?/左クリック.*右クリック.*停止。荷は空けません/:/Left-click.*Right-click.*stop. No automatic unloading/)
 assert.match(text,/\[point:H\]/)
 assert.match(text,/\[tool:dump\]/)
 for(const [step,point] of [[3,'A'],[5,'B'],[7,'H'],[17,'H']]){
  const drive=drivePanel(w,r,dumpPreview(w,r),ui,{step})
  assert.ok(drive.includes('[point:'+point+']'))
 }
 const msg=(step,mode=step>=13?'build':'drive')=>instruction(w,{mode},{...newLesson(),step},ui,dumpPreview(w,r))
 assert.match(msg(0).hint,ui===ja?/左ボタン/:/left mouse button/)
 assert.match(msg(4).hint,/key-collect/)
 assert.match(msg(13).hint,/key-rotate/)
 assert.match(msg(13,'drive').hint,/key-m:build/)
 assert.match(msg(14).hint,/key-place/)
 assert.match(msg(15).hint,/key-power/)
 assert.match(msg(16).hint,/Esc/)
}

w.feed=30
assert.equal(request(w,0),'')
const before=structuredClone(w)
const bus=rates(w),forecast=outlook(w,true)
for(const ui of [ja,en]){
 const guided=powerPanel(w,bus,[],{...ui,guided:true},forecast)
 assert.equal((guided.match(/name="powerTab"/g)||[]).length,3)
 assert.match(guided,/value="now" checked.*value="day".*value="wiring"/)
 assert.match(guided,ui===ja?/いま.*24 時間.*配線/:/Now.*24 hours.*Wiring/)
 assert.match(guided,ui===ja?/energy-focus.*焼結炉.*8 kW/:/energy-focus.*Sintering furnace.*8 kW/)
 assert.match(guided,/energy-guide.*Esc/)
 assert.doesNotMatch(guided,/越夜|Night shortfall|Through the night|energy-packs/)
 const regular=powerPanel(w,bus,[],ui,forecast)
 assert.match(regular,/越夜|Night shortfall|Through the night/)
 assert.doesNotMatch(regular,/energy-guide/)
}
assert.deepEqual(w,before)
console.log('PASS 34 · waypoints, field hints, three power views and first furnace reading')
