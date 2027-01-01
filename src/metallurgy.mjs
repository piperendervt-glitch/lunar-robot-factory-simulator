// The imported skid has one enclosed transfer arm. A charge, its assays and
// the tools to be used travel together until the last machining pass.
import {SIGMA,E_SINTER,clamp} from './physics.mjs'
import {defaultDesign,componentMass,sharedIds} from './machines.mjs'
import {vitaminNames,vitaminMass} from './vitamins.mjs'
import {driveRecipes,driveQuote,acceptDrive,testStand} from './drive-shop.mjs'
import {reserveSteel,acceptSteel} from './steel.mjs'
import {cutOrder,proofProfile,storeRod} from './stock-cuts.mjs'
import {reserveElements} from './elements.mjs'
import {GLASS,glassPlan,glassDemand,glassLoss,glassSetpoint,clarify,transmission,annealing} from './glassworks.mjs'

export const METAL={
 room:300,hot:1873,limit:900,liner:24000,bed:6000,cp:900,heater:8,slag:100,batch:60,
 envelope:[.6,.6,.4],kgPerHour:2,anode:8
}
const {room,hot,limit,liner,bed,heater,batch,cp}=METAL
// Net radiation to the surrounding baffles. Area already includes emissivity.
export const radiate=(T,area)=>Math.max(0,SIGMA*area*(T**4-room**4)/1000)
export const linerLoss=T=>radiate(T,.0012)
// The normal Fe-Si reference is a hot 60 kg charge at 5.4 MJ/kg.
export const batchRate=seconds=>3600*batch/seconds
export const singleRate=batchRate(batch*5400/(heater-linerLoss(hot)))
export const bedLoss=T=>radiate(T,.024)
export const panelKW=radiate(450,1.8)
// Half the beam power reaches the part and platen. At the interpass
// limit only the power balanced by radiation can be sustained.
export const beamPower=T=>T<limit?3:Math.min(3,2*bedLoss(T))

// Assays are elemental wt%, including the actual depth-weighted Fe grade.
// Use integer atomic weights for FeO, SiO2, Al2O3 and TiO2. Leave all
// unreduced oxides, including their oxygen, on the slag side.
export function splitCharge(kg,fe,ti,deep=false,selective=false){
 const ironFe=kg*fe/100*(selective?.70:.85),si=kg*(selective?.0015:.01)
 const aluminium=deep?kg*(.08-.005*(ti-5))*.8:0
 const titanium=deep?kg*ti/100*.45:0
 const oxygen=ironFe*16/56+si*32/28+aluminium*48/54+titanium*32/48
 const iron=ironFe+si,slag=kg-iron-aluminium-titanium-oxygen
 return {ironFe,iron,aluminium,titanium,oxygen,slag}
}

