// Same oriented footprint for point contacts and rover route sweeps.
export function heavyContact(w,x,y,r=.55,ignore){
 for(const t of w.heavy||[]){
  if(t===ignore||!(t.ready||t.installedKg))continue
  const dx=x-t.x,dy=y-t.y,shop=t.kind==='shop'
  if(Math.abs(dx)>11+r||Math.abs(dy)>11+r)continue
  const c=Math.cos(t.a||0),s=Math.sin(t.a||0)
  const a=Math.abs(dx*c+dy*s)-(shop?9:5),b=Math.abs(dy*c-dx*s)-(shop?6:2.25)
  if(a<=0&&b<=0||Math.hypot(Math.max(0,a),Math.max(0,b))<r)return t
 }
}
