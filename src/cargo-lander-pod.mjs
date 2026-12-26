// Pressurised cargo pods. The four small sockets on the crown mate with
// the moving spreader. Outboard shoes take the launch restraints.
const {sin,cos,PI,abs,max,min,sign,exp}=Math
const half=PI/2, sides=[-1,1], boundaries=[.31,1.03,1.87,2.61,3.43]
const along=j=>j%2?.93:1.83
const width=j=>2*along(j)+.38*half

// Arc length on the blanket neutral surface. Adjacent sheets meet at
// 45 degrees on each shoulder, even when their tessellations differ.
function shell(j,u,z,r){
 const s=width(j)*(u-.5),k=along(j),a=sign(s)*max(0,abs(s)-k)/.38
 const x=along(j+1)+r*cos(a),y=min(k,max(-k,s))+r*sin(a)
 return [[x,y,z],[-y,x,z],[-x,-y,z],[y,-x,z]][j]
}

// Swept rounded rectangle with separate normals across the milling
// shoulders. Corners and flats use different subdivisions.
function rim(b,x,y,r,z,t,h,m,place,cap=false,n=b.fine?8:3){
 const ring=(i,d,w)=>{
  const j=Math.floor(i/(n+1))%4
  const a=(j+(i%(n+1))/n)*half
  return place((j===0||j===3?x:-x)+d*cos(a),(j<2?y:-y)+d*sin(a),w)
 }
 const count=4*(n+1)
 b.grid(count,1,(u,v,i)=>b.vert(ring(i,v?t:r,v?h:z),m))
 if(cap)b.grid(count,1,(u,v,i)=>b.vert(v?place(0,0,h):ring(i,t,h),m))
}

function wraps(b,j,id){
 const w=width(j),nx=b.fine?(j%2?62:77):5,free=j===(id?1:3)
 if(!b.fine){
  for(const [lo,hi,r,m] of [[.084,.31,.408,'gold'],[.31,3.43,.399,'quilt']]){
   b.grid(nx,1,(u,v,i)=>{
    const a=.38*PI/4/w
    u=[0,a*.5,a,1-a,1-a*.5,1][i]
    b.vert(shell(j,u,v?hi:lo,r),m,1,(j+u)/4,(4*id+v)/8)
   })
  }
  if(!(j%2))b.rod([j?-1.353:1.353,-1.45,.32],[j?-1.353:1.353,-1.45,3.45],.031,'dark',6)
  return
 }
 // Structural liner visible inside the tiny gaps between overlapping skins.
 b.grid(18,1,(u,v)=>b.vert(shell(j,u,v?3.445:.08,free?.312:.37),'dark'))
 const phase=8.47*id+3.9*j
 // The bottom edge turns back 13 mm over the top of the previous
 // sheet. A shallow crown between hems keeps the large panels taut.
 const bow=(u,k)=>k===1||k===3?
   sin(u*PI)*(.006*sin(w*u*4.3+phase+k)+.004*sin(w*u*8+phase-2*k)-.007):0
 for(let k=0;k<4;k++){
  const seed=phase+2.41*k
  const tint=(id?[.984,1.022,.982,1.017]:[1.020,.981,1.016,.985])[k]
  b.grid(nx,12,(u,_,i,h)=>{
   const v=[0,0,.009,.025,.063,.14,.32,.55,.76,.90,.968,.989,1][h]
   const z0=boundaries[k]+bow(u,k),z1=boundaries[k+1]+bow(u,k+1)
   const z=z0+(z1-z0)*v+(h===0?.002:h===1?-.002:0)
   const x=w*u,s=sin(PI*u),pull=sin(PI*v)
   const corner=exp(-(((min(x,w-x)-.416)/.205)**2))
   const tension=pull*(.0075+s*(.0014*sin(3*x+seed+v)+.0009*cos(7*x-3*v+seed)))
   const pleat=.0024*sin(24*x+seed+4*v+sin(9*x+phase))+.0014*cos(15*x-7*v+phase)
   const gather=abs(2*v-1)**2
   const ridge=pleat*s*(gather+.57*corner)*min(1,12*v,12*(1-v))
   const d=h===0?.004:h===1?.017:h===2?.018:h===3?.015:
     .004+tension+ridge+(h===4?.004:h===11?.0015:0)
   b.vert(shell(j,u,z,.38+d),'quilt',tint,(u+j)/4,(v+k+id*4)/8)
  })
 }
 // Flexible apron between lower skin and structural foot ring.
 b.grid(nx,6,(u,v)=>{
  const x=w*u
  const crease=sin(x*23+phase+5*v+sin(11*x))+cos(43*x-7*v+phase)
  const r=.393+sin(PI*v)*(.018+.01*crease*sin(u*PI))
  b.vert(shell(j,u,.082+.235*v,r),'gold',.8+.19*sin(PI*v))
 })
}

