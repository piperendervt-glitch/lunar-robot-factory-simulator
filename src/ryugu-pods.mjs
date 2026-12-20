import {podJob,pickupIssue,podMass} from './ryugu-pickup.mjs'
import {sampleSpecies} from './ryugu-surface.mjs'
import {vehicle} from './rover.mjs'
import {scheduled} from './power.mjs'

const words={
 ryuguLoaded:['Mining rover 01 finished loading the Ryugu flight.','採掘ローバー 01 がリュウグウ便への積み込みを終えました。'],
 podStored:['Sealed pod stored. Open Base stores for its contents.','密閉容器が倉庫に入りました。「基地の倉庫」で中身の内訳を確認できます。'],
 podMissing:['No sealed pod within reach here.','ここには腕の届く密閉容器がありません。'],
 podClaimed:['A rover is already collecting this pod.','この密閉容器はすでに別の採掘ローバーが取りに向かっています。'],
 podArm:['This rover has no lifting arm.','荷物を持ち上げる腕がありません。'],
 podCap:['The sealed pod is too heavy for this tray.','密閉容器が重く、この荷台に積めません。'],
 podFull:['The tray still carries a load.','荷台に荷物が残っています。'],
 podBusy:['This rover is moving or in use.','走行中か、ほかの作業中です。'],
 podService:['This rover is out of service. Check its condition in Fleet.','この機体は運転できません。「機体」で状態を確認できます。'],
 podPath:['No clear route to the pod. Check slopes, obstacles and the cargo waypoint.','容器のそばまで走れる道がありません。傾斜、障害物、運搬経路の経由地を確認してください。']
}
export const podMessage=(key,D)=>Object.hasOwn(words,key)?D(...words[key]):''
const roverName=(i,D)=>D('Mining rover ','採掘ローバー ')+String(i+1).padStart(2,'0')
export function podTask(r,D){
 if(r.stalled)return D('Stuck on the way. Retry under Operations.','立ち往生しています。「運営」から再始動できます。')
 if(r.waitDock)return D('Waiting for space at the store','倉庫の前が空くのを待っています')
 if(r.retreat)return D('Taking a charging break','充電のために運搬を中断しています')
 if(r.unloading)return D('Unloading the sealed pod','倉庫に密閉容器を降ろしています')
 if(r.freight)return D('Carrying the sealed pod to the store','密閉容器を倉庫へ運んでいます')
 if(r.loading)return D('Lifting the sealed pod','密閉容器を持ち上げています')
 return D('Driving to the sealed pod','密閉容器を取りに向かっています')
}
const kg=n=>Number(n.toFixed(6))+' kg'
function collection(w,p,{button,D}){
 const i=w.rovers.findIndex(r=>podJob(r)===p.id)
 if(i>=0)return '<p>'+roverName(i,D)+' · '+podTask(w.rovers[i],D)+'</p>'+
  button('truck:'+i,D('View rover','運搬する機体を見る'))
 if(!w.rovers.length)return '<p>'+D('A mining rover with an arm is needed.','腕のある採掘ローバーが必要です。')+'</p>'
 return '<p>'+D('Choose a rover with an arm and an empty tray. Let time run to watch it load, drive and unload.',
  '腕のある空の採掘ローバーを選びます。時間を進めると、積み込みから倉庫への荷下ろしまでを見られます。')+'</p>'+
  '<div class="flex wrap">'+w.rovers.map((r,j)=>{
   const issue=pickupIssue(w,p,j)
   const message=issue?podMessage(issue,D):!scheduled(w,'rover'+j)?
    D('Power switched off','現在は給電の時間外です'):!r.kwh?D('Battery empty','電池が空です'):''
   const who=roverName(j,D)
   const label=issue?who:D('Carry to store with '+who,who+' で倉庫へ運ぶ')
   return button('ryTake:'+p.id+','+j,'<span>'+label+'<br><small>'+D('Tray ','荷台 ')+vehicle(r).cap+' kg · '+
    r.kwh.toFixed(2)+' kWh'+(message?'<br>'+message:'')+'</small></span>',issue?'':'main',!!issue)
  }).join('')+'</div>'
}
export function podInventory(w,ui,focus){
 const list=w.ryuguLog?.landings
 if(!list?.length)return ''
 const {button,D}=ui
 const title=D('Sealed pods from Ryugu','リュウグウから届いた密閉容器')
 const item=(name,mass)=>'<div class="bookLine"><span>'+name+'</span><b>'+kg(mass)+'</b></div>'
 const parts=(p)=>{
  const {water,co2,nh3,h2s}=sampleSpecies(p)
  return item(D('Total','総質量'),podMass(p))+item(D('Shell and equipment','容器と機材'),p.podDry)+
   item(D('Contents','中身の合計'),p.cargo)+item(D('Water','水'),water)+item(D('Carbon dioxide','二酸化炭素'),co2)+
   item(D('Ammonia','アンモニア'),nh3)+item(D('Hydrogen sulfide','硫化水素'),h2s)+
   '<small>'+D('Included in these compounds','上の成分に含まれる元素')+'</small>'+
   item(D('Carbon','炭素'),p.carbon)+item(D('Nitrogen','窒素'),p.nitrogen)+item(D('Sulfur','硫黄'),p.sulfur)
 }
 const ordered=list.slice().reverse()
 const i=ordered.findIndex(p=>p.id===focus)
 if(i>0)ordered.unshift(...ordered.splice(i,1))
 return '<section class="podStore"><h3>'+title+'</h3><small>'+D('There is no equipment in this world to use the contents yet.',
  '中身を使う設備はまだ世界にありません。')+'</small>'+ordered.map(p=>{
   const stored=p.stored!=null,ground=!stored&&p.truck==null
   const site=stored?D('Base stores','基地の倉庫'):ground?D('On the Moon','月面')+'　X '+p.x+' / Y '+p.y+' m':roverName(p.truck,D)
   const show=p.id===w.ryuguReport?.mission?.id?'ryHome':'ryHome:'+p.id
   return '<h3>'+site+' · '+D('Flight ','帰還便 ')+p.id+' · '+D('Sealed containers × '+p.podCount,'密閉容器 '+p.podCount+' 本')+'</h3>'+
    (ground?button(show,D('View landing site','着地点を見る')):'')+(stored?'':collection(w,p,ui))+parts(p)
  }).join('<hr>')+'</section>'
}
