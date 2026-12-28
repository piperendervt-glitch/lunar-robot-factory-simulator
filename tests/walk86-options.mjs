import assert from 'node:assert/strict'
import {vrOptions,loadWalk,chooseWalk,cycleWalk,modeName,walkGuide,walkOptions} from '../src/vr-options.mjs'
import {debugTrigger,feetTrigger,suitButtons} from '../src/vr-buttons.mjs'
import {vrCard} from '../src/vr-demo.mjs'

const saved={}
const remember=(key,value)=>saved[key]=value
const defaults={mode:'stick',stickSpeed:1,redirect:false,size:3,gain:1.25,feetGain:1.3,lean:true,look:false,haptics:true,bare:false}
const legacy={mode:'arms',redirect:true,size:4,gain:.85,look:true,haptics:false}
loadWalk(()=>legacy)
assert.deepEqual(vrOptions,{...legacy,feetGain:1.3,stickSpeed:1,lean:true,bare:false})
loadWalk(()=>({mode:'other',redirect:'yes',size:1,gain:100,feetGain:.95,look:[],haptics:0,center:5}),remember)
assert.deepEqual(vrOptions,defaults)
const ui=ja=>({D:(en,jp)=>ja?jp:en,
 button:(key,s,css='')=>'<button data-key="'+key+'" class="'+css+'">'+s+'</button>'})
const guide=walkGuide({ja:[1,2,3,4,5],en:[1,2,3,4,5]})
const first=guide.en
for(const mode of ['stick','room','arms','feet']){
 assert.equal(vrOptions.mode,mode)
 assert.equal(guide.en.length,6)
 assert.equal(guide.ja.length,6)
 assert.equal(guide.en===first,mode==='stick')
 if(mode==='room'){chooseWalk('vrWalk:redirect');chooseWalk('vrWalk:size:2.5')}
 if(mode==='arms'){
  chooseWalk('vrWalk:look');chooseWalk('vrWalk:haptics')
  for(const [sign,limit] of [[1,2],[-1,.8]]){
   for(let i=0;i<30;i++)chooseWalk('vrWalk:gain:'+sign)
   assert.equal(vrOptions.gain,limit)
  }
 }
 if(mode==='feet'){
  assert.equal(modeName(false),'Move your feet')
  assert.equal(modeName(true),'足を動かす')
  assert.match(guide.ja.join(''),/握り.*トリガー/)
  assert.match(guide.en.join(''),/grip.*trigger/)
  for(const [sign,limit] of [[1,2],[-1,1]]){
   for(let i=0;i<30;i++)chooseWalk('vrWalk:feetGain:'+sign)
   assert.equal(vrOptions.feetGain,limit)
   assert.equal(vrOptions.gain,.8)
  }
 }
 for(const ja of [true,false]){
  const html=vrCard(ui(ja),{ready:true,begun:false,error:'',picture:'smooth',more:true})
  assert.ok(!/undefined|NaN/.test(html))
  if(!ja)assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(html))
  assert.ok(html.includes('data-key="vrWalk:'+mode+'" class="sel">'+modeName(ja)))
  for(const k of ['redirect','size:2','size:2.5','size:3','size:4'])assert.equal(html.includes('vrWalk:'+k+'"'),mode==='room')
  for(const k of ['gain:1','gain:-1','body','look'])assert.equal(html.includes('vrWalk:'+k+'"'),mode==='arms')
  for(const k of ['feetGain:1','feetGain:-1'])assert.equal(html.includes('vrWalk:'+k+'"'),mode==='feet')
  assert.equal(html.includes('vrWalk:haptics"'),mode==='arms'||mode==='feet')
  assert.equal(html.includes('vrWalk:lean"'),mode==='feet')
  if(mode==='feet'){
   assert.match(html,ja?/校正/:/calibrate/)
   assert.match(walkOptions({...ui(ja),debug:true}),ja?/握り.*ワープ/:/grip.*warp/)
  }
 }
 assert.equal(cycleWalk(false),modeName(false))
}
assert.equal(guide.en,first)
assert.deepEqual(saved.vrWalk,{mode:'stick',stickSpeed:1,redirect:true,size:2.5,gain:.8,feetGain:1,lean:true,look:true,haptics:false,bare:false})
loadWalk(()=>({}))
assert.deepEqual(vrOptions,defaults)
loadWalk(k=>saved[k])
assert.deepEqual(vrOptions,saved.vrWalk)
{
 const actions=[],v={tracking:{},action:key=>actions.push(key)}
 const pad={buttons:[{pressed:true},{value:0}]}
 for(const mode of ['stick','room','arms']){
  vrOptions.mode=mode
  suitButtons(v,pad,pad,{})
  assert.deepEqual(actions.splice(0),['inspect','calibrate'])
  assert.equal(debugTrigger(pad,false),true)
 }
 vrOptions.mode='feet'
 let last=suitButtons(v,pad,pad,{})
 assert.deepEqual(actions,[])
 for(const side of ['right','left']){
  v.tracking.feetTap=side
  last=suitButtons(v,null,null,last)
 }
 assert.deepEqual(actions,['inspect','calibrate'])
 v.debug={blocked:false}
 assert.equal(debugTrigger(pad,false),false)
 assert.equal(feetTrigger(v,'left',pad),true)
 pad.buttons[1].value=.6
 assert.equal(feetTrigger(v,'left',pad),true)
 assert.equal(feetTrigger(v,'right',pad),false)
 assert.equal(debugTrigger(pad,false),true)
 pad.buttons[1].value=0
 assert.equal(feetTrigger(v,'right',pad),false)
 v.debug.blocked=true
 assert.equal(debugTrigger(pad,true),true)
 assert.equal(feetTrigger(v,'left',pad),false)
 v.debug.blocked=false
 assert.equal(feetTrigger(v,'left',pad),false)
 assert.equal(feetTrigger(v,'left',null),false)
 assert.equal(feetTrigger(v,'left',pad),true)
}
loadWalk(()=>({}))
console.log('PASS 86 · walking controls, English/Japanese guides, limits and saved preferences')