function access(b,id,mark){
 const {rod,box,fine}=b
 const dir=id?-1:1
 const p=(u,v,d)=>[dir*(-.05-u),dir*d,1.68+v]
 // A seal, a bevel on the coaming and an inset removable cover.
 const lip=(r,z,t,h,m,cap=false)=>rim(b,.354,.72,r,z,t,h,m,p,cap,fine?9:2)
 if(!fine){
  lip(.24,2.207,.22,2.265,'paint',true)
  return
 }
 lip(.244,2.195,.242,2.249,'titanium')
 lip(.242,2.249,.22,2.265,'steel')
 lip(.22,2.265,.159,2.265,'paint')
 lip(.159,2.265,.14,2.252,'steel')
 lip(.14,2.252,.124,2.252,'rubber')
 lip(.124,2.252,.103,2.266,'ivory',true)
 const pin=(x,y,r,d,e,m,n=6)=>rod(p(x,y,d),p(x,y,e),r,m,n)
 for(const s of sides){
  for(let i=-3;i<=3;i++)pin(.543*s,i*.224,.014,2.264,2.274,'steel')
  for(let i=-2;i<=2;i++)pin(.154*i,.908*s,.014,2.264,2.274,'steel')
  const v=s*.533
  for(const t of sides){
   box(p(t*.494,v,2.274),[.229,.022,.106],'steel',.008)
   pin(t*.42,v,.021,2.284,2.296,'dark')
  }
  rod(p(-.551,v-.108,2.275),p(-.551,v+.108,2.275),.024,'dark',12)
  rod(p(-.551,v-.049,2.275),p(-.551,v+.049,2.275),.025,'alloy',12)
  box(p(.525,v+.06,2.29),[.062,.018,.17],'dark',.006)
  box(p(.525,v+.113,2.299),[.047,.002,.042],'accent',.0008)
  box(p(.32,s*.117,2.28),[.047,.03,.065],'dark',.006)
 }
 rod(p(.32,-.117,2.287),p(.32,.117,2.287),.013,'steel',12)
 // Flush optical inspection port and retaining ring.
 for(const [r,z,h,m] of [[.21,2.265,2.277,'alloy'],[.165,2.277,2.288,'black'],
  [.144,2.288,2.292,'steel'],[.125,2.292,2.294,'glass']])pin(0,.409,r,z,h,m,40)
 for(let i=0;i<10;i++){
  const a=PI*i/5
  pin(.188*cos(a),.409+.188*sin(a),.011,2.277,2.283,'dark')
 }
 for(const side of sides){
  for(const y of [-.76,-.27,.212,.755])pin(.374*side,y,.013,2.266,2.271,'titanium')
  box(p(side*.306,-.401,2.269),[.065,.006,.019],'accent',.002)
 }
 box(p(0,-.401,2.268),[.465,.004,.015],'alloy',.001)
 mark(b,p(0,-.171,2.268),half*dir,.392,.226,id?'02':'01')
}

