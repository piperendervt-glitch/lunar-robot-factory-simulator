// Shared planning for the operator's single tasks and continuous expansion.
// Never debit resources or alter the world. The simulation validates every order.
import {frameMass,specs,PLANT} from './power.mjs'
import {E_SINTER} from './physics.mjs'
import {builderIssue,cell,future,passable,quote,frameQuotes,route} from './sim.mjs'
import {reactorQuote,REACTOR} from './reactor.mjs'
import {lead,leadIndex} from './site-lead.mjs'
import {send,wait,done,need,feed,unstick,leadReady,lowPower} from './easy-kit.mjs'

const canBuild=w=>w.equipment.starter&&w.equipment.rails&&w.equipment.furnace&&w.equipment.builder>w.lost.length
const noBuilder=()=>need('Building needs the starter frame, rails, furnace and a builder robot.','組み立てには、最初の土台・レール・炉・建設ロボットが必要です。',['easy:start:bring/basics','Order from Earth','地球から取り寄せる'])

// --- Building -------------------------------------------------------------
// The next frame goes where the base stays most level and least loaded.
// Faces on the ground come before faces on top of another frame.
function framePlace(w,ctx){
 let best
 const f=future(w),inspect=frameQuotes(f,(approach,dest)=>ctx.discard?.(approach,dest,best?.score))
 for(const c of f.cells){
  if(!cell(w,c.id)||!passable(c)||!route(f,c.id))continue
  for(const dir of [0,2,3,1]){
   const h=ctx.height?ctx.height(f,c,dir):1
   if(!h)continue
   const q=inspect(c.id,dir,h)
   if(!q||q.err&&q.err!=='stock'||q.waitRail)continue
   // A frame with room beside it can carry more frames later.
   const bad=q.warnings.filter(k=>k!=='loose').length
   const score=ctx.frameScore?ctx.frameScore(q):
    1000*bad+10*q.warnings.length+400*q.tilt+q.load+.02*Math.hypot(q.dest.x+5,q.dest.y)
   if(!best||score<best.score)best={c,dir,q,score}
  }
 }
 return best
}
export function working(w,ctx){
 const j=w.jobs[0]
 if(!j)return null
 if(j.stuck)return send('retreat',[],null,['The builder robot is stuck. Bringing the part back.','建設ロボットが進めないので、部品を持ち帰らせます。'])
 if(j.phase==='print'&&ctx.bus.grid<.995)return need('Power is short, so the furnace is slow.','電力が足りず、炉がゆっくりしか動いていません。',lowPower)
 return wait(j.phase==='print'?'Sintering the part ('+Math.round(100*j.p)+'%).':'The builder robot is putting it in place.',
  j.phase==='print'?'部品を焼き固めています（'+Math.round(100*j.p)+'%）。':'建設ロボットが取り付けています。')
}
const builderFree=w=>{
 for(let i=0;i<w.equipment.builder;i++)if(!w.lost.includes(i)&&!builderIssue(w,i))return i
 return -1
}
// The furnace takes most of the battery for one frame. Without enough power
// the base would lose its radio and heating halfway, so say so beforehand.
function dark(w,ctx,mass){
 const {gen,draw,cap}=ctx.bus
 if(gen-draw>=PLANT.print)return null
 const run=mass*E_SINTER/3.6e6,want=run-(gen-draw)*run/PLANT.print+.25*cap
 if(w.store>=Math.min(want,.95*cap))return null
 if(gen-draw>.1)return wait('Charging the battery for the furnace.','炉を使えるだけ電池が貯まるのを待っています。')
 return need('There is not enough power to run the furnace.','炉を動かす電力が足りません。',lowPower)
}
// One more frame, including the soil for it.
export function frame(w,memo,ctx){
 const job=working(w,ctx)
 if(job)return job
 if(!canBuild(w))return noBuilder()
 const mass=frameMass(ctx.maxHeight||1)
 const short=feed(w,memo,ctx,mass)
 if(short)return short
 if(builderFree(w)<0)return wait('Waiting for a builder robot.','建設ロボットの手が空くのを待っています。')
 const weak=dark(w,ctx,mass)
 if(weak)return weak
 const p=framePlace(w,ctx)
 if(!p||p.score>=1000){
  const reason=ctx.noSite?.()||['No safe place for another frame was found.','安全に広げられる場所が見つかりません。']
  return need(...reason,['m:build','Choose a place yourself','自分で場所を選ぶ'])
 }
 return send('request',[p.c.id,p.dir,p.q.h,'',builderFree(w),'frame',false,''],null,['Adding a frame.','土台を1マス広げます。'])
}
// Put a kit on the free frame that keeps the base most level.
const kitName={belt:['the parts line','部品の組み立て台'],coil:['the coil winder','巻線機'],fab:['the fabricator','加工機'],film:['the film','膜']}
export function mount(w,memo,ctx,k){
 const job=working(w,ctx)
 if(job)return job
 if(!canBuild(w))return noBuilder()
 const cost=specs[k].print
 if(w.feed<cost){const a=feed(w,memo,ctx,cost);if(a)return a}
 if(builderFree(w)<0)return wait('Waiting for a builder robot.','建設ロボットの手が空くのを待っています。')
 const weak=cost&&dark(w,ctx,cost)
 if(weak)return weak
 const f=future(w),list=[]
 for(const c of f.cells){
  if(!cell(w,c.id)||c.k&&k!=='film'||!passable(c))continue
  if(ctx.keepRail?.(c))continue
  const q=quote(f,c.id,0,1,k)
  if(q.err==='space'&&ctx.noSite)ctx.tight=true
  if(q.err)continue
  list.push({c,score:1000*q.warnings.filter(a=>a!=='loose').length+400*q.tilt+q.load})
 }
 const p=list.sort((a,b)=>a.score-b.score)[0]
 if(!p||p.score>=1000){
  if(ctx.noSite)ctx.machine=kitName[k]
  return frame(w,memo,ctx)
 }
 const name=kitName[k]
 return send('request',[p.c.id,0,1,k,builderFree(w),'frame',false,''],null,['Fitting '+name[0]+'.',name[1]+'を取り付けます。'])
}

