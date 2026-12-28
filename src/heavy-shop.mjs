// The outdoor shop taps solid stock continuously. Unlike the small skid
// there is no indefinitely growing pool of molten iron in the crucible.
import {METAL,splitCharge,radiate,linerLoss,recipes} from './metallurgy.mjs'
import {dock} from './realism.mjs'
import {mixOre} from './geology.mjs'

const scale=200/METAL.heater,charge=recipes.melt.steps[0]
export const SHOP={
 room:METAL.room,hot:METAL.hot,kw:200,press:60,unit:20,crane:2000,
 panel:2*.9*30,capacity:scale*METAL.liner,life:scale*METAL.batch/recipes.melt.wear,
 meltJ:charge.J/METAL.batch,rollJ:(.35+1+.45)*1e6
}
const {hot,room,capacity}=SHOP
export const shopLoss=T=>linerLoss(T)*scale**(2/3)
export const shopRejection=radiate(450,SHOP.panel)
// The Fe-Si is cast into equal-mass members small enough for a collector.
const kits={excavator:{beam:140,plate:60,wheel:80,drum:100,box:40},
 fusionLab:{beam:20,plate:24,box:6},heliumMill:{beam:80,plate:120,box:25},fusionPlant:{beam:260,plate:300,box:65},
 nuclear:{beam:20,plate:24,box:6},depot:{beam:60,plate:140,box:40},tower:{beam:320,plate:800,box:180},passage:{beam:4,plate:18,box:2},lights:{beam:6,plate:3,box:3},
 crane:{beam:240,plate:70,wheel:120,box:90},carrier:{beam:60,plate:20,wheel:30,box:20},paver:{beam:150,plate:140,wheel:120,box:120},
 home:{beam:215,plate:600,box:100},shelter:{beam:30,plate:20,box:10},cruiser:{beam:60,plate:150,wheel:60,box:30}}
export const shopKit=kind=>kind==='shop'?{beam:180,plate:210,box:60}:
 kits[kind]??null
export const kitKg=parts=>Object.values(parts).reduce((s,n)=>s+SHOP.unit*n,0)
export const shopOutlet=t=>({x:t.x,y:t.y+6})
export const shopInlet=t=>({x:t.x+9,y:t.y})
export function initializeShop(t){
 const q=shopOutlet(t)
 Object.assign(t,{T:room,kw:0,anode:1,spent:0,paused:false,job:null,
  soil:0,soilFe:14,slag:0,oxygen:0,processed:0,feedOrder:0,
  stock:{iron:0,beam:0,plate:0,wheel:0,drum:0,box:0},
  energy:{electric:0,liner:0,panel:0,electrolysis:0,cable:0},
  metres:Math.hypot(q.x-dock.x,q.y-dock.y)})
}
export function shopReceive(t,kg,fe){
 t.soilFe=mixOre(t.soil,t.soilFe,kg,fe)
 t.soil+=kg
}
export function shopCommand(t,p){
 if(p.work==='pause'){
  if(!t.job)return 'missing'
  t.paused=!t.paused
  return ''
 }
 if(t.job||t.refit)return 'busy'
 if(p.work==='smelt'){
  const {kg}=p
  if(!Number.isFinite(kg)||kg<=0)return 'range'
  if(kg>t.soil)return 'feed'
  if(kg>t.anode*SHOP.life+1e-7)return 'anode'
  const output=splitCharge(kg,t.soilFe,0)
  t.job={work:p.work,kg,p:0,output,J:SHOP.meltJ*kg,start:t.anode}
  t.soil-=kg
 }else if(p.work==='roll'){
  const output=shopKit(p.kind)
  if(!output)return 'invalid'
  const kg=kitKg(output)
  if(kg>t.stock.iron+1e-7)return 'metal'
  t.stock.iron=Math.max(0,t.stock.iron-kg)
  t.job={work:p.work,kg,p:0,output,J:SHOP.rollJ*kg}
 }else return 'invalid'
 t.paused=false
 return ''
}

