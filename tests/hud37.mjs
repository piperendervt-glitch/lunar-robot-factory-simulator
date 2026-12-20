import assert from 'node:assert/strict'
import {advanceTicks,command,dock,init,rates,tripEstimate} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {presets} from '../src/manifest.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {fleet,notices} from '../src/dispatch-ui.mjs'
import {measuredBus} from '../src/energy.mjs'
import {packReadout,tripNote,vehicleDetails} from '../src/rover-readout.mjs'
import {roverPresets} from '../src/rover.mjs'
import {radioDesk,batteryMessage} from '../src/control-voice.mjs'
import {mixer} from '../src/sound.mjs'

const start=roverSpec=>fieldLaunch(init({...presets.standard,items:{...presets.standard.items,parts:0},roverSpec}))
const recovery=(heater=true)=>fieldLaunch(init({tier:'heavy',items:{rover:2,battery:1,reactor:1},roverSpec:{mount:'none',pack:1.2,heater}}))
const jp=(en,ja)=>ja,english=en=>en,point={x:168,y:-244}
const ui=D=>({D,button:(id,text)=>'<button data-key="'+id+'">'+text+'</button>',
 name:()=>D('Mining rover','採掘ローバー'),onSupplyRun:()=>false,elapsed:String,txt:String})
{
 const w=start({mount:'none'}),r=w.rovers[0]
 const trip=tripEstimate(w,r,point)
 assert.ok(trip.out>0&&trip.back>0)
 const before=structuredClone(w)
 assert.match(tripNote(w,0,point,jp),/往復できます.*\n.*復路.*\n.*上り.*日照/)
 assert.match(tripNote(w,0,point,english),/Enough for a round trip/)
 assert.match(tripNote({...w,terrain:{estimated:true}},0,point,jp),/未受信/)
 assert.deepEqual(w,before)
 r.kwh=trip.out/2000
 assert.match(tripNote(w,0,point,jp),/片道分にも足りません/)
 r.kwh=(trip.out+trip.back/2)/1000
 assert.match(tripNote(w,0,point,jp),/片道分しかありません/)
 assert.match(tripNote(w,0,point,english),/Only enough charge for one way/)
 assert.equal(command(w,'target',[0,'point',null,point],0),'')
 assert.equal(r.goal.x,point.x)
}
{
 const w=start(roverPresets.ice),r=w.rovers[0]
 const bus=rates(w)
 const power=packReadout(r,bus.lights.rovers[0],jp)
 assert.match(power,/5.42 kWh/)
 assert.ok(power.includes(Math.round(bus.lights.rovers[0].solar)+' W'))
 assert.match(vehicleDetails(w,0,ui(jp)),/追尾マスト/)
 assert.match(vehicleDetails(w,0,ui(english)),/Tracking mast/)
 assert.equal(command(w,'autoCharge',[0,false],0),'')
 assert.match(vehicleDetails(w,0,ui(jp)),/自動退避 ・ 切/)
 assert.equal(command(w,'autoCharge',[0,true],0),'')
 const detail=fleet(w,[],ui(jp))
 assert.match(detail,/自動退避 ・ 入/)
 assert.match(detail,/レールの接点/)
 assert.doesNotMatch(detail,/基地から給電|undefined|NaN|Infinity/)
 assert.equal(measuredBus(w).vehicles[0].bus,0)
 Object.assign(r,dock,{kwh:1.2})
 assert.equal(measuredBus(w).vehicles[0].input,.5)
}
{
 const w=recovery(),r=w.rovers[0]
 const calls=[]
 const sound={sayBattery:(text,lang)=>calls.push({text,lang}),say(){},silence(){}}
 const desk=radioDesk(sound,true)
 desk.observe(w)
 r.kwh=.24001
 assert.equal(command(w,'camera',[0]),'')
 const report=simulate(w,{ticks:90,steer:[0,0],speed:1})
 desk.observe(w,report.notifications)
 assert.ok(r.lowBattery)
 assert.equal(w.history.filter(e=>e.type==='lowBattery').length,1)
 const alert=desk.update(null,0)
 assert.equal(alert.text[1],'採掘ローバー 01 の電池が残り 20% です。')
 assert.deepEqual(calls,[{text:batteryMessage(0),lang:'ja'}])
 assert.match(notices(w,[],ui(jp)),/jump:rover:0.*採掘ローバー 01 の電池が残り 20%/)
 desk.observe(w,[])
 desk.update(null,60000)
 const loaded=radioDesk(sound,true)
 loaded.observe(structuredClone(w))
 loaded.update(null,0)
 assert.equal(calls.length,1,'No second alert for an old received event or after reloading')
 assert.match(vehicleDetails(w,0,ui(jp)),/rescue:0:1:jump.*02 を現地充電に送る/)
 assert.doesNotMatch(vehicleDetails(w,0,ui(jp)),/rescue:0:1:tow/)
 r.kwh=0
 assert.match(vehicleDetails(w,0,ui(english)),/rescue:0:1:tow.*Tow with 02/)
 assert.equal(command(w,'maintain',[{actor:'rover1',target:'rover0',action:'jump'}],1),'')
 assert.match(vehicleDetails(w,0,ui(jp)),/02 → 01 · 現地充電/)
 advanceTicks(w,180*30,[0,0])
 const {vehicles}=measuredBus(w)
 assert.equal(vehicles[0].donor,1)
 assert.equal(vehicles[0].transfer,.45)
 assert.ok(vehicles[0].net>0&&vehicles[1].net<0)
 advanceTicks(w,30,[0,0])
 for(const [i,v] of vehicles.entries())assert.ok(Math.abs((w.rovers[i].kwh-v.stored)*3600-v.net)<1e-8)
}
{
 const calls=[],remote={lang:'ja-JP',localService:false},local={lang:'en-US',localService:true}
 // Simulate a machine with only a network Japanese voice. An installed
 // English voice is allowed. With no installed voice only captions remain.
 globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
 globalThis.speechSynthesis={getVoices:()=>[remote,local],speak:v=>calls.push(v)}
 try{
  const audio=mixer({effects:1,voice:.7,music:.4},{})
  audio.start()
  audio.sayBattery(batteryMessage(1),'ja')
  assert.equal(calls.length,1)
  assert.equal(calls[0].voice,local)
  assert.equal(calls[0].volume,.7)
  assert.match(calls[0].text,/Mining rover 02.*20%/)
  calls[0].onend()
  assert.equal(audio.speaking,false)
  audio.volume('voice',0)
  audio.sayBattery(batteryMessage(0),'ja')
  audio.volume('voice',.7)
  speechSynthesis.getVoices=()=>[remote]
  audio.sayBattery(batteryMessage(0),'ja')
  assert.equal(calls.length,1,'A remote voice is never selected')
 }finally{
  delete globalThis.speechSynthesis
  delete globalThis.SpeechSynthesisUtterance
 }
}
// A live camera replaces the sleeping receiver. Preserve the camera-only
// 960 Wh / 15.2 h check and account separately for the thermostat.
for(const heater of [false,true]){
 const w=recovery(heater),r=w.rovers[0]
 assert.equal(command(w,'camera',[0]),'')
 const {vehicles,r:bus}=measuredBus(w)
 const heat=bus.lights.rovers[0].heat
 assert.equal(heat>0,heater)
 assert.ok(Math.abs(-vehicles[0].net*950-heat-60)<1e-9)
 const seconds=960*.95*3600/(60+heat)
 if(!heater)assert.equal(seconds,54720)
 // Stop within the original 0.02 Wh of the threshold, even with heat.
 const ticks=Math.ceil(seconds*30)-(heater?22:30)
 let joules=0,last=0
 advanceTicks(w,ticks,[0,0],()=>{
  joules+=r.aux*(w.t-last)
  last=w.t
 })
 assert.ok(Math.abs((1.2-r.kwh)*3.6e6*.95-joules-60*w.t)<1e-5)
 assert.ok(!r.lowBattery&&r.kwh>.24&&r.kwh<.24002)
 if(heater&&process.argv.includes('--shots')){
  const {mkdirSync,writeFileSync}=await import('node:fs')
  const folder='logs/rover38/hud'
  mkdirSync(folder,{recursive:true})
  writeFileSync(folder+'/camera.json',JSON.stringify(w))
 }
 advanceTicks(w,60)
 assert.equal(w.history.filter(e=>e.type==='lowBattery'&&e.id==='rover0').length,1)
 assert.ok(Math.abs(w.history.find(e=>e.type==='lowBattery').t-seconds)<=1/30)
}
console.log('PASS 37 · trip estimates, fleet power, camera and heater draw, recharge controls and local battery reports')
