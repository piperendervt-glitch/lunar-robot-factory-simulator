// Dimensions in mm about the common hinge axis. The fore quadrant is
// a stop plate. The rear sector carries the six indexing bores.
const {PI,cos,sin,abs,sign}=Math
const enamel='e5e6df',primer='d7bb85',oxide='454849',bright='c8c8c4',dark='191d21'
const polar=(x,r,a)=>[x,r*sin(a),r*cos(a)]

export function pivots(sweep,far){
 for(const side of [-1,1]){
  // Mirror the whole mechanism, reversing the sweep to keep winding.
  function part(kind,colour,n,profile,point,options={}){
   const {a=0,b=2*PI}=options
   sweep(kind,colour,n,profile,(u,p)=>{
    const [x,y,z]=point(side>0?u:a+b-u,p)
    return [side*x*.001,(y-94)*.001,(z+7)*.001]
   },options)
  }
  function turn(kind,colour,n,profile,y=0,z=0,angle=0){
   part(kind,colour,n,profile,(a,[x,r])=>[x,y+r*sin(a+angle),z+r*cos(a+angle)])
  }
  // The lamp and camera share the upper lug of the hinge casting.
  // A flattened housing steps down to a circular recess at the front.
  const lamp=side>0
  const round=t=>sign(t)*abs(t)**.51
  const housing=(a,[y,r,k=0])=>[182-r*(k?round(sin(a)):sin(a)),y,46+r*(k?round(cos(a)):cos(a))]
  if(far){
   turn('shell',primer,10,[[172,33],[183,33],[183,0]])
   part('alloy',bright,6,[[176,46],[184,46],[184,14]],(a,[x,r])=>polar(x,r,a),{a:.38,b:2.36})
   turn('stud',bright,8,[[183,8.5],[191,8.5],[191,11],[197,9],[197,0]])
   turn('clasp',oxide,6,[[166,11],[183,10],[183,0]],-13,-42)
   part('shell',enamel,8,[[-37,10,1],[8,12,1],[8,8]],housing)
   part('lamp',lamp?'d5e7ec':'122836',8,[[8,8],[8,0]],housing)
   continue
  }
  // Nest a hollow sector over a recessed graphite shoe. Each cell runs
  // from an annular rectangle to a circular bore, then down its wall.
  function sector(kind,colour,a,b,ri,ro,x,count,radius){
   const step=(b-a)/count,mid=(ri+ro)/2
   const arc=count*3
   const outline=(u,[depth,k])=>{
    const start=a+k/mid,end=b-k/mid,span=end-start,w=ro-ri-2*k
    if(u<=arc)return polar(depth,ro-k,start+span*u/arc)
    if(u<=arc+4)return polar(depth,ro-k-w*(u-arc)/4,end)
    if(u<=2*arc+4)return polar(depth,ri+k,end-span*(u-arc-4)/arc)
    return polar(depth,ri+k+w*(u-2*arc-4)/4,start)
   }
   const segments=2*arc+8
   part('rubber',dark,segments,[[168,0],[177,0],[178,.8]],outline,{b:segments})
   part('rubber','11161a',arc,[[178,ro-.8],[178,ri+.8]],(u,[d,r])=>polar(d,r,u),{a,b})
   // Chamfered raised lip on the stop plate, rolled paint on the seat.
   const metal=kind==='alloy',k=metal?1.7:1
   part(kind,metal?bright:colour,segments,metal?
    [[177.6,.4],[x,0],[x+.55,.5],[x+.55,1.15],[x,k]]:
    [[177.6,.4],[x-1,0],[x-.32,.35],[x,k]],outline,
    {b:segments,light:(_,[d])=>d<178?.38:1})
   for(let i=0;i<count;i++){
    const start=a+k/mid+i*(step-2*k/mid/count),span=step-2*k/mid/count
    const center=start+span/2
    const bore=(u,[d,r])=>{
     if(r){
      const phi=center+(u-.5)*PI/2
      return [d,mid*sin(center)+r*sin(phi),mid*cos(center)+r*cos(phi)]
     }
     if(u<=1)return polar(d,ro-k,start+u*span)
     if(u<=2)return polar(d,ro-k-(u-1)*(ro-ri-2*k),start+span)
     if(u<=3)return polar(d,ri+k,start+(3-u)*span)
     return polar(d,ri+k+(u-3)*(ro-ri-2*k),start)
    }
    part(kind,colour,12,[[x,0],[x,radius+.75],[x-.68,radius],[178,radius]],bore,
     {b:4,light:(_,[d,r])=>r===0?1:d===x?.81:d===178?.08:.38})
   }
  }
  // The hinge pin crosses a clearance lane from 187 to 190 mm.
  turn('rubber',dark,24,[[172,18],[180,17],[180,0]])
  sector('shell',primer,-3.57,.24,13,33,183,6,2.85)
  sector('alloy','969794',.34,2.32,14,46,183.6,4,3.25)
  function screw(y,z,x,r){
   // Polished button head and recessed hex drive. The domed shoulders
   // catch the sun even with the flat fan normal to the viewer.
   turn('clasp',oxide,8,[[x,r*1.37],[x+.4,r*.92]],y,z)
   part('stud',bright,8,[[.36,1],[1.33,.92],[2,.68],[2.28,.35]],
    (a,[h,k])=>[x+h,y+r*k*sin(a),z+r*k*cos(a)],{smooth:true})
   turn('rubber',dark,6,[[x+2.26,r*.4],[x+1.8,0]],y,z)
  }
  for(const a of [.55,1.07,1.59,2.11])screw(38.7*sin(a),38.7*cos(a),183.6,2.65)
  for(const a of [.76,1.9])screw(20*sin(a),20*cos(a),183.6,2.25)
  // A separate anti-rotation nut below the casting sits on a short foot.
  turn('rubber',dark,12,[[166,10.5],[176.5,10.5],[176.5,0]],-13,-42)
  turn('clasp','828987',6,[[176.4,10.6],[182.5,10.6],[183.4,9.4],[183.4,0]],-13,-42,.32)
  for(let j=0;j<3;j++){
   const a=.32+j*2*PI/3
   screw(-13+4.8*sin(a),-42+4.8*cos(a),183.4,2.28)
  }
  turn('metal','656961',24,[[179.5,12],[184,12],[184.8,11.2],[184.8,8.5],[190.8,8.5]])
  turn('clasp',oxide,24,[[190.8,8.5],[190.8,12],[191.8,12],[192.3,11.3],[192.3,7.2]])
  turn('stud',bright,24,[[192.2,9],[193.6,9],[194.3,8.25],[194.3,0]])
  // Split the head into two circular segments with a recessed slot.
  turn('rubber',dark,20,[[194.3,7.9],[195,7.7],[195,0]])
  for(const half of [0,PI]){
   const theta=half+.38*side
   const cap=(a,[x,r,line])=>{
    const y=r*(line?sin(.107):sin(a)),z=r*cos(a)
    return [x,y*cos(theta)+z*sin(theta),z*cos(theta)-y*sin(theta)]
   }
   part('stud','babbb8',12,[[195,7.7],[197,7.7],[197.8,6.9],[197.8,6.9,true],[195,6.9,true]],
    cap,{a:.107,b:PI-.107})
  }
  // Both optical windows are set back inside a black light trap.
  turn('shell',enamel,12,[[164,14],[176,13],[176,0]],-14,42)
  part('shell',enamel,16,[[-39,0],[-39,7,1],[-34,10,1],[-8,12,1],[-7.4,11.4,1]],housing)
  part('rubber',oxide,16,[[-7.4,11.4,1],[-6.4,11.4,1]],housing)
  part('shell',enamel,16,[[-6.4,11.4,1],[-5.8,12,1],[4,12,1],[6,11.2,1],[6,9.9]],housing)
  screw(-11.8,46,193.7,2.15)
  part('rubber',dark,16,[[6,9.9],[8,10],[9,9],[9,8],[7,8]],housing)
  part('alloy','889395',16,[[7,8],[7,6.8],[6.5,6.5]],housing)
  if(lamp){
   part('lamp','abbfc8',16,[[6.5,6.5],[6.65,0]],housing)
   for(const h of [-1,1])for(const v of [-1,1])
    part('lamp','f9f6ea',8,[[6.65,2.14],[7.6,1.6],[7.7,0]],
     (a,[y,r])=>[182+2.7*h-r*sin(a),y,46+2.7*v+r*cos(a)])
  }else{
   part('rubber',dark,16,[[6.5,6.5],[6.5,5.3]],housing)
   part('lamp','173846',16,[[6.5,5.3],[7.4,3],[7.7,0]],housing,{smooth:true})
  }
 }
}