// Four parallel 2 kV pairs in the shop supply harness. Losses are on
// the bus side. With partial power, solve bus = P + k P² for the shop.
const cable=t=>2*2.82e-8*t.metres/(4*5e-6)*1000/2000**2
const tick=J=>Math.max(0,J)*.03
function demand(t){
 const j=t.job
 if(!j||t.paused||t.broken)return {kw:0,peak:0}
 const bath=j.work==='smelt',loss=bath?shopLoss(t.T):0
 const peak=bath?SHOP.kw:SHOP.press
 const running=Math.min(tick(j.J*(1-j.p)),shopRejection/(bath?1-charge.chemical:1))
 const kw=Math.min(peak,loss+(bath&&t.T<hot?tick((hot-t.T)*capacity):running))
 return {kw,peak}
}
export function shopLoads(w,load){
 for(const t of w.heavy)if(t.ready&&t.kind==='shop'){
  const {kw,peak}=demand(t),k=cable(t)
  const l=load('shop'+t.id,'shop',kw+k*kw*kw)
  if(l.kw&&kw<peak)l.pulse={target:l.kw,peak:peak+k*peak*peak}
 }
}
export function shopInterval(w,s,until){
 for(const t of w.heavy||[]){
  if(t.kind!=='shop'||!t.ready||!t.job&&t.T===room&&!t.kw)continue
  const j=t.job,l=s.rates.loads.find(a=>a.id==='shop'+t.id)
  const input=l.kw*l.fraction,kw=2*input/(1+Math.sqrt(1+4*cable(t)*input))
  const loss=shopLoss(t.T),bath=j?.work==='smelt'
  const body=bath?Math.min(kw,loss+tick(capacity*(hot-t.T))):0
  const dT=(body-loss)*1000/capacity
  const use=j&&(!bath||t.T===hot)?Math.min(Math.max(0,kw-body),tick(j.J*(1-j.p))):0
  if(dT>0)until((hot-t.T)/dT-1/30)
  if(dT)until(60)
  if(use)until((1-j.p)*j.J/(1000*use)-1/30)
  if(bath&&!s.metal&&!s.dock)s.dock=w.metal
  ;(s.shops??=[]).push({id:t.id,T:t.T,energy:t.energy,stock:t.stock,job:j,
   slag:t.slag,oxygen:t.oxygen,processed:t.processed,input,kw,dT,body,use})
 }
}
export function shopStep(w,s,dt,end){
 if(!s.shops)return 0
 if(s.dock&&!s.factories)w.metal={...s.dock}
 let gas=0
 for(const a of s.shops){
  const t=w.heavy.find(v=>v.id===a.id),e=t.energy={...a.energy},j=a.job
  const T=a.T+a.dT*dt
  t.T=T>=hot-1e-8?hot:T<=room+1e-8?room:T
  t.kw=a.kw
  const toJ=dt*1000,chemical=j?.work==='smelt'?charge.chemical*a.use:0
  e.electric+=toJ*a.input
  e.cable+=toJ*(a.input-a.kw)
  e.liner+=toJ*a.body-capacity*(t.T-a.T)
  e.electrolysis+=toJ*chemical
  e.panel+=toJ*(a.kw-a.body-chemical)
  if(!j||!a.use)continue
  const progress=j.p+toJ*a.use/j.J,p=end&&progress>=1-1e-12?1:progress
  t.job={...j,p}
  if(j.work==='smelt'){
   const delta=p-j.p,q=j.output
   t.stock={...a.stock,iron:a.stock.iron+q.iron*delta}
   t.slag=a.slag+q.slag*delta
   t.processed=a.processed+j.kg*delta
   t.anode=Math.max(0,j.start-p*j.kg/SHOP.life)
   t.oxygen=a.oxygen+q.oxygen*delta
   gas+=q.oxygen*delta
  }
  if(end&&p===1){
   if(j.work==='roll'){
    t.stock={...a.stock}
    for(const [k,n] of Object.entries(j.output))t.stock[k]+=n
   }
   t.job=null;t.kw=0
  }
 }
 return gas
}
