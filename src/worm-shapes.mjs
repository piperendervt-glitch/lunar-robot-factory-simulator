import {box as B,cyl as C,rod as R,group,tilt,along,sheet,lathe,loft,facets} from './mesh.mjs'

const both=[-1,1],{PI,sin,cos}=Math,tau=PI*2
const cloth='dcdcd8',seam='c2c4c2',white='f2f0e6',gold='e8aa42',black='1c1e20'
const steel='c3c5c1',alu='bdc4c8',dark='2f3438',rim='b9bdc0',iron='7f7b74'
const fore=(x,y,z,fn)=>along([x,y,z],[x+1,y,z],fn)

// The cloth is pulled tight at its hem, with the longest creases
// fanning out from the four corner fasteners.
function jacket(l,h,w,k,head){
 const n=l?8:head?Math.round(w*205):24,m=l?5:15
 const row=(_,i)=>Array.from({length:n+1},(_,j)=>{
  const u=j/n,v=i/m,s=k*1.7+u*36*w,t=v+.18*sin(3*u+k)
  const a=Math.min(1,14*u,14-14*u),b=Math.min(1,8*v,8-8*v)
  const pull=sin(12*s+17*t)*cos(4*s-6*t)+sin(8*s-21*t)
  const tuck=cos(6*s+9*t+.7*cos(8*t+1.7*k))
  const fold=.0013*sin(4*s+8*t)+.00055*pull+.0005*cos(7*s-11*t)-.0022*tuck**7
  const d=Math.min(.003,a*b*(.0003+fold))
  return [h-.003+d,(w-.003)*(2*u-1),.097+.154*v]
 })
 sheet(Array.from({length:m+1},row),cloth)
 if(l)return
 for(const s of both){
  const z=.174+s*.072,y=(w-.007)*s
  B(h-.0024,0,z,.0018,w*2-.006,.01,seam)
  B(h-.0026,y,.174,.0024,.008,.154,seam)
  const stitches=[]
  const line=(v,z,d,e)=>stitches.push([[0,0],[d,0],[d,e],[0,e]].map(([a,b])=>[h-.00118,v+a,z+b]))
  for(let v=-w+.016;v<w-.018;v+=.006)line(v,z,.0038,.00066)
  for(let v=.111;v<.24;v+=.006)line(y,v,.00066,.0038)
  facets(stitches,iron)
  for(const a of both){
   const v=a*(w-(head||k%2?.017:.034)),z=.174+.061*s
   B(h-.0023,v,z,.003,.014,.014,iron,.002)
   fore(h-.0008,v,z,()=>{
    C(0,0,.00075,.0037,.0015,rim,8)
    C(0,0,.00157,.0016,.0002,dark,6)
   })
  }
 }
}

export function blanket(l,head){
 const h=head?.28:.125,w=head?.15:.12
 if(l===2)B(0,0,.1715,h*2,w*2,.163,cloth)
 else{
  B(0,0,.0935,h*2,w*2,.007,alu,.005)
  for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>jacket(l,i%2?w:h,i%2?h:w,i,head))
  B(0,0,.252,h*2-.003,w*2-.003,.002,iron,.004)
 }
 B(0,0,.2565,h*2,w*2,.007,white,l?0:.005,.0012)
 if(l)return
 for(const s of both){
  B(0,s*(w-.004),.26025,h*2-.014,.005,.0005,alu)
  for(let i=0;i<=(head?5:2);i++){
   const x=(h-.014)*(2*i/(head?5:2)-1)
   C(x,s*(w-.004),.261,.0022,.001,rim,6)
  }
 }
}

