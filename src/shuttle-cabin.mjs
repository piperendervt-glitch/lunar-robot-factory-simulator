import {shuttleSpec} from './shuttle-spec.mjs'
import {mark,barrel} from './shuttle-service.mjs'

const {PI,sin,cos,abs,min,max,exp}=Math,tau=2*PI
const sides=[-1,1],span=PI/8,R=4.963
const {sill,head,half}=shuttleSpec
const angle=z=>half[0]+(half[1]-half[0])*max(0,min(1,(z-sill)/(head-sill)))
const polar=(q,r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]

// Pattern coordinates go to the cut sheet. Centimetres of excess length
// collect next to the tape. The four corners are fixed to the frame.
function drape(b,i,row,point,n,k,side=0){
 const phase=7.2*i+row*3.7+side*1.68
 const ease=x=>x-.091*sin(tau*x)
 b.grid(b.fine?n:max(1,Math.ceil(n/9)),b.fine?k:row===2?5:2,(u,v)=>{
  if(b.fine){u=ease(u);v=ease(v)}
  const a=sin(PI*u),c=sin(PI*v),hem=min(v,1-v),end=min(u,1-u)
  const pin=exp(-11*hem),post=exp(-12*end)
  const fan=sin((side?31:94)*u+phase+3.7*sin(v*7+11*u+phase))
  const gather=cos(33*v+phase+2.7*sin(8*v+phase)+13*end)
  const slack=.023+.008*sin(13*u+phase+v*3)+.007*sin(7*v-8*u+phase)
  const crown=(a*c)**.52*slack
  const fold=.018*c**.54*pin*fan+.014*a**.55*post*gather
  const relief=b.fine?crown+fold+.008*(1-v)**22+.005*a**.5*cos(10*u+phase)*pin:.018
  const x=side?((side<0?0:5)+2*u)/7:u
  const shade=(.997+.023*cos(phase))*(1-.13*post-.074*pin)
  b.vert(point(u,v,relief,.012*a*c*sin(12*u+phase)+.007*a*sin(9*u+phase)),'quilt',
   shade,(i%4+.002+.996*x)/4,(2*row+(i>>2)+.002+.996*v)/12)
 })
}

function jackets(b,c,i){
 const edge=span-.001
 const shell=(z,h,r=R)=>(u,v,d,s)=>polar(c+(2*u-1)*edge,r+d,z+h*v+s)
 const pier=i===0?1.07:0
 for(const s of sides){
  drape(b,i,3,(u,v,d)=>{
   const z=sill+(head-sill)*v
   const w=i?angle(z)+.0004:Math.asin(pier/R)
   return polar(c+s*(w+(edge-w)*(s<0?1-u:u)),R+d,z)
  },12,19,s)
 }
 if(i){
  drape(b,i,0,shell(5.20,sill-5.20),46,10)
  drape(b,i,1,shell(head,.94),46,12)
 }else{
  // Flat pressure adapter inside the cut-out. Continue only the ends of
  // the lower course past the sides of the door.
  for(const [z,h] of [[5.20,.68],[head,.94]])for(const s of sides){
   drape(b,i,z<head?0:1,(u,v,d)=>polar(c+s*(.215+(edge-.215)*(s>0?u:1-u)),R+d,z+h*v),12,10)
  }
  drape(b,i,1,(u,v,d)=>polar((u-.5)*.431,R+d,7.655+.625*v),26,10)
 }
 // The shoulder rolls in over a double welt. Radial roof cuts run to
 // two intermediate hoops at the roots of the equipment supports.
 drape(b,i,2,(u,v,d,s)=>{
  const a=v*1.40
  return polar(c+(2*u-1)*edge,4.28+(.683+d)*cos(a),8.28+(.706+d)*sin(a)+s)
 },42,14)
 for(const j of [0,1]){
  drape(b,i,4+j,(u,v,d,s)=>{
   const f=(j+v)*.5,r=4.396-2.986*f
   return polar(c+(2*u-1)*edge,r,8.975+.285*f*(2-f)+d+s)
  },j?22:34,12)
 }
 if(!b.fine)return
 // Rolled selvedges at each column. A folded tape, with shadow on the
 // underlap only. Follow the bend all the way to the circular collar.
 const seam=[[4.966,5.197],[4.966,8.28]]
 for(let j=1;j<=9;j++)seam.push([4.28+.686*cos(j*1.4/9),8.28+.709*sin(j*1.4/9)])
 seam.push([2.90,9.198],[1.4,9.268])
 b.pipe(seam.map(([r,z])=>polar(c+span,r,z)),.021,'binder',8)
}

