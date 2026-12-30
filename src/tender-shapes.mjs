import {box as B,cyl as C,rod as R,group,tilt,lathe,sheet,along,loft,facets} from './mesh.mjs'

const {sin,cos,PI}=Math,tau=2*PI,both=[-1,1]
const white='f2f0e6',paint='e3e2dc',cloth='dcdcd8',seam='c2c4c2',gold='e8aa42'
const alu='bdc4c8',steel='c3c5c1',rim='b9bdc0',iron='7f7b74',dark='2f3438',black='1c1e20'
const fore=(x,y,z,fn)=>along([x,y,z],[x+1,y,z],fn)
const spin=(n,fn)=>{for(let i=0;i<n;i++)group([0,0,0],tau*i/n,fn)}
function bolt(x,y,z,r=.003){
 C(x,y,z+.0008,r,.0016,steel,8)
 C(x,y,z+.00165,r*.48,.0002,dark,6)
}

// A common diagonal divides the web. Only the inside of each cutout has
// a return, so the triangular openings go right through both faces.
function truss(l,w,n){
 const b=w/n,d=.038,u=l?1:4
 const outer=[[0,0],[b,0],[0,d]],inner=[[.005,.004],[b-.038,.004],[.005,d-.004]]
 const corners=inner.map(([x,z],i)=>{
  const [a,h]=inner[(i+2)%3],[c,k]=inner[(i+1)%3]
  const t=i===2?.14:.09,v=i===1?.14:.09
  return Array.from({length:u+1},(_,j)=>{
   const p=t*(1-j/u)**2,q=v*(j/u)**2
   return [x+(a-x)*p+(c-x)*q,z+(h-z)*p+(k-z)*q]
  })
 })
 for(let i=0;i<n;i++)for(const s of both){
  const x=-w/2+b*(s>0?i:i+1),z=s>0?.426:.464
  const point=([a,h],y)=>[x+s*a,y,z+s*h]
  for(const y of [0,.012]){
   const faces=[]
   for(let k=0;k<3;k++){
    const j=(k+1)%3,p=point(outer[k],y),q=corners[k]
    faces.push([p,point(outer[j],y),point(corners[j][0],y),point(q[u],y)])
    for(let m=0;m<u;m++)faces.push([p,point(q[m+1],y),point(q[m],y)])
   }
   facets(y?faces.map(f=>f.reverse()):faces,white)
  }
  const edge=corners.flat()
  edge.push(edge[0])
  sheet([.012,0].map(y=>edge.map(p=>point(p,y))),paint)
 }
 if(!l)for(let i=0;i<=n;i++)bolt((i/n-.5)*(w-.022),.006,.47,.0023)
}

export function board(l){
 if(l===2)return B(0,0,.445,1.5,.90,.05,paint)
 B(0,0,.467,1.5,.90,.006,white)
 for(let i=0;i<4;i++){
  const w=i%2?.876:1.5
  group([0,0,0],i*PI/2,()=>group([0,i%2?-.75:-.45,0],0,()=>{
   truss(l,w,i%2?6:10)
   B(0,.011,.423,w,.022,.006,white)
  }))
 }
 for(let i=-2;i<=2;i++){
  B(.25*i,0,.445,.009,.876,.038,paint)
  if(!l)B(.25*i,0,.423,.03,.856,.006,alu,.002)
 }
}

// Tension drops between the straps. Leave the stitched edges at the
// nominal size and take the folds out of the cloth allowance inside.
function blanket(l,x,y,k){
 const m=l?4:12,n=l?8:Math.ceil(y*110)
 const row=(_,i)=>Array.from({length:n+1},(_,j)=>{
  const u=j/n,v=i/m,a=2*y*u,b=.194*v
  const tug=Math.min(1,15*u,15-15*u,9*v,9-9*v)
  const f=sin(49*a-34*b+k)+.6*cos(76*a+52*b)+sin(103*a+63*b+2*sin(32*b))
  const p=cos(47*a+31*b+2*cos(16*a-20*b))
  const d=.003+tug*(.001*f+.0029*p**8)
  return [x-d,(y-.003)*(2*u-1),.223+b]
 })
 sheet(Array.from({length:m+1},row),cloth)
 for(const s of both){
  const z=.32+s*.093
  B(x-.002,0,z,.003,2*y-.004,.009,seam)
  B(x-.002,s*(y-.006),.32,.003,.011,.194,seam)
  if(l)continue
  const stitches=[]
  for(let j=-y+.012;j<y-.012;j+=.007)
   stitches.push([[j,z],[j+.004,z],[j+.004,z+.0007],[j,z+.0007]].map(([a,b])=>[x,a,b]))
  facets(stitches,iron)
  for(const t of both)fore(x-.001,t*(y-.015),.32+s*.081,()=>{
   B(0,0,0,.017,.017,.002,iron,.002)
   bolt(0,0,.001)
  })
 }
}

