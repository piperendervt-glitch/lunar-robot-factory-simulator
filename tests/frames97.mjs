import assert from 'node:assert/strict'
import {init,quote,install,advanceTicks,cell} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {fitHeight,breaks,breakPage} from '../src/construction.mjs'

// A frame 1 m high pressed on a rise lifts the deck and the joint at the
// lander gives way. Cut to the ground, the same frame stands.
const base=preset=>{const w=init({...presets.standard,realism:{preset}});advanceTicks(w,900);w.feed=1e5;return w}
const frame={k:'',metal:'',shape:'frame',h:1}
function put(w,q){
 const n=w.cells.length
 install(w,{...q,dest:{...q.dest,id:w.uid++}},true);w.rev++
 advanceTicks(w,30)
 return w.cells.length-n
}
for(const preset of ['intro','standard']){
 const w=base(preset)
 for(let i=0;i<2;i++)assert.equal(put(w,quote(w,w.cells.at(-1).id,0,1)),1)
 const sel=w.cells.at(-1).id,tall=fitHeight(w,{...frame,sel,dir:0})
 assert.ok(tall>=.3&&tall<.8,tall)
 assert.equal(tall,Math.round(tall*100)/100)
 assert.equal(fitHeight(w,{...frame,sel,dir:0,fit:false}),1)
 assert.equal(fitHeight(w,{...frame,sel,dir:4}),1)
 assert.equal(fitHeight(w,{...frame,sel,dir:0,k:'film'}),1)
 const full=structuredClone(w),bad=quote(full,sel,0,1)
 assert.ok(breaks(bad)&&!breaks(quote(w,sel,0,tall)))
 const ui={D:(en,ja)=>ja,button:(cmd,s)=>'['+cmd+' '+s+']'}
 const [,text]=breakPage(w,{...frame,sel,dir:0,tall:1},ui)
 assert.match(text,/cm 高く/);assert.match(text,new RegExp('placeFit 高さ '+tall.toFixed(2)));assert.match(text,/placeAnyway/)
 assert.ok(put(full,bad)<0,'the forecast break did not happen')
 assert.equal(put(w,quote(w,sel,0,tall)),1);assert.ok(w.stress<.5&&!w.debris.length)
 assert.equal(cell(w,w.cells.at(-1).id).h,tall)
}
// Bases grown at random: nothing falls unless the player was asked first.
let seed=1
const pick=n=>(seed=seed*16807%2147483647)%n
for(const preset of ['intro','standard'])for(let run=0;run<2;run++){
 const w=base(preset);seed=run*97+5
 let asked=0
 for(let i=0;i<200;i++){
  const sel=w.cells[pick(w.cells.length)].id,dir=pick(4)
  const q=quote(w,sel,dir,fitHeight(w,{...frame,sel,dir}))
  if(q.err||q.waitRail)continue
  if(breaks(q)){asked++;continue}
  assert.equal(put(w,q),1,preset+' '+run+' '+i)
 }
 assert.ok(w.cells.length>35&&!w.debris.length&&!w.tip,w.cells.length)
 console.log('PASS 97 frames cut to the ground,',preset,w.cells.length,'cells, asked first',asked,'times')
}
