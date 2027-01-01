// Making a finished part. The whole chain of processes behind it is worked
// out from the stock in the report. The processes are the ordinary ones of
// the production page, started one after another.
import {imported,metalMass,metalName,metalQuote,METAL,recipes} from './metallurgy.mjs'
import {rule} from './power.mjs'
import {SERVICE} from './services.mjs'
import {items,itemName} from './manifest.mjs'
import {send,wait,done,need,kg,feed,gather,lowPower} from './easy-kit.mjs'

export const title=k=>[partTitle(k,false),partTitle(k,true)]
const partTitle=(k,ja)=>Object.hasOwn(items,k)&&!Object.hasOwn(metalMass,k)?itemName(k,ja):metalName(k,ja)
// Which process makes a material that has several sources.
const source=(k,stock)=>k==='iron'?stock.chips>=3?'remelt':'melt':
 {aluminium:'deep',titanium:'deep',laminations:'rollCore',lowSi:'lowSi',slag:'deep',silicon:'silicon'}[k]||(Object.hasOwn(recipes,k)?k:null)
const limit=300

// Every process still needed for one `id`, first things first, with what is
// missing from Earth. Nothing is reserved.
export function planFor(w,id){
 const m=w.metal,stock={...m.stock,slag:m.slag,feed:Math.max(0,w.feed-w.packedFeed),tailings:w.tailings}
 const kit={...w.equipment},steps=[],lack={},quotes={}
 const info=k=>quotes[k]??=metalQuote(w,k)
 let seconds=0,odd=''
 function put(k){
  const q=info(k),r=recipes[k],output=q.output||r.output||{[k]:1}
  if(k==='remelt'){
   const n=Math.min(6,stock.chips)
   stock.chips-=n;stock.iron+=n
  }else for(const [a,n] of Object.entries(output))stock[a]=(stock[a]||0)+n
  if(stock.slag>METAL.slag){steps.splice(steps.length,0,'dump');stock.slag=output.slag||0}
  steps.push(k);seconds+=q.seconds||0
 }
 function run(k,depth){
  if(steps.length>limit||depth>14){odd='long';return}
  for(const a of recipes[k].machines)if(!kit[a]){lack[a]=1;kit[a]=1}
  const input=info(k).input||recipes[k].input||{}
  for(const [a,n] of Object.entries(input)){
   if(k==='remelt')continue
   if(a==='tailings'||a==='feed'){stock[a]-=n;continue}
   if(Object.hasOwn(imported,a)){
    const short=n-(kit[a]||0)
    if(short>0)lack[a]=(lack[a]||0)+Math.ceil(short-1e-9)
    kit[a]=Math.max(0,(kit[a]||0)-n)
    continue
   }
   const from=source(a,stock)
   while(!((stock[a]||0)>=n-1e-9)&&!odd){
    const way=source(a,stock)
    if(!way||way===k){odd='none';break}
    run(way,depth+1)
   }
   stock[a]=(stock[a]||0)-n
  }
  if(!odd)put(k)
 }
 run(id,0)
 // The electrode is part of the first delivery and wears with every melt.
 if(steps.some(k=>recipes[k].wear)&&m.anode<.02&&!w.equipment.anode)lack.anode=1
 return {steps,lack,seconds,odd,feed:Math.max(0,-stock.feed),tailings:Math.max(0,-stock.tailings)}
}
const list=(lack,i)=>Object.entries(lack).map(([k,n])=>partTitle(k,!!i)+(n>1?' ×'+n:'')).join(i?'、':', ')
// What a flight has to bring before the part can be made.
export const kitFor=(w,id)=>planFor(w,id).lack

