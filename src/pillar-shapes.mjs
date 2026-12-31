import {box as B,cyl as C,rod as R,group,lathe,sheet,along,place,loft,stock} from './mesh.mjs'

const {PI,sin,cos}=Math,tau=2*PI,both=[-1,1]
const cloth='dcdcd8',seam='c2c4c2',white='e3e2dc',metal='bdc4c8',bright='b9bdc0',steel='7f7b74'
const dark='2f3438',black='1c1e20',glass='050911',cell='223b60',gold='e8aa42',amber='b86e08'
const spin=(n,fn,a=0)=>{for(let i=0;i<n;i++)group([0,0,0],a+i*tau/n,fn)}
const face=(x,z,fn)=>place([x,0,z],[0,1,0],[0,0,1],[1,0,0],fn)

// Cloth is pulled tight at the ends and along the lapped seam.
function wrap(l,lo,hi,r){
 const n=l?20:48,m=Math.ceil((hi-lo)*(l?9:32))
 if(l===2)return lathe([[lo,r],[hi,r]],cloth,12)
 const point=(j,i)=>{
  const t=i/m,a=tau*j/n,z=lo+t*(hi-lo)
  const tension=Math.min(1,10*t,10-10*t)*sin(6*a)**2
  const crimp=cos(3*a+21*z+sin(5*a))+.6*sin(9*a-55*z)+.7*sin(5*a+29*z)
  const d=r+.001*tension*(crimp-.48)
  return [d*cos(a),d*sin(a),z]
 }
 sheet(Array.from({length:m+1},(_,i)=>Array.from({length:n+1},(_,j)=>point(j,i))),cloth)
 if(!l)spin(3,()=>{
  B(r,0,(lo+hi)/2,.0018,.008,hi-lo,seam)
  B(r+.0009,-.002,(lo+hi)/2,.0006,.002,hi-lo,cloth)
 })
}

// The collar turns inwards so the same extrusion can nest at any diameter.
export function tube(l){
 if(l===2){
  wrap(l,0,.974,.12)
  return lathe([[.974,.12],[1,.12]],bright,12)
 }
 const n=l?16:36
 wrap(l,0,.974,.12)
 lathe([[.974,.12],[.975,.118],[.978,.118],[.98,.12],[.997,.12],[1,.117],[1,.105]],bright,n)
 lathe([[1,.105],[.999,.103],[.989,.103]],black,n)
 if(!l)spin(12,()=>R([.12,0,.988],[.121,0,.988],.003,steel,6))
}

export function column(l,upper){
 const r=upper?.10:.12,lo=upper?1.37:.30,hi=upper?2.89:1.45
 group([0,0,lo],0,()=>stock(r/.12,hi-lo,()=>tube(l)))
}

export function waist(l){
 const n=l?16:36
 if(l===2)return C(0,0,.30,.17,.24,cloth,12)
 wrap(l,.198,.40,.169)
 const floor=l?.18:.182
 lathe([[.20,0],[.20,.138],[floor,.138],[floor,.155],[.185,.17],[.198,.17]],metal,n)
 lathe([[.40,.17],[.412,.17],[.42,.16],[.42,.132]],bright,n)
 if(l)return
 lathe([[.192,.1702],[.195,.1702]],dark,n)
 lathe([[.30,.169],[.30,.17],[.305,.17],[.305,.169]],seam,n)
 spin(12,()=>C(.146,0,.181,.003,.002,steel,6))
 spin(3,()=>{
  B(.09,0,.197,.064,.09,.006,metal,.004,.002)
  for(const s of both){
   C(.09,.021*s,.191,.015,.006,steel,12,.001)
   C(.09,.021*s,.186,.011,.004,black,12)
   C(.09,.021*s,.183,.009,.002,bright,6)
   for(const t of both)C(.09+.026*t,.038*s,.193,.002,.002,dark,6)
  }
 },PI/3)
}

// The two frames slide on different radii. The outer frame hangs from
// its top edge so that no bracket sweeps through a lower cell.
export function panel(l,upper){
 const z=upper?2.14:1.02,x=upper?.165:.136
 face(x,z,()=>{
  B(0,0,.006,.28,1,.012,metal,l?0:.009,l?0:.001)
  if(l){
   B(0,0,.01275,.252,.968,.0015,cell)
   if(l===2){
    for(let i=-3;i<=3;i++)sheet([i*.121-.002,i*.121+.002].map(y=>[[-.126,y,.0137],[.126,y,.0137]]),metal)
    sheet([-.484,.484].map(y=>[[-.002,y,.014],[.002,y,.014]]),steel)
   }else{
    for(const y of [-.088,-.038,0,.038,.088])B(y,0,.0136,y?.0015:.004,.968,.0002,steel)
    for(let j=-3;j<=3;j++)B(0,j*.121,.01385,.252,.003,.0003,metal)
   }
   return
  }
  for(const s of both){
   B(.136*s,0,.013,.008,.972,.002,bright)
   for(const t of both){
    C(.127*s,.491*t,.0124,.005,.0008,steel,8)
    C(.127*s,.491*t,.0134,.003,.0012,bright,6)
   }
   for(let i=0;i<8;i++){
    const y=(i-3.5)*.121
    B(.063*s,y,.0126,.123,.118,.0012,cell,.006)
    for(const k of both)B((.063+k*.025)*s,y,.0138,.0015,.116,.0004,steel)
    for(let j=-5;j<=5;j++)B(.063*s,y+j*.01,.0134,.122,.0006,.0004,dark)
   }
  }
 })
}

