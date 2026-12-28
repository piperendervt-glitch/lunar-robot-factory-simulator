// 「おまかせ」: whole jobs carried out through ordinary orders.
// `node tests/easy60.mjs ryugu` flies one expedition from launch to the store
// (about a minute). Without it the short checks run.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {advance,answered,begin,book,context,look,prepare,running,runsOf,start,stop,taskOf} from '../src/easy.mjs'
import {parcels} from '../src/easy-base.mjs'
import {products} from '../src/easy-make.mjs'
import {trips} from '../src/easy-ryugu.mjs'
import {easyChip,easyDesk,easyFor,turnTo,pageOf,pages,taskTitle} from '../src/easy-ui.mjs'

const launch=preset=>fieldLaunch(init({...presets.standard,realism:{preset}}))
const ids=['soil','ice','charge','mend','haul','frames','film','rover','power','reactor','night','dayall','pad','visitor','shot','oxygen','settle','rooms','invite','refuge','farewell',
 'ryTrip','rySample','ryHome','ryPod',...Object.keys(parcels).map(k=>'bring/'+k),...products.flatMap(k=>['make/'+k,'bring/for-'+k]),...trips.map(k=>'trip/'+k)]
// The commands behind the buttons. A job has no way to act but these.
const ordinary=new Set(['request','retreat','configure','target','field','retry','stop','haul','order','assemble','maintain','machine','metal','reactor','service','driver','town','habitat','crew','ryugu','collectPod','ice','cancelMaintenance','supply'])

// Run the running jobs for some hours. `see` looks at every order.
function work(w,hours,{step=30,see,until=()=>false,view=earthDisplay,big=0}={}){
 const end=w.t+hours*3600,done=[]
 while(w.t<end&&runsOf(w).length&&!w.tip&&!until()){
  const shown=view(w),{events,run,order}=advance(w,shown,{helm:null})
  done.push(...events)
  if(run){
   assert.ok(ordinary.has(order.do[0]),order.do[0])
   assert.ok(order.say.every(Boolean),run.id)
   const err=command(w,...order.do)
   see?.(run,order,err)
   answered(w,shown,run,order,err)
  }
  const phase=w.ryuguReport?.mission.phase
  advanceTicks(w,(big&&['preparing','out','back'].includes(phase)||big&&w.ryuguReport?.mission.back&&phase==='surface'?big:step)*30)
 }
 return done
}

