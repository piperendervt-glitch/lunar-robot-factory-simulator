import {MOON} from './physics.mjs'
import {SAVE_VERSION,advanceTicks,command,staticYear,init} from './sim.mjs'
import {buyRelay} from './radio.mjs'
import {openPilot,closePilot,transmit} from './teleop.mjs'
import {beginTrial,YEAR_TICKS,outcome} from './winter-trial.mjs'
import {levels} from './realism.mjs'

export const buildID='0.10.0-beta.1 / '+SAVE_VERSION
export const axes={pv:[.03,.0375,.045,.0525,.06],aging:[.5,.75,1,1.25,1.5],
 roundTrip:[.4,.44,.48,.515,.55],heatLoss:[.5,.75,1,1.25,1.5]}
export function siteLabel(){
 const degrees=v=>(Math.abs(v)*180/Math.PI).toFixed(5)+'°'
 return degrees(MOON.lat)+' S · '+degrees(MOON.lon)+(MOON.lon>0?' E':' W')
}
// The forecast accepts the operator's latest packet. Imported records only
// ever run on a private worker, and never dispatch to the player's mission.
export function planningCopy(world,seed){
 if(!world.terrain.estimated)return structuredClone({...world,trial:null,journal:null,downlink:null})
 const w=init({...world.plan,realism:world.realism,seed})
 const {terrain,radio}=w
 Object.assign(w,structuredClone(world),{terrain,downlink:null,trial:null,span:null})
 if(radio)w.radio={...radio,...w.radio}
 w.sun={...world.sun}
 return w
}
export function annual(world,{settings,inputs=[],replay=false,progress=()=>{}}={}){
 const w=planningCopy(world,world.seed)
 if(settings){
  for(const [key,values] of Object.entries(axes)){
   const n=settings[key]
   if(!(Number.isFinite(n)&&n>=values[0]&&n<=values.at(-1)))throw Error('range')
  }
  if(Object.keys(axes).some(k=>settings[k]!==w.winter.assumptions[k])){
   w.winter.assumptions={...settings}
   w.span=null
  }
 }
 beginTrial(w,replay?'replay':'forecast')
 let steer=[0,0],at=w.trial.start,next=at
 const run=until=>{
  if(!Number.isSafeInteger(until)||until<at||until>w.trial.end)throw Error('time')
  while(at<until){
   at+=advanceTicks(w,Math.min(until-at,86400*30),steer)
   if(at>=next){progress((at-w.trial.start)/YEAR_TICKS);next=at+86400*30*4}
  }
 }
 for(const [tick,kind,args] of inputs){
  run(tick)
  switch(kind){
   case 'steer':steer=args;break
   case 'cmd':command(w,...args);break
   case 'relay':buyRelay(w);break
   case 'open':Object.assign(w.teleop,args);openPilot(w,args.kind);break
   case 'close':closePilot(w);break
   case 'controls':transmit(w,args);break
   case 'settings':Object.assign(w.teleop,args);transmit(w);break
   default:throw Error('input')
  }
 }
 run(w.trial.end)
 return {...w.trial,settings:w.winter.assumptions,seed:w.seed,realism:w.realism}
}
export function sensitivity(world,settings,x='pv',y='roundTrip',progress=()=>{}){
 const cells=[]
 for(const b of axes[y].slice().reverse())for(const a of axes[x]){
  const q=staticYear(world,{...settings,[x]:a,[y]:b})
  cells.push({a,b,ok:!q.loss,missing:q.missing,minimum:q.lowest,first:q.first,loss:q.loss})
  progress(cells.length/(axes[x].length*axes[y].length))
 }
 return {cells,x,y,settings}
}
export function archive(w){
 if(!w.trial||w.trial.kind!=='actual'||!w.journal)throw Error('No surface record')
 const initial=JSON.parse(w.journal.initial)
 const data={format:'LRFS-winter-1',version:buildID,save:SAVE_VERSION,site:siteLabel(),
  seed:w.seed,realism:w.realism,assumptions:initial.winter.assumptions,trial:w.trial,initial,inputs:w.journal.inputs}
 const q=data.trial,b=q.before,t=b.storage,a=data.assumptions
 const rows=Object.entries(b.equipment).filter(([,n])=>n).map(([id,n])=>'- '+id+' × '+n)
 const grades=['未達','生存','生産','拡大']
 const text=['# 原子炉なしで冬を越す','',data.site+' · '+data.version+' · v'+data.save,
  '','現実度 '+w.realism.preset+' / seed '+w.seed+' / 経過 '+((Math.min(q.end,Math.round(w.t*30))-q.start)/2592000).toFixed(2)+' 日',
  '',q.done?grades[q.level]:'計測途中',
  q.loss?'最初の失敗 '+q.loss.reason+' / T+'+q.loss.t.toFixed(2)+' s':'',
  '','|地球 kg|月で製造 kg|月で作った割合 %|費用 Cr|発電 kWh|消費 kWh|不足 kWh|最低残量 kWh|',
  '|---:|---:|---:|---:|---:|---:|---:|---:|',
  '|'+[b.earth,b.local,100*b.share,b.cost,q.generated,q.used,q.missing,q.lowest].map(n=>n.toFixed(3)).join('|')+'|',
  '','通信可能 '+q.contact.toFixed(2)+' h / 最低地表温度 '+q.minimumK.toFixed(2)+' K',
  '','## 開始時の部品表','',...rows,'- 採掘ローバー × '+b.rovers,
  ...b.cells.map(c=>'- #'+c.id+' '+(c.k||'frame')+' ('+[c.x,c.y,c.z].join(', ')+')'),
  ...b.towers.map(t=>'- 塔 '+t.height+' m ('+t.x+', '+t.y+') '+JSON.stringify(t.parts)),
  ...b.lines.map(l=>'- '+l.kind+' #'+l.id+' '+l.length.toFixed(1)+' m '+JSON.stringify(l.parts)),
  '','電池 '+t.battery+' kWh / ガス '+t.gas+' kg / 水 '+t.water+' kg / 蓄熱 '+t.sand+' kWh',
  '','仮定　セル '+100*a.pv+' % / 劣化 ×'+a.aging+' / 往復 '+100*a.roundTrip+' % / 熱損失 ×'+a.heatLoss,
  '','## 各区間の運転','', '|区間|通信可能 h|生産 kWh|設備純増|','|---:|---:|---:|---|',
  ...q.months.map((p,i)=>'|'+(i+1)+'|'+p.contact.toFixed(3)+'|'+p.production.toFixed(3)+'|'+(p.growth?'あり':'なし')+'|'),
  '','## 日別記録','', '|日|発電 kW|消費 kW|電池 kWh|燃料 kWh|蓄熱 kWh|地表 K|累積不足 kWh|',
  '|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...q.points.map(p=>'|'+[p.days,p.gen,p.used,p.store,p.fuel,p.heat,p.temp,p.missing].map(n=>n.toFixed(3)).join('|')+'|'),
  '','## 再計算用 JSON','', '`'.repeat(3)+'json',JSON.stringify(data),'`'.repeat(3),'']
 return text.join('\n')
}
export function readArchive(text){
 text=text.replaceAll('\r\n','\n')
 const marker='\n'+'`'.repeat(3)+'json\n',i=text.lastIndexOf(marker)
 const a=JSON.parse(i<0?text:text.slice(i+marker.length).split('\n')[0])
 if(a.format!=='LRFS-winter-1'||a.save!==SAVE_VERSION||a.initial?.v!==SAVE_VERSION||
  a.version!==buildID||a.site!==siteLabel()||!Array.isArray(a.inputs)||a.initial.seed!==a.seed||
  !Number.isSafeInteger(a.seed)||Math.round(a.initial.t*30)!==a.trial?.start||
  a.trial.end-a.trial.start!==YEAR_TICKS||a.initial.terrain?.estimated||!a.initial.terrain||
  !Object.hasOwn(levels,a.initial.realism?.preset)||a.trial.kind!=='actual'||
  JSON.stringify(a.initial.realism)!==JSON.stringify(a.realism)||
  JSON.stringify(a.initial.winter?.assumptions)!==JSON.stringify(a.assumptions)||
  Object.keys(axes).some(k=>!axes[k].includes(a.assumptions?.[k])))throw Error('version')
 return a
}
// Cross-engine trigonometric functions can differ in the last few bits.
// Compare the JSON representation (optional undefined fields are absent).
export function matches(trial,result,tolerance=0){
 if(!trial.done||trial.level!==outcome(trial))return false
 const comparable=({kind,level,settings,realism,seed,identical,rounded,...q})=>JSON.parse(JSON.stringify(q))
 function same(a,b,key){
  if(a===b)return true
  if(typeof a==='number'&&typeof b==='number'&&!['tick','start','end','first','t'].includes(key))
   return Math.abs(a-b)<=tolerance
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k],k))
 }
 return same(comparable(trial),comparable(result))
}
