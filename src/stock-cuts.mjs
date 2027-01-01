// The dock shares one bin across every production line. Tags describe
// separate pieces, never extra mass. Old unlabelled stock is scrap for
// long cuts. It remains usable as bulk metal and in a charged re-roll.
export const LUNAR_IRON={
 density:7800,compression:120e6,tension:120e6,bending:120e6,shear:70e6,
 modulus:160e9,alpha:12e-6,toughness:15e6
}
export const rodKgPerMetre=5.5
const epsilon=1e-9
// Equal offcuts share a bin. Reserve short pieces first for bulk work.
function put(bins,kg,count=1){
 if(kg<=epsilon||!count)return
 const bin=bins.find(b=>Math.abs(b.kg-kg)<epsilon)
 if(bin)bin.count+=count
 else bins.push({kg,count})
}
const sum=bins=>bins.reduce((s,b)=>s+b.kg*b.count,0)
export function rodInventory(m){
 const bins=(m.rodCuts||[]).map(b=>({...b}))
 const known=sum(bins)
 // A legacy bulk withdrawal can have taken intact bars. If there is no
 // record of which ones, do not claim any guaranteed uncut lengths.
 if(known>m.stock.rod+epsilon)return {bins:[],bulk:m.stock.rod}
 return {bins,bulk:Math.max(0,m.stock.rod-known)}
}
export function storeRod(m,kg){
 const {bins}=rodInventory(m)
 put(bins,kg)
 m.rodCuts=bins
}

// Each structural order takes two continuous blanks. A complete profile
// runs from bearing to bearing. No end splice of two shorter pieces.
export function cutOrder(m,kg,paired){
 const {bins,bulk}=rodInventory(m)
 bins.sort((a,b)=>a.kg-b.kg)
 const blank=paired?kg/2:0
 let direct=0
 if(paired)for(const b of bins){
  if(b.kg+epsilon<blank)continue
  while(direct<2&&b.count){
   b.count--;direct++
   const rem=b.kg-blank
   if(direct<2&&rem+epsilon>=blank){
    put(bins,rem-blank)
    direct++
   }else put(bins,rem)
  }
  if(direct===2)break
 }
 const recast=paired&&m.stock.rod+epsilon>=kg?(2-direct)*blank:0
 let needed=(paired?recast:kg)-bulk
 bins.sort((a,b)=>a.kg-b.kg)
 for(const b of bins){
  if(needed<=epsilon)break
  const n=Math.min(b.count,Math.ceil((needed-epsilon)/b.kg))
  b.count-=n
  needed-=b.kg*n
  if(needed<0)put(bins,-needed)
 }
 return {remaining:bins.filter(b=>b.count),blank,direct,recast}
}

// The press checks bending of the net section and longitudinal shear
// across the keyed seam. With span L the centre moment is F L/4.
export function profileSection(kg=10,depth=.12){
 const area=.00125*(kg/10)
 return {area,Z:area*depth/4}
}
export function proofProfile(kg,[length,,depth],load){
 const {Z}=profileSection(kg,depth)
 const moment=load*length/4
 const bending=moment/Z
 const shear=moment/(depth/2)/(4*20e-6)
 const ratio=Math.max(bending/LUNAR_IRON.bending,shear/LUNAR_IRON.shear)
 return {load,bending,shear,ratio,pass:ratio<=1}
}
