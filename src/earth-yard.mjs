// The yard: metres, x east, y north, z up. The same height drives the wheels
// and the picture.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x),clamp=(x,a,b)=>x<a?a:x>b?b:x
export const lanes=['concrete','gravel','sand','loam','clay','grass']
export const LANE={x0:2.5,x1:13.5,y0:-6,width:2}
export const PAD={x0:-2.5,x1:2.5,y0:-6,y1:6}
// Three ramps up to one deck, on the west side.
export const DECK=.7
export const ramps=[10,20,30].map((angle,i)=>({angle,y:-5+i*1.9,half:.7,x0:-3.2,x1:-3.2-DECK/Math.tan(angle*Math.PI/180)}))
export const deck={x0:-10.6,x1:-7.17,y0:-5.7,y1:-.5}
// A sand heap whose side steepens to the angle of repose, and a bumpy strip.
export const dune={x:-7.4,y:4.1,rx:3.1,ry:1.75,h:.62}
export const bumps={y0:.35,y1:1.75,at:[[-3.6,.02],[-4.4,.03],[-5.2,.04],[-6.1,.055],[-7.1,.07]],wave:[-10.2,-7.8]}
export const HALF={x:18,y:11}
// Low swells of the meadow, level inside the yard.
export function swell(x,y){
 const away=Math.max(Math.abs(x-1)-14.2,Math.abs(y)-7.6),t=smooth(away/9)
 return t?t*(.22*Math.sin(x*.21+1)*Math.cos(y*.17)+.12*Math.sin(x*.47-y*.39)):0
}
export function height(x,y){
 let h=swell(x,y)
 if(x>-11.2&&x<-2.8&&y>-6.4&&y<.2){
  for(const r of ramps){
   const side=smooth((r.half+.05-Math.abs(y-r.y))/.05)
   if(side){
    const t=clamp((r.x0-x)/(r.x0-r.x1),0,1)
    // Past its top each ramp runs on level to the deck.
    h=Math.max(h,x<deck.x0?0:side*DECK*t)
   }
  }
  const d=Math.min(x-deck.x0,deck.x1-x,y-deck.y0,deck.y1-y)
  if(d>-.05)h=Math.max(h,DECK*smooth((d+.05)/.05))
 }
 if(x<-3&&x>-11&&y>bumps.y0&&y<bumps.y1){
  const e=smooth(Math.min(y-bumps.y0,bumps.y1-y)/.04)
  for(const [at,r] of bumps.at){const u=(x-at)/(r*2.1);if(u>-1&&u<1)h+=e*r*(1-u*u)**2}
  const [a,b]=bumps.wave
  if(x>a&&x<b)h+=e*.025*(1-Math.cos(2*Math.PI*(x-a)/.6))
 }
 const u=(x-dune.x)/dune.rx,v=(y-dune.y)/dune.ry,q=u*u+v*v
 if(q<1)h+=dune.h*(1-q)**2*(1+.25*u)
 return h
}
export function normal(x,y,out=[0,0,1]){
 const e=.004,a=(height(x-e,y)-height(x+e,y))/(2*e),b=(height(x,y-e)-height(x,y+e))/(2*e),n=1/Math.hypot(a,b,1)
 out[0]=a*n;out[1]=b*n;out[2]=n
 return out
}
export function surface(x,y){
 if(x>LANE.x0&&x<LANE.x1&&y>LANE.y0&&y<LANE.y0+lanes.length*LANE.width)return lanes[Math.floor((y-LANE.y0)/LANE.width)]
 if(x>=PAD.x0&&x<=PAD.x1&&y>=PAD.y0&&y<=PAD.y1)return 'concrete'
 if(x<-2.5&&x>-11){
  if(x>deck.x0&&y>deck.y0&&y<deck.y1&&(x<deck.x1||ramps.some(r=>Math.abs(y-r.y)<r.half)))return 'timber'
  if(y>bumps.y0&&y<bumps.y1)return 'concrete'
  if(((x-dune.x)/dune.rx)**2+((y-dune.y)/dune.ry)**2<1.08)return 'sand'
 }
 return 'grass'
}
// Where the rover can be set down by hand: x, y, heading in degrees.
export const places={
 start:[0,0,0],
 ...Object.fromEntries(lanes.map((k,i)=>[k,[1.7,LANE.y0+(i+.5)*LANE.width,0]])),
 ...Object.fromEntries(ramps.map(r=>['ramp'+r.angle,[-2.5,r.y,180]])),
 bumps:[-2.7,1.05,180],dune:[-3.6,4.1,180]
}