// The sleeves must clear the head of the hammer at full stroke.
function guides(l,x,y,s){
 if(l===2)return
 for(const z of [.118,.232])group([x,y,z],s>0?0:PI,()=>{
  B(-.015,0,0,.018,.016,.012,alu)
  lathe([[-.008,.004],[-.008,.009],[.008,.009],[.008,.004],[-.008,.004]],white,l?6:10)
  if(l)return
  B(-.021,0,0,.005,.022,.022,alu,.002)
  for(const a of both)R([-.019,a*.007,0],[-.016,a*.007,0],.0022,iron,6)
  for(const a of both)R([.008,0,a*.0034],[.010,0,a*.0034],.00155,iron,6)
 })
}
export function spike(l){
 const n=l===2?4:l?6:12
 lathe([[0,0],[.019,.003],[.28,.003]],rim,n)
 if(l)return lathe([[.28,.003],[.28,.011],[.35,.011],[.35,0]],alu,n)
 lathe([[.28,.003],[.28,.008],[.283,.011],[.348,.011],[.35,.009],[.35,0]],alu,n)
 for(const z of [.288,.345])lathe([[z,.0111],[z+.002,.0111]],iron,n)
}

function suspension(l,head,x,s){
 const y=head?.15:.12
 if(l===2)return
 tilt([x,y*s,.175],-s*PI/2,()=>{
  if(!l){
   sheet([[-.009,.031],[.003,.033],[.007,.029],[.01,.019]].map(([z,r],i)=>
    Array.from({length:33},(_,j)=>{
     const a=tau*j/32,d=r+.0019*sin(a*9+2*i)+.0012*cos(a*6-4*i)
     return [d*cos(a),d*sin(a),z+.002*cos(5*a+7*i)]
    })),gold)
   C(0,0,.008,.019,.004,iron,16,.001)
  }else C(0,0,.003,.029,.014,gold,8)
  if(head)C(0,0,.0115,.016,.004,rim,l?8:16)
 })
}
export function arm(l){
 B(.035,0,0,.07,.011,.016,alu,l?0:.004,.0015)
 tilt([.07,0,0],-PI/2,()=>{
  C(0,0,.025,.012,.05,steel,l?6:12)
  if(!l)C(0,0,.011,.017,.007,iron,12,.001)
 })
 if(l)return
 tilt([0,0,0],-PI/2,()=>{
  C(0,0,.003,.015,.012,alu,12)
  C(0,0,.0105,.007,.003,rim,6)
 })
}
export function strut(l){
 if(l===2)return C(0,0,.5,.014,1,alu,4)
 const n=l?8:16
 C(0,0,.286,.017,.572,alu,n)
 C(0,0,.786,.013,.428,steel,n)
 if(l)return
 for(const z of [.12,.46,.565,.83])C(0,0,z,.018,.048,z===.565?black:rim,n,.001)
}

export function plate(l,head){
 const w=head?.155:.096,d=head?.139:.111,x=head?.021:-.038,y=head?.016:.002
 B(x,y,.2625,w,d,.005,l===2?alu:iron,l?0:.004)
 if(l===2)return
 const n=l?5:head?21:13
 for(let i=0;i<n;i++)B(x+(w-.01)*(i/(n-1)-.5),y,.267,l?.006:.002,d-.008,.004,alu)
 if(l)return
 for(const s of both){
  B(x,y+s*d/2,.265,w,.004,.006,rim)
  for(const a of both)C(x+a*(w/2-.006),y+s*d/2,.269,.0019,.002,iron,6)
 }
}

// A single set of painted strokes can label all the trailers.
export function bars(n){
 const digits=String(n),scale=digits.length>1?.72:1
 const out=[]
 for(let j=0;j<digits.length;j++){
  const bits=[63,6,91,79,102,109,125,7,127,111][digits[j]]
  for(let i=0;i<7;i++)if(bits&(1<<i)){
   const h=i%3===0
   const x=h?0:i<3?.010:-.010,y=h?i===0?.019:i===3?-.019:0:i===1||i===5?.0095:-.0095
   out.push([.066+x*scale+.021*(j-(digits.length-1)/2),y,.2634,(h?.019:.004)*scale,h?.004:.018])
  }
 }
 return out
}
function label(l){
 B(.066,0,.261,.05,.065,.002,iron,l?0:.003)
 B(.066,0,.2625,.045,.06,.001,white)
 if(l)return
 for(const s of both)for(const t of both)C(.066+s*.018,t*.025,.2635,.0018,.001,iron,6)
}