// The two umbilical connectors sit behind a small hinged service
// panel at the upper end of the vertical loom. Its perimeter traps
// the cut edge of the blanket. A foil boot covers the lower elbow.
function terminal(b,s,id,mark){
 const {box,rod,fine}=b
 const y=-.854,z=2.72
 const pt=(r,h,t)=>[s*r,y+t,z+h]
 const layer=(r,d,w,h,m,e)=>box(pt(r,0,0),[d,w,h],m,e)
 layer(1.324,.036,.895,.692,'alloy',.013)
 if(!fine)return
 layer(1.345,.012,.826,.623,'black',.005)
 layer(1.354,.013,.807,.609,'paint',.006)
 for(const t of sides){
  for(const v of [-1,0,1]){
   const x=.358*t,h=v*.25
   rod(pt(1.36,h,x),pt(1.368,h,x),.012,'dark',6)
  }
  box(pt(1.368,.307,t*.235),[.034,.153,.048],'brushed',.009)
  rod(pt(1.374,.309,t*.235-.064),pt(1.374,.309,t*.235+.064),.017,'dark',10)
  box(pt(1.367,-.295,t*.25),[.03,.064,.096],'alloy',.008)
  box(pt(1.382,-.31,t*.25),[.008,.052,.025],'accent',.003)
 }
 for(let j=0;j<5;j++)box(pt(1.367,.074+.033*j,0),[.018,.536,.012],'alloy',.003)
 mark(b,pt(1.362,-.09,0),s>0?0:PI,.243,.153,id?'02':'01')
 for(const h of [-.091,.092]){
  const a=pt(1.357,h,-.613),c=pt(1.357,h,-.409)
  rod(a,c,.025,'carbon',10)
  rod(pt(1.354,h,-.507),pt(1.354,h,-.429),.043,'brushed',6)
 }
 b.grid(18,12,(u,v)=>{
  const rise=.294*v+.281
  const d=.017*sin(11*u+4*v)+.033*sin(PI*u)
  b.vert([s*(1.329+.012*sin(15*v)*sin(PI*u)+d),-1.802+.47*u+.053*v,rise],'silver')
 },s<0)
 for(const h of [1.03,2.61]){
  const stop=h===1.03?1.42:1.054
  box([s*1.326,stop,h],[.026,.177,.191],'binder',.012)
  box([s*1.335,stop,h],[.019,.123,.175],'dark',.009)
  box([s*1.34,stop,h],[.019,.093,.157],'brushed',.007)
  rod([s*1.344,stop,h],[s*1.361,stop,h],.025,'alloy',8)
 }
}

function loom(b,s){
 const p=(y,z,x=1.362)=>[s*x,y,z]
 for(const [a,r,m] of [[-.061,.022,'steel'],[0,.018,'black'],[.043,.012,'black'],[.076,.009,'alloy']]){
  const y=-1.45+a
  b.pipe([p(y-.14,.233,1.315),p(y-.14,.332),p(y-.121,.39),p(y,.575),
   p(y,2.948),p(y+.105,3.117),p(y+.122,3.19),p(y+.122,3.473),p(y+.122,3.49,1.304)],r,m,10)
  if(a<0)for(const z of [.61,2.864]){
   b.rod(p(y,z),p(y,z+.072),.03,'dark',6)
   b.rod(p(y,z+.06),p(y,z+.082),.031,'alloy',12)
  }
 }
 for(const z of [.713,1.873,2.783]){
  b.box(p(-1.45,z,1.33),[.05,.231,.068],'steel',.01)
  b.box(p(-1.45,z,1.39),[.015,.237,.036],'alloy',.005)
  for(const t of sides)b.rod(p(-1.45+t*.102,z,1.334),p(-1.45+t*.102,z,1.4),.013,'dark',6)
 }
}

