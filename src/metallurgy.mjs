// The imported skid has one enclosed transfer arm. A charge, its assays and
// the tools to be used travel together until the last machining pass.
import {SIGMA,E_SINTER,clamp} from './physics.mjs'

export const METAL={
 room:300,hot:1873,limit:900,liner:24000,bed:6000,cp:900,heater:8,slag:100,batch:60,
 envelope:[.6,.6,.4],kgPerHour:2,anode:8
}
const {room,hot,limit,liner,bed,heater,batch,cp}=METAL
// Net radiation to the surrounding baffles. Area already includes emissivity.
export const radiate=(T,area)=>Math.max(0,SIGMA*area*(T**4-room**4)/1000)
export const linerLoss=T=>radiate(T,.0012)
export const bedLoss=T=>radiate(T,.024)
export const panelKW=radiate(450,1.8)
// Half the beam power reaches the part and platen. At the interpass
// limit only the power balanced by radiation can be sustained.
export const beamPower=T=>T<limit?3:Math.min(3,2*bedLoss(T))

// Assays are elemental wt%, including the actual depth-weighted Fe grade.
// Use integer atomic weights for FeO, SiO2, Al2O3 and TiO2. Leave all
// unreduced oxides, including their oxygen, on the slag side.
export function splitCharge(kg,fe,ti,deep=false){
 const ironFe=kg*fe/100*.85,si=kg*.01
 const aluminium=deep?kg*(.08-.005*(ti-5))*.8:0
 const titanium=deep?kg*ti/100*.45:0
 const oxygen=ironFe*16/56+si*32/28+aluminium*48/54+titanium*32/48
 const iron=ironFe+si,slag=kg-iron-aluminium-titanium-oxygen
 return {ironFe,iron,aluminium,titanium,oxygen,slag}
}

export const metalMass={
 iron:1,aluminium:1,titanium:1,ingot:1,rod:1,wire:1,plate:1,chips:1,mold:2,
 cable:3.7,wheel:8,link:4,frame:12,gear:4,rail:6,beam:10,column:10,tie:3,
 bolt:.5,wedge:.5,radiator:4,shell:8,tool:1,blade:2
}
const names={
 iron:['Fe–Si','鉄・ケイ素合金'],aluminium:['Aluminium','アルミ'],titanium:['Titanium','チタン'],
 chips:['Returns','切りくず・湯口'],anode:['Earth anode','地球製電極'],tailings:['Sieve rejects','ふるい残渣'],
 feed:['Lunar feed','月産焼結材'],slag:['Slag','スラグ'],oxygen:['O₂','酸素'],spent:['Spent mold','使用済み鋳型']
}
export function metalName(k,ja){
 return names[k]?.[ja?1:0]||recipes[k]?.[ja?'ja':'en']||k
}

// All stage energies are electrical J. The dedicated mold insert shares
// material with the sintering kiln but has its own elements and power.
const step=(stage,kw,J,heat=0,chemical=0)=>({stage,kw,J,heat,chemical})
const sinter=kg=>step('sinter',2,kg*E_SINTER,.66)
const draw=kg=>step('extrude',3,kg*1e6,.6)
const service=seconds=>step('service',.5,500*seconds)
const process=(en,ja,machines,input,steps,extra={})=>({en,ja,machines:['mre',...machines],input,steps,...extra})
const charge=(en,ja,deep=false)=>process(en,ja,[],{tailings:batch},
 [deep?step('melt',heater,batch*9e6,.2,.6):step('melt',heater,batch*5.4e6,1/3,.5)],
 {wear:deep?1/60:1/120})