function eye(l){
 if(l===2)return C(0,0,.012,.025,.024,black,8)
 const n=l?12:32
 lathe([[0,.025],[.023,.025],[.023,.019],[.004,.019],[.004,0]],black,n)
 if(!l){
  for(const z of [.003,.007,.019])lathe([[z,.0252],[z+.001,.0252]],dark,n)
  lathe([[.022,.0246],[.0232,.024],[.0232,.0227]],iron,n)
  // The aperture masks the outer edge of the curved glass.
  const blade=(i,r,a)=>[r*cos(i*tau/9+a),r*sin(i*tau/9+a),.009]
  for(let i=0;i<9;i++)facets([[blade(i,.011,-.43),blade(i,.019,0),
   blade(i+1,.019,0),blade(i+1,.011,-.43)]],i%2?dark:'112333')
 }
 lathe([[.007,.011],[.012,.010],[.013,.008],[.014,.004],[.014,0]],'050911',n)
 if(l)return
 lathe([[.012,.0101],[.0131,.0081]],'204968',12,PI,.86)
 lathe([[.0125,.0099],[.0135,.0075]],alu,6,3.9,.27)
}
export function stereo(l){
 const n=l===2?6:l?10:20
 B(0,0,1.2,.09,.16,.09,white,l?0:.004,.0018)
 for(const s of both)fore(.045,s*.043,1.2,()=>eye(l))
 C(-.018,0,1.345,.0026,.2,rim,n)
 if(l===2)return
 C(-.018,0,1.251,.007,.012,iron,n,.001)
 C(-.018,0,1.26,.004,.006,alu,n)
 B(.027,0,1.152,.031,.022,.006,iron)
 fore(.012,0,1.139,()=>{
  C(0,0,.02,.010,.04,alu,n)
  C(0,0,.044,.011,.008,dark,n)
  C(0,0,.0485,.007,.001,'112333',n)
  if(!l)lathe([[.049,.007],[.05,.008],[.05,.009]],rim,n)
 })
 if(l)return
 B(.0449,0,1.2,.002,.156,.086,'dcdddb')
 B(-.0451,0,1.201,.001,.152,.084,alu)
 for(const s of both){
  for(const z of [1.163,1.237]){
   for(const y of [-.072,-.023,.023,.072])fore(.046*s,y,z,()=>{
    C(0,0,.0004*s,.002,.001,rim,8)
    C(0,0,.00099*s,.001,.0002,black,6)
   })
   for(const x of [-.037,.037])R([x,.08*s,z],[x,.081*s,z],.002,iron,6)
  }
 }
}
function hinge(l){
 const n=l?12:32
 C(0,0,.266,.057,.012,steel,n,l?0:.002)
 C(0,0,.279,.034,.014,iron,n)
 R([0,-.038,.307],[0,.038,.307],.018,alu,n)
 for(const s of both){
  const path=[[.272,.039],[.313,.020],[.324,.012]].map(([z,r])=>
   [[-r,-.004],[r,-.004],[r,.004],[-r,.004]].map(([x,y])=>[x,s*.024+y,z]))
  loft(path,alu)
  tilt([0,s*.029,.307],-s*PI/2,()=>{
   C(0,0,.003,.018,.006,iron,n)
   C(0,0,.008,.011,.004,rim,n)
   if(!l)C(0,0,.012,.006,.004,steel,6)
  })
 }
 if(l)return
 for(let i=0;i<12;i++)group([0,0,.272],tau*i/12,()=>{
  C(.048,0,.0008,.0045,.0016,iron,8)
  C(.048,0,.003,.003,.003,rim,6)
 })
}
function mast(l){
 group([.175,0,0],0,()=>{
  const n=l===2?6:l?12:24
  if(l===2)C(0,0,.7075,.017,.895,alu,n)
  else{
   hinge(l)
   C(0,0,.518,.017,.422,alu,n)
   C(0,0,.942,.017,.426,rim,n)
   C(0,0,.729,.022,.032,alu,n,l?0:.002)
   C(0,0,1.149,.029,.012,iron,n,l?0:.001)
  }
  stereo(l)
  if(l)return
  for(const z of [.329,.709,.748,1.137]){
   C(0,0,z,.0185,.006,iron,n)
   B(-.019,0,z,.012,.013,.006,alu,.001)
  }
  // Leave a slack service loop behind the hinge so the loom can
  // follow the mast if it folds flat against the roof.
  const cable=[[-.048,1.205],[-.056,1.20],[-.059,1.19],[-.059,1.176],[-.055,1.164],[-.048,1.15],[-.022,1.125],
   [-.022,.748],[-.024,.735],[-.024,.722],[-.022,.708],[-.022,.334],
   [-.027,.315],[-.041,.319],[-.056,.308],[-.063,.286],[-.063,.265]]
  sheet(cable.map(([x,z],i)=>{
   const [a,b]=cable[i-1]||cable[i],[c,d]=cable[i+1]||cable[i]
   const r=.0027/Math.hypot(c-a,d-b)
   return Array.from({length:11},(_,j)=>[x+r*(d-b)*cos(j*tau/10),.0027*sin(j*tau/10),z-r*(c-a)*cos(j*tau/10)])
  }),black)
  C(-.063,0,.264,.006,.008,steel,10)
  fore(-.051,0,1.205,()=>C(0,0,.003,.007,.006,iron,12))
 })
}