function joint(l,r,z,w){
 const n=l?8:16
 for(const s of both)B(r-.018,s*w,z,.054,.009,2*w,metal,.004,l?0:.002)
 R([r,-w-.009,z],[r,w+.009,z],w*.65,steel,n)
 if(!l)for(const s of both)R([r,s*(w+.009),z],[r,s*(w+.015),z],w*.39,bright,6)
}

export function base(l){
 waist(l)
 if(l===2)return spin(3,()=>{
  B(.175,0,.42,.11,.066,.055,steel)
  B(.14,0,.75,.05,.032,.032,metal)
 })
 const n=l?16:36
 lathe([[.42,.141],[.441,.141],[.446,.132],[.446,.118]],metal,n)
 lathe([[.73,.118],[.73,.134],[.77,.134],[.77,.118]],metal,n)
 spin(3,()=>{
  joint(l,.22,.42,.031)
  joint(l,.16,.75,.018)
  B(.157,0,.438,.066,.075,.036,steel,.006)
  if(l)return R([.173,0,.42],[.201,0,.42],.042,gold,10)
  face(.173,.42,()=>{
   const folds=Array.from({length:8},(_,i)=>Array.from({length:25},(_,j)=>{
    const a=j*tau/24,d=.025+sin(PI*i/7)*(.021+.003*cos(9*a+i*1.2)+.002*sin(3*a-i))
    return [d*cos(a),d*sin(a),i*.004]
   }))
   sheet(folds,gold)
  })
  for(const z of [.736,.764])R([.133,0,z],[.14,0,z],.004,steel,6)
 })
}

// Leave the openings in front of the black baffle clear for the rotating lens.
export function lantern(l){
 const n=l?16:40
 if(l===2){
  lathe([[2.89,.086],[2.89,.122],[2.932,.18],[2.946,.18]],white,12)
  lathe([[3.054,.18],[3.069,.18],[3.098,.114],[3.11,0]],white,12)
  lathe([[2.946,.179],[3.054,.179]],glass,8,-PI/8)
  return spin(8,()=>sheet([2.946,3.054].map(z=>[[.179,-.006,z],[.179,.006,z]]),metal),PI/8)
 }
 lathe([[2.89,.086],[2.89,.122],[2.932,.18],[2.946,.18],[2.946,.155]],white,n)
 lathe([[3.054,.155],[3.054,.18],[3.069,.18],[3.098,.114],[3.11,.056],[3.11,0]],white,n)
 lathe([[2.946,.091],[3.054,.091]],glass,8,-PI/8)
 spin(8,()=>{
  for(const s of both){
   B(.156,s*.053,3,.002,.022,.098,glass)
   B(.156,0,3+s*.0455,.002,.084,.007,glass)
  }
 })
 for(const z of [2.946,3.049])lathe([[z,.177],[z+.005,.177],[z+.005,.156]],bright,n)
 spin(8,()=>{
  B(.165,0,3,.013,.012,.098,metal,l?0:.002)
  if(!l){
   B(.172,0,3,.002,.008,.098,steel)
   for(const z of [2.958,3.042])R([.173,0,z],[.174,0,z],.002,bright,6)
   R([.18,0,3.069],[.114,0,3.098],.0015,cloth,6)
   C(.108,0,3.10,.003,.004,steel,6)
  }
 },PI/8)
 spin(6,()=>{
  along([.143,0,2.915],[.149,0,2.905],()=>{
   C(0,0,.005,.018,.01,steel,l?8:18)
   C(0,0,.011,.013,.003,bright,l?8:18)
   if(!l){
    C(0,0,.013,.0105,.001,'f2f0e6',12)
    spin(3,()=>B(.005,0,.0138,.01,.0008,.0006,steel))
   }
  })
 })
}

