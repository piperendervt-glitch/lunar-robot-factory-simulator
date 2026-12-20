import assert from 'node:assert/strict'
import {fixture} from './ryugu-campaign.mjs'
import {newDraft,expeditionDesk,launcherOptions} from '../src/ryugu-ui.mjs'
import {craftDraft} from '../src/ryugu-craft.mjs'
import {command} from '../src/sim.mjs'
import {startWorld} from '../src/starts/index.mjs'

const draft={...newDraft(0),route:'earth',day:1494,days:369}
const w=fixture(),before=JSON.stringify(w)
const heavy={...draft,...craftDraft('heavy')}
const small=launcherOptions(w,draft),medium=launcherOptions(w,heavy)
assert.equal(small.tier,'small')
assert.equal(medium.tier,'medium')
assert.equal(small.mass,207.525)
assert.equal(medium.mass,1006.525)
assert.equal(small.best.cost,43.125)
assert.equal(medium.best.cost,78.125)
assert.equal(launcherOptions(w,{...draft,reserve:1100}).tier,'large')
assert.equal(launcherOptions(w,{...draft,reserve:1600}).best,undefined)
assert.equal(launcherOptions(w,{...draft,days:730.5}).best,undefined)
assert.equal(launcherOptions(w,{...draft,autoTier:false,tier:'heavy'}).tier,'heavy')
assert.equal(launcherOptions(w,{...heavy,autoTier:false,tier:'small'}).tier,'small')
const direct=await startWorld('direct')
for(const ja of [true,false]){
 const ui={ja,D:(a,b)=>ja?b:a,button:(key,label,c,disabled)=>'<button data-key="'+key+'" class="'+c+'"'+(disabled?' disabled':'')+'>'+label+'</button>',
  txt:String,credits:String,duration:String,elapsed:String}
 for(const [d,tier] of [[draft,'small'],[heavy,'medium'],[{...heavy,autoTier:false,tier:'large'},'large']]){
  const html=expeditionDesk(w,d,'out',ui)
  assert.ok(html.includes('ryTier:'+tier+'" class="sel"'))
  assert.ok(html.includes('&quot;tier&quot;:&quot;'+tier+'&quot;'))
  assert.match(html,ja?/打ち上げ料金が最も安い/:/lowest launch price/)
  assert.match(html,ja?/大型・特大型は到着時の減速/:/Large and Heavy/)
  assert.match(html,ja?/昼の最大 \/ 昼の平均/:/Daylight peak \/ daylight average/)
  assert.match(html,ja?/1 自転のうち夜の長さ/:/Night per rotation/)
  assert.match(html,/2,295 \/ 1,480 W/)
  assert.doesNotMatch(html,/右クリックで拡大|right-click to zoom|undefined kg|NaN/)
 }
 const noFit=expeditionDesk(w,{...heavy,autoTier:false,tier:'small'},'out',ui)
 assert.match(noFit,/ryDo:launch" class="hot" disabled/)
 for(const [world,label] of [[direct,ui.D('Waiting above Ryugu','上空で待機中')],[w,ui.D('Preparing to leave','出発準備中')]]){
  const state=structuredClone(world)
  if(world===w)assert.equal(command(state,'ryugu',['launch',{...draft,tier:small.tier}]),'')
  const html=expeditionDesk(state,draft,'status',ui)
  assert.equal(html.split(label).length-1,1)
 }
}
assert.equal(JSON.stringify(w),before)
console.log('PASS 42 manual and default Earth launcher, no world mutation, one status label, bilingual estimates')
