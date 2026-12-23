// Things to try with the seed factories, in any order. The list reads the
// world and says where each control is. It never gives an order, starts the
// clock or moves the camera itself.
import {lineIds} from './machines.mjs'
import {availableSet} from './factories.mjs'

const stations=w=>[{id:0,f:w},...(w.factories||[]).map(f=>({id:f.id,f}))]
// Two of the results pass by: remember them while this mission is open.
export function watchSeed(w,memory){
 const now=stations(w).map(({id,f})=>[id,f.metal.job?.id,f.metal.job?.p||0])
 if(now.filter(a=>a[1]).length>1)memory.seen.add('both')
 for(const [id,job,p] of memory.jobs||[]){
  const next=now.find(a=>a[0]===id)
  if(job&&next&&(next[1]!==job||next[2]<p-1e-9))memory.seen.add('time')
 }
 memory.jobs=now
}
export function seedTasks(w,seen,{D,liveWindows}){
 const all=stations(w),set=Object.values(availableSet(w)).filter(Boolean).length,full=set===lineIds.length
 const free=all.filter(a=>!a.f.metal.job).at(-1)||all.at(-1)
 const planned=all.find(({f})=>(f===w?w.productionPlan:f.schedule)?.rows.length)
 return [
  {id:'split',title:D('Turn one workshop into two','工場を 1 つから 2 つにする'),
   text:all.length>1&&!full?D('You have '+all.length+' workshops. The next one needs another set of 12 kinds. '+set+' are ready.','いま '+all.length+' 工場です。次の 1 つには、もう一式が要ります（いま '+set+' / 12 種類）。'):
    full?D('All 12 kinds of Moon-made machines are installed. Press “Run as a separate workshop”.','月で作った設備が 12 種類そろっています。「独立した工場にする」を押します。'):
    D('Install one of each of the 12 kinds of Moon-made machines. '+set+' of 12 are ready.','月で作った 12 種類の設備を 1 台ずつ据えると、できるようになります。いま '+set+' / 12 種類。'),
   done:all.length>1,open:['seed','connect'],at:'[data-key="factory:connect:0"]'},
  {id:'both',title:D('Give each workshop a different job','工場ごとに、別々の仕事を頼む'),
   text:all.length>1?D('Choose what to make in each workshop and press “Make once”. They work at the same time.','工場ごとに作る物を選び、「1 回だけ作る」を押します。2 つは同時に進みます。'):
    D('With one workshop, only one job runs at a time. Try it with the main workshop first if you like.','工場が 1 つの間は、仕事は 1 件ずつです。主工場だけで先に試しても構いません。'),
   done:seen.has('both'),open:['seed'],at:'#station-'+free.id+' .seedOrder'},
  {id:'plan',title:D('Let a workshop refill the stock','減ったら自動で作り足す'),
   text:D('Choose a product and how many to keep. The workshop makes more until the store holds that many.','作る物と「この数まで」を決めます。倉庫の数がそこに届くまで、工場が続けて作ります。'),
   done:!!planned||seen.has('plan'),open:['seed'],at:'#station-'+(planned||all.at(-1)).id+' .planFields'},
  {id:'time',title:D('Speed up time and see the result','時間を速めて、でき上がりを見る'),
   text:liveWindows?D('Press 100× at the top. The work goes on while this page is open.','上の 100× を押します。この画面を開いたままでも作業が進みます。'):
    D('Time stands still while this page is open. Close it, then press 100× at the top.','この画面を開いている間、時間は止まっています。閉じてから、上の 100× を押します。'),
   done:seen.has('time'),open:liveWindows?[]:undefined,at:'[data-key="speed:100"]'},
  {id:'grow',title:D('See how fast the workshops multiply','工場がどれくらいの速さで増えるか見る'),
   text:D('The table shows how many days the last doubling took and what each workshop waited for.','倍になるまでに何日かかったか、工場が何を待っていたかを表で見られます。'),
   done:seen.has('grow'),open:['growth'],at:'.growthTable'}
 ]
}
export function seedAside(w,seen,ui){
 const {D,button}=ui
 return '<section><div><strong>'+D('Try the seed factories','工場を増やしてみる')+'</strong>'+button('hideFirst','×','',false,D('Close','閉じる'))+'</div>'+
  seedTasks(w,seen,ui).map(({id,title,done})=>'<div class="'+(done?'tried':'')+'"><b>'+(done?'✓ ':'')+title+'</b>'+button('seedWhere:'+id,D('Where?','どこ？'))+'</div>').join('')+
  '<small>'+D('In any order. This trial does not touch your saved mission.','好きな順でどうぞ。体験中も、いままでの記録はそのまま残ります。')+'</small></section>'
}
export const seedArt=(kind,label,inner='')=>'<div class="seedArt seedArt-'+kind+'" role="img" aria-label="'+label+'">'+inner+'</div>'
export function seedGuide(w,{seen,hidden},ui){
 const {D,button}=ui
 if(hidden)return button('seedHelp',D('Show the picture and things to try','図と、試せることを表示'))
 const tag=(at,text)=>'<span class="'+at+'">'+text+'</span>'
 return '<section class="seedGuide"><div class="seedTasks"><strong>'+D('Things to try, in any order','試せること（好きな順に）')+'</strong>'+
  seedTasks(w,seen,ui).map(({id,title,text,done})=>button('seedWhere:'+id,'<i>'+(done?'✓':'')+'</i><span>'+title+'<small>'+text+'</small></span><em>'+D('Where?','どこ？')+'</em>',done?'tried':'')).join('')+'</div>'+
  '<div>'+seedArt('overview',D('Three workshops around one shared store. Each makes something different, and the third is about to be completed.','1 つの倉庫を囲む 3 つの工場。それぞれ別の物を作り、3 つ目はもうすぐ完成する'),
   tag('a',D('Makes molds','砂型を作る'))+tag('b',D('Makes bolts','ボルトを作る'))+tag('c',D('One store for all','倉庫は共用'))+tag('d',D('A full set becomes a new workshop','設備がそろうと、工場が増える')))+
  '<p>'+D('A workshop is a set of 12 machines, and it does one job at a time. With more workshops, more jobs run at once. They all share one store.',
   '工場は 12 種類の設備の集まりで、一度にできる仕事は 1 件です。工場を増やすと、その数だけ同時に進みます。材料と完成品は、全部の工場で同じ倉庫を使います。')+'</p>'+
  button('seedHelp',D('Hide','図と説明を隠す'))+'</div></section>'
}
