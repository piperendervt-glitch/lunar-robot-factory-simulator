// Form the exposed sixth yard members in local coordinates, including
// the moving bridge. The centre line and clearances stay fixed.
import {box,facets,along} from './mesh.mjs'

export function lunarDeckPress(){
 const silver='d9d7cf' // existing bright aluminium stock, m=.94, rough=.31
 const bare=new Set(['989491','8a949d','c3c5c1','bdc4c8','999d99'])
 function member(diagonal,x,y,z,w,d,h,tint,...detail){
  const size=[w,d,h],length=Math.max(...size),k=size.indexOf(length)
  const a=(k+1)%3,b=(a+1)%3,A=size[a]/2,B=size[b]/2,r=Math.min(A,B)
  // Keep bolts, plates, seals, bases and places with an explicit bevel.
  if(detail.length||length<.67||r<.018||tint==='454e56'||tint==='bc8260')
   return box(x,y,z,w,d,h,tint,...detail)
  const centre=[x,y,z],paint=bare.has(tint)?'b9bdc0':tint
  const R=r*.69
  // A closed rolled profile, CCW in the plane perpendicular to the web.
  // Keep a flat in the middle, with a three-step return on each side.
  const section=[]
  for(let i=0;i<4;i++){
   const u=i===0||i===3?1:-1,v=i<2?1:-1
   const arc=[[0,1],[.19,.452],[.452,.19],[1,0]]
   if(i%2)arc.reverse()
   for(const [s,t] of arc)section.push([u*(A-s*R),v*(B-t*R)])
  }
  function ring(at,inset){
   return section.map(([u,v])=>{
    const p=centre.slice()
    p[k]+=at
    p[a]+=u-Math.sign(u)*inset
    p[b]+=v-Math.sign(v)*inset
    return p
   })
  }
  // Folded splice shoulders cut into the section. Their inclined faces
  // catch light along the span as well as across it. The old envelope,
  // centre line, end planes and clearance are preserved.
  // Use short laps on the braces, scarf joints on the long rails.
  const pitch=k===1?1.85:diagonal?1.03:1.4
  const n=length<1.8||r<.046?1:Math.max(1,Math.round(length/pitch))
  const bevel=diagonal?.32:k===0?.67:k===1?3.8:2.68
  const inset=.298*r,lip=Math.min(length/(n*5),inset*bevel)
  const flat=[],polished=[]
  let last
  function band(at,cut=0){
   const row=ring(at,cut)
   if(!last)flat.push(row.slice().reverse())
   else for(let i=0;i<row.length;i++){
    const j=(i+1)%row.length
    const side=i%4===3
    const dest=side&&!cut&&!last.cut?flat:polished
    dest.push([last[i],last[j],row[j],row[i]])
   }
   row.cut=cut
   last=row
  }
  band(-length/2,inset)
  for(let i=0;i<n;i++){
   band(-length/2+length*i/n+lip)
   const end=-length/2+length*(i+1)/n
   band(end-lip)
   band(end,inset)
  }
  flat.push(last)
  facets(flat,paint)
  facets(polished,silver)
 }
 function brace(a,b,w,d,tint){
  along(a,b,h=>member(true,0,0,h*.5,w,d,h,tint))
 }
 return {rolled:member.bind(null,false),brace}
}
