// An optional monthly projection. It never debits the playable base.
import {estimate,standardSupply} from './future-estimate.mjs'
import {plan} from './future-plan.mjs'
import {kits} from './power.mjs'
import {role} from './machines.mjs'

export const projectGate=[
 'Install the parts line, coil winder and fabricator, and have at least two rovers.',
 '部品の組み立て台・巻線機・加工機を設置し、ローバーを2台以上そろえます。'
]
export const projectPlans={
 standard:['Standard','標準'],
 limited:['Reduced supply','補給を抑える'],
 priority:['Early power','発電塔を先に増設']
}
// Alternative planning assumptions. Extra freight alone does not remove
// the power constraint, so the priority plan prepositions one more tower.
const deliveries={
 standard:{annual:standardSupply,towers:4},
 limited:{annual:[34,72,108],towers:4},
 priority:{annual:[48,100,150],towers:5}
}
const choice=id=>typeof id==='string'&&Object.hasOwn(deliveries,id)?id:'standard'
export function projectSupplyFor(w){
 const {annual:[a,b,c],towers}=deliveries[choice(w?.project?.plan)]
 return [
  `Separate projection. Start with ${towers} solar towers and one each of a heavy workshop, print head, excavator and carrier. Earth ships ${a} t/year, ${b} from year 4 and ${c} from year 7.`,
  `本編とは別の試算です。発電塔${towers}基、重工場・焼結ヘッド・掘削機・運搬車各1台を配備済みとし、地球から年${a} t、4年目から${b} t、7年目から${c} tを補給します。`
 ]
}
export const projectSupply=projectSupplyFor()
export function projectReady(w){
 if(!w||w.challenge)return false
 if(w.project)return true
 return !w.tip&&w.rovers?.length>=2&&kits.every(k=>w.cells?.some(c=>!c.factory&&role(c.k)===k))
}
export function startProject(w,id='standard'){
 if(!projectReady(w))return projectGate
 w.project??={months:0,plan:choice(id)}
 return null
}

// tests/future-earth.mjs earthSurvey(), 1 m² cells. Regenerate if the
// finished terrain or roads change. A full survey is too slow in the UI.
export const projectEarth={tonnes:2072366.5204310818,distance:290.57795924648974}
const schedules={}
function calculate({annual,towers},transferKg){
 const {months,costs,initial,complete}=estimate(plan,projectEarth,annual,towers,transferKg)
 const empty=Object.fromEntries(costs.items.map(a=>[a.id,0]))
 const {power,use}=months[0]
 const opening={t:0,...initial,power,use,generated:0,supply:0,imports:0,free:0,
  metal:0,smelted:0,moved:0,dug:0,delivered:0,active:[]}
 const total=months.length
 return [opening,...months].map(m=>({...empty,...m,months:m.t,total,complete:complete&&m.t===total}))
}

// Older projects may contain a receipt for stock already consumed.
// Rebuild that ledger exactly, without repeating or undoing the transfer.
export function projectFrame(w){
 if(!w?.project)return null
 const id=choice(w.project.plan)
 const kg=w.project.transferKg
 const transferKg=Number.isFinite(kg)&&kg>0?kg:0
 if(schedules[id]?.transferKg!==transferKg)
  schedules[id]={transferKg,months:calculate(deliveries[id],transferKg)}
 const schedule=schedules[id].months
 const t=w.project.months
 return schedule[Number.isInteger(t)?Math.max(0,Math.min(schedule.length-1,t)):0]
}
export function advanceProject(w){
 const frame=projectFrame(w)
 if(!frame||frame.months>=frame.total)return frame
 w.project.months=frame.months+1
 return projectFrame(w)
}