const extrude=(en,ja)=>process(en,ja,['extruder'],{ingot:6},[draw(6)])
function part(id,en,ja,stock,size){
 const print=stock==='wire',kg=metalMass[id]*(print?1.25:1.1)
 const steps=print?[step('print',3,kg*5.4e6,.5)]:[]
 steps.push(step('cut',1.5,kg*.45e6))
 return process(en,ja,print?['ebm','lathe']:['lathe'],{[stock]:kg},steps,
  {size,output:{[id]:1,chips:kg-metalMass[id]}})
}
export const recipes={
 melt:charge('Smelt Fe–Si','鉄・ケイ素電解'),
 deep:charge('Smelt Fe–Si + Al + Ti','高電圧電解・鉄／アルミ／チタン',true),
 mold:process('Sintered mold','砂型',[],{feed:2},[sinter(2)]),
 ingot:process('Cast ingot','鋳塊',[],{iron:6.5,mold:1},[step('cast',2,6.5*.35e6,.5)],
  {output:{ingot:6,chips:.5,spent:2}}),
 rod:extrude('Rod','棒'),wire:extrude('Fe–Si wire','造形用ワイヤ'),plate:extrude('Sheet','板'),
 remelt:process('Remelt returns','切りくず再溶解',[],{},[]),
 dump:process('Discharge slag','スラグ排出',[],{},[]),
 anode:process('Change anode','電極交換',[],{anode:1},[service(600)]),
 cable:process('Bare Al pair + insulators · 100 m','裸アルミ線・碍子 100 m 往復',
  ['extruder'],{aluminium:2.7,feed:1},[sinter(1),draw(2.7)]),
 wheel:part('wheel','Wheel set','車輪一式','wire',[.32,.32,.144]),
 link:part('link','Links','リンク','wire',[.42,.1,.055]),
 frame:part('frame','Frame segments','分割骨組み','wire',[.52,.32,.12]),
 gear:part('gear','Gears','歯車','wire',[.18,.18,.06]),
 rail:part('rail','Rail','レール','rod',[1,.06,.05]),
 beam:part('beam','Metal beam','金属梁','rod',[1,.12,.12]),
 column:part('column','Metal post','金属柱','rod',[1,.12,.12]),
 tie:part('tie','Tie rod pair','タイロッド 2 本組','rod',[1,.01,.01]),
 bolt:part('bolt','Bolts','ボルト','wire',[.12,.04,.04]),
 wedge:part('wedge','Wedges','くさび','wire',[.12,.06,.03]),
 radiator:part('radiator','Radiator panel','放熱板','plate',[1,1,.01]),
 shell:part('shell','Tank shell','タンク殻','plate',[.6,.6,.8]),
 tool:part('tool','Tool','工具','wire',[.22,.06,.045]),
 blade:part('blade','Blade','刃','wire',[.58,.12,.024])
}

