import {box,cyl,rod,group} from './mesh.mjs'

// On the narrow strip above the transfer lane, a reinforced facing
// replaces a loose slope. Tie the shorter solar terrace into the same
// running bond. Each length has a continuous backing behind the joints.
function facing(x,y,endX,endY,foot,top,far){
 const run=Math.hypot(endX-x,endY-y),n=Math.ceil(run/2.46)
 const stone=['51504c','585855','555550','4c4c49','535250']
 const height=.74
 group([x,y,foot],Math.atan2(endY-y,endX-x),()=>{
  for(let i=0;i<n;i++){
   const w=run/n,t=(i+.5)/n,b=t*run
   const h=top+t*(far-top)-foot
   box(b,.22,h/2,w,.45,h,'393936')
   box(b,.14,h,w-.012,.57,.18,stone[i%5],.015)
   for(let j=0;j*height<h;j++){
    const z=h-(j+.5)*height-.086
    const col=stone[(7*i+3*j+i*j)%stone.length]
    box(b,-.023,z,w-.026,.095+.008*(j%4),height-.028,col,.022)
   }
   if(i%2===1)box(b-w/2,-.051,h*.48,.19,.2,h,'646460')
  }
 })
}

// 300 lm per marker over the cap and vertical diffuser gives
// 300/[pi²(.05²+2*.05*.06)] = 3576 cd/m². The shared inspection
// circuit is normalised to 3800 cd/m² (sRGB 248/255 decodes to .939).
export function laneLights(plan,lit){
 for(const {x,y,z} of plan.laneLights){
  if(lit)cyl(x,y,z+.73,.05,.06,'f8f8f8',9)
  else{
   cyl(x,y,z+.34,.05,.72,'636363',9)
   cyl(x,y,z+.03,.13,.13,'40423f',8)
   cyl(x,y,z+.58,.051,.08,'99583c',9)
   cyl(x,y,z+.68,.06,.04,'323334',9)
  }
 }
 if(lit)return
 const transfer=plan.depot.transfer.points.at(-2)
 const south=transfer.y+plan.depot.transfer.width/2+.06
 facing(714.21,south-5,714.21,south-2,-196,-190,-189.51)
 facing(714.21,south-2,transfer.x,south,-196,-189.51,-189.43)
 facing(transfer.x,south,735,south,-196,-189.43,-190)
 facing(735,south,770,south,-196,-190,-192.06)
 const s=plan.terraceSolar
 const edge=s.y-s.length/2-2.29
 facing(s.x-s.width/2,edge,s.x+s.width/2,edge,s.z-3.84,s.z,s.z)
 // Flexible supply from a reel outside the swept width of the
 // approach. Its coupling is on the service stand, clear of the cab.
 const p=plan.rovers.find(q=>q.charging)
 const x=p.x+4.12,y=p.y,z=p.z
 box(x,y,z+.79,.72,.87,1.68,'66645e',.05)
 box(x,y-.43,z+1.19,.58,.067,.43,'232925')
 box(x,y-.47,z+1.22,.42,.022,.22,'5e777b')
 box(x,y-.44,z+.83,.64,.067,.087,'904022')
 for(let i=0;i<5;i++)box(x,y-.44,z+.42+.064*i,.51,.062,.034,'292827')
 for(const t of [-1,1]){
  const b=x-.39,u=y+t*.19
  cyl(b,u,z+1.09,.082,.35,'444742',8)
  rod([b,u,z+1.18],[b-.1,u,z+.74],.036,'292725',7)
  rod([b-.1,u,z+.74],[b,u,z+.48],.036,'292725',7)
 }
}
