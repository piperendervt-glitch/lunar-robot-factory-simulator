import {mappingQuote,mappingReport} from './mapping.mjs'
import {mappingCargo} from './town-cargo.mjs'
import {WORM,TENDER,CHARGER} from './mapping-spec.mjs'
import {minutesToScan,phase,reason,trainSize,sight,towers} from './mapping-next.mjs'

const count=n=>Number(n.toFixed(1))
export const train=(D,i)=>D('Train ','ミミズ ')+(i+1)
export const tower=(D,i)=>D('Tower ','塔 ')+(i+1)
export const tender=(D,i)=>D('Service robot ','整備 ')+(i+1)
const title=t=>t.cars?train:t.rack?tender:tower
export const btn=(k,text,cls='',off=false)=>'<button type="button" data-map="'+k+'" class="'+cls+'"'+(off?' disabled':'')+'>'+text+'</button>'
export const select=(key,title,value,items)=>'<label>'+title+'<select name="'+key+'">'+items.map(([v,s])=>
 '<option value="'+v+'"'+(v===value?' selected':'')+'>'+s+'</option>').join('')+'</select></label>'

function stock({tenders=[],stock=[]}){
 const ready=c=>!c.fault&&!c.lead
 return stock.filter(ready).length+tenders.reduce((n,t)=>n+t.rack.filter(ready).length,0)
}
function lengthChoice(t,d,m,D){
 const target=t.target??WORM.cars,n=d.lengths?.[t.id]??target
 const options=Array.from({length:WORM.max-WORM.min+1},(_,i)=>[i+WORM.min,i+WORM.min])
 const {length,hours,overhang}=trainSize(n)
 const need=Math.max(0,n-t.cars.length),ready=stock(m)
 return '<details data-section="gmLength'+t.id+'"><summary>'+D('Change train length','台数を変える')+'</summary>'+
  '<div class="gmConfig"><div class="gmControls">'+select('length:'+t.id,D('Cars','車の台数'),n,options)+
  btn('length:'+t.id,D('Set target','この台数にする'),'',target===n)+'</div>'+
  D('Length ','全長 ')+count(length)+' m<br>'+D('Full charge on level sand · ','満充電で平地を走れる時間 ')+hours.toFixed(1)+D(' h',' 時間')+'<br>'+
  D('Suspended reach in loose sand · ','ゆるい砂で縁の先に降ろせる長さ ')+count(overhang)+' m<br>'+
  D('Spare cars needed · '+need+' / available · '+ready,'予備の車　必要 '+need+' 台 ／ 在庫 '+ready+' 台')+
  '<small>'+D('Extra cars do not make surveys faster. A service robot adds cars. Cars are removed at base.',
   '長くしても測る速さは変わりません。整備ロボットが車を足し、減らす時は基地で外します。')+'</small></div></details>'
}

// Only count remaining segments that have actually been routed. A moving
// target can change the rendezvous, so a travel time is always an estimate.
function rescue(t,tenders,D){
 const i=tenders.findIndex(q=>q.job?.id===t.id)
 if(i<0)return ''
 const q=tenders[i],working=q.phase==='work'
 let x=q.x,y=q.y,metres=0
 for(const [u,v] of q.path||[]){
  metres+=Math.hypot(u-x,v-y)
  x=u
  y=v
 }
 const s=working?(q.leg?.seconds??0)-(q.elapsed||0):metres/TENDER.speed
 return tender(D,i)+' · '+phase(q,D)+(s>0?D(' · about '+Math.ceil(s/60)+' min left','・あと約 '+Math.ceil(s/60)+' 分'):'')
}
function guidance(t,info,tenders,D,txt){
 if(t.mend)return D('Repair · ','修理中　')+Math.ceil(t.mend.seconds/60)+D(' min left',' 分後に完了')
 const help=rescue(t,tenders,D)
 if(help)return help
 if(t.cars&&t.cars.length<t.target&&!tenders.length)return D('No service robot. Continuing with '+t.cars.length+' cars.',
  '整備ロボットがいないので、'+t.cars.length+' 台で続けます。')
 if(!info||info.canBaseMend)return ''
 const code=!t.kwh?info.jumpWhy:t.fault||t.cars?.[0].fault?
  ['rover','spares'].includes(info.baseWhy)?info.baseWhy:info.mendWhy:t.cars?.length<t.target?info.attachWhy:null
 if(code==='route'&&info.attachWhy==='route')return D('The service robot cannot reach the tail here. Send the train to survey level ground for a rendezvous.',
  'この場所では整備ロボットが最後尾まで行けません。平らな所を測りに行くと合流しやすくなります。')
 if(code==='missing'&&info.attachWhy==='missing')return D('Order spare cars or recover the detached car.','予備の車を取り寄せるか、外した車を回収してください。')
 return code&&code!=='busy'&&code!==t.why?reason(code,D,txt):''
}