function loop(l,x,y,z,r){
 tilt([x,y,z],PI/2,()=>{
  B(0,-r,0,.033,.004,.013,alu,l?0:.002)
  lathe([[-.003,r-.003],[-.003,r],[.003,r],[.003,r-.003],[-.003,r-.003]],steel,l?8:20)
 })
}
function nose(l){
 if(l===2)return
 for(const s of both){
  fore(.432,.068*s,.195,()=>{
   const n=l?10:20
   C(0,0,.005,.023,.01,iron,n)
   C(0,0,.013,.019,.006,dark,n)
   C(0,0,.017,.015,.002,white,n)
   if(l)return
   lathe([[.013,.019],[.02,.019],[.021,.018],[.021,.015],[.018,.015]],rim,n)
   for(let i=-2;i<=2;i++)B(i*.004,0,.0183,.0008,.021,.0006,alu)
  })
  loop(l,s>0?-.088:.395,.074,.274,.013)
 }
 fore(.435,0,.16,()=>{
  B(0,0,.001,.067,.042,.01,alu,.003)
  tilt([0,0,.023],PI/2,()=>lathe([[-.005,.014],[-.005,.021],[.005,.021],[.005,.014],[-.005,.014]],steel,l?10:24))
  if(!l)for(const s of both)for(const t of both)C(.025*s,.013*t,.007,.0035,.003,iron,6)
 })
 if(l)return
 B(.306,0,.261,.095,.208,.002,alu,.006)
 B(.306,0,.2626,.088,.201,.0012,'e3e2dc',.005)
 for(const s of both){
  for(let i=-1;i<=1;i++)C(.306+s*.037,.093*i,.264,.0026,.0016,iron,6)
  B(.262,s*.062,.264,.011,.028,.004,rim,.001)
  R([.262,s*.062-.017,.267],[.262,s*.062+.017,.267],.0027,iron,8)
 }
}

export function body(l,head,closed=true){
 group([head?.155:0,0,0],0,()=>blanket(l,head))
 if(closed)plate(l,head)
 C(-.087,-.075,.264,.0055,.008,black,l?6:12)
 for(const s of both){
  guides(l,-.145,(head?.11:.1)*s,-1)
  guides(l,head?.455:.145,(head?.11:.1)*s,1)
  for(const x of head?[-.02,.36]:[-.053619])suspension(l,head,x,s)
 }
 if(head){
  mast(l)
  nose(l)
 }else label(l)
}

