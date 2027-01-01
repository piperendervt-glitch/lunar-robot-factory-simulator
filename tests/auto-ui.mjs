import assert from 'node:assert/strict'
import {canAutoBase,canChooseAutoBase,markAutoStart} from '../src/auto-access.mjs'
import {applyLandingSpeed,autoControl} from '../src/auto-ui.mjs'
import {briefing} from '../src/departure.mjs'

const base=preset=>({realism:{preset}})
const running={enabled:true,reason:'soil',built:4}
// Full opening and Skip share the same single-use landing hook. A saved
// operator or a manual restart doesn't carry the launch view's opt-in.
const flight={autoLanding:true},active=markAutoStart({...base('intro'),autoBase:running})
const speeds=[],choose=v=>speeds.push(v)
applyLandingSpeed(flight,active,choose)
assert.deepEqual(speeds,[1000])
choose(10)
applyLandingSpeed(flight,active,choose)
applyLandingSpeed({},JSON.parse(JSON.stringify(active)),choose)
applyLandingSpeed({autoLanding:true},{...active,autoBase:{enabled:false}},choose)
applyLandingSpeed({autoLanding:true},{...active,challenge:{}},choose)
assert.deepEqual(speeds,[1000,10])
for(const preset of ['intro','standard','realistic']){
 const w=base(preset)
 assert.equal(canChooseAutoBase(preset),preset==='intro')
 assert.equal(canAutoBase(w),false,'A prior save or a trial has no new-game selection')
 markAutoStart(w)
 assert.equal(canAutoBase(w),preset==='intro')
 assert.equal(canAutoBase({...w,challenge:{}}),false)
}

// A separate module instance reads the development build constant.
// Loading a world marked by that build must never unlock another preset.
const before=Object.getOwnPropertyDescriptor(globalThis,'__QA__')
try{
 globalThis.__QA__=true
 const qa=await import('../src/auto-access.mjs?qa')
 for(const preset of ['intro','standard','realistic']){
  const w=qa.markAutoStart(base(preset))
  assert.equal(qa.canChooseAutoBase(preset),true)
  assert.equal(qa.canAutoBase(w),true)
  assert.equal(canAutoBase(JSON.parse(JSON.stringify(w))),preset==='intro')
 }
}finally{
 if(before)Object.defineProperty(globalThis,'__QA__',before)
 else delete globalThis.__QA__
}

for(const ja of [true,false]){
 const ui={D:(en,jp)=>ja?jp:en,button:(k,s)=>'['+k+']'+s,ico:()=>''}
 const old={...base('intro'),autoBase:running}
 const w=markAutoStart(base('intro'))
 for(const view of ['landing','menu','hud']){
  assert.equal(autoControl({...active,project:{}},ui,view),'')
  assert.equal(autoControl(old,ui,view),'')
  assert.equal(autoControl({...old,realism:{preset:'realistic'},autoBaseEligible:true},ui,view),'')
 }
 assert.equal(autoControl(w,ui,'hud'),'')
 assert.match(autoControl(w,ui,'menu'),/\[autoBase:start\]/)
 const manual=briefing(ui,true,autoControl(w,ui,'landing'))
 assert.match(manual,/\[autoBase:start\]/)
 assert.match(manual,/\[begin\]/)
 w.autoBase={...running}
 const button=autoControl(w,ui,'hud')
 assert.match(button,/\[autoBase:stop\]/)
 assert.ok(button.includes(ui.D('Dig & haul','採掘・運搬')))
 assert.match(autoControl(w,ui,'menu'),/4/)
 assert.match(autoControl(w,ui,'menu'),/0\/60 kg/)
 assert.match(autoControl(w,ui,'landing'),/60 kg/)
 assert.match(autoControl(w,ui,'landing'),/monthly|月単位/)
 assert.match(button,/0\/3/)
 w.autoBase.reason='radio'
 assert.match(autoControl(w,ui,'menu'),/link|通信待ち/)
 w.autoBase.reason='reserve'
 Object.assign(w,{cells:['belt','coil','fab'].map(k=>({k})),rovers:[{},{}],feed:40,packedFeed:3})
 assert.match(autoControl(w,ui,'hud'),/37\/60 kg/)
 const automatic=briefing(ui,true,autoControl(w,ui,'landing'),true)
 assert.match(automatic,/\[autoBase:stop\]/)
 assert.ok(automatic.includes(ui.D('Start automatically','自動進行で始める')))
 w.autoBase.issue=['Missing a <rover>','<ローバー>がありません']
 assert.ok(autoControl(w,ui,'menu').includes(ui.D('&lt;rover&gt;','&lt;ローバー&gt;')))
 w.autoBase.enabled=false
 assert.match(autoControl(w,ui,'hud'),/\[autoBase:start\]/)
}
console.log('PASS automatic progress opt-in, mission eligibility and bilingual controls')