function windowFrame(b,g,c,closed){
 const {fine,box,rod}=b
 const on=(u,z,r)=>polar(c+u/R,r,z)
 const n=fine?6:2,m=fine?14:5
 // Round the four corners of a tapered opening in the developed sheet.
 // Share the angular samples across all steps of the machined return.
 const loop=[]
 for(let j=0;j<4;j++){
  const x=[1,1,-1,-1][j],y=[-1,1,1,-1][j],a=(j-1)*PI/2
  for(let k=0;k<n;k++)loop.push([x,y,a+PI*k/(2*n),1])
  const count=j%2?m:n
  for(let k=0;k<count;k++){
   const f=1-2*k/count
   loop.push([j%2?x*f:x,j%2?y:y*f,j*PI/2,0])
  }
 }
 function rim(k,d,r){
  const [x,y,a]=loop[k%loop.length]
  const z=(sill+head)/2+y*((head-sill)*.5-.212)+sin(a)*(.212+d)
  return on(x*(angle(z)*R-.212)+cos(a)*(.212+d),z,r)
 }
 const bands=fine?[[.229,4.94],[.213,5.008,'binder'],[.187,5.035,'binder'],
  [.169,5.04,'dark'],[.162,5.105,'titanium'],[.15,5.117,'brushed'],
  [.084,5.117,'alloy'],[.07,5.135,'steel'],[.053,5.14,'brushed'],
  [.042,5.127,'dark'],[.027,5.072,'rubber'],[.015,4.958,'dark'],
  [.008,4.92,'steel'],[.002,4.902,'black'],[0,4.807,'rubber']]:
  [[.214,4.94],[.158,5.117,'brushed'],[.047,5.126,'alloy'],[.008,4.807,'black']]
 for(let j=1;j<bands.length;j++)b.grid(loop.length,1,(u,v,k)=>{
  const [d,r]=bands[j+v-1]
  b.vert(rim(k,d,r),bands[j][2],1,u*8,v)
 })
 if(fine){
  for(let k=0;k<loop.length;k+=2){
   rod(rim(k,.117,5.113),rim(k,.117,5.131),.019,'dark',6)
   rod(rim(k,.117,5.13),rim(k,.117,5.135),.012,'steel',6)
  }
 }
 // The pane is dished vertically and has a dark silvered perimeter.
 // The inner glass at 4.776 belongs to the baked passenger room.
 const glass=closed?b:g
 glass.grid(fine?28:8,fine?16:4,(u,v)=>{
  const z=sill-.026+(head-sill+.052)*v
  glass.vert(on((2*u-1)*(R*angle(z)+.026),z,4.818+.087*4*v*(1-v)),
   closed?'black':'glass',1,u,v)
 })
 // Rewind housing, folded rain lip and brackets at either end.
 const hood=(t,z,d)=>polar(c+t,5.066+d,z)
 const shape=[[.002,7.452],[.123,7.449],[.171,7.475],[.175,7.568],[.151,7.623],[.091,7.654],[-.071,7.656]]
 b.grid(fine?16:6,shape.length-1,(u,v,k,j)=>{
  const [d,z]=shape[j]
  b.vert(hood((2*u-1)*.277,z,d),closed?'alloy':'paint')
 })
 for(const s of sides){
  const a=c+.275*s
  box(polar(a,5.11,7.546),[.32,.101,.21],'dark',.024,a)
  if(fine){
   rod(polar(a,5.26,7.53),polar(a,5.286,7.53),.047,'brushed',12)
   rod(polar(a,5.285,7.53),polar(a,5.293,7.53),.022,'dark',6)
   for(const h of [7.477,7.604])rod(polar(a,5.269,h),polar(a,5.278,h),.012,'steel',6)
   const hinge=c+.218*s
   box(polar(hinge,5.134,7.643),[.135,.065,.058],'alloy',.01,hinge)
   box(polar(hinge,5.161,7.674),[.054,.034,.014],'dark',.005,hinge)
  }
 }
 if(!closed)return
 // Four broad, nested screens. Each plate has a folded lower return
 // and a recessed upper edge, with shoes riding inside guides.
 for(let j=0;j<4;j++){
  const t=sill+.365*j
  const curve=(u,z,d)=>on((2*u-1)*(angle(z)*R+.022),z,4.915+.027*j+d)
  const cross=[[0,-.03],[0,.012],[.012,.024],[.036,.024],[.052,.008],[.374,.008],[.392,0]]
  b.grid(fine?20:6,cross.length-1,(u,v,k,l)=>{
   const [h,d]=cross[l]
   b.vert(curve(u,t+h,d),j%2?'ivory':'paint',[.31,.51,.74,.86,.88,.726,.4][l])
  })
  if(fine){
   b.grid(20,1,(u,v)=>b.vert(curve(u,t+.014+v*.018,.025),'brushed'))
   b.grid(20,1,(u,v)=>b.vert(curve(u,t+v*.009+.002,.023),'dark'))
   if(j===0)for(const s of sides){
    const a=c+s*.139
    box(polar(a,4.964,t+.075),[.083,.118,.138],'titanium',.016,a)
    box(polar(a,5.009,t+.073),[.018,.066,.038],'accent',.005,a)
    for(const h of [.029,.12])rod(polar(a,5.004,t+h),polar(a,5.017,t+h),.012,'dark',6)
   }
   for(const s of sides){
    const a=c+(angle(t+.088)-.023)*s
    box(polar(a,4.956+.027*j,t+.088),[.071,.167,.104],'alloy',.012,a)
    rod(polar(a,4.99+.027*j,t+.088),polar(a,5.017+.027*j,t+.088),.021,'steel',6)
   }
  }
 }
 for(const s of sides){
  const guide=(z,h)=>polar(c+s*(angle(z)-h),5.048,z)
  rod(guide(sill,.004),guide(head,.004),.049,'dark',fine?10:6)
  if(fine)rod(guide(sill,.012),guide(head,.012),.028,'brushed',10)
 }
}