export function metalState(){
 return {
  T:room,bed:room,kw:0,cycles:0,hold:false,paused:false,job:null,last:null,
  stock:Object.fromEntries(Object.keys(metalMass).map(k=>[k,0])),installed:{},builderParts:{},
  slag:0,dumped:0,spent:0,anode:1,spentAnodes:0,vented:0,
  processed:0,ironMade:0,oxygenMade:0,tiesMade:0,
  energy:{electric:0,heat:0,electrolysis:0,loss:0,panel:0,liner:0,bed:0,radiated:0}
 }
}
const needsBath=s=>s==='melt'||s==='cast'
const workFraction=j=>j.stage==='heat'?j.resume||0:j.p
// Dock stores sit on the ground. The crucible and slag bin, a reserved
// charge and the current workpiece are carried by the hull. Do not count
// a partly converted charge a second time in the crucible.
export function metalPayload(m){
 if(!m)return 0
 const j=m.job,kg=m.stock.iron+m.slag
 if(!j||j.id==='dump')return kg
 if(j.id==='anode')return kg+METAL.anode
 if(j.input.tailings||j.input.chips)return kg+(j.input.tailings||j.input.chips)*(1-workFraction(j))
 return kg+Object.entries(j.input).reduce((sum,[k,n])=>sum+n*(metalMass[k]||1),0)
}
// Heat carried into the bath by new metal is retained. The same enthalpy
// leaves through the cooling loop as the pour enters the sand mold.
const rejectionLimit=step=>panelKW/(1-step.chemical-(step.stage==='print'?step.heat:step.retained||0))
const rated=s=>Math.min(s.kw,needsBath(s.stage)?heater-linerLoss(hot):heater,rejectionLimit(s))
export function bathCapacity(m){
 const j=m.job
 const pour=j?.id==='ingot'?j.input.iron*(1-workFraction(j)):0
 return liner+cp*(m.stock.iron+pour)
}
const warmup=m=>bathCapacity(m)*(hot-m.T)/(1000*(heater-linerLoss(hot)))
export function metalQuote(w,id){
 if(!Object.hasOwn(recipes,id))return {err:'invalid'}
 const r=recipes[id],m=w.metal,e=w.equipment
 let {machines,input,steps}=r,output=r.output||{[id]:1},ironFe=0
 if(r.wear){
  const split=splitCharge(batch,w.tailingsFe??14,w.tailingsOre/2,id==='deep')
  ironFe=split.ironFe
  const {iron,aluminium,titanium,oxygen,slag}=split
  output={iron,aluminium,titanium,oxygen,slag}
 }else if(id==='remelt'){
  const kg=Math.min(6,m.stock.chips)
  input={chips:kg};output={iron:kg};steps=[step('melt',2,kg*1.8e6,.8)]
 }else if(id==='dump'){
  input={slag:m.slag};output={};steps=[service(10*m.slag)]
 }else if(id==='anode')output={}
 else if(r.input.ingot)output={[id]:r.input.ingot}
 if(steps[0].J&&needsBath(steps[0].stage)){
  const retained=((output.iron||0)-(input.iron||0))*cp*(hot-room)/steps[0].J
  steps=[{...steps[0],retained}]
 }
 const heat=needsBath(steps[0].stage)&&m.T<hot
 const seconds=steps.reduce((s,a)=>s+a.J/(1000*rated(a)),heat?warmup(m):0)
 const kw=Math.max(heat?heater:0,...steps.map(s=>rated(s)+(needsBath(s.stage)?linerLoss(hot):0)))
 const err=w.tip?'down':m.job?'busy':machines.some(k=>!e[k])?'missing':
  output.slag&&output.slag+m.slag>METAL.slag?'slag':r.wear&&m.anode+1e-12<r.wear?'anode':
  r.size&&input.wire&&r.size.some((v,i)=>v>METAL.envelope[i])?'invalid':
  input.tailings>w.tailings+1e-12||input.feed>w.feed-w.packedFeed+1e-12?'feed':
  input.anode&&!e.anode?'spares':
  Object.entries(input).some(([k,v])=>v<=0||Object.hasOwn(m.stock,k)&&v>m.stock[k]+1e-12)?'metal':''
 return {err,kw,seconds,input,output,machines,steps,heat,ironFe}
}
export function metalCommand(w,id){
 const m=w.metal
 if(w.tip)return 'down'
 if(id==='hold'||id==='pause'){
  if(id==='pause'&&!m.job||id==='hold'&&!w.equipment.mre)return 'missing'
  if(id==='hold')m.hold=!m.hold
  else m.paused=!m.paused
 }else{
  const {err,input,output,steps,heat,ironFe}=metalQuote(w,id)
  if(err)return err
  for(const [k,v] of Object.entries(input)){
   if(k==='anode')w.equipment.anode--
   else if(k==='feed'||k==='tailings')w[k]=Math.max(0,w[k]-v)
   else if(k!=='slag')m.stock[k]=Math.max(0,m.stock[k]-v)
  }
  m.job={id,input,output,steps,ironFe,index:0,stage:heat?'heat':steps[0].stage,p:0,startT:m.T}
  w.fixedRev=-1
 }
 m.kw=0;w.span=null
 return ''
}