const goods={
 plate:['Iron sheet, 6 kg','鉄の板 6 kg'],
 beam:['Metal beam','金属の梁'],
 cable:['Power cable, 100 m','電線 100 m'],
 pv:['Moon-made solar panel, 6 m²','月産の太陽電池 6 m²'],
 lRover:['Moon-made rover','月産ローバー'],
 lBuilder:['Moon-made builder robot','月産建設ロボット']
}
const uses={
 plate:['For tanks, walls and visitors.','タンクや壁に使い、探査機にも売れます。'],
 beam:['A light, strong frame part.','軽くて丈夫な骨組みです。'],
 cable:['Links the base to far places.','離れた場所へ電気を送ります。'],
 pv:['Power made from lunar soil.','月の砂から作る発電設備です。'],
 lRover:['One more worker without a flight.','輸送せずに働き手を増やします。'],
 lBuilder:['One more builder without a flight.','輸送せずに建設の手を増やします。']
}
export const products=Object.keys(goods)
export const goodsName=k=>goods[k]
const running=m=>m.job||null
const make={
 title:id=>[goods[id][0],goods[id][1]],
 gives:id=>uses[id],
 plan:planFor,
 next(w,memo,ctx){
  const id=memo.arg,m=w.metal,j=running(m)
  if(!Object.hasOwn(goods,id))return done('','')
  if(j&&!memo.trial){
   if(memo.final&&j.id!==id&&m.cycles!==memo.final)return done(goods[id][0]+' is ready.',goods[id][1]+'ができました。')
   if(m.paused)return send('metal',['pause'],null,['Resuming the work.','止まっていた作業を再開します。'])
   if(ctx.bus.grid<.995)return need('Power is short, so the work is slow.','電力が足りず、作業がゆっくりです。',lowPower)
   const [en,ja]=title(j.id)
   return wait('Now: '+en+' ('+Math.round(100*j.p)+'%).','いまの工程：'+ja+'（'+Math.round(100*j.p)+'%）。')
  }
  if(memo.final)return m.ready?wait('Moving it out of the workshop.','完成品を運び出しています。'):done(goods[id][0]+' is ready.',goods[id][1]+'ができました。')
  return planStep(w,id,memo,ctx)
 }
}
// Called with the workshop idle. Reuse the same recipe dependencies for
// a contract outside the short list of products on the beginner's desk.
export function planStep(w,id,memo,ctx){
  const plan=planFor(w,id)
  if(plan.odd)return need('This cannot be made with the present equipment.','いまの設備では作れません。',['detail:production','See the production page','生産の画面を見る'])
  if(Object.keys(plan.lack).length)return need('Needed from Earth first: '+list(plan.lack,0)+'.','先に地球から必要な物：'+list(plan.lack,1)+'。',
   ['easy:start:bring/for-'+id,'Order them','まとめて取り寄せる'],{plan})
  const first=plan.steps[0],q=metalQuote(w,first),[en,ja]=title(first)
  if(q.err==='feed'){
   const dig=w.feed-w.packedFeed<(q.input.feed||0)?feed(w,memo,ctx,w.packedFeed+q.input.feed):gather(w,memo,ctx)
   if(dig)return {...dig,plan}
  }
  if(q.err==='anode')return send('metal',['anode'],null,['Fitting a new electrode.','電極を交換します。'],{plan})
  if(q.err==='slag')return send('metal',['dump'],null,['Emptying the slag bin.','溶けかす（スラグ）を捨てます。'],{plan})
  if(q.err==='nozzle'||q.err==='crucible')return w.equipment[q.err]?send('metal',[q.err],null,['Fitting a new '+q.err+'.',q.err==='nozzle'?'ノズルを交換します。':'るつぼを交換します。'],{plan}):
   need('A new '+q.err+' is needed from Earth.',(q.err==='nozzle'?'ノズル':'るつぼ')+'の交換品が必要です。',['item:'+q.err,'Order one','取り寄せる'],{plan})
  if(q.err&&q.err!=='busy')return need('This process cannot start: '+en+'.','この工程を始められません：'+ja+'。',['detail:production','See the production page','生産の画面を見る'],{plan})
  if(q.err==='busy')return wait('Waiting for the workshop.','工場が空くのを待っています。')
  const last=plan.steps.length===1
  return send('metal',[first],null,[en+(last?'.':'. '+(plan.steps.length-1)+' more steps.'),ja+'を始めます。'+(last?'':'残り '+(plan.steps.length-1)+' 工程です。')],{plan,...(last?{mark:'final'}:{})})
}
const oxygen={
 title:['Make oxygen','酸素を作る'],
 gives:['Takes oxygen out of the sieved soil until there is enough for one visitor (50 kg).','ふるった残りの砂から酸素を取り出し、探査機1機分（50 kg）になるまでためます。'],
 facts:w=>[[['Oxygen in stock','酸素の在庫'],w.oxygen.toFixed(1)+' kg']],
 next(w,memo,ctx){
  const want=memo.want??=Math.max(SERVICE.sale,Math.ceil(w.oxygen/50+.02)*50)
  const e=w.equipment,off=e.extractor&&rule(w,'extractor').when==='off'
  if(w.oxygen>=want){
   if(memo.on&&e.extractor&&!off)return send('configure',['extractor',rule(w,'extractor').rank,'off'],null,['Switching the oxygen plant off.','酸素の装置を止めます。'],{mark:'off'})
   return done('There are '+kg(w.oxygen)+' of oxygen now.','酸素が '+kg(w.oxygen)+' たまりました。')
  }
  if(!e.extractor&&!e.mre)return need('There is no oxygen plant yet.','酸素を作る装置がまだありません。',['easy:start:bring/oxygen','Order one','取り寄せる'])
  if(off)return send('configure',['extractor',rule(w,'extractor').rank,'all'],null,['Switching the oxygen plant on.','酸素の装置を動かします。'],{mark:'on'})
  if(w.tailings<1){const a=gather(w,memo,ctx);if(a)return a}
  if(e.extractor&&ctx.bus.grid<.995)return need('Power is short, so the work is slow.','電力が足りず、作業がゆっくりです。',lowPower)
  if(!e.extractor&&!w.metal.job){
   const q=metalQuote(w,'melt')
   if(q.err==='slag')return send('metal',['dump'],null,['Emptying the slag bin.','溶けかす（スラグ）を捨てます。'])
   if(q.err==='anode'&&e.anode)return send('metal',['anode'],null,['Fitting a new electrode.','電極を交換します。'])
   if(q.err==='feed')return gather(w,memo,ctx)
   if(q.err)return need('The furnace for metal cannot run now.','いまは電解炉を動かせません。',['detail:production','See the production page','生産の画面を見る'])
   return send('metal',['melt'],null,['Melting soil. It gives oxygen and iron.','砂を溶かして酸素と鉄を取り出します。'])
  }
  return wait('Oxygen: '+w.oxygen.toFixed(1)+' of '+want+' kg.','酸素 '+w.oxygen.toFixed(1)+' / '+want+' kg。')
 }
}
export const making={make,oxygen}