// Pressure door and the compliant perimeter seal. Keep the latches
// behind the contact plane even at the point of maximum lever travel.
function hatch(b,g){
 const {fine,box,rod,pipe}=b
 for(const s of sides){
  box([4.958,s*.96,6.49],[.36,.31,2.38],'paint',.033)
  box([5.154,s*.857,6.51],[.131,.154,2.306],'brushed',.019)
  box([5.235,s*.824,6.51],[.07,.085,2.26],'rubber',.016)
  const z=s<0?5.375:7.627
  box([5.07,0,z],[.28,1.872,s<0?.09:.055],'alloy',.01)
  box([5.234,0,z],[.072,1.665,s<0?.08:.055],'rubber',.012)
  if(!fine)rod([5.221,s*1.046,5.67],[5.221,s*1.046,6.96],.028,"accent",6)
  if(fine){
   for(let j=0;j<11;j++)rod([5.218,s*.904,5.49+.204*j],[5.239,s*.904,5.49+.204*j],.016,'dark',6)
   for(const h of [5.65,6.99])box([5.133,s*1.046,h],[.126,.101,.138],'dark',.013)
   pipe([[5.13,s*1.046,5.65],[5.221,s*1.046,5.695],[5.221,s*1.046,6.94],[5.13,s*1.046,6.99]],.023,'accent',10)
  }
 }
 box([4.98,0,6.51],[.273,1.63,2.2],'dark',.043)
 box([5.13,0,6.51],[.076,1.479,2.072],'ivory',.036)
 box([4.942,0,5.256],[.218,2.169,.14],'alloy',.016)
 barrel(b,[5.162,0,6.77],[6,0,6.77],[[0,.279],[.022,.28,'dark'],[.038,.255,'steel'],
  [.041,.213,'alloy'],[.06,.204,'brushed'],[.06,.177,'steel'],[.017,.165,'rubber']],fine?48:16)
 g.rod([5.17,0,6.77],[5.183,0,6.77],.169,'glass',fine?44:12)
 if(!fine){box([5.19,1.038,7.31],[.105,.14,.34],'dark');return}
 for(let i=0;i<12;i++){
  const a=tau*i/12,P=x=>[x,.235*cos(a),6.77+.235*sin(a)]
  rod(P(5.204),P(5.214),.013,'dark',6)
 }
 for(const s of sides)for(const z of [5.779,6.468,7.16]){
  box([5.193,.673*s,z],[.062,.237,.097],'alloy',.011)
  rod([5.224,.712*s,z-.088],[5.224,.712*s,z+.088],.033,'steel',12)
  box([5.223,.59*s,z],[.033,.081,.068],s>0?'dark':'brushed',.01)
  for(const k of sides){
   const h=z+.072*k
   rod([5.224,.712*s,h-.012],[5.224,.712*s,h+.012],.038,'brushed',12)
  }
  rod([5.235,.59*s,z],[5.247,.59*s,z],.022,'titanium',8)
  rod([5.246,.59*s,z],[5.253,.59*s,z],.012,'steel',6)
 }
 rod([5.163,.32,6.27],[5.207,.32,6.27],.098,'dark',24)
 rod([5.206,.32,6.27],[5.221,.32,6.27],.072,'steel',18)
 box([5.232,.176,6.27],[.041,.356,.051],'accent',.012)
 rod([5.251,.324,6.27],[5.257,.324,6.27],.018,'alloy',8)
 // Recessed manual pressure equaliser below the handle and a wear
 // plate along the threshold. A short red tab shows the lock position.
 box([5.17,-.36,6.002],[.016,.297,.201],'rubber',.007)
 box([5.178,-.36,6.002],[.016,.278,.184],'brushed',.006)
 box([5.186,-.36,6.002],[.012,.196,.088],'black',.005)
 rod([5.19,-.421,6.002],[5.19,-.299,6.002],.016,'alloy',12)
 for(const s of sides)for(const k of sides)
  rod([5.185,-.36+.112*s,6.002+.066*k],[5.193,-.36+.112*s,6.002+.066*k],.009,'titanium',6)
 box([5.17,.447,6.311],[.017,.074,.152],'dark',.006)
 box([5.182,.447,6.276],[.008,.046,.042],'accent',.003)
 box([5.17,0,5.528],[.016,1.352,.083],'brushed',.006)
 for(let j=-4;j<=4;j++)rod([5.178,j*.155,5.527],[5.185,j*.155,5.527],.01,'dark',6)
 mark(b,[5.171,0,7.277],0,.709,.205,'CREW')
 mark(b,[5.171,0,5.65],0,.534,.114,'CAUTION')
 box([5.18,1.038,7.31],[.107,.141,.341],'dark',.019)
 for(let k=0;k<3;k++)rod([5.228,1.038,7.211+.097*k],[5.243,1.038,7.211+.097*k],.036,k?'black':'accent',12)
}

