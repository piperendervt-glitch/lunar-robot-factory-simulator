import {BufferAttribute} from 'three'

export function fitThermalShells(g,sheds){
 const a=g.attributes
 if(!a.jacket||!a.spanPoint||!a.panelEdge)return
 const original=a.position.count
 const ink={2:[.018,.019,.02],4:[.64,.66,.69],5:[.53,.288,.105],
            6:[.39,.41,.43],7:[.052,.056,.064]}
 const pos=[],nor=[],span=[],tags=[],floor=[]
 // The face below a cassette is only seen through the joint. Leave
 // adjacent equipment, the inside of the bay and its enamel alone.
 for(let i=0;i<original;i+=3){
  const w=a.panelEdge.getZ(i),h=a.panelEdge.getW(i)
  if(Math.abs(w-9)<.004&&Math.abs(h-15.3)<.004&&a.normal.getX(i)*a.spanPoint.getX(i)>12)
   a.jacket.array.fill(2,i,i+3)
 }
 const unit=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l]}
 const {sin,cos,PI,abs,min,max,exp}=Math
 // Local chart: X follows the sheet, Y is up, Z points out of the wall.
 // Its outward winding is the same on either side of the handling floor.
 let emit
 function chart(q,side,x,y){
  const gy=q.y-q.length/2,gz=q.z+q.height-22.5
  emit=(p,tag)=>{
   const [s,t,d,n]=p
   const u=x+(side?side*d:s),v=y+(side?side*s:-d)
   pos.push(q.x+u,gy+v,gz+t)
   span.push(u,v,t)
   nor.push(side?side*n[2]:n[0],side?side*n[0]:-n[2],n[1])
   tags.push(tag);floor.push(q.z)
  }
 }
 function quad(a,b,c,d,tag){
  emit(a,tag);emit(b,tag);emit(c,tag)
  emit(a,tag);emit(c,tag);emit(d,tag)
 }
 // Rounded retaining strips. The raised shoulders cast real shadows on
 // the fixed margins. End caps close the cut ends of each extrusion.
 function strip(x,y,l,w,foot,top,vertical,tag){
  const r=min(.048,.27*w,(top-foot)*.39),b=w*.5
  const path=[[-b,foot,-1,0],[-b,top-r,-1,0],
              [r*.29-b,top-r*.29,-.7071,.7071],[r-b,top,0,1],
              [b-r,top,0,1],[b-.29*r,top-r*.29,.7071,.7071],
              [b,top-r,1,0],[b,foot,1,0]]
  function at(j,t,end=0){
   const [s,h,n,z]=path[j]
   if(vertical)return [x+s,y+t,h,end?[0,end,0]:[n,0,z]]
   return [x-t,y+s,h,end?[-end,0,0]:[0,n,z]]
  }
  const m=.5*l
  for(let j=1;j<path.length;j++)
   quad(at(j-1,-m),at(j,-m),at(j,m),at(j-1,m),tag)
  // Bottom faces are tucked into the fixed substrate.
  const underside=(j,t)=>[...at(j,t).slice(0,3),[0,0,-1]]
  quad(underside(7,-m),underside(0,-m),underside(0,m),underside(7,m),tag)
  for(let j=1;j<7;j++){
   emit(at(0,-m,-1),tag);emit(at(j+1,-m,-1),tag);emit(at(j,-m,-1),tag)
   emit(at(0,m,1),tag);emit(at(j,m,1),tag);emit(at(j+1,m,1),tag)
  }
 }
 // A tensioned sheet turns into its bed around the perimeter. The long
 // diagonal creases change direction between sheets. All reinforcing
 // deformations die at the hems. Derive one normal per shared grid point
 // from the continuous profile, before splitting the cells into triangles.
 function blanket(x,y,w,h,tag,seed,depth,light){
  const nx=light?10:14,ny=light?9:16
  const phase=seed*2.178
  const skew=.47+.28*cos(phase)
  const bell=x=>exp(-x*x)
  const height=(s,t)=>{
   const u=s/w,v=t/h
   const a=sin(PI*u),b=sin(PI*v)
   const f=1.-exp(-9.*max(0,a*b))
   const across=u-.5+skew*(v-.48)+.081*sin(5.1*v+phase)
   const back=u-.5-.54*(v-.4)+.083*cos(3.74*v-phase)
   const folds=.33*bell(11*across)-.19*bell(8*(across-.15))
              +.29*bell(9*back)-.19*bell(10*(back+.15))
              +.135*sin(9*u-3*v+phase)*cos(9*v+phase)
   const crown=.39*f+(.39+folds)*a*b
   return .022+depth*(light?(.64*f+.16*a*b+.17*folds*a*b):crown)
  }
  function vertex(i,j){
   const s=w*i/nx,t=h*j/ny,k=.012
   const du=(height(s+k,t)-height(s-k,t))/(2*k)
   const dv=(height(s,t+k)-height(s,t-k))/(2*k)
   return [x+s,y+t,height(s,t),unit(-du,-dv,1)]
  }
  let row
  for(let j=0;j<=ny;j++){
   const next=Array.from({length:nx+1},(_,i)=>vertex(i,j))
   if(row)for(let i=0;i<nx;i++)
    quad(row[i],row[i+1],next[i+1],next[i],tag)
   row=next
  }
  // Turn the edges underneath the clamping straps.
  function lip(x0,y0,x1,y1,n){
   quad([x0,y0,-.008,n],[x1,y1,-.008,n],[x1,y1,.022,n],[x0,y0,.022,n],7)
  }
  lip(x,y,x+w,y,[0,-1,0]);lip(x+w,y,x+w,y+h,[1,0,0])
  lip(x+w,y+h,x,y+h,[-0,1,0]);lip(x,y+h,x,y,[-1,0,0])
 }
 function courses(edges,levels,tags,depth,light=false){
  const start=edges[0],end=edges.at(-1)
  const lo=levels[0],hi=levels.at(-1)
  const thick=light?.098:.149
  for(let i=1;i<edges.length;i++)for(let j=1;j<levels.length;j++){
   const a=edges[i-1],b=levels[j-1]
   blanket(a+.049,b+.05,edges[i]-a-.098,levels[j]-b-.10,tags[i-1],
           3*i+7*j+lo,depth,light)
  }
  for(const [i,x] of edges.entries()){
   // Dark mounting channel, rolled silver cap. Anchor shoes bridge the
   // joint, locking adjacent panels at the same physical support.
   strip(x,(lo+hi)/2,hi-lo+.11,.176,-.012,.064,true,7)
   strip(x,(lo+hi)/2,hi-lo+.08,.103,.059,thick,true,6)
   for(const y of levels){
    const outside=i===0||i===edges.length-1
    const centre=x+(outside?(i===0?.076:-.076):0)
    strip(centre,y,outside?.34:.47,.182,.053,thick+.046,false,7)
    strip(x,y,.166,.106,thick+.041,thick+.081,false,6)
   }
  }
  for(const [j,y] of levels.entries()){
   strip(.5*(start+end),y,end-start+.1,.137,-.013,.075,false,7)
   if(!light&&(j===0||j===2||j===levels.length-1))
    strip(.5*(start+end),y,end-start+.09,.086,.071,.127,false,6)
  }
 }
 for(const q of sheds){
  if(q.width<=30)continue
  const k=.5*Math.min(29,q.width-2.5)
  for(const side of [-1,1]){
   // 9.00 x 15.30 m shields flank the rotary kiln. Leave the service
   // slots between the sheet and the existing forward hydraulic lines.
   chart(q,side,side*(q.width/2-.005),0)
   const cuts=a=>(side===1?a:a.map(t=>-t).reverse())
   courses(cuts([1.59,4.97,7.06,10.34]),[.095,3.64,7.85,11.63,15.13],[4,5,4],.244)
   // Form the side of the hood with stiffer, shallower aluminium leaves.
   chart(q,side,side*q.width/2,0)
   courses(cuts([-.36,3.18,6.66,10.03]),[15.49,18.59,22.34],[4,4,4],.137,true)
   // Only the free area above the ladder landing. Keep the board, the
   // working rungs, head lights and handrail in their original positions.
   const u=side*(k+1.23)
   chart(q,0,u,-6.165)
   courses([-.713,.713],[16.18,18.19,20.18],[4],.108,true)
   strip(-side*.735,18.18,4.03,.096,.044,.158,true,5)
  }
 }
 if(!tags.length)return
 // Append to the original depth/shadow receiver. Existing attributes
 // are copied verbatim, including optical survey flags. No new material
 // or draw call. The wrinkle geometry uses continuous normals instead
 // of the rectangular panel-edge approximation.
 const first={position:pos,normal:nor,spanPoint:span,jacket:tags,datum:floor}
 for(const [name,attr] of Object.entries(a)){
  const n=attr.itemSize,offset=attr.array.length
  const next=new attr.array.constructor(offset+tags.length*n)
  next.set(attr.array)
  if(first[name])next.set(first[name],offset)
  else if(name==='color'||name==='surf'||name==='finish'){
   for(let i=0;i<tags.length;i++){
    const tag=tags[i]
    if(name==='color')next.set(ink[tag],offset+3*i)
    else if(name==='surf')next.set(tag===7?[.37,.48,0]:[.89,.23,0],offset+3*i)
    else next[offset+3*i]=(attr.getX(0)&64)|(tag===4?5:tag===5?4:tag===7?7:1)
   }
  }
  g.setAttribute(name,new BufferAttribute(next,n,attr.normalized))
 }
 g.boundingSphere=g.boundingBox=null
}
