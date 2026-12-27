import assert from 'node:assert/strict'
import {vrOptions,loadWalk,chooseWalk,cycleWalk,modeName,walkGuide} from '../src/vr-options.mjs'
import {vrCard} from '../src/vr-demo.mjs'

const saved={}
const remember=(key,value)=>saved[key]=value
const defaults={mode:'stick',redirect:false,size:3,gain:1.25,look:false,haptics:true}
loadWalk(()=>({mode:'other',redirect:'yes',size:1,gain:100,look:[],haptics:0,center:5}),remember)
assert.deepEqual(vrOptions,defaults)
const ui=ja=>({D:(en,jp)=>ja?jp:en,
 button:(key,s,css='')=>'<button data-key="'+key+'" class="'+css+'">'+s+'</button>'})
const guide=walkGuide({ja:[1,2,3,4,5],en:[1,2,3,4,5]},true)
const first=guide.en
for(const mode of ['stick','room','arms']){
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
 for(const ja of [true,false]){
  const html=vrCard(ui(ja),{ready:true,begun:false,error:'',picture:'smooth'})
  assert.ok(!/undefined|NaN/.test(html))
  if(!ja)assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(html))
  assert.ok(html.includes('data-key="vrWalk:'+mode+'" class="sel">'+modeName(ja)))
  for(const k of ['redirect','size:2','size:2.5','size:3','size:4'])assert.equal(html.includes('vrWalk:'+k+'"'),mode==='room')
  for(const k of ['gain:1','gain:-1','body','look','haptics'])assert.equal(html.includes('vrWalk:'+k+'"'),mode==='arms')
 }
 assert.equal(cycleWalk(false),modeName(false))
}
assert.equal(guide.en,first)
assert.deepEqual(saved.vrWalk,{mode:'stick',redirect:true,size:2.5,gain:.8,look:true,haptics:false})
loadWalk(()=>({}))
assert.deepEqual(vrOptions,defaults)
loadWalk(k=>saved[k])
assert.deepEqual(vrOptions,saved.vrWalk)
loadWalk(()=>({}))
console.log('PASS 86 · walking controls, English/Japanese guides, limits and saved preferences')