export function cabin(b,g){
 for(let i=0;i<8;i++){
  const c=i*PI/4
  jackets(b,c,i)
  if(i)windowFrame(b,g,c,shuttleSpec.shut.includes(i))
  else hatch(b,g)
  if([1,4,7].includes(i))identity(b,c)
  if(i)tieDowns(b,c,i===1||i===7)
  if([1,3,4,6].includes(i))bottle(b,c+span)
 }
}

// The call sign is sprayed across a curved, hemmed patch trapped under
// two rows of snaps. Conform the stencil to the same arc as the patch.
function identity(b,q){
 const n=b.fine?24:8
 const p=(t,z,d)=>polar(q+t/R,5.036+d,7.956+z)
 const section=[[-.282,-.112],[-.253,0],[.253,0],[.282,-.112]]
 for(let i=0;i<3;i++)b.grid(n,1,(u,v)=>{
  const [z,d]=section[i+v]
  b.vert(p(1.78*(u-.5),z,d),i===1?'ivory':'brushed')
 })
 b.grid(n,1,(u,v)=>b.vert(p(1.394*(u-.5),.471*(v-.5),.002),'ink',1,u,1-(1-v)/3))
 for(const s of sides){
  const a=q+s*.885/R
  b.box(p(.891*s,0,-.044),[.103,.053,.51],'alloy',.009,a)
  if(!b.fine)continue
  for(const k of [-1,0,1])b.rod(p(s*.82,.185*k,0),p(s*.82,.185*k,.013),.017,'titanium',6)
  for(const k of [-1,1])b.box(p(s*.891,.185*k,.006),[.017,.059,.061],'steel',.004,a)
 }
}