export function battery(l){
 if(l===2)return B(0,0,.32,.70,.46,.20,cloth)
 B(0,0,.222,.7,.46,.004,paint,.005)
 B(0,0,.418,.7,.46,.004,alu,.005)
 for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>blanket(l,i%2?.23:.35,i%2?.35:.23,i))
 for(const s of both)tilt([0,.23*s,.351],-s*PI/2,()=>{
  B(0,0,.001,.53,.083,.004,alu,l?0:.006)
  B(0,0,.004,.52,.075,.003,white,l?0:.004)
  if(l)return
  for(let i=-12;i<=12;i++)B(i*.019,0,.007,.002,.064,.003,white)
  for(const t of both){
   B(t*.281,-s*.046,.004,.033,.047,.01,alu,.002)
   R([t*.301,-s*.029,.01],[t*.261,-s*.029,.01],.005,iron,10)
   for(const a of both)bolt(.249*t,.029*a,.0055)
  }
 })
}

function foil(r,d){
 sheet(Array.from({length:6},(_,i)=>Array.from({length:33},(_,j)=>{
  const a=tau*j/32,b=sin(PI*i/5)
  const k=r+b*(.0012+.0024*cos(9*a+2*i)+.0013*sin(7*a-i))
  return [k*cos(a),k*sin(a),d*i/5+.001*b*sin(5*a+2*i)]
 })),gold)
}

function knuckle(l){
 if(l===2)return B(0,-.045,.444,.065,.14,.036,paint)
 const n=l?10:24
 loft([[-.105,.067],[0,.043],[.022,.037]].map(([y,w])=>
  [[-w,.425],[-w,.463],[w,.463],[w,.425]].map(([x,z])=>[x,y,z])),paint)
 C(0,0,.44,.035,.044,iron,n)
 C(0,0,.468,.045,.012,alu,n,l?0:.002)
 if(l)return
 lathe([[.474,.038],[.478,.032],[.478,0]],steel,n)
 lathe([[.478,.017],[.48,.017],[.48,0]],iron,n)
 spin(8,()=>bolt(.039,0,.474))
 for(const s of both){
  R([.029*s,-.09,.461],[.022*s,-.033,.469],.006,alu,8)
  C(.047*s,-.072,.465,.006,.004,iron,6)
 }
}

export function steer(l){
 // The crosshead fits in the 20 mm above the tread, even at full lock.
 B(0,-.034,.21,.041,.094,.012,alu,l?0:.006,l?0:.002)
 if(l===2)return B(0,-.074,.10,.034,.015,.208,iron)
 const n=l?8:20
 C(0,0,.22,.017,.013,steel,n)
 loft([[-.026,.018],[0,.036],[.048,.019],[.161,.015],[.209,.021]].map(([z,w])=>
  [[-w,-.084],[w,-.084],[w,-.066],[-w,-.066]].map(([x,y])=>[x,y,z])),alu)
 tilt([0,-.085,0],-PI/2,()=>{
  C(0,0,.014,.028,.032,iron,n)
  if(l)return C(0,0,.015,.036,.013,gold,n)
  group([0,0,.001],0,()=>foil(.037,.022))
  C(0,0,-.002,.038,.006,steel,n,.001)
  C(0,0,-.006,.024,.004,iron,n)
  C(0,0,-.011,.016,.006,rim,6)
 })
 if(l)return
 B(0,-.085,.127,.012,.004,.145,paint,.001)
 for(const z of [.056,.195])R([0,-.087,z],[0,-.09,z],.003,iron,6)
}

export function saddle(l){
 if(l===2)return B(0,0,-.135,.188,.069,.05,dark)
 tilt([0,0,0],PI/2,()=>{
  const arc=(p,c)=>lathe(p,c,l?7:18,-PI/2-.94,1.88)
  arc([[-.036,.135],[-.036,.143],[.036,.143],[.036,.135]],alu)
  arc([[-.036,.135],[-.036,.13],[.036,.13],[.036,.135]],black)
  if(!l)for(const s of both)arc([[s*.03,.13],[s*.03,.1297],[s*.026,.1297],[s*.026,.13]],'292622')
 })
 B(0,0,-.156,.221,.072,.008,paint)
 for(const s of both){
  B(s*.102,0,-.123,.012,.069,.062,paint)
  if(l)continue
  B(0,s*.03,-.145,.062,.012,.014,paint)
  for(const t of both){
   bolt(s*.087,t*.026,-.152)
   R([.072*s,.028*t,-.151],[.101*s,.028*t,-.117],.0045,alu,6)
  }
 }
}

function rack(l){
 for(const s of both){
  group([0,.18*s,0],0,()=>saddle(l))
  if(l===2)continue
  B(.075,.133*s,-.117,.017,.01,.086,alu)
  R([.075,.125*s,-.075],[.075,.141*s,-.075],.009,iron,l?6:12)
 }
}
export function lock(l){
 for(const s of both)group([0,.133*s,0],0,()=>{
  if(l===2)return B(-.038,0,.046,.08,.008,.012,steel)
  loft([[0,0,.008],[-.006,.047,.007],[-.043,.094,.007],[-.083,.096,.008]].map(([x,z,w])=>
   [[-w,-.004],[w,-.004],[w,.004],[-w,.004]].map(([a,b])=>[x+a,b,z])),steel)
  B(-.075,0,.09,.023,.008,.009,black)
  if(l)return
  B(-.075,0,.101,.041,.011,.006,alu,.002)
  R([0,s*.007,0],[0,s*.011,0],.004,rim,6)
  R([-.009,0,.045],[-.035,0,.088],.004,iron,8)
 })
}