// The spokes lie just inside the outer lip, leaving room for the drive.
export function wheel(l,big=false){
 const r=big?.2:.13,b=big?.06:.04,n=big?14:12,m=big?30:24,h=r*.28
 const at=(count,fn)=>{
  for(let i=0;i<count;i++)group([0,0,0],tau*i/count,fn)
 }
 tilt([0,0,0],-PI/2,()=>{
  if(l===2){
   const p=[[-b,r],[b,r],[b,r*.94],[-b,r*.94]]
   if(big)p.push(p[0])
   lathe(p,iron,big?16:12)
   C(0,0,0,h,2*b,alu,big?8:6)
   at(big?n:6,()=>sheet([h*.9,r*.95].map(x=>[[x,.04*r,.75*b],[x,-.04*r,.75*b]]),alu))
   return
  }
  const q=r*.966,u=r*.938,t=.76*b
  if(l){
   lathe([[-b,u],[-b,q],[b,q],[b,u],[-b,u]],iron,m)
   at(m,()=>sheet([-b,b].map(z=>[[q,-r*.016,z],[r,0,z],[q,r*.016,z]]),steel))
   at(n,()=>B((h+u)/2,0,t,u-h+.002,r*.047,b*.11,alu))
   lathe([[-b,0],[-b,h],[b*.87,h],[b,.65*h],[b,0]],alu,big?20:12)
   return
  }
  const v=m*2
  lathe([[-b+.001,q],[b-.001,q]],iron,v)
  lathe([[b-.001,q],[b,q-.001],[b,u],[-b,u],[-b,q-.001],[-b+.001,q]],steel,v)
  at(m,()=>{
   // The web tapers out to the polished cutting edge.
   const blade=z=>[[q-.0002,-r*.014,z],[r,-r*.006,z],[r,r*.006,z],[q-.0002,r*.014,z]]
   loft([blade(-b),blade(b)],rim)
  })
  at(n,()=>{
   const spoke=(x,w)=>[[x,-w,t-.05*b],[x,w,t-.05*b],[x,w,t+.05*b],[x,-w,t+.05*b]]
   loft([spoke(h-.0005,.04*r),spoke(h+.037*r,.021*r),spoke(u-.03*r,.018*r),spoke(u+.0004,.032*r)],alu)
  })
  lathe([[-b,0],[-b,h*.56],[-.83*b,.74*h],[.5*b,.74*h],[.5*b,h],[.835*b,h]],iron,m)
  lathe([[.835*b,h],[.87*b,h-.001],[.87*b,h*.705],[.89*b,.705*h],[b,h*.58],[b,0]],steel,m)
  at(n,()=>{
   C(.85*h,0,.889*b,.063*h,.038*b,iron,8)
   C(.85*h,0,.926*b,.049*h,.036*b,rim,6)
  })
 })
}

// Folds in the foil are pinched into the two metal shoulders.
function cuff(z,r,d){
 sheet([0,.32,.67,1].map((v,i)=>Array.from({length:33},(_,j)=>{
  const a=j*tau/32,t=sin(v*PI),k=r+t*(.0023+.0016*sin(a*11+5*i)+.001*cos(7*a+i))
  return [k*cos(a),k*sin(a),z+v*d+.0008*t*sin(9*a+1.3*i)]
 })),gold)
}
export function root(l){
 fore(0,0,0,()=>{
  if(l===2)return lathe([[0,.052],[.019,.038]],gold,8)
  if(l){
   lathe([[0,.052],[.012,.052],[.012,.04]],gold,12)
   lathe([[.012,.041],[.019,.041],[.019,.034]],alu,12)
   return
  }
  cuff(-.007,.051,.018)
  lathe([[.011,.052],[.013,.052],[.013,.041],[.018,.041],[.019,.04],[.019,.032]],rim,28)
  lathe([[.0135,.0411],[.015,.0411]],iron,28)
  for(let i=0;i<8;i++)group([0,0,0],i*PI/4,()=>C(.047,0,.014,.002,.002,steel,6))
 })
}

export function socket(l){
 fore(0,0,0,()=>{
  if(l===2)return lathe([[.06,0],[0,.075],[.06,.051]],iron,8)
  if(l){
   lathe([[.05,0],[.05,.027],[0,.065]],dark,12)
   lathe([[0,.065],[0,.075],[.049,.052]],steel,12)
   lathe([[.049,.052],[.0628,.052]],gold,12)
   return
  }
  const n=32
  lathe([[.06,0],[.06,.024],[.046,.024],[.046,.029]],black,n)
  lathe([[.046,.029],[.041,.029],[.041,.034],[.045,.034]],iron,n)
  lathe([[.045,.034],[.042,.05],[.005,.071],[0,.071]],steel,n)
  lathe([[0,.071],[0,.074],[.001,.075],[.005,.075],[.006,.074],[.006,.072]],rim,n)
  lathe([[.006,.072],[.042,.053],[.049,.053]],alu,n)
  lathe([[.049,.053],[.05,.055],[.052,.055],[.052,.053]],steel,n)
  cuff(.052,.053,.0108)
 })
 if(l===2)return
 for(const s of both)B(.003,s*.012,.075,.011,.005,.012,alu)
 R([-.002,-.016,.080],[-.002,.016,.080],.0029,rim,l?6:12)
 if(!l)for(const s of both)R([-.002,s*.015,.08],[-.002,s*.0165,.08],.0023,iron,6)
}

