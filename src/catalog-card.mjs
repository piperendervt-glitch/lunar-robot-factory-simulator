// All numbers here refer to the report the player is looking at. Never
// issue a work order, run a test build, or change the selected attachment.
import {blueprints,partsFor,canopy} from './architecture.mjs'
import {quote,future,builderIssue,count} from './sim.mjs'
import {chooseBuilder,materials} from './construction.mjs'
import {PLANT,specs,kits,builderKW} from './power.mjs'
import {sinterSeconds,carriageSeconds} from './timing.mjs'
import {efficiency} from './reliability.mjs'
import {items,itemName} from './manifest.mjs'
import {metalName,metalMass} from './metallurgy.mjs'
import {nextRig,stepParts} from './erection.mjs'
import {townDraft} from './town-ui.mjs'
import {townQuote,townStock,habKinds} from './town.mjs'
import {lineQuote,stock} from './line-build.mjs'
import {driverDraft,alignment,driverWorkTime} from './driver-ui.mjs'
import {driverPlan} from './driver-work.mjs'
import {dock} from './realism.mjs'
import {SERVICE,serviceQuote} from './services.mjs'
import {partSource} from './production-items.mjs'
import {icon,townIcon} from './icons.mjs'
import {ceramicMass} from './masonry.mjs'
import {everyCell} from './yards.mjs'