// An exposed load ring traps the turned edge of the thermal jacket.
// The fasteners pinch the hem against the ring every 37 cm.
function crown(b,id,band){
 const {box,rod}=b
 band(.407,3.559,.37,3.568,'brushed')
 band(.37,3.568,.354,3.558,'dark')
 for(let j=0;j<4;j++){
  const w=width(j),n=j%2?7:11
  b.grid(n*4,5,(u,_,i,k)=>{
   const x=u*w,fold=sin(x*14+id+2*j)+.45*cos(x*35+j)
   const puff=sin(u*n*PI)**2
   const r=[.354,.331,.276,.206,.165,.146][k]
   const z=[3.558,3.57,3.576,3.572,3.566,3.551][k]+
    (.004*fold*sin(PI*u)+.008*puff)*sin(k*PI/5)
   // The enamel retainer follows the rolled cross section. Small
   // puckers under its edge do not continue across the top of the ring.
   const p=shell(j,u,z,r),out=shell(j,u,z,r+1)
   const a=[.35,.15,.026,-.051,-.17,-.48][k],t=1/Math.hypot(1,a)
   b.vert(p,'paint',[.74,.88,.92,.89,.81,.59][k],0,0,
    [(out[0]-p[0])*a*t,(out[1]-p[1])*a*t,t])
  })
  for(let k=1;k<n;k++){
   const [x,y]=shell(j,k/n,0,.27)
   rod([x,y,3.565],[x,y,3.584],.024,'alloy',8,.021)
   rod([x,y,3.584],[x,y,3.588],.012,'dark',6)
  }
 }
 band(.151,3.546,.139,3.575,'alloy')
 band(.139,3.575,.084,3.575,'steel')
 band(.084,3.575,.071,3.556,'dark')
 // Draw a single top sheet taut between the ring, the inspection
 // coaming and the four sockets. Leave a rubbed halo at each socket.
 band(.071,3.556,.067,3.543,'dark',true)
 b.grid(14,26,(u,v,i,j)=>{
  const y=j===0?-1.901:j===26?1.901:1.83*(j-13)/12
  const x=(u*2-1)*(j===0||j===26?.93:1.001)
  const dx=abs(x)-.55,dy=abs(y)-.72
  const r=Math.hypot(dx,dy),pin=exp(-((r/.31)**2))
  const edge=sin(PI*u)*sin(PI*v),lip=sin(PI*u*6+id+3*v)*cos(15*v+x)
  const draw=.004*lip+.005*sin(13*x+id)*cos(5*y+id)
  const z=3.556+edge*(.004+draw)-.01*pin
  // Resolve only the broad dip around each socket in the cover normal.
  const sx=-.028*dx*sign(x)*pin,sy=-.028*dy*sign(y)*pin
  const t=1/Math.hypot(1,sx,sy)
  b.vert([x,y,z],'binder',.76+.023*lip-.18*pin-.048*id,y+4.89*id,.236+.158*x,[sx*t,sy*t,t])
 })
 // The two lids are mounted a quarter turn apart. The shoulders stop
 // short of the lifting eyes and leave room for a folding handle.
 const dir=id?1:-1
 const at=(x,y,z)=>id?[x,y,z]:[-y,x,z]
 const lid=(r,z,t,h,m,cap=false)=>rim(b,.498,.244,r,z,t,h,m,at,cap,6)
 lid(.248,3.545,.215,3.57,'titanium')
 lid(.215,3.57,.157,3.579,'brushed')
 lid(.157,3.579,.143,3.568,'black')
 lid(.143,3.568,.125,3.58,'ivory',true)
 for(const s of sides){
  const x=s*.374
  for(const [y,m] of [[-.401,'steel'],[.401,'dark']]){
   box(at(x,y,3.579),[.128,.126,.02],m,.005)
   rod(at(x-.083,y,3.584),at(x+.083,y,3.584),.016,y>0?'brushed':'dark',12)
  }
  for(const y of [-.19,0,.19])rod(at(s*.669,y,3.567),at(s*.669,y,3.581),.017,'dark',6)
  box(at(s*.269,0,3.582),id?[.049,.501,.012]:[.501,.049,.012],'paint',.005)
  box(at(s*.099,0,3.588),[.043,.043,.019],'dark',.004)
 }
 rod(at(-.101,0,3.59),at(.101,0,3.59),.01,'brushed',10)
 // Cable boot where the side harness turns inboard. Two lines terminate
 // under the service lid, routed clear of the lifting shoe recesses.
 box([.928*dir,-1.34,3.575],[.17,.3,.04],'alloy',.012)
 for(const d of [-.031,.031]){
  const p=(x,y)=>[dir*(x+d),y-d,3.575]
  b.pipe([p(.933,-1.32),p(.933,-.462),p(.88,-.343),p(.752,-.29),p(id?.61:.39,-.29)],
   .014,d<0?'dark':'brushed',10)
  box([dir*.933,d<0?-.97:-.54,3.575],[.16,.046,.042],'alloy',.009)
 }
}

