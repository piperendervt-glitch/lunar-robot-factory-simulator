import assert from 'node:assert/strict'
import {init,request,command} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {presets} from '../src/manifest.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {machine,production,samplePower,powerChart} from '../src/production-ui.mjs'

const ui=ja=>({ja,D:(en,jp)=>ja?jp:en,elapsed:t=>'T+'+t,name:k=>k||'Frame',
 button:(key,label,cls='')=>'<button data-key="'+key+'" class="'+cls+'">'+label+'</button>'})
const en=ui(false),jp=ui(true)
for(const preset of ['intro','standard','realistic']){
 const world=init({...presets.standard,realism:{preset}})
 const before=JSON.stringify(world)
 const w=earthDisplay(world),screen=production(w,jp)
 for(const key of ['採掘','ふるい','焼結','組立','建設','入力','出力','速度','稼働率','状態'])assert.ok(screen.includes(key))
 assert.equal(screen.includes('基地報告'),preset==='realistic')
 assert.ok(production(w,en).includes('Mining'))
 assert.equal(machine(w,'cell',0,en),'')
 assert.equal(machine(w,'rover',8,en),'')
 assert.equal(machine(w,'equipment','rack',en),'')
 assert.ok(machine(w,'equipment','sieve',en).includes('Waiting for materials'))
 assert.ok(machine(w,'builder',1,en).includes('Awaiting job'))
 assert.doesNotMatch(screen,/NaN|undefined|Infinity/)
 assert.equal(JSON.stringify(world),before,'inspection must not change inventory, jobs, or the received packet')
}
{
 // A direct cut has no named dig site. At 0.001 m/s × 0.1 m × 0.6 m
 // × 1500 kg/m³ the blade removes 0.09 kg/s, or 324 kg/h.
 const w=init(),r=w.rovers[0]
 Object.assign(r,{operation:'cut',lowered:true,lift:.5})
 assert.match(machine(w,'rover',0,en),/Lowering bucket/)
 Object.assign(r,{lift:1,v:.001,cutDepth:.1})
 assert.match(machine(w,'rover',0,en),/324 kg\/h.*Cutting/)
 assert.match(machine(w,'rover',0,jp),/324 kg\/h.*掘削中/)
 Object.assign(r,{operation:null,lowered:false,lift:0,cutDepth:0,sliding:true})
 assert.match(machine(w,'rover',0,jp),/斜面を滑っています/)
 assert.doesNotMatch(machine(w,'rover',0,en),/324 kg\/h/)
}
{
 const w=init(presets.minimum)
 assert.match(production(w,en),/No mining rover/)
 assert.doesNotMatch(production(w,jp),/NaN|undefined|Infinity/)
}
{
 // Packed feed is present, but this build requires material from the sieve.
 // Prerequisites link to the right screens, and previews have no commands.
 const w=init()
 const {input}=metalQuote(w,'lRover')
 w.feed=w.packedFeed=input.feed
 w.metal.stock.motor=input.motor-1
 const rover=lang=>production(w,{...lang,metalTab:10}).split('<article id="recipe-lRover"')[1].split('</article>')[0]
 const before=JSON.stringify(w)
 for(const lang of [en,jp]){
  const card=rover(lang)
  for(const cmd of ['item:mre','item:lathe','item:driver','production','metals:8:motor'])
   assert.ok(card.includes('data-key="'+cmd+'"'),cmd)
  assert.match(card,lang.ja?/不足 × 1 · 生産/:/Short by × 1 · Production/)
  const preview=card.split('<template>')[1]
  assert.doesNotMatch(preview,/<button|data-key=/)
  assert.ok(preview.includes(lang.D('Equipment needed','必要な設備')))
  assert.ok(preview.includes(lang.D('Production · sieve','生産・ふるい')))
 }
 assert.equal(JSON.stringify(w),before)
 w.metal.stock.motor=input.motor
 w.packedFeed=0
 assert.doesNotMatch(rover(en),/data-key="(metals:8:motor|production)"/)
}
{
 const w=init()
 w.raw=200
 assert.match(machine(w,'equipment','sieve',en),/90 kg\/h/)
 configure(w,'sieve',1,'off')
 assert.match(machine(w,'equipment','sieve',en),/Off shift/)
 configure(w,'sieve',1,'all')
 w.equipment.reactor=0;w.store=0;w.sun={...w.sun,vis:0,z:-1,az:undefined}
 assert.match(machine(w,'equipment','sieve',en),/Insufficient power/)
}
{
 const w=init({...presets.standard,realism:{preset:'standard'}})
 w.raw=200
 assert.match(machine(w,'equipment','sieve',en),/75 kg\/h/)
 w.health.sieve.failed='mesh'
 assert.match(machine(w,'equipment','sieve',en),/Failure/)
 w.feed=30
 assert.equal(request(w,0,0),'')
 assert.match(machine(w,'equipment','furnace',en),/19\.2 kg\/h/)
 assert.match(machine(w,'builder',0,en),/Waiting for furnace/)
}
{
 const w=init({...presets.standard,realism:{preset:'realistic'}})
 assert.equal(command(w,'target',[0,'rock'],0),'')
 w.rovers[0].load=123
 const display=earthDisplay(w)
 const rover=machine(display,'rover',0,jp)
 assert.match(rover,/通信待ち/)
 assert.doesNotMatch(rover,/123 kg/,'do not expose a new load before reception')
}
{
 const w=init()
 for(const [i,k] of ['belt','coil','fab','mill','battery','solar','mirror','film','block','reactor'].entries())
  w.cells.push({...w.cells[0],k,id:i+1,x:i+1,kelvin:293})
 Object.assign(w.equipment,{rack:1,extractor:1,tank:1,science:1})
 const detail=()=>machine(w,'cell',3,en)
 assert.match(detail(),/Sinter feed short/)
 w.feed=60
 assert.match(detail(),/0\.239 units\/h/)
 assert.match(detail(),/100%/)
 configure(w,'cell2',0,'off')
 assert.match(detail(),/Off shift/,'a paired machine can stop the entire line')
 assert.match(detail(),/0 units\/h/)
 w.progress=1
 assert.match(detail(),/Exit blocked/)
 assert.doesNotMatch(production(w,en),/NaN|undefined|Infinity/)
 w.tip={rest:true}
 assert.match(machine(w,'equipment','rack',en),/Base tipped/)
}
{
 const series=[]
 const sample=t=>samplePower(series,{t,gen:2,draw:4,grid:.25,store:3})
 assert.match(powerChart(series,en),/Awaiting data/)
 sample(0);sample(0)
 assert.equal(series.length,1)
 assert.doesNotMatch(powerChart(series,en),/NaN|Infinity|polyline/)
 sample(.1);sample(.6);sample(1);sample(4)
 assert.deepEqual(series.map(p=>p.t),[0,1,4])
 assert.equal(series[0].used,1,'plot actual consumption, not the 4 kW demand')
 const graph=powerChart(series,en)
 assert.equal(graph.match(/<polyline/g).length,3)
 assert.match(graph,/0,50 250,50 1000,50/,'use elapsed world seconds as graph coordinates')
 for(let t=5;t<500;t++)sample(t)
 assert.equal(series.length,240)
 assert.equal(series.at(-1).t,499)
 sample(0)
 assert.deepEqual(series.map(p=>p.t),[0],'a reset must not mix missions')
}