export function lens(l){
 face(0,0,()=>{
  const n=l===2?6:l?12:28
  lathe([[.083,.033],[.113,.038],[.145,.038],[.147,.029],[.13,.026]],dark,n)
  lathe([[.13,.026],[.137,0]],'112333',n)
  if(l)return
  lathe([[.116,.038],[.116,.039],[.125,.039],[.125,.038]],bright,n)
  lathe([[.145,.038],[.147,.037],[.148,.033],[.147,.032]],steel,n)
  lathe([[.134,.019],[.14,.015],[.141,0]],glass,n)
  C(-.009,.009,.14,.003,.0006,white,10)
  C(-.003,.012,.1405,.0015,.0006,metal,8)
  spin(8,()=>C(.034,0,.148,.0018,.001,bright,6))
 })
}

export function aerial(l){
 const n=l===2?4:l?8:16
 C(.086,0,3.285,.005,.35,bright,n)
 if(l===2)return
 C(.086,0,3.121,.012,.022,steel,n)
 C(.086,0,3.136,.008,.008,black,n)
 if(!l)for(let i=0;i<4;i++)C(.086,0,3.114+i*.004,.013,.0018,bright,n)
}

export function mast(l){
 lantern(l)
 C(.086,0,3.103,.016,.014,white,l?8:16)
 C(0,0,3.116,.035,.012,steel,l?8:20)
 C(0,0,3.138,.023,.032,amber,l?8:20,l?0:.004)
 if(l===2)return
 lathe([[2.867,.089],[2.867,.102],[2.89,.102]],metal,l?12:32)
 if(!l){
  spin(8,()=>R([.105,0,2.879],[.108,0,2.879],.003,steel,6))
  const cable=[[.132,0,2.9],[.133,0,2.855],[.131,0,2.816],[.12,0,2.775],[.099,0,2.724]]
  for(let i=1;i<cable.length;i++)R(cable[i-1],cable[i],.003,black,8)
  C(.132,0,2.894,.008,.023,bright,12)
  B(.1,0,2.726,.012,.024,.032,steel,.003)
 }
}

export function beacon(l){
 lathe([[3.122,.0235],[3.151,.0235],[3.155,.02],[3.155,0]],amber,l?8:20)
}

export function leg(l){
 const n=l===2?5:l?10:16
 if(l===2)return C(0,0,.5,.027,1,white,n)
 lathe([[0,.025],[.065,.025],[.095,.032],[.53,.032],[.53,.021]],cloth,n)
 lathe([[.53,.021],[.927,.021],[.95,.024],[1,.024]],bright,n)
 for(const z of [.1,.51,.91])lathe([[z,.02],[z,.033],[z+.032,.033],[z+.032,.02]],metal,n)
 if(l)return
 lathe([[.542,.032],[.55,.032],[.55,.021]],black,n)
 lathe([[.556,.021],[.556,.026],[.60,.026],[.60,.021]],steel,n)
 spin(6,()=>B(.032,0,.515,.005,.005,.028,steel))
 spin(4,()=>B(.032,0,.318,.001,.005,.37,seam))
}

export function brace(l){
 const n=l===2?4:l?8:12
 if(l===2)return C(0,0,.5,.012,1,bright,n)
 lathe([[0,.01],[.072,.01],[.085,.016],[.53,.016],[.53,.009],[1,.009]],bright,n)
 if(l)return
 lathe([[.498,.016],[.498,.018],[.544,.018],[.55,.014],[.55,.009]],steel,n)
 lathe([[.95,.009],[.96,.014],[1,.014]],metal,n)
}

// The steering bearing sits above the tread, so its fork can turn through
// a right angle while the radial leg and its brace stay in the same plane.
export function fork(l){
 const n=l===2?5:l?7:16
 C(0,0,.248,.032,.064,steel,n)
 B(0,0,.225,.044,.165,.022,metal,l?0:.007,l?0:.003)
 for(const s of both){
  const edge=l?[[0,.026],[.22,.021]]:[[0,.026],[.044,.017],[.185,.014],[.22,.021]]
  loft(edge.map(([z,w])=>
   [[-w,-.007],[w,-.007],[w,.007],[-w,.007]].map(([x,y])=>[x,y+s*.078,z])),metal)
  if(l===2)continue
  R([0,s*.060,0],[0,s*.09,0],.026,steel,l?6:n)
  if(l)continue
  R([0,s*.090,0],[0,s*.094,0],.017,bright,n)
  R([0,s*.094,0],[0,s*.099,0],.01,steel,6)
  B(0,s*.085,.119,.012,.004,.177,white,.001)
  for(const z of [.04,.197])R([0,s*.087,z],[0,s*.09,z],.0035,steel,6)
 }
 if(l)return
 lathe([[.24,.032],[.24,.036],[.249,.036],[.249,.032]],bright,n)
 lathe([[.25,.032],[.25,.033],[.255,.033],[.255,.032]],black,n)
 spin(6,()=>C(.027,0,.28,.003,.005,bright,6))
}
