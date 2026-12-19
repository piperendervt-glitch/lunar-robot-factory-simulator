// Stocks are at the dock. A sale only settles at the destination, so the
// two transport systems share both the same lots and the same demand.
const markets={
 orbit:{oxygen:[.012,20000],water:[.018,12000],metal:[.008,4000],propellant:[.027,30000]},
 leo:{oxygen:[.0008,100000],water:[.001,80000],metal:[.0006,50000],propellant:[.0014,150000]}
}
export const marketPeriod=30*86400
export function orbitalStock(w,key){
 const c=w.port?.cryo
 switch(key){
  case 'oxygen':case 'water':return w[key]
  case 'metal':return w.metal.stock.plate
  case 'propellant':return c?Math.min(c.hydrogen*9,c.oxygen*9/8):0
  default:return 0
 }
}
export function withdrawOrbital(w,key,kg){
 if(!Number.isFinite(kg)||kg<=0||orbitalStock(w,key)+1e-10<kg||!Object.hasOwn(markets.orbit,key))return false
 if(key==='propellant'){
  const c=w.port.cryo
  c.hydrogen=Math.max(0,c.hydrogen-kg/9);c.oxygen=Math.max(0,c.oxygen-kg*8/9)
 }else{
  const [hold,k]=key==='metal'?[w.metal.stock,'plate']:[w,key]
  hold[k]=Math.max(0,hold[k]-kg)
 }
 w.fixedRev=-1;w.span=null
 return true
}
export function marketQuote(w,dest,key,kg){
 if(!Number.isFinite(kg)||kg<=0||!Object.hasOwn(markets,dest)||!Object.hasOwn(markets[dest],key))return {err:'invalid'}
 const [tariff,demand]=markets[dest][key],m=w.economy.multipliers
 const period=Math.floor(w.t/marketPeriod),id=dest+'-'+key
 const sales=w.port.market?.[id]
 const remaining=Math.max(0,demand-(sales?.period===period?sales.kg:0))
 const price=tariff*m.income*(w.crew?.trust??1)
 const earned=Math.min(remaining,kg)*price
 const fee=dest==='leo'?kg*.003*m.price:0
 return {price,remaining,earned,fee,net:earned-fee,demand,period,id,err:''}
}
export function orbitalSale(w,dest,key,kg){
 const q=marketQuote(w,dest,key,kg)
 if(!q.err){
  const p=w.port
  ;(p.market??={})[q.id]={period:q.period,kg:q.demand-q.remaining+kg}
  p.exports=(p.exports||0)+kg;p.exportNet=(p.exportNet||0)+q.net
  w.credits+=q.net
 }
 return q
}
