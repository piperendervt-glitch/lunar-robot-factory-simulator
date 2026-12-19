// Post-process a real campaign checkpoint. Freeze the array layout and
// compare usable module output to a reference 1 kW load with no storage.
import {readFileSync} from 'node:fs'
import {MOON,sky} from '../src/physics.mjs'
import {lunarPanel,PLANT} from '../src/power.mjs'
import {caseTemperature,cycles,chargedTau,pvAmbient} from '../src/reliability.mjs'
import {reactorOutput,spaceDoseRate} from '../src/reactor.mjs'
import {solarStorm} from '../src/radio.mjs'

export function solarYear(world){
 const w=structuredClone(world)
 const panels=w.cells.filter(c=>c.k==='pv'),start=w.t
 if(!panels.length)throw new Error('The checkpoint has no installed lunar panels')
 const f=w.realism
 const hourly=[]
 for(let h=0;h<MOON.year/3600;h++){
  const t=start+(h+.5)*3600,sun=sky(t,undefined,w)
  w.t=t;w.sun=sun
  const dose=(reactorOutput(w.fission,sun,w.temp,w)?.rate||0)+(f.radiation?spaceDoseRate(solarStorm(w.seed,t)):0)
  const dust=f.charged?chargedTau(sun.el-sun.horizon,3600):0
  let energy=0
  for(const c of panels){
   const panel=lunarPanel(w,c)
   energy+=panel.net
   if(f.wear||f.life){
    const ambient=pvAmbient(panel.heat)
    const initial=c.kelvin??w.health?.['cell'+c.id]?.kelvin??ambient
    c.kelvin=caseTemperature(initial,ambient,3600)
    c.pvCycles=(c.pvCycles||0)+cycles(c.kelvin-initial)
   }
   c.pvDose=(c.pvDose||0)+dose
   if(dust)c.plantDust=(c.plantDust||Array(8).fill(0)).map(tau=>tau+dust)
  }
  hourly.push(energy)
 }
 return cost=>payback(hourly,cost,start,panels.length)
}

export function payback(hourly,cost,start=0,panels=1){
 if(!(cost>0&&Number.isFinite(cost)))throw new Error('node tests/solar22-yield.mjs <world.json> <embodied kWh>')
 let output=0,used=0,payback=null,limited=null
 for(const [h,energy] of hourly.entries()){
  const demand=Math.min(PLANT.base,energy)
  if(payback===null&&output+energy>=cost)payback=(h+(cost-output)/energy)/24
  if(limited===null&&used+demand>=cost)limited=(h+(cost-used)/demand)/24
  output+=energy;used+=demand
 }
 return {start,panels,embodiedKwh:cost,annualKwh:output,
  paybackDays:payback,baseOnlyKwh:used,baseOnlyDays:limited}
}
if(process.argv[1]?.endsWith('solar22-yield.mjs')){
 const world=JSON.parse(readFileSync(process.argv[2],'utf8'))
 console.log(JSON.stringify(solarYear(world)(Number(process.argv[3])),null,2))
}
