// L27 descent stage. The three shield sectors have actual apertures so
// that the chamber closures remain visible through the nozzle throats.
import {mix} from './cargo-lander-geometry.mjs'
const {cos,sin,PI,atan2,sqrt,min,abs}=Math
const tau=PI*2
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i))
const radial=([x,y,z])=>(a,r,h,t=0)=>[x+r*cos(a)-t*sin(a),y+r*sin(a)+t*cos(a),z+h]

// Revolve a section in (radius, height) order, from the inner edge on
// the underside towards the outer lip and back over its rolled top.
function turn(b,p,profile,m,n=64){
 b.grid(n,profile.length-1,(u,v,i,j)=>{
  const [r,h]=profile[j]
  b.vert(p(tau*u,r,h),m,1,u*tau*r,h)
 })
}
function binding(b,p,r,h,d,m){
 turn(b,p,[[r-d,h],[r-.56*d,h-d],[r+.56*d,h-d],[r+d,h],[r+.56*d,h+d],[r-d,h+d]],m)
}

function shieldSector(b,origin){
 const p=radial(origin),q=atan2(origin[1],origin[0])
 // Stop each gore at the first intersection with the perimeter or
 // a radial bulkhead. The neighbouring sector shares this trim.
 const R=Math.hypot(origin[0],origin[1])
 const limit=a=>{
  const rim=sqrt(2.812**2-(R*sin(a))**2)-R*cos(a)
  return abs(a)>PI/3?min(rim,R*sin(PI/3)/sin(abs(a)-PI/3)):rim
 }
 turn(b,p,[[.38,.813],[.93,.826],[.98,.912]],'black')
 // The folded fabric boot allows gimbal travel. Wrinkles radiate from
 // the inner clamp, with a second, lower seam under the silver tape.
 b.grid(96,8,(u,v)=>{
  const a=u*tau+q,r=.381+.557*v
  const crease=.022*sin(23*a+1.4*v)+.013*cos(37*a-3*v+sin(8*a))
  const h=.789+.023*v+sin(v*PI)*(crease-.027)
  b.vert(p(a,r,h),'char',.6+.4*sin(v*PI),a*.64,r)
 })
 binding(b,p,.406,.784,.022,'brushed')
 binding(b,p,.937,.813,.026,'steel')
 around(18,(a,i)=>{
  const c=p(a,.882,.805)
  b.box(c,[.137,.063,.052],i%3?'alloy':'brushed',.009,a)
  b.rod(c,p(a,.882,.767),.018,'steel',6)
 })
 // Individually lapped, quilted aprons. The inner third is a copper
 // heat barrier, with cooler silver foil on the outer lobes.
 for(let j=0;j<12;j++){
  const start=(j-6)*PI/6
  const point=(u,v,depth=0)=>{
   const a=start+u*PI/6,r=.914+(limit(a)-.914)*v
   const fine=.009*cos(47*a+19*v+q)+.012*sin(22*v+17*a+sin(29*a))
   const sag=sin(PI*v)*sin(PI*u)*(.031+fine)
   return p(a+q,r,.843+.064*v-sag+depth)
  }
  for(const part of [0,1])b.grid(8,5,(u,v)=>{
   const k=part?.32+.68*v:.32*v
   const c=point(u,k,part?0:-.014)
   b.vert(c,part?(j===4||j===7?'char':'silver'):'copper',
    .78+.22*sin(PI*u),c[0],c[1])
  })
  // Hem turned up under the next foil sheet. Seal the overlap rather
  // than leaving a gap in the shadow cast by the shield.
  b.grid(8,1,(u,v)=>b.vert(point(u,.32,-.014*(1-v)),'titanium'),true)
  b.grid(1,8,(u,v)=>{
   const c=point(.042*u,v,-.024)
   b.vert(c,'titanium')
  })
  if(j%2===0)for(let i=2;i<8;i++){
   const v=i/8
   b.rod(point(.021,v,-.016),point(.021,v,-.032),.012,'brushed',6)
  }
 }
 // Paired coolant feeds emerge through insulated glands.
 for(const s of [-1,1]){
  const axis=q+s*.64
  const seq=[[.591,.762],[.961,.741],[1.038,.763],[1.19,.812],[1.278,.885]]
  const path=seq.map(([r,h])=>p(axis,r,h))
  b.pipe(path,.037,'brushed',10)
  b.pipe(seq.map(([r,h])=>p(axis,r,h,.071*s)),.019,'dark',8)
  for(const i of [1,3]){
   const [r,h]=seq[i]
   b.box(p(axis,r,h+.023,.036*s),[.05,.185,.142],'alloy',.011,axis)
   b.rod(p(axis,r,h-.051,.104*s),p(axis,r,h-.035,.104*s),.018,'steel',6)
  }
 }
}

export function shield(b,engines){
 const p=radial([0,0,0])
 if(!b.fine){
  turn(b,p,[[0,2.106],[2.812,2.106],[2.812,2.184]],'silver',18)
  return
 }
 turn(b,p,[[2.744,2.109],[2.8,2.109],[2.812,2.123],[2.812,2.188]],'brushed',96)
 for(const origin of engines)shieldSector(b,origin)
 // Three short armoured seams over the common bulkheads.
 for(const [x,y] of engines){
  const a=atan2(y,x)+PI/3
  const c=(r,h)=>p(a,r,h)
  b.pipe([c(.12,2.094),c(.694,2.083),c(1.96,2.089),c(2.79,2.119)],.036,'dark',8)
  for(let i=0;i<8;i++){
   const r=.232+i*.347
   b.box(c(r,2.087),[.064,.145,.068],'brushed',.01,a)
   b.rod(c(r,2.04),c(r,2.059),.021,'alloy',6)
  }
 }
 b.rod([0,0,2.055],[0,0,2.116],.191,'alloy',32)
 b.rod([0,0,2.041],[0,0,2.055],.151,'dark',32)
}