// Auxiliary pressure bottles for the cabin valves, outside the truss
// load path. They are not part of the propellant capacity.
function bottle(b,q){
 const {box,rod,pipe,fine}=b
 const at=(z,d=0,t=0)=>polar(q,5.299+d,z,t)
 const n=fine?32:10
 const section=[[5.596,.043],[5.628,.122],[5.685,.175],[5.758,.191],
  [5.826,.193],[6.04,.193],[6.31,.194],[6.62,.192],[6.981,.193],[7.196,.194],
  [7.33,.19],[7.403,.17],[7.46,.112],[7.49,.046]]
 b.grid(n,section.length-1,(u,v,i,j)=>{
  const [z,r]=section[j],a=u*tau
  const h=fine?.0045*sin(13*a+q+9*z)*cos(23*z+sin(6*a)):0
  b.vert(at(z,(r+h)*cos(a),(r+h)*sin(a)),'gold',1,a*r,z)
 })
 rod(at(5.51),at(5.63),.074,'dark',n)
 rod(at(7.459),at(7.579),.077,'brushed',n)
 for(const z of [5.906,7.13]){
  box(at(z,-.29),[.262,.252,.166],'titanium',.016,q)
  rod(at(z-.036),at(z+.036),.205,'brushed',n)
  if(!fine)continue
  for(const s of sides){
   box(at(z,-.173,s*.132),[.189,.073,.082],'alloy',.011,q)
   rod(at(z,-.175,s*.145),at(z,-.175,s*.2),.028,'steel',6)
  }
 }
 if(fine)for(const z of [5.57,7.528])rod(at(z-.016),at(z+.016),.098,'steel',20)
 const loom=[[5.566,0,0],[5.493,0,0],[5.438,-.034,.126],[5.41,-.19,.24],[5.369,-.38,.265]]
 pipe(loom.map(p=>at(...p)),.034,'steel',10)
 pipe([[7.549,0,0],[7.598,0,-.061],[7.65,-.045,-.18],[7.701,-.254,-.225],[7.752,-.374,-.264]].map(p=>at(...p)),.022,'black',8)
 if(!fine)return
 for(const s of sides){
  const start=at(6.11,-.21,.175*s)
  const end=at(7.28,-.21,.175*s)
  rod(start,end,.012,'black',6)
  rod(start,at(6.09,-.35,.182*s),.016,'alloy',8)
  rod(end,at(7.32,-.38,.183*s),.016,'alloy',8)
 }
}

// Tether points for a suited crew member traversing the sill. A pair of
// through-bolts holds each backing plate below the frame's rolled return.
function tieDowns(b,c,front){
 const {rod,box,pipe}=b
 for(const s of sides){
  if(front&&s*Math.sin(c)<0)continue
  const q=c+s*.196
  const at=(t,z,h=0)=>polar(q,5.044+h,z,t)
  if(!b.fine){
   pipe([at(-.252,5.46,-.062),at(-.241,5.46,.119),
    at(.241,5.46,.119),at(.252,5.46,-.062)],.031,'brushed',6)
   continue
  }
  for(const t of [-.252,.252]){
   box(at(t,5.458,-.054),[.118,.116,.137],'titanium',.015,q)
   box(at(t,5.46,.003),[.046,.092,.113],'brushed',.008,q)
   for(const h of [5.42,5.497])rod(at(t,h,.024),at(t,h,.038),.012,'dark',6)
  }
  pipe([at(-.252,5.46),at(-.252,5.46,.083),at(-.224,5.46,.119),
   at(.224,5.46,.119),at(.252,5.46,.083),at(.252,5.46)],.024,'brushed',10)
  rod(at(-.126,5.46,.119),at(.126,5.46,.119),.027,'dark',12)
  for(const t of [-.159,.159])rod(at(t-.016,5.46,.119),at(t+.016,5.46,.119),.028,'accent',10)
 }
}