export const metalMass={
 ...componentMass,
 lowSi:1,coreStrip:1,
 iron:1,aluminium:1,titanium:1,ingot:1,rod:1,wire:1,plate:1,chips:1,mold:2,
 cable:3.7,wheel:8,link:4,frame:12,gear:4,rail:6,beam:10,column:10,tie:3,
 bolt:.5,wedge:.5,radiator:4,shell:8,tool:1,blade:2,
 glass:15,darkGlass:15,glassBlock:15,lens:10,blank:10,residue:1,
 fiber:1,cloth:.1,brace:3,insulation:1,shellWrap:2,silicon:1,dose:1,pv:28,sailPV:16.3,reflector:19
}
export const imported={...vitaminMass,anode:METAL.anode,nozzle:1,crucible:2,controller:2,harness:1,dopant:1}
const names={
 ...vitaminNames,
 lowSi:['Low-Si billet','低 Si 鋳塊'],laminations:['Core blank','鉄心素材'],coreStrip:['Tested Fe–Si','試験済み鉄心材'],
 residue:['Glass / refining returns','ガラス加工・精製で残った材料'],dopant:['Dopant kit','ドーパント一式'],
 controller:['Tracking control','追尾制御器'],harness:['Wiring loom','輸入配線'],
 iron:['Fe–Si','鉄・ケイ素合金'],aluminium:['Aluminium','アルミ'],titanium:['Titanium','チタン'],
 chips:['Returns','切りくず・湯口'],anode:['Earth anode','地球製電極'],tailings:['Coarse grains','ふるいに残った粗い粒'],
 feed:['Lunar feed','月で作った焼結材'],slag:['Slag','スラグ'],oxygen:['O₂','酸素'],spent:['Spent mold','使用済み鋳型']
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
const glazing=(en,ja,input,kg,mm,output)=>process(en,ja,['glassworks'],input,glassPlan(kg,mm),{output,mm})
const weave=kg=>step('weave',.5,kg*.45e6)
const mount=step('mount',.5,.9e6)
function part(id,en,ja,stock,size){
 const print=stock==='wire',kg=metalMass[id]*(print?1.25:1.1)
 if(stock==='rod'){
  const profile=id!=='tie'
  const steps=[]
  if(profile)steps.push(draw(kg/2),draw(kg/2))
  for(let i=0;i<2;i++)steps.push(step('cut',1.5,kg/2*.45e6))
  if(profile)steps.push(step('mount',.5,90000),step('proof',.5,60000))
  return process(en,ja,profile?['extruder','lathe']:['lathe'],{rod:kg},steps,
   {size,paired:true,profile,output:{[id]:1,chips:kg-metalMass[id]}})
 }
 const steps=print?[step('print',3,kg*5.4e6,.5)]:[]
 steps.push(step('cut',1.5,kg*.45e6))
 return process(en,ja,print?['ebm','lathe']:['lathe'],{[stock]:kg},steps,
  {size,output:{[id]:1,chips:kg-metalMass[id]}})
}
export const recipes={
 ...driveRecipes,
 lowSi:process('Selective Fe electrolysis','低 Si 電解・別取り',[],{tailings:batch},
  [step('melt',heater,batch*6e6,.3,.45)],{wear:1/120}),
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
 blade:part('blade','Blade','刃','wire',[.58,.12,.024]),
 glass:glazing('Clear glass · 6 m²','透明板ガラス 6 m²',{slag:20},20,1,{glass:1,residue:5}),
 darkGlass:glazing('Basalt glass · 6 m²','玄武岩質板ガラス 6 m²',{tailings:16},16,1,{darkGlass:1,residue:1}),
 glassBlock:glazing('Glass block','ガラスブロック',{tailings:16},16,30,{glassBlock:1,residue:1}),
 lens:glazing('Lens blanks','レンズ基板',{glass:1},15,5,{lens:1,residue:5}),
 blank:glazing('Mirror blanks · 4 m²','鏡基板 4 m²',{darkGlass:1},15,1,{blank:1,residue:5}),
 fiber:glazing('Basalt tow','玄武岩繊維束',{tailings:9},9,0,{fiber:8,residue:1}),
 glassFiber:glazing('Glass tow','ガラス繊維束',{darkGlass:1},15,0,{fiber:14,residue:1}),
 nozzle:process('Replace Pt alloy nozzle','白金合金ノズル交換',['glassworks'],{nozzle:1},[service(600)],{output:{}}),
 cloth:process('Woven cloth','織物',['glassworks'],{fiber:1},[weave(1)],{output:{cloth:10}}),
 brace:process('Composite tie pair','繊維補強タイ 2 本組',['glassworks','lathe'],{fiber:1,rod:1,feed:1},
  [sinter(1),step('cut',1.5,.45e6),weave(1)]),
 insulation:process('Insulation blanket','断熱材',['glassworks'],{cloth:10},[weave(1)]),
 jacket:process('Jacketed Al pair + insulators · 100 m','繊維被覆・碍子付きアルミ線 100 m 往復',
  ['glassworks','extruder'],{aluminium:2.7,fiber:1},[draw(2.7),weave(1)],{output:{cable:1}}),
 shellWrap:process('Pressure shell reinforcement','与圧殻補強材',['glassworks'],{cloth:10,plate:1},[weave(1),mount]),
 silicon:process('Separate and refine Si','合金中の Si を分離・精製',['coater'],{iron:.45},
  [step('refine',3,36e6,.65)],{output:{silicon:.4,residue:.05}}),
 dose:process('Load dopant kit','ドーパント装填',['coater'],{dopant:1},[service(120)]),
 crucible:process('Replace evaporation crucible','蒸着るつぼ交換',['coater'],{crucible:1},[service(600)],{output:{}}),
 pv:process('Thin-film PV · 6 m²','薄膜セル・追尾架台 6 m²',['coater','lathe'],
  {glass:1,silicon:.1,aluminium:.1,dose:.05,cloth:1,rod:6,cable:1,controller:1,harness:1},
  [step('coat',3,18e6,.7),step('cut',1.5,2.7e6),mount],{output:{pv:1,residue:.05}}),
 sailPV:process('Hanging solar panel · 6 m²','つり下げパネル 6 m²',['coater','lathe'],
  {glass:1,silicon:.1,aluminium:.1,dose:.05,cloth:1,rod:1},
  [step('coat',3,18e6,.7),step('cut',1.5,.45e6),mount],{output:{sailPV:1,residue:.05}}),
 reflector:process('Al mirror · 4 m²','アルミ鏡・追尾架台 4 m²',['coater','lathe'],
  {blank:1,aluminium:.02,rod:5.99,controller:1,harness:1},
  [step('coat',3,3.6e6,.7),step('cut',1.5,5.99*.45e6),mount],{output:{reflector:1,residue:.01}})
}

export function metalState(){
 return {
  steelSi:{},steelLots:{},steelTest:null,
  design:{...defaultDesign},builders:{},proven:{},parked:[],ready:null,
  T:room,bed:room,kw:0,cycles:0,hold:false,paused:false,job:null,last:null,
  // New plant bins are sparse. An unopened bin occupies no saved state.
  stock:Object.fromEntries(Object.keys(metalMass).filter(k=>!sharedIds.includes(k)).map(k=>[k,0])),installed:{},builderParts:{},
  slag:0,dumped:0,spent:0,anode:1,spentAnodes:0,vented:0,
  slagFe:0,slagTi:0,alloySi:0,glassT:room,glassMade:0,fiberMade:0,
  glassStock:{glass:[],darkGlass:[]},nozzle:1,crucible:1,spentNozzles:0,spentCrucibles:0,
  processed:0,ironMade:0,oxygenMade:0,tiesMade:0,
  energy:{electric:0,charged:0,heat:0,electrolysis:0,loss:0,panel:0,liner:0,bed:0,glass:0,radiated:0}
 }
}
const needsBath=s=>s==='melt'||s==='cast'||s==='refine'
const workFraction=j=>j.stage==='heat'?j.resume||0:j.p
// Dock stores sit on the ground. The crucible and slag bin, a reserved
// charge and the current workpiece are carried by the hull. Do not count
// a partly converted charge a second time in the crucible.
export function metalPayload(m){
 if(!m)return 0
 const j=m.job,kg=m.stock.iron+m.slag
 if(!j||j.id==='dump')return kg
 if(recipes[j.id].wear||j.id==='remelt')return kg+(j.input.tailings||j.input.chips)*(1-workFraction(j))
 return kg+Object.entries(j.input).reduce((sum,[k,n])=>sum+n*(metalMass[k]||imported[k]||1),0)
}
// Heat carried into the bath by new metal is retained. The same enthalpy
// leaves through the cooling loop as the pour enters the sand mold.
const rejectionLimit=step=>(panelKW+(step.stand||0))/(1-step.chemical-(step.stage==='print'?step.heat:step.retained||0))
const rated=s=>Math.min(s.kw,needsBath(s.stage)?heater-linerLoss(hot):heater,rejectionLimit(s))
export function bathCapacity(m){
 const j=m.job
 const pour=j?.input.iron&&!j.index?j.input.iron*(1-workFraction(j)):0
 return liner+cp*(m.stock.iron+pour)
}
const warmup=m=>bathCapacity(m)*(hot-m.T)/(1000*(heater-linerLoss(hot)))
export function metalQuote(w,id){
 if(!Object.hasOwn(recipes,id))return {err:'invalid'}
 const r=recipes[id],m=w.metal,e=w.equipment
 const {err:driveErr,...drive}=Object.hasOwn(driveRecipes,id)?driveQuote(w,id,r):{}
 const {input:material,steps:plan,output:product,...assay}=drive
 let machines=r.machines
 let input=material||r.input,steps=plan||r.steps,output=product||r.output||{[id]:1},ironFe=0
 if(r.wear){
  const split=splitCharge(batch,w.tailingsFe??14,w.tailingsOre/2,id==='deep',id==='lowSi')
  ironFe=split.ironFe
  const {iron,aluminium,titanium,oxygen,slag}=split
  output={[id==='lowSi'?'lowSi':'iron']:iron,aluminium,titanium,oxygen,slag}
  assay.slagFe=batch*(w.tailingsFe??14)/100-ironFe
  assay.slagTi=batch*w.tailingsOre/200-titanium
 }else if(id==='remelt'){
  const kg=Math.min(6,m.stock.chips)
  input={chips:kg};output={iron:kg};steps=[step('melt',2,kg*1.8e6,.8)]
 }else if(id==='dump'){
  input={slag:m.slag};output={};steps=[service(10*m.slag)]
 }else if(id==='anode')output={}
 else if(r.input?.ingot)output={[id]:r.input.ingot}
 if(input.rod&&r.paired){
  const {blank,direct,recast}=cutOrder(m,input.rod,true)
  assay.cut={blank,direct,recast}
  if(recast){
   // The small skid remelts the unusable stubs and refills a reusable
   // chill die. Keep the mass captive. No pour into the free iron bin.
   const prep=[]
   for(let i=direct;i<2;i++)prep.push(step('melt',2,blank*1.8e6,.8),step('cast',2,blank*.35e6,.5))
   if(!r.profile){
    prep.push(draw(recast))
    machines=[...machines,'extruder']
   }
   steps=[...prep,...steps]
  }
  if(r.profile)assay.proof={load:id==='rail'?400:1000}
 }
 const sheet=input.glass?'glass':input.darkGlass?'darkGlass':null
 if(sheet){
  // The label of the next physical sheet travels with it, in FIFO order.
  const light=m.glassStock[sheet][0]
  if(light!=null)assay.transmission=.92*(light/.92)**(r.mm||1)
 }else if(id==='glass'){
  const {light,clear}=clarify(m.slag,m.slagFe,m.slagTi)
  assay.transmission=light
  assay.clear=clear
 }else if(r.mm||id==='fiber')assay.transmission=transmission(w.tailingsFe,w.tailingsOre/2,r.mm||1)
 if(r.mm)assay.anneal=annealing(r.mm)
 if(output.fiber)assay.toolStart=m.nozzle
 if(steps[0].stage==='coat')assay.toolStart=m.crucible
 if(steps[0].J&&needsBath(steps[0].stage)){
  const retained=((output.iron||0)-(input.iron||0))*cp*(hot-room)/steps[0].J
  steps=[{...steps[0],retained},...steps.slice(1)]
 }
 const heat=needsBath(steps[0].stage)&&m.T<hot
 const seconds=steps.reduce((s,a)=>s+a.J/(1000*rated(a)),heat?warmup(m):0)
 const kw=Math.max(heat?heater:0,...steps.map(s=>rated(s)+(needsBath(s.stage)?linerLoss(hot):
  s.capacity?glassLoss(Math.max(s.from,s.to)):0)))
 const err=w.tip?'down':m.job||w.lineWork?.gun&&machines.includes('ebm')?'busy':machines.some(k=>!e[k])?'missing':driveErr?driveErr:
  output.slag&&output.slag+m.slag>METAL.slag?'slag':r.wear&&m.anode+1e-12<r.wear?'anode':
  r.size&&input.wire&&r.size.some((v,i)=>v>METAL.envelope[i])?'invalid':
  input.tailings>w.tailings+1e-12||input.feed>w.feed-w.packedFeed+1e-12?'feed':
  input.slag>m.slag+1e-12||id==='silicon'&&m.alloySi+1e-12<input.iron?'metal':
  assay.clear===false?'impure':
  output.fiber&&m.nozzle+1e-12<1/GLASS.nozzle?'nozzle':
  steps[0].stage==='coat'&&m.crucible+1e-12<1/GLASS.crucible?'crucible':
  Object.keys(input).some(k=>Object.hasOwn(imported,k)&&!(e[k]>=input[k]))?'spares':
  Object.entries(input).some(([k,v])=>v<=0||Object.hasOwn(m.stock,k)&&v>m.stock[k]+1e-12)?'metal':''
 return {err,kw,seconds,input,output,machines,steps,heat,ironFe,...assay}
}
import {consumeChip} from './offload.mjs'
export function metalCommand(w,id){
 const m=w.metal
 if(w.tip)return 'down'
 if(id==='hold'||id==='pause'){
  if(id==='pause'&&!m.job||id==='hold'&&!w.equipment.mre)return 'missing'
  if(id==='hold')m.hold=!m.hold
  else m.paused=!m.paused
 }else{
  const {err,input,output,steps,heat,ironFe,kw,seconds,machines,...assay}=metalQuote(w,id)
  if(err)return err
  if(recipes[id].wear)m.firstCharge??=w.t
  m.job={id,input,output,steps,ironFe,...assay,index:0,stage:heat?'heat':steps[0].stage,p:0,startT:m.T}
  reserveSteel(m,m.job)
  reserveElements(m,m.job)
  if(input.rod)m.rodCuts=cutOrder(m,input.rod,recipes[id].paired).remaining
   if(input.chip)consumeChip(w,'chip',input.chip)
  if(input.iron){
   // Only uncast metal of known assay can be refined. With an ingot the
   // corresponding dissolved Si goes to the mold and its returns instead.
   m.alloySi=Math.max(0,m.alloySi-(id==='silicon'?input.iron:input.iron*m.alloySi/m.stock.iron))
  }
  if(id==='glass'){
   const left=Math.max(0,m.slag-input.slag)
   m.slagFe*=left/m.slag;m.slagTi*=left/m.slag;m.slag=left
  }
  for(const [k,v] of Object.entries(input)){
   if(Object.hasOwn(imported,k))w.equipment[k]-=v
   else if(k==='feed'||k==='tailings')w[k]=Math.max(0,w[k]-v)
   else if(k!=='slag')m.stock[k]=Math.max(0,m.stock[k]-v)
   if(k==='glass'||k==='darkGlass')m.glassStock[k].shift()
  }
  w.fixedRev=-1
 }
 m.kw=0;w.span=null
 return ''
}

// Power-pulse limit on the very last tick of a stage. The interval solver
// stops *before* the fractional tick and recomputes this demand once more.
const tickKW=joules=>Math.max(0,joules)*30/1000
const platenLimit=(m,work,cooling)=>(cooling+tickKW((limit-m.bed)*bed))/work.heat
export function metalLoad(w,load,base){
 const m=w.metal
 if(!m||!w.equipment.mre&&!m.job)return null
 const j=m.paused?null:m.job,work=j?.steps[j.index]
 const loss=linerLoss(m.T),cooling=bedLoss(m.bed)
 const keep=m.hold||work&&needsBath(work.stage)
 const heating=keep&&m.T<hot
 const jacket=keep?Math.min(heater,loss+tickKW((hot-m.T)*bathCapacity(m))):0
 const glass=glassDemand(m,work),glassKW=Math.min(heater-jacket,glass?.kw||0)
 const running=work&&!glass?.reheat&&!(heating&&needsBath(work.stage))
 const beam=work?.stage==='print'
 const rated=running?Math.min(work.kw,heater-jacket-glassKW,rejectionLimit(work),beam?beamPower(m.bed):heater):0
 const power=running?Math.min(rated,tickKW(work.J*(1-j.p)),
  beam?platenLimit(m,work,cooling):heater):0
 // The base hands off the instruction once. The skid's own electronics
 // then run on the metal circuit, including during base load shedding.
 const enabled=base.enabled||j?.started
 const l=load('metal','metal',enabled?jacket+glassKW+power:0)
 const peak=heating?heater:glass?.reheat?jacket+glass.loss+GLASS.heater:jacket+glassKW+rated
 if(l.kw>0&&l.kw<peak)l.pulse={target:l.kw,peak}
 return {l,loss,cooling,jacket,power:l.kw?power:0,glass,glassKW}
}
export function metalRates(w,circuit){
 if(!circuit)return null
 const {l,loss,cooling,jacket,power,glass,glassKW}=circuit,m=w.metal
 const main=l.kw*l.fraction,body=Math.min(jacket,main)
 const reheat=Math.min(main-body,glassKW)
 const j=m.job,work=j?.steps[j.index]
 const helpers=circuit.helpers
 let extra=0,use=Math.min(power,Math.max(0,main-body-reheat)),rejection=panelKW+(work?.stand||0)
 if(helpers){
  let workKW=0
  for(const h of helpers){
   const delivered=h.kw*h.fraction
   const output=h.work*h.fraction*(h.speed??1)
   extra+=delivered
   // A casting station rejects the enthalpy of the pour as well as
   // its own electrical heat. Each has a separate copy of the panel.
   if(work.retained<0){
    rejection+=panelKW
    workKW+=Math.min(output,Math.max(0,panelKW-delivered)/-work.retained)
   }else{
    rejection+=delivered
    workKW+=output
   }
  }
  // A powered helper cannot advance a cooling bath. Multiple guns
  // share the very same platen, including its remaining heat capacity.
  if(l.enabled&&j&&!m.paused&&reheat>=glassKW&&(!needsBath(j.stage)||m.T===hot&&body>=jacket)){
   use=Math.min(use+workKW,tickKW(work.J*(1-j.p)))
   if(work.stage==='print')use=Math.min(use,platenLimit(m,work,cooling))
  }
 }
 const kw=main+extra,idle=Math.max(0,kw-body-reheat-use)
 const platen=work?.stage==='print'?use*work.heat:0
 const seconds=use?work.J*(1-j.p)/(1000*use):null
 const dT=(body-loss)*1000/bathCapacity(m),dBed=(platen-cooling)*1000/bed
 const charged=use*(work?.charge||0),chemical=use*(work?.chemical||0),heat=use*(work?.heat||0)
 const recovery=glass?.reheat&&reheat>glass.loss?glass.deficit/(1000*(reheat-glass.loss)):null
 return {kw,use,body,loss,platen,cooling,dT,dBed,chemical,heat,seconds,reheat,recovery,glassLoss:glass?.loss||0,
  charged,idle,rejection,panel:idle+use-chemical-charged-platen-use*(work?.retained||0)}
}
export function metalInterval(w,s,until){
 const r=s.rates.metal,m=w.metal
 if(!r||!m.job&&!m.hold&&m.T===room&&m.bed===room)return
 s.metal=m
 if(r.dT>0)until((hot-m.T)/r.dT-1/30)
 if(r.dBed>0)until((limit-m.bed)/r.dBed-1/30)
 if(r.recovery!=null)until(r.recovery-1/30)
 if(r.seconds!=null){
  until(r.seconds-1/30)
  const j=m.job
  if(j.ironFe&&m.ironMade<1)until((1-m.ironMade)*r.seconds/((1-j.p)*j.ironFe))
 }
 // Linearised radiation must also be stable in the long-range outlook.
 if((m.job||m.hold)&&(r.dT||r.dBed||r.glassLoss||r.reheat))until(60)
}
const temperature=(T,max)=>T>=max-1e-9?max:T<=room+1e-9?room:T
function finish(m,j){
 if(j.proof){
  const result=proofProfile(metalMass[j.id],recipes[j.id].size,j.proof.load)
  m.lastProof={id:j.id,...result}
  if(!result.pass)j.output={chips:j.input.rod}
 }
 acceptSteel(m,j)
 if(j.output.rod)storeRod(m,j.output.rod)
 if(j.id==='dump'){m.dumped+=m.slag;m.slag=m.slagFe=m.slagTi=0}
 else if(j.id==='anode'){m.anode=1;m.spentAnodes++}
 else if(j.id==='nozzle'){m.nozzle=1;m.spentNozzles++}
 else if(j.id==='crucible'){m.crucible=1;m.spentCrucibles++}
 else if(!recipes[j.id].wear&&j.id!=='remelt')for(const [k,v] of Object.entries(j.output)){
  if(k==='spent')m.spent+=v
  else m.stock[k]=(m.stock[k]||0)+v
 }
 if(j.id==='tie')m.tiesMade++
 if(j.output.glass||j.output.darkGlass){
  m.glassMade++
  m.glassStock={...m.glassStock,[j.id]:m.glassStock[j.id].concat(j.transmission)}
 }
 if(j.output.fiber)m.fiberMade+=j.output.fiber
 if(Object.hasOwn(driveRecipes,j.id))acceptDrive(m,j)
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
 energy.heat+=toJ*(r.heat+r.body+r.reheat)
 energy.electrolysis+=toJ*r.chemical
 energy.charged=(a.energy.charged||0)+toJ*r.charged
 energy.loss+=toJ*(r.use+r.idle-r.heat-r.chemical-r.charged)
 energy.panel+=toJ*r.panel
 energy.liner+=toJ*r.body-(T-a.T)*bathCapacity(a)
 energy.bed+=toJ*r.platen-(base-a.bed)*bed
 const glass=a.job?.steps[a.job.index]
 if(glass?.capacity){
  const target=glassSetpoint(glass,a.job.p)
  const temp=a.glassT+toJ*(r.reheat-r.glassLoss)/glass.capacity
  // Keep the enthalpy and programmed progress on the same line. This
  // avoids re-heating floating point roundoff after a long power outage.
  const start=Math.abs(temp-target)<1e-9?target:Math.max(room,temp)
  m.glassT=start+toJ*r.use*glass.retained/glass.capacity
  energy.glass+=toJ*r.glassLoss
 }
 energy.radiated=energy.panel+energy.liner+energy.bed+energy.glass
 if(!a.job)return 0
 const j=m.job={...a.job}
 if(j.id==='melt'){
  // Count any subsequent reheating, shedding or operator pauses against
  // the whole charge. A single finishing pulse cannot set the record.
  if(r.use>0&&j.stage==='melt')j.hotStart??=s.start/30
  if(j.stage==='melt'&&r.use>=2*(heater-linerLoss(hot))){
   j.fastStart??=s.start/30
   if(end&&w.t-j.fastStart>=60-1e-9)m.doubled??=j.fastStart+60
  }else delete j.fastStart
 }
 if(!m.paused&&r.kw)j.started=true
 if(T<hot&&needsBath(j.stage)){
  j.startT=T;j.resume=j.p;j.stage='heat'
 }
 if(j.stage==='heat'){
  j.p=clamp((T-j.startT)/(hot-j.startT))
  if(end&&T===hot){j.p=j.resume||0;delete j.resume;j.stage=j.steps[j.index].stage}
  return 0
 }
 if(!r.use){
  // An open heater breaker cools the cathodes. Do not bank a warm
  // restart on the test stand after loss of power.
  if(end&&j.motorId&&(j.stage==='warm'||j.stage==='control'&&j.steps[j.index-1]?.stage==='warm')){
   if(j.stage==='control'){j.index--;j.stage='warm';j.commands=0;j.turns=0}
   j.p=0
  }
  return 0
 }
 const step=j.steps[j.index]
 j.p=clamp(j.p+toJ*r.use/step.J)
 if(end&&j.p>=1-1e-12)j.p=1
 const delta=j.p-a.job.p
 if(j.stage==='control')testStand(j)
 if(step.capacity&&j.p===1)m.glassT=step.to
 // Measure wear from the tool reading at reservation. Subtracting each
 // 30 Hz increment can otherwise round a usable last batch out of stock.
 if(step.stage==='draw')m.nozzle=Math.max(0,j.toolStart-j.p/GLASS.nozzle)
 if(step.stage==='coat')m.crucible=Math.max(0,j.toolStart-j.p/GLASS.crucible)
 let oxygen=0
 if(recipes[j.id].wear){
  const q=j.output
  if(end&&j.id==='melt'&&j.p===1){
   m.lastRate=batchRate(w.t-j.hotStart)
   if(m.lastRate>=2*singleRate)m.sustained??=w.t
  }
  m.stock={...a.stock}
  if(q.lowSi){
   const added=q.lowSi*delta
   m.stock.lowSi+=added
   if(added)m.steelSi={...a.steelSi,lowSi:
    (a.stock.lowSi*(a.steelSi?.lowSi??0)+100*(q.lowSi-j.ironFe)*delta)/m.stock.lowSi}
  }else{
   for(const key of ['iron','aluminium','titanium'])m.stock[key]+=q[key]*delta
   m.alloySi+=(q.iron-j.ironFe)*delta
  }
  m.processed+=batch*delta;m.ironMade+=j.ironFe*delta
  m.slagFe+=j.slagFe*delta;m.slagTi+=j.slagTi*delta
  m.slag+=q.slag*delta;m.anode=Math.max(0,a.anode-recipes[j.id].wear*delta)
  oxygen=q.oxygen*delta;m.oxygenMade+=oxygen
 }else if(j.id==='remelt'){
  m.stock={...a.stock,iron:a.stock.iron+j.output.iron*delta}
  m.alloySi+=j.output.iron*(j.si||0)/100*delta
 }
 if(end&&j.p===1){
  if(++j.index<j.steps.length){j.stage=j.steps[j.index].stage;j.p=0}
  else{m.stock={...m.stock};finish(m,j)}
 }
 return oxygen
}