export function lid(l){
 if(l)return fore(0,0,0,()=>C(0,0,-.0025,.074,.004,alu,l===2?8:12))
 fore(0,0,0,()=>{
  lathe([[-.006,0],[-.005,.065],[-.004,.073],[-.003,.074],[0,.074],[0,.071]],alu,32)
  lathe([[0,.071],[-.002,.069],[-.003,.065],[-.004,0]],steel,32)
  lathe([[-.002,.069],[-.0005,.068],[-.0005,.066],[-.003,.066]],iron,32)
 })
 B(-.0025,0,.076,.004,.016,.008,rim)
 R([-.002,-.009,.08],[-.002,.009,.08],.0042,steel,12)
 for(const s of both)B(-.002,s*.006,-.075,.004,.004,.007,alu)
}

export function cone(l){
 fore(0,0,0,()=>{
  const n=l===2?8:l?12:32
  if(l===2)return lathe([[0,.0375],[.08,.0225],[.08,0]],steel,n)
  lathe([[0,.027],[0,.0375]],seam,n)
  lathe([[0,.0375],[.077,.0225]],rim,n)
  lathe([[.077,.0225],[.08,.0225],[.08,0]],black,n)
  lathe([[0,.0375],[.012,.042],[.012,.035]],'292622',n)
  if(l)return
  lathe([[.075,.023],[.076,.023]],iron,n)
  for(let i=0;i<8;i++)group([0,0,0],tau*i/8,()=>{
   R([.032,0,.022],[.034,0,.022],.0027,black,8)
   fore(.034,0,.022,()=>lathe([[0,.0024],[.0014,.002],[.0021,0]],steel,8))
  })
  // A few fibres have caught on the cone as the seal retracts.
  for(let i=0;i<144;i++)group([0,0,0],tau*i/144,()=>{
   const z=.013+.0015*cos(29*i),r=.043+.0012*sin(17*i),y=.0018*sin(3*i)
   sheet([[[.0376,-.0009,0],[.0376,.0009,0]],[[r,y-.0006,z],[r,y+.0005,z]]],
    ['292622','5c5a56','292622','7f7b74','292622','b77943','292622'][i%7])
  })
 })
}

// The ends turn under one another to cover the wedge between bent folds.
export function ridge(l,i=0,start=false,end=false){
 const d=l===2?.11:.025,lap=l===2?.005:.0015
 const a=start?0:-lap,b=end?d:d+lap
 if(l===2)return fore(0,0,0,()=>lathe([[a,.0375],[b,.0375]],cloth,8))
 const n=l?8:22
 const profile=l?[[a,.031],[.003,.034],[.0125,.0375],[.022,.034],[b,.031]]:
  [[a,.031],[.003,.033],[.010,.036],[.0125,.0375],[.015,.036],[.022,.033],[b,.031]]
 const wrap=profile.map(([x,r],k)=>Array.from({length:n+1},(_,j)=>{
  const u=tau*j/n,p=sin(6*u+.84*i+1.9*k),q=cos(9*u+2.4*i-.53*k)
  const s=l||!k||k===6?0:.00075*(p+.65*q)
  const h=r+s*(k===3?.38:1)
  return [x+s,h*cos(u),h*sin(u)]
 }))
 const j=Math.ceil(.57*n),k=Math.floor(.93*n)
 sheet(wrap.map(row=>row.slice(0,j+1)),cloth)
 sheet(wrap.map(row=>row.slice(j,k+1)),seam)
 sheet(wrap.map(row=>row.slice(k)),cloth)
}
export function hose(l){
 const n=l===2?5:22
 for(let i=0;i<n;i++)group([.55*i/n,0,0],0,()=>ridge(l,i,i===0,i===n-1))
}