export const reactor={
 title:['Set up the reactor','原子炉を据え付けて動かす'],
 gives:['A rover carries the modules out, lays the cable back to the base and starts it. It makes 10 kW day and night.','ローバーが部品を離れた場所へ運び、基地までケーブルを引いて起動します。昼夜とも 10 kW 出ます。'],
 facts:w=>[[['Output','出力'],'10 kW'],[['Distance','置く場所'],Math.round(Math.hypot(REACTOR.x,REACTOR.y))+' m']],
 next(w,memo,ctx){
  const f=w.fission
  if(!w.realism.remote)return w.equipment.reactor?done('The reactor on the lander is already running.','着陸船の原子炉がすでに動いています。'):
   need('There is no reactor here.','原子炉がありません。',['easy:start:bring/reactor','Order from Earth','地球から取り寄せる'])
  if(f?.running)return done('The reactor is running.','原子炉が動いています。')
  if(!w.equipment.reactor)return need('There is no reactor here.','原子炉がありません。',['easy:start:bring/reactor','Order one','取り寄せる'])
  const hold=[leadIndex(w)]
  if(f?.work){
   if(lead(w).stalled){const a=unstick(w,leadIndex(w),memo);if(a)return {...a,hold}}
   return wait(f.modules<REACTOR.modules?'Carrying the modules ('+f.modules+' of '+REACTOR.modules+').':'Laying the cable to the base.',
    f.modules<REACTOR.modules?'部品を運んでいます（'+f.modules+' / '+REACTOR.modules+'）。':'基地までケーブルを引いています。',{hold})
  }
  if(f?.ready){
   const err=reactorQuote(w,'start')
   return err?wait('Waiting for power to start it.','起動用の電力を待っています。'):send('reactor',['start'],null,['Starting the reactor.','原子炉を起動します。'])
  }
  const busy=leadReady(w,memo,ctx,leadIndex(w))
  if(busy)return busy
  const kind=f?.modules===REACTOR.modules?'reel':'deploy'
  const err=reactorQuote(w,kind)
  if(err&&err!=='rover')return need('The reactor cannot be placed there now.','いまはそこに原子炉を置けません。',['detail:fission','Choose a place yourself','自分で場所を選ぶ'],{hold})
  return send('reactor',[kind],leadIndex(w),kind==='reel'?['Laying the cable.','ケーブルを引きます。']:['Carrying the reactor out.','原子炉を運び出します。'],{hold})
 }
}