// Real recesses in the injector face. Each port's annular land blends
// from a circular chamfer into the four edges of its sector.
function injector(b,p){
 const h=.930
 b.rod(p(0,0,h+.021),p(0,0,h+.047),.261,'rubber',40)
 b.rod(p(0,0,h),p(0,0,h+.018),.046,'brushed',32)
 for(const [count,r,t] of [[8,.046,.114],[14,.114,.204]]){
  around(count,a=>{
   const center=(r+t)*.5
   b.grid(16,3,(u,v,i,j)=>{
    const k=u*tau,dx=cos(k),dy=sin(k)
    if(j===3){
     const edge=.5/Math.max(abs(dx),abs(dy))
     b.vert(p(a+tau/count*dy*edge,center+(t-r)*dx*edge,h),'alloy')
    }else{
     const d=[.012,.012,.018][j]
     b.vert(p(a,center+d*dx,h+[.026,.004,0][j],d*dy),'polished',[.09,.28,1][j])
    }
   })
  })
 }
}

// One hydraulic ram with a fork on the shield and a pinned socket on
// the thrust collar. The secondary line bends clear of the gland.
function actuator(b,p,a){
 const A=p(a,.519,.687),B=p(a,.782,.719)
 const line=t=>mix(A,B,t)
 b.rod(A,B,.033,'chrome',12)
 if(!b.fine)return
 b.rod(line(.41),line(.89),.064,'brushed',16)
 b.rod(line(.33),line(.42),.074,'dark',12)
 b.rod(line(.337),line(.365),.075,'steel',12)
 b.ball(A,.067,'steel',10)
 b.ball(B,.072,'alloy',10)
 for(const s of [-1,1]){
  b.box(p(a,.49,.687,s*.064),[.137,.025,.116],'alloy',.009,a)
  b.rod(A,p(a,.519,.687,s*.086),.028,'chrome',12)
  b.rod(p(a,.519,.687,s*.086),p(a,.519,.687,s*.099),.017,'dark',6)
  b.box(p(a,.782,.761,s*.068),[.123,.029,.157],'brushed',.012,a)
  b.rod(B,p(a,.782,.719,s*.099),.032,'steel',12)
  b.rod(p(a,.782,.719,s*.099),p(a,.782,.719,s*.113),.021,'dark',6)
 }
 b.pipe([p(a,.655,.65),p(a,.692,.619),p(a,.81,.638),p(a,.846,.676),p(a,.846,.79)],.012,'steel',6)
}

export function engine(b,origin){
 const p=radial(origin)
 if(!b.fine){
  turn(b,p,[[.73,0],[.666,.303],[.513,.588],[.256,.918]],'alloy',12)
  turn(b,p,[[0,.951],[.206,.951],[.478,.588],[.632,.303],[.692,0],[.73,0]],'titanium',12)
  around(3,a=>actuator(b,p,a))
  return
 }
 // Regenerative passages run from the rolled exit lip to the throat.
 // Four samples per channel preserve the highlights and the narrow
 // oxidised grooves. Heat colours interpolate along the meridian.
 const skin=[
  [.73,0,'titanium',.82],[.727,.077,'polished',.95],[.706,.19,'steel',.96],
  [.668,.315,'straw',1],[.614,.439,'straw',.86],[.536,.568,'blueHeat',1],
  [.441,.681,'blueHeat',.73],[.344,.769,'soot',.96],[.271,.835,'titanium',1.05],
  [.238,.894,'alloy',.86],[.238,.962,'titanium',.76]]
 b.grid(288,skin.length-1,(u,v,i,j)=>{
  const [r,h,m,value]=skin[j],k=i%4
  const a=tau*u+.013*sin(PI*v)
  const line=[.006,0,-.002,0][k]
  const heat=1+.077*sin(a*9+13*h)+.062*cos(a*27-9*h)
  b.vert(p(a,r-.039+line,h),m,value*heat*[.35,.91,1,.91][k],a*r,h)
 },true)
 b.grid(120,8,(u,v,i,j)=>{
  const [r,h]=skin[j],a=tau*u
  b.vert(p(a,r+.004*(i%2),h),j<3?'polished':j<6?'titanium':'blueHeat',i%2?1:.62)
 })
 turn(b,p,[[.687,.019],[.689,0],[.734,0],[.741,.008],[.741,.042],[.729,.052]],'steel',80)
 binding(b,p,.729,.083,.014,'brushed')
 binding(b,p,.67,.315,.019,'steel')
 binding(b,p,.54,.568,.016,'brushed')
 turn(b,p,[[.433,.661],[.476,.661],[.482,.679],[.438,.719],[.383,.719]],'alloy')
 injector(b,p)
 around(3,a=>{
  actuator(b,p,a+.1)
  const q=a+.82
  const path=skin.slice(0,8).map(([r,h])=>p(q+.18*h,r+.034,h+.043))
  path[0]=p(q,.732,.036)
  b.pipe(path,.022,'steel',10)
  for(const i of [1,3,5]){
   const [r,h]=skin[i]
   b.box(p(q+.18*h,r+.02,h+.037),[.092,.08,.038],'alloy',.008,q+.18*h)
  }
 })
}