export const surveyPrices=w=>mappingQuote(w,mappingCargo).economy.prices
function supplies(w,{D,button}){
 const prices=surveyPrices(w)
 const order=(item,text)=>button('item:'+item,text+' · '+prices[item].toLocaleString('en-US')+' Cr')
 return '<details data-section="gmSupply"><summary>'+D('Order survey equipment','測量機材を取り寄せる')+'</summary>'+
  '<div class="gmControls">'+order('groundWorm',D('Survey train','ミミズ型'))+order('serviceRobot',D('Service robot','整備ロボット'))+
  order('groundCars',D('Five spare cars','予備の車 5 台'))+'</div><small>'+D('Tower height · viewing range · cost','塔の高さ・見える距離・価格')+'</small>'+
  '<div class="gmControls">'+towers.map(([height,item])=>order(item,height+' m · '+sight(height).toFixed(1)+' m')).join('')+'</div>'+
  '<div class="gmControls">'+['carDrive','wireCart','surveyWire','poleRig','relayPost','ditchRig','beamKit'].map(k=>
   order(k,D(mappingCargo[k][3],mappingCargo[k][4]))).join('')+'</div></details>'
}

export function machines(w,d,simple,ui){
 const {D,txt,button}=ui,m=w.mapping||{},{worms=[],pillars=[],tenders=[],left=[]}=m
 // The downlink omits parts of the worksite. Do not reconstruct service
 // routes from an incomplete report, or make a forecast on every frame.
 const trouble=t=>t.fault||!t.kwh||t.cars?.[0].fault||t.cars?.length<t.target
 const report=!simple&&!w.terrain.estimated&&[...worms,...pillars,...tenders].some(trouble)?mappingReport(w):null
 function row(t,i){
  const {id,phase:state}=t,type=t.cars?'worm':t.rack?'tender':'pillar'
  const info=report?.[type+'s'].find(q=>q.id===id)
  const minutes=minutesToScan(w,t),resume=state==='hold'||state==='blocked'
  const busy=!!t.mend||['repair','tow','couple','work'].includes(state)
  const status=phase(t,D)+' · '+t.kwh.toFixed(2)+' kWh'
  const count=t.cars?' · '+t.cars.length+' / '+(t.target??WORM.cars)+D(' cars',' 台'):t.rack?'':' · '+(t.size??3)+' m'+
   (minutes==null?'':' · '+D('Next scan in '+minutes+' min','次の見回りまで '+minutes+' 分'))
  const why=t.fault==='radio'?'transmitter':t.why||t.fault
  const head='<div class="gmUnit'+(id===d.selected?' gmSelected':'')+'" data-section="gmUnit'+id+'"><div><b>'+
   title(t)(D,i)+'</b> '+status+count+'</div>'+(why?'<div class="red">'+reason(why,D,txt)+'</div>':'')
  if(simple)return head+'</div>'
  const help=guidance(t,info,tenders,D,txt)
  const stop=btn((resume?'go:':'hold:')+id,resume?D('Resume','続ける'):D('Pause','止める'),'',busy||!!t.fault)
  const move=t.cars?stop:t.rack?stop+btn('standby:'+id,D('Set standby point','待つ場所を決める'),'',busy||!!t.fault):
   btn('move:'+id,t.mast?D('Move tower','場所を移す'):D('Choose site','場所を選ぶ'),'',!!t.fault||!['idle','charge','watch','blocked'].includes(state))
  const damaged=t.rack?.filter(c=>c.fault).length
  const load=t.rack?'<small>'+D('Car rack · '+(t.rack.length-damaged)+' ready / '+damaged+' damaged · parts ',
   '荷台　使用可 '+(t.rack.length-damaged)+' 台 ／ 故障 '+damaged+' 台・部品 ')+t.parts.toFixed(1)+' kg</small>':''
  return head+load+(help?'<small>'+help+'</small>':'')+'<div class="gmControls">'+move+
   btn('home:'+id,D('Return to base','基地へ帰る'),'',busy||!!t.fault)+btn('locate:'+id,D('Show on map','地図で見る'))+
   button('surveyView:'+type+':'+id,D('View in 3D','立体で見る'))+
   (t.fault&&!busy&&Math.hypot(t.x,t.y)<=CHARGER.radius?btn('mend:'+id,D('Repair','直す'),'',!!info&&!info.canBaseMend):'')+
   (type==='pillar'?select('night:'+id,D('At night','夜の決まり'),t.night,
    [['sleep',D('Sleep at night','夜は眠る')],['relay',D('Keep relaying','中継を続ける')]]):'')+'</div>'+
   (t.cars?lengthChoice(t,d,m,D):'')+'</div>'
 }
 const group=(units,name)=>units.length?'<h3>'+name+'</h3>'+units.map(row).join(''):''
 return group(worms,D('Survey trains','ミミズ型'))+group(tenders,D('Service robots','整備ロボット'))+group(pillars,D('Towers','塔'))+
  (simple?'':left.map((p,i)=>'<div class="gmUnit'+(d.selected===p.id?' gmSelected':'')+'">'+D('Detached car ','外した車 ')+(i+1)+
   ' · '+(rescue(p,tenders,D)||D('Awaiting recovery','回収待ち'))+' '+button('surveyView:left:'+p.id,D('View in 3D','立体で見る'))+'</div>').join('')+
   supplies(w,ui))
}