if(process.argv[2]==='ryugu'){
 const w=launch('intro')
 w.credits=2000
 start(w,'trip/soon')
 const orders=[]
 const done=work(w,60000,{step:1800,big:864000,see:(run,o,err)=>{assert.equal(err,'',JSON.stringify(o.do));orders.push(o.do[1][0])}})
 assert.deepEqual(done.map(e=>[e.id,e.ok]),[['trip/soon',true]])
 assert.equal(orders[0],'launch')
 assert.ok(orders.filter(k=>k==='plan').length>=1)
 assert.ok(orders.includes('return'))
 assert.equal(w.ryuguReport.mission.phase,'home')
 assert.ok(w.ryuguLog.landings.at(-1).stored!=null)
 console.log('easy60 ryugu ok')
}else{
 const worlds={intro:launch('intro'),standard:launch('standard'),realistic:launch('realistic'),advanced:await startWorld('advanced'),arrival:await startWorld('arrival')}
 const said=a=>{
  assert.ok(a.do||a.wait||a.need||a.done,JSON.stringify(a))
  assert.ok(a.say?.length===2&&a.say.every(Boolean))
  assert.ok(!/undefined|NaN|\[object/.test(a.say.join()),a.say.join())
  if(a.do)assert.ok(ordinary.has(a.do[0]),a.do[0])
  if(a.fix){
   const [key,en,ja]=a.fix
   assert.ok(en&&ja,key)
   if(key.startsWith('easy:start:'))assert.ok(taskOf(key.slice(11)),key)
   if(key.startsWith('detail:'))assert.ok(pageOf(key.slice(7)),key)
  }
 }
 // Looking at a job tells what would happen and changes nothing.
 for(const [name,world] of Object.entries(worlds)){
  const w=earthDisplay(world),before=JSON.stringify(world),ctx=context(w,{helm:null})
  for(const id of ids){
   said(look(w,id,ctx))
   const plan=prepare(w,id,ctx)
   assert.equal(plan.ids.at(-1),id)
   assert.ok(plan.ids.every(taskOf)&&plan.cost>=0,name+' '+id)
  }
  assert.equal(JSON.stringify(world),before,name)
 }
 // Every page has a few cards in both languages, and nothing it cannot do.
 const ui=ja=>({D:(a,b)=>ja?b:a,ja,button:(k,s,cls='',off=false)=>'<button data-key="'+k+'" class="'+cls+'"'+(off?' disabled':'')+'>'+s+'</button>',ico:k=>'<svg data-icon="'+k+'"></svg>',
  credits:x=>x.toFixed(2)+' Cr',duration:s=>Math.round(s)+' s',elapsed:s=>Math.round(s)+' s',txt:k=>k})
 for(const world of Object.values(worlds)){
  const w=earthDisplay(world)
  for(const [page,p] of Object.entries(pages))for(const ja of [true,false]){
   const html=easyDesk(w,page,ui(ja))
   assert.ok(!/undefined|NaN|\[object/.test(html),page+' '+html.match(/.{40}(undefined|NaN|\[object).{40}/)?.[0])
   if(p.hub)continue
   const list=[...p.tasks(w),...(p.more?.(w)||[])]
   assert.ok(list.every(taskOf),page+' '+list)
   assert.ok(p.tasks(w).length<=5,page)
   // One button for each card, and what it costs before it is pressed.
   for(const card of html.split('<article').slice(1))assert.ok(card.split('</article>')[0].split('<button').length<=2,page+' '+card)
   if(!ja)assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(html.replace(/（|）/g,'')),page+' '+html.match(/.{30}[ぁ-んァ-ヶ一-龠].{30}/)?.[0])
  }
 }
 assert.equal(pageOf('earth',true),'ryugu')
 assert.equal(pageOf('earth'),'earth')
 assert.equal(pageOf('driverMap'),'driver')
 assert.equal(pageOf('safety'),'people')
 for(const k of ['settings','guide','contracts','menu','search','easy','schedule',''])assert.equal(pageOf(k),'',k)
 // One link to the other kind of screen, never a pair of tabs.
 for(const [face,other,name] of [['easy','detail','詳細画面へ'],['detail','easy','かんたん画面へ']]){
  const link=turnTo(face,ui(true))
  assert.equal(link.split('<button').length,2)
  assert.ok(link.includes('easy:face:'+other)&&link.includes(name))
 }
 assert.match(easyDesk(earthDisplay(worlds.intro),'supply',ui(true)),/注文して運び込む ・ \d+\.\d\d Cr/)

 // Three frames from an empty store: the rover digs, the sieve sorts, the
 // furnace sinters and the builder robot carries, at their ordinary speed.
 {
  const w=launch('intro')
  assert.ok(start(w,'frames')&&!start(w,'frames'))
  const kinds=new Set(),cells=w.cells.length
  const done=work(w,20,{see:(run,o)=>kinds.add(o.do[0])})
  assert.deepEqual(done.map(e=>[e.id,e.ok]),[['frames',true]])
  assert.equal(w.cells.length,cells+3)
  assert.deepEqual([...kinds].sort(),['configure','request','target'])
  // 90 kg of feed is more than one trip, and each part is sintered and carried.
  assert.ok(w.t>1800,String(w.t))
  assert.equal(runsOf(w).length,0)
  assert.equal(book(w).last[0].id,'frames')
  assert.match(easyDesk(w,'easy',ui(true)),/最近終わったこと/)
 }
 // Fetching ice ends by itself.
 {
  const w=launch('intro'),ice=w.ice
  start(w,'ice')
  assert.deepEqual(work(w,10,{step:10}).map(e=>e.ok),[true])
  assert.ok(w.ice>ice||w.raw>300)
 }
 // The player keeps the last word: a steered rover is left alone, a stopped
 // job sends nothing more, and opposite jobs replace each other.
 {
  const w=launch('intro')
  assert.equal(easyChip(w,ui(true)),'','nothing to report before a job runs')
  start(w,'soil')
  assert.equal(advance(w,w,{helm:0}).order,undefined)
  assert.match(runsOf(w)[0].say[1],/運転/)
  assert.match(easyChip(w,ui(true)),/おまかせ · 砂を集め続ける/)
  assert.match(easyFor(w,'rover0',ui(true)),/easy:stop:soil/)
  assert.match(easyFor(w,'sieve',ui(false)),/Stop: Keep collecting soil/)
  assert.ok(advance(w,w,{helm:null}).order)
  stop(w,'soil')
  assert.equal(advance(w,w,{helm:null}).order,undefined)
  start(w,'night');start(w,'dayall')
  assert.deepEqual(runsOf(w).map(r=>r.id),['dayall'])
 }
 // A refused order is not repeated at once, and the wait grows.
 {
  const w=launch('intro')
  start(w,'soil')
  const waits=[]
  for(let i=0;i<4;i++){
   const {run,order}=advance(w,w,{helm:null})
   assert.ok(order)
   answered(w,w,run,order,'busy')
   waits.push(Math.round(run.at-w.t))
   assert.equal(advance(w,w,{helm:null}).order,undefined)
   run.at=w.t
  }
  assert.ok(waits.every((n,i)=>!i||n>waits[i-1]),waits.join())
 }
 // A job that needs a delivery shows the price and brings the order along. With
 // too little money nothing starts and nothing is bought.
 {
  const poor=launch('intro')
  poor.credits=1
  assert.ok(begin(poor,poor,'settle').blocked)
  assert.equal(runsOf(poor).length,0)
  assert.equal(poor.credits,1)
  const w=launch('intro')
  w.credits=900
  const plan=begin(w,w,'make/plate')
  assert.deepEqual(plan.ids,['bring/for-plate','make/plate'])
  assert.deepEqual(runsOf(w).map(r=>r.id),plan.ids)
  assert.equal(w.credits,900)
  const bought=[]
  work(w,.2,{see:(run,o)=>o.do[0]==='order'&&bought.push(o.do[1])})
  assert.equal(bought.length,1)
  assert.ok(Math.abs(900-w.credits-plan.cost)<1e-6)
  assert.match(easyDesk(w,'production',ui(true)),/が終わるのを待っています/)
 }
 // Orders travel by radio. The next one waits for the answer to the last.
 {
  const w=launch('realistic')
  start(w,'soil')
  let sent=0
  work(w,1,{step:2,see:()=>sent++})
  assert.ok(sent>0&&sent<8,String(sent))
  assert.ok(!w.radio||w.radio.queue.length<=1)
 }
 for(const id of ids)assert.ok(taskTitle(id,ui(true))&&taskTitle(id,ui(false)),id)
 console.log('easy60 ok')
}