// The spreader's shoe lands on the central key, flush with the four
// castings. The dark annulus is a 31 mm deep recess round that key.
function eye(b,x,y,id){
 const at=(q,r,z)=>[x+r*cos(q),y+r*sin(q),z]
 const lip=(r,z,t,h,m)=>b.grid(32,1,(u,v)=>b.vert(at(2*PI*u,v?t:r,v?h:z),m))
 lip(.222,3.545,.195,3.566,'alloy')
 lip(.195,3.566,.183,3.593,'brushed')
 lip(.183,3.593,.142,3.593,'steel')
 lip(.142,3.593,.136,3.562,'titanium')
 lip(.136,3.562,.035,3.562,'black')
 b.box([x,y,3.579],[.152,.152,.04],'dark',.008)
 b.box([x,y,3.599],[.063,.108,.002],'accent',.0008)
 for(let j=0;j<4;j++){
  const q=j*half
  b.rod(at(q,.164,3.592),at(q,.164,3.599),.013,'dark',6)
  // Sweeps left by the rotating latch strip the anodised collar.
  b.grid(7,1,(u,v,i)=>{
   const a=q+.146+u*(.83+.22*cos(j+x+id))
   const r=.158+.008*sin(j+y*4)+.004*sin(i*13+x)+.017*(1-v)*sin(PI*u)
   b.vert(at(a,r,3.594),'chrome',.67+.3*sin(PI*u))
  })
 }
}

export function cargo(b,id,mark){
 const {fine,rod,box}=b
 for(let j=0;j<4;j++)wraps(b,j,id)
 const band=(r,z,t,h,m,cap=false)=>rim(b,.93,1.83,r,z,t,h,m,(...p)=>p,cap)
 band(.44,.004,.44,.094,'alloy')
 band(0,.004,.44,.004,'dark')
 box([0,0,.011],[1.89,3.69,.018],'alloy',.006)
 band(.438,3.417,.438,3.532,'paint')
 band(.438,3.532,.405,3.56,'ivory',!fine)
 if(fine){
  band(.44,.094,.387,.108,'steel')
  band(.397,.298,.397,.322,'steel')
  band(.397,1.854,.397,1.884,'alloy')
  band(.397,1.884,.378,1.89,'steel')
  band(.384,3.402,.438,3.417,'steel')
  band(.442,3.424,.442,3.446,'dark')
  crown(b,id,band)
 }
 for(const s of sides){
  if(s===(id?1:-1))terminal(b,s,id,mark)
  if(fine){
   loom(b,s)
   for(const z of [.36,3.379])for(const y of sides){
    box([s*1.325,1.808*y,z],[.048,.109,.104],'ivory',.008)
    rod([s*1.347,1.808*y,z],[s*1.361,1.808*y,z],.019,'alloy',6)
    box([s*.91,2.225*y,z],[.109,.048,.104],'ivory',.008)
    rod([s*.91,2.247*y,z],[s*.91,2.261*y,z],.019,'alloy',6)
   }
  }
  for(const t of sides){
   const x=s*.55,y=t*.72
   if(fine)eye(b,x,y,id)
   else box([x,y,3.574],[.293,.276,.052],'steel')
   for(const z of [.082,3.507]){
    box([s*(fine?1.266:1.27),t*2.05,z],[.26,.224,.164],'alloy',.03)
    box([s*.986,t*(fine?2.197:2.201),z],[.249,.198,.164],'steel',.024)
    if(fine){
     box([s*1.395,t*2.05,z],[.01,.131,.076],'rubber',.004)
     box([s*.986,t*2.295,z],[.133,.01,.076],'dark',.004)
     box([s*1.172,t*2.14,z],[.202,.245,.143],'titanium',.017,s*t*PI/4)
     for(const k of sides)rod([s*1.395,t*2.05+.083*k,z],[s*1.4,t*2.05+.083*k,z],.013,'steel',6)
    }
   }
   if(!fine)continue
   mark(b,[s*1.371,t*1.689,3.489],s>0?0:PI,.299,.082,'LIFT')
  }
 }
 access(b,id,mark)
}
