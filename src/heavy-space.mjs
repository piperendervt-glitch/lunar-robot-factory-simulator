import {footprintOf} from './heavy-spec.mjs'
// Same oriented footprint for point contacts and rover route sweeps.
export function heavyContact(w,x,y,r=.55,ignore){
 for(const t of w.heavy||[]){
  if(t===ignore||!(t.ready||t.installedKg))continue
  const dx=x-t.x,dy=y-t.y
  const far=(t.ring||11)+(t.ring?1:t.kind==='depot'?4:0)+r
  if(Math.abs(dx)>far||Math.abs(dy)>far)continue
  const c=Math.cos(t.a||0),s=Math.sin(t.a||0)
  for(const [u,v,hx,hy] of footprintOf(t)){
   const a=Math.abs(dx*c+dy*s-u)-hx,b=Math.abs(dy*c-dx*s-v)-hy
   if(a<=0&&b<=0||Math.hypot(Math.max(0,a),Math.max(0,b))<r)return t
  }
 }
}