// Power-pulse limit on the very last tick of a stage. The interval solver
// stops *before* the fractional tick and recomputes this demand once more.
const tickKW=joules=>Math.max(0,joules)*30/1000
export function metalLoad(w,load,base){
 const m=w.metal
 if(!m||!w.equipment.mre&&!m.job)return null
 const j=m.paused?null:m.job,work=j?.steps[j.index]
 const loss=linerLoss(m.T),cooling=bedLoss(m.bed)
 const keep=m.hold||work&&needsBath(work.stage)
 const heating=keep&&m.T<hot
 const jacket=keep?Math.min(heater,loss+tickKW((hot-m.T)*bathCapacity(m))):0
 const running=work&&!(heating&&needsBath(work.stage))
 const beam=work?.stage==='print'
 const rated=running?Math.min(work.kw,heater-jacket,rejectionLimit(work),beam?beamPower(m.bed):heater):0
 const power=running?Math.min(rated,tickKW(work.J*(1-j.p)),
  beam?2*(cooling+tickKW((limit-m.bed)*bed)):heater):0
 // The base hands off the instruction once. The skid's own electronics
 // then run on the metal circuit, including during base load shedding.
 const enabled=base.enabled||j?.started
 const l=load('metal','metal',enabled?jacket+power:0)
 const peak=heating?heater:jacket+rated
 if(l.kw>0&&l.kw<peak)l.pulse={target:l.kw,peak}
 return {l,loss,cooling,jacket,power}
}
export function metalRates(w,circuit){
 if(!circuit)return null
 const {l,loss,cooling,jacket,power}=circuit,m=w.metal
 const kw=l.kw*l.fraction,body=Math.min(jacket,kw),use=Math.min(power,Math.max(0,kw-body))
 const j=m.job,work=j?.steps[j.index]
 const platen=work?.stage==='print'?use*work.heat:0
 const seconds=use?work.J*(1-j.p)/(1000*use):null
 const dT=(body-loss)*1000/bathCapacity(m),dBed=(platen-cooling)*1000/bed
 const chemical=use*(work?.chemical||0),heat=use*(work?.heat||0)
 return {kw,use,body,loss,platen,cooling,dT,dBed,chemical,heat,seconds,
  rejection:panelKW,panel:use-chemical-platen-use*(work?.retained||0)}
}
export function metalInterval(w,s,until){
 const r=s.rates.metal,m=w.metal
 if(!r||!m.job&&!m.hold&&m.T===room&&m.bed===room)return
 s.metal=m
 if(r.dT>0)until((hot-m.T)/r.dT-1/30)
 if(r.dBed>0)until((limit-m.bed)/r.dBed-1/30)
 if(r.seconds!=null){
  until(r.seconds-1/30)
  const j=m.job
  if(j.ironFe&&m.ironMade<1)until((1-m.ironMade)*r.seconds/((1-j.p)*j.ironFe))
 }
 // Linearised radiation must also be stable in the long-range outlook.
 if((m.job||m.hold)&&(r.dT||r.dBed))until(60)
}
const temperature=(T,max)=>T>=max-1e-9?max:T<=room+1e-9?room:T
function finish(m,j){
 if(j.id==='dump'){m.dumped+=m.slag;m.slag=0}
 else if(j.id==='anode'){m.anode=1;m.spentAnodes++}
 else if(!recipes[j.id].wear&&j.id!=='remelt')for(const [k,v] of Object.entries(j.output)){
  if(k==='spent')m.spent+=v
  else m.stock[k]+=v
 }
 if(j.id==='tie')m.tiesMade++
 m.last=j.id;m.job=null;m.kw=0
}
// Evaluate every partial frame at the saved origin. Copy only the branches
// being written, so the forecast, the live world and JSON resumes agree.
export function metalStep(w,s,dt,end){
 const a=s.metal
 if(!a)return 0
 const r=s.rates.metal,toJ=dt*1000
 const T=temperature(a.T+r.dT*dt,hot),base=temperature(a.bed+r.dBed*dt,limit)
 const energy={...a.energy}
 const m=w.metal={...a,T,bed:base,kw:r.kw,energy,cycles:a.cycles+Math.abs(T-a.T)/(2*(hot-room))}
 energy.electric+=toJ*r.kw
 energy.heat+=toJ*(r.heat+r.body)
 energy.electrolysis+=toJ*r.chemical
 energy.loss+=toJ*(r.use-r.heat-r.chemical)
 energy.panel+=toJ*r.panel
 energy.liner+=toJ*r.body-(T-a.T)*bathCapacity(a)
 energy.bed+=toJ*r.platen-(base-a.bed)*bed
 energy.radiated=energy.panel+energy.liner+energy.bed
 if(!a.job)return 0
 const j=m.job={...a.job}
 if(!m.paused&&r.kw)j.started=true
 if(T<hot&&needsBath(j.stage)){
  j.startT=T;j.resume=j.p;j.stage='heat'
 }
 if(j.stage==='heat'){
  j.p=clamp((T-j.startT)/(hot-j.startT))
  if(end&&T===hot){j.p=j.resume||0;delete j.resume;j.stage=j.steps[j.index].stage}
  return 0
 }
 if(!r.use)return 0
 const step=j.steps[j.index]
 j.p=clamp(j.p+toJ*r.use/step.J)
 if(end&&j.p>=1-1e-12)j.p=1
 const delta=j.p-a.job.p
 let oxygen=0
 if(recipes[j.id].wear){
  const q=j.output
  m.stock={...a.stock}
  for(const key of ['iron','aluminium','titanium'])m.stock[key]+=q[key]*delta
  m.processed+=batch*delta;m.ironMade+=j.ironFe*delta
  m.slag+=q.slag*delta;m.anode=Math.max(0,a.anode-recipes[j.id].wear*delta)
  oxygen=q.oxygen*delta;m.oxygenMade+=oxygen
 }else if(j.id==='remelt')m.stock={...a.stock,iron:a.stock.iron+j.output.iron*delta}
 if(end&&j.p===1){
  if(++j.index<j.steps.length){j.stage=j.steps[j.index].stage;j.p=0}
  else{m.stock={...m.stock};finish(m,j)}
 }
 return oxygen
}
