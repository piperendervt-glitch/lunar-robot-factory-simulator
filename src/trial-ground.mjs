// Floors and walls of the projected base for a pair of boots. Baked from
// the drawn geometry by tools/trial-ground.py into 20 cm cells.
import {plan,futureGround} from './future-plan.mjs'

const X=140,Y=-2480,C=.2,S=64,TX=60,TY=89
export const area={x0:X,y0:Y,x1:X+C*S*TX,y1:Y+C*S*TY}
// Tiles as in the file: key, wall bits, low deck heights in 2 cm.
export function readGround(data){
 const tiles=new Map(),v=new DataView(data.buffer,data.byteOffset,data.byteLength),n=v.getUint32(0,true)
 let p=4+4*n
 for(let i=0;i<n;i++){
  const at=4+4*i,t={walls:null,deck:null}
  if(v.getUint8(at+2)){t.walls=data.subarray(p,p+512);p+=512}
  if(v.getUint8(at+3)){t.deck=data.subarray(p,p+4096);p+=4096}
  tiles.set(v.getUint16(at,true),t)
 }
 return tiles
}
async function load(){
 const packed=typeof __TRIAL_GROUND__==='undefined'?'':__TRIAL_GROUND__
 if(!packed)return new Map()
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
 return readGround(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
}
export function trialGround(ready){
 const {airlock:a}=plan
 let tiles=ready||new Map()
 if(!ready)load().then(t=>{tiles=t})
 function cellAt(x,y,part){
  const i=Math.floor((x-X)/C),j=Math.floor((y-Y)/C)
  if(i<0||j<0||i>=S*TX||j>=S*TY)return 0
  const t=tiles.get((j>>6)*TX+(i>>6))?.[part],k=(j&63)*S+(i&63)
  return !t?0:part==='walls'?t[k>>3]>>(k&7)&1:t[k]
 }
 return {
  get loaded(){return tiles.size},
  support(x,y,z,grade){
   if(Math.abs(x-a.x)<a.length/2&&Math.abs(y-a.y)<4.2)return a.z+cellAt(x,y,'deck')*.02
   const h=futureGround(x,y)
   return (grade?grade(x,y,h):h)+cellAt(x,y,'deck')*.02
  },
  solid(x,y,z,r){
   // Outside the surveyed square there is nothing but the Moon.
   const n=Math.ceil(r/C)
   for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
    const cx=(Math.floor((x-X)/C)+i+.5)*C+X,cy=(Math.floor((y-Y)/C)+j+.5)*C+Y
    // The nearest point of the cell, 3 cm short of its edge.
    const dx=Math.max(0,Math.abs(cx-x)-C/2+.03),dy=Math.max(0,Math.abs(cy-y)-C/2+.03)
    if(dx*dx+dy*dy<r*r&&cellAt(cx,cy,'walls'))return true
   }
   return false
  }
 }
}