const fmt=n=>String(+n.toFixed(3))
// Stores are never rounded up. Group thousands as the status bar does.
const held=n=>n>=1000?Math.floor(n).toLocaleString('en-US'):fmt(n)
const wanted=n=>n>=1000?(+n.toFixed(1)).toLocaleString('en-US'):fmt(n)
// Reasons that concern the selected position alone.
const placeOnly=['missing','height','space','taken','ship','pad','range','site','route']
const physical=/^(kit|member|shape|town|route|item):/
export const isProduct=cmd=>physical.test(cmd)||cmd==='spaceport'
function catalogDraft(w,u,cmd){
 const [,k,id]=cmd.split(':')
 const point=w.habitats.find(h=>h.id===u.town?.room)||u.town||w.habitats[0]
 const p=townDraft(k==='iron'?'pod':k,point?.x,point?.y)
 if(k==='rig'&&w.workshop){p.x=w.workshop.x;p.y=w.workshop.y}
 if(k==='iron')p.shell='iron'
 if(k==='blueprint')p.index=+id
 return p
}
// A collision can stop the site survey before the first piece. Show the
// drawing's bill in that case, but never present it as a buildable quote.
function drawingParts(w,p){
 if(p.kind==='rig')return stepParts(nextRig(w.workshop))
 if(p.kind==='yard')return {feed:p.nx*p.ny*ceramicMass('frame',p.h)}
 const pieces=p.kind==='blueprint'?w.blueprints[p.index].pieces:p.kind==='shield'?canopy:blueprints[p.kind]?.pieces||[p]
 const result={}
 for(const piece of pieces){
  const sand=piece.kind==='roof'?(p.kind==='blueprint'?piece.sand:p.sand):0
  for(const [id,n] of Object.entries(partsFor(piece.kind,piece.material||p.material,sand)))result[id]=(result[id]||0)+n
 }
 return result
}
function requirements(w,parts,get,{ja}){
 return Object.entries(parts||{}).filter(([,n])=>n>0).map(([k,need])=>{
  const have=get(w,k)||0,local=k!=='feed'&&(k==='tailings'||Object.hasOwn(metalMass,k))
  const unit=['feed','tailings','plate','fiber','wire','rod','iron','aluminium','titanium'].includes(k)?' kg':''
  return {key:(local?'metal:':'cargo:')+k,label:local||k==='feed'?metalName(k,ja):itemName(k,ja),unit,need,have,ok:have+1e-9>=need}
 })
}
export function catalogStatus(w,u,cmd,ui,allowed,base){
 const {D,ja,duration}=ui,[group,k]=cmd.split(':')
 const installed=n=>D('Installed ','設置 ')+n
 const firing=n=>n?D('Kiln ','焼結 ')+PLANT.print+' kW':''
 let list=[],details=[],info=[],quantity='',issue='',plan=false,design,picture=cmd
 let seconds,selected=false
 const fit=who=>{
  if(who==null||who<0||who>=w.equipment.builder)return
  const load=D('Fit ','設置 ')+builderKW(w.metal.builders[who])+' kW'
  if(info.some(s=>s?.includes(' kW')))details.push(load)
  else info.push(load)
 }
 const needs=new Set()
 const machine=k=>{if(!w.equipment[k])needs.add(k)}
 if(group==='shape'||group==='kit'||group==='member'){
  const kit=group==='kit'?k:'',type=specs[kit],member=group==='member',tiePart=member&&['tie','brace'].includes(k)
  const metal=member?(tiePart?u.metal:k):''
  const shape=group==='shape'?k:tiePart?u.shape:'frame',tie=tiePart?k==='brace'?'fiber':'local':u.tie,h=metal?1:u.h
  const q=quote(base??future(w),u.sel,u.dir,h,kit,shape,tie,metal)
  const who=q.yard!=null?q.who:chooseBuilder(w,u.who)
  issue=q.err||(q.yard!=null?'':builderIssue(w,who))
  if(!allowed&&!issue)issue='lock'
  list=materials(w,{k:kit,shape,tie,h,metal},ui)
  machine('starter');machine('rails');machine('builder')
  if(q.cost)machine('furnace')
  if(kits.includes(kit))machine('parts')
  if(group==='shape')design={h,structure:w.realism.structure,tie}
  selected=kit?u.k===kit:!u.k&&(member?tiePart?u.tie===tie:u.metal===k:!u.metal&&u.shape===shape)
  quantity=installed(kit?count(w,k):everyCell(w).filter(c=>member?tiePart?c.localTie&&!!c.fiberTie===(k==='brace'):c.metal===k:!c.metal&&(c.shape||'frame')===k).length)
  const inStock=type?.lunar?w.metal.stock[k]||0:type?.imported?w.cargo[k]:member?w.metal.stock[k]:null
  if(inStock!=null)quantity+=' · '+D('Stock ','在庫 ')+inStock
  if(type?.mass)info.push(type.mass+' kg')
  if(type?.kw)info.push((type.kw<0?'+':'')+Math.abs(type.kw)+' kW')
  if(!type?.kw&&q.cost)info.push(firing(q.cost))
  fit(who)
  const print=q.cost?sinterSeconds(q.cost)/efficiency(w,'furnace'):0
  if(q.yard!=null)seconds=q.eta
  else if(q.path)seconds=print+carriageSeconds(base??future(w),{...q,who})
  else if(print)info.push((type?.kw?D('Sinter ','焼結 '):'')+duration(print))
  else info.push(D('Time after site selection','工期は場所選択後'))
  if(q.cost&&q.path)details.push(firing(q.cost)+' · '+duration(print))
  details.push('#'+u.sel+' · '+D('Height ','高さ ')+h+' m')
  if(q.critical){
   const s=q.critical
   details.push(s.open?D('Open arch joint','迫石の目地が開く'):D('Safety factor ','安全率 ')+(s.safety==null?'∞':fmt(s.safety)))
  }
 }else if(group==='town'){
  const p=catalogDraft(w,u,cmd),q=townQuote(w,p)
  design=p
  issue=q.err||(!allowed?'lock':'')
  const parts=q.incomplete?drawingParts(w,p):q.parts
  list=requirements(w,parts,townStock,ui)
  const n=p.kind==='yard'?w.yards?.length||0:habKinds.includes(p.kind)?w.habitats.filter(h=>h.kind===p.kind&&(k==='iron'?h.shell==='iron':!h.shell||h.shell==='cloth')).length:
   w.buildings.filter(b=>b.kind===p.kind).length
  if(!['hangar','tower','store','blueprint','probe','shield'].includes(k))quantity=installed(n)
  if(k==='rig')quantity=(w.workshop?.log.length||0)+' / 9'
  if(q.incomplete){
   if(parts.feed)info.push(firing(parts.feed),duration(sinterSeconds(parts.feed)))
   details.push(D('Bill only. Choose a clear site for the full estimate.','図面の材料のみ。工期は空いた敷地を選んで確認。'))
  }else{
   if(q.kg)info.push(fmt(q.kg)+' kg')
   if(q.joules)info.push(firing(q.joules))
   if(q.eta)seconds=q.eta
  }
  fit(q.who)
  details.push('X '+p.x+' · Y '+p.y+' m')
  machine('builder');machine('rails')
  if(parts?.feed)machine('furnace')
  if(p.shell==='iron')machine('ebm')
  if(!w.rovers.length)needs.add('rover')
 }else if(group==='route'){
  const driver=k==='driver'
  const q=driver?driverPlan(w,alignment(driverDraft(w))):lineQuote(w,k,[dock,{x:dock.x,y:dock.y-5}])
  plan=!driver
  issue=driver?q.err:''
  list=requirements(w,q.parts,driver?townStock:stock,ui)
  quantity=driver?(w.driver?.length||0)+' m':installed(w.lines.filter(l=>l.kind===k).length)
  if(driver&&q.seg){
   info.push(fmt(q.seg.work)+' kWh')
   seconds=driverWorkTime(q)
  }else if(!driver){
   info.push(D('Example · 5 m','例 5 m'),firing(q.joules))
   seconds=q.seconds
  }
  fit(driver?q.who:q.builder)
  machine('rails');machine('builder')
  if(q.joules)machine('furnace')
  if(!w.rovers.length)needs.add('rover')
 }else if(cmd==='spaceport'){
  picture='route:spaceport'
  const p=w.port
  quantity=installed(Number(p.paved)+(w.aprons||[]).filter(a=>a.paved).length)
  issue=serviceQuote(w,p.ready?'lay':'pave')
  if(!p.ready&&(!p.paved||p.damage)){
   list=requirements(w,{feed:SERVICE.paving},w=>w.feed,ui)
   info.push(firing(SERVICE.paving),D('Sinter ','焼結 ')+duration(sinterSeconds(SERVICE.paving)))
   machine('furnace')
  }
 }else if(group==='item'){
  const f=items[k]
  picture='cargo:'+k;plan=true
  const n=k==='spares'?w.spares:w.equipment[k]||0
  quantity=k==='spares'?D('Stock ','在庫 ')+n+' kg':
   ['anode','nozzle','crucible','earthSeam','earthCollar'].includes(k)?D('Stock ','在庫 ')+n:installed(n)
  info.push(f.mass+' kg',fmt(f.volume)+' m³',w.economy.prices[k]+' Cr')
  if(!n)list.push({key:'cargo:'+k,have:0,need:1,unit:'',label:itemName(k,ja),ok:false})
 }
 for(const id of needs)list.push({key:'cargo:'+id,have:0,need:1,unit:'',label:itemName(id,ja),ok:false})
 const missing=list.some(p=>!p.ok)
 if(seconds!=null)info.push(duration(seconds))
 const ready=!plan&&!issue&&!missing
 // The chosen face, height or site can rule out a part that the stores
 // and machines on hand could supply. Keep the two facts apart.
 const elsewhere=!missing&&placeOnly.includes(issue)
 const stocked=group!=='item'&&!missing&&(!issue||elsewhere)
 const state=group==='item'?D('From Earth','地球から補給'):plan?D('Plan a route','経路を指定'):
  ready?D('Can place','設置可'):missing?D('Short','不足'):
  elsewhere?D('Materials in hand · pick another spot','材料あり · 設置先を選び直す'):D('Check site / crew','施工条件を確認')
 const reasons={complete:D('Commissioned','試運転済み'),rig:D('Proof-test the gantry first','先に門型クレーンの荷重試験が必要です'),
  serviceBay:D('Build a hangar first','先に格納庫を完成させてください'),overload:D('Overload','許容荷重を超えます'),
  lock:D('Check mission conditions','ミッション条件を確認'),missing:D('Choose the matching support or room','対応する支え・居住区を選択'),
  site:D('Check the site','敷地を確認'),taken:D('Position occupied','設置先に空きなし'),crane:D('Crane within 4 m required','4 m 以内にクレーンが必要'),
  builder:D('Free a builder and check payload','結合ロボットの空きと積載を確認'),busy:D('Equipment busy','機材が作業中'),rover:D('The site rover must be free','工事担当の採掘ローバーの空きが必要')}
 if(issue)details.push(reasons[issue]||ui.txt?.(issue)||issue)
 return {list,details,quantity,summary:info.filter(Boolean).join(' · '),ready,stocked,missing,state,design,picture,selected}
}
function source(key,D){
 const [type,k]=key.split(':')
 if(key==='cargo:feed'||k==='tailings')return ['production',D('Production · sieve','生産・ふるい')]
 if(type==='cargo')return ['item:'+k,D('Supply flight','補給便')]
 return [partSource(k),D('Production','生産')]
}
export function productCard(w,row,ui){
 const {D,button}=ui,{cmd,label,hint,details,summary,quantity,list,state,ready,picture,selected,design}=row
 const image=cmd.startsWith('town:')?townIcon(w,design,label):icon(picture,label,design)
 const top='<span class="productFace">'+image+'<span><b>'+label+'</b><small>'+quantity+'</small></span></span>'
 const text='<small>'+hint+'</small><span class="productStats">'+summary+'</span>'
 const status='<strong class="'+(ready?'enough':row.missing?'short':'')+'">'+state+'</strong>'
 const bills=cmd.startsWith('item:')?'':list.map(p=>{
  const n=wanted(p.need)+p.unit,tag=icon(p.key,p.label)+'<span>'+p.label+' '+n+
   (p.ok?'':'<strong>'+D('Short ','不足 ')+wanted(p.need-p.have)+p.unit+'</strong>')+'</span>'
  return p.ok?'<span>'+tag+'</span>':button(source(p.key,D)[0],tag,'short')
 })
 const rest=list.slice(2).filter(p=>!p.ok).length
 const inputs=bills.length>3?bills.slice(0,2).join('')+
  '<details><summary>'+D('Other inputs','ほかの材料')+' × '+(bills.length-2)+
  (rest?' · <strong>'+D('Short ','不足 ')+rest+'</strong>':'')+'</summary>'+bills.slice(2).join('')+'</details>':bills&&bills.join('')
 const detail=[...list].sort((a,b)=>Number(a.ok)-Number(b.ok)).map(p=>'<div class="'+(p.ok?'':'short')+'">'+p.label+'　'+held(p.have)+' / '+wanted(p.need)+p.unit+
  (p.ok?'':' · '+D('Short ','不足 ')+wanted(p.need-p.have)+p.unit+' → '+source(p.key,D)[1])+'</div>').join('')
 return '<article class="product" data-ready="'+ready+'" data-stocked="'+row.stocked+'" data-missing="'+row.missing+'">'+
  button(cmd,top+text+status,'pickProduct'+(selected?' sel':''))+
  (inputs?'<div class="productBill">'+inputs+'</div>':'')+
  '<template>'+image+'<b>'+label+'</b><p>'+hint+'</p>'+status+(quantity?' · '+quantity:'')+'<p>'+[summary,...details].filter(Boolean).join('<br>')+'</p>'+
  (detail?'<small>'+D('In stock / required','在庫 / 必要')+'</small>'+detail:'')+'</template></article>'
}
