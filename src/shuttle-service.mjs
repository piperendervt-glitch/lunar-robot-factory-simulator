import {basis,mix,plus} from './cargo-lander-geometry.mjs'
import {tank} from './cargo-lander-tanks.mjs'
import {CREW_LABELS} from './cargo-lander-finish.mjs'

const {PI,sin,cos,abs,hypot}=Math,tau=2*PI
const radial=q=>(r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]
const sides=[-1,1]
export const TANKS=Array.from({length:8},(_,i)=>{
 const q=i*PI/4,h=i%2===1,[x,y]=radial(q)(h?3.6:3.97,0)
 return {x,y,z:h?3:2.98,r:h?1.48:1.06,length:h?3.48:2.44,fluid:h?'LH2':'LOX'}
})

function vessel(b,t,q){
 const {x,y,z,r,length,fluid}=t,foil=fluid==='LH2'
 const bottom=z-length/2,top=z+length/2
 // Select the L27 foil cut for the hydrogen jacket. Terminate the
 // original through-studs on the S04 keel and the underside of its deck.
 if(b.fine){
  // Keep all the samples across the lap and every tie-down vertex.
  // On the smooth shoulders thin the longitudes and meridians only.
  const jacket=(nx,ny,sample)=>{
   const indices=(n,skip)=>Array.from({length:n+1},(_,i)=>i).filter(i=>!skip(i))
   const X=indices(nx,i=>Math.abs(i-nx/2)>8&&i>0&&i<nx&&Math.abs(i-nx/2)%3===0)
   const Y=indices(ny,j=>j>3&&j<ny-3&&j%3===1)
   b.grid(X.length-1,Y.length-1,(u,v,i,j)=>sample(X[i]/nx,Y[j]/ny,X[i],Y[j]))
  }
  tank({...b,grid:jacket,rod:(a,c,...rest)=>{
   if(c[0]===x&&c[1]===y){
    if(c[2]===6.17)c=[x,y,4.95]
    if(c[2]===2.27)c=[x,y,bottom-.17]
   }
   b.rod(a,c,...rest)
  }},{x,y,z,r,length,fluid:foil?'CH4':fluid},q)
 }else{
  const n=foil?20:16
  b.grid(n,11,(u,v,i,j)=>{
   const a=q+tau*u,h=(j<=5?j-5:j-6)*PI/10,d=(r+.024)*cos(h)
   b.vert([x+d*cos(a),y+d*sin(a),z+(j<=5?-1:1)*(length/2-r)+r*sin(h)],
    foil?'gore':'silk',1,(u-.5)*tau*r,h*r)
  })
  b.rod([x,y,top-.1],[x,y,4.95],.12,'alloy',6)
 }
 const at=radial(q),d=hypot(x,y),lo=bottom-.155
 const tube=[at(d,bottom-.055),at(d,lo),at(d-.11,lo-.025),at(d-.54,lo-.025),
  at(2.1,1.8),at(1.73,2.31),at(1.36,2.42)]
 b.pipe(tube,foil?.098:.076,foil?'silver':'brushed',12)
 if(!b.fine)return
 for(const k of [2,3,4,5]){
  const a=tube[k],c=tube[k+1]
  b.rod(a,mix(a,c,.11),foil?.12:.099,'dark',10)
  b.rod(mix(a,c,.11),mix(a,c,.145),foil?.115:.094,'steel',12)
 }
 for(const s of sides){
  const support=at(d,lo,s*.064)
  b.rod(support,at(foil?4.26:4.16,1.52,s*(foil?1.64:1.85)),.052,'dark')
  b.rod(at(d,lo,s*.08),at(d,lo,s*.21),.083,'brushed')
 }
}

function truss(b,q){
 const {rod,box,pipe,fine}=b,at=radial(q),hd=at(5.28,4.62)
 const foot=s=>at(4.26,1.52,s*1.64)
 // Carry the transverse member around the spherical head. A straight
 // chord at this height would pass through the pressure vessel.
 pipe([foot(-1),at(4.696,1.52,-.581),at(4.696,1.52,.581),foot(1)],.077,'dark',8)
 for(const s of sides){
  const lower=foot(s),top=at(4.55,4.93,s*1.68)
  const bay=radial(q+s*PI/2)(4.26,1.52,-s*1.64)
  rod(lower,top,.069,'brushed',10)
  if(s===1)rod(lower,bay,.068,'dark',8)
  rod(lower,at(5.014,4.79,s*.812),.051,'alloy',8)
  rod(at(4.97,4.84,s*.79),hd,.107,'brushed',10)
  if(!fine){
   const wire=t=>plus(mix(lower,top,t),at(.084,0,s*.136))
   rod(wire(.045),wire(.92),.058,'brushed',6)
   continue
  }
  box(lower,[.26,.23,.22],'alloy',.024,q)
  box(top,[.28,.32,.2],'steel',.02,q)
  for(const t of [.04,.48,.9])rod(mix(lower,top,t),mix(lower,top,t+.049),.086,'dark',10)
  const stay=at(4.85,4.89,s*.27)
  rod(stay,at(5.25,4.62,s*.26),.119,'titanium',12)
  // Cryogenic vent and clipped instrument leads on the two stringers.
  for(const i of [0,1,2]){
   const shift=[.049,.118,.169][i]
   const g=f=>plus(mix(lower,top,f),at(.072,0,s*shift))
   pipe([at(3.91,1.46,1.36*s),g(.047),g(.18),plus(g(.42),at(.04,0)),g(.59),
    g(.91),at(4.44,4.96,s*1.91)],i===0?.032:.018,['brushed','black','steel'][i],6)
  }
  for(const f of [.09,.32,.61,.85])box(plus(mix(lower,top,f),at(.09,0,s*.09)),[.081,.27,.043],'alloy',.008,q)
 }
}

// A turned section, shared by the jets, rangefinder and filling couplers.
// Each band has one finish all the way round its circumference.
export function barrel(b,A,B,profile,n=16){
 const [u,v,w]=basis(A,B)
 const on=(h,r=0,a=0)=>plus(plus(plus(A,w,h),u,r*cos(a)),v,r*sin(a))
 for(let k=1;k<profile.length;k++){
  const [h,r]=profile[k-1],[z,d,m]=profile[k],l=hypot(z-h,d-r)
  b.grid(n,1,(x,t)=>{
   const a=x*tau,f=(z-h)/l
   const normal=plus(plus(w.map(v=>v*(r-d)/l),u,f*cos(a)),v,f*sin(a))
   b.vert(t?on(z,d,a):on(h,r,a),m,1,a*(d+r)*.5,t?z:h,normal)
  })
 }
 return on
}

function jet(b,p,dir,k){
 const [,,axis]=basis([0,0,0],dir),end=plus(p,axis,.4*k)
 if(!b.fine){
  b.rod(p,end,.086*k,'titanium',8,.146*k,false)
  b.rod(end,mix(p,end,1.006),.14*k,'black',8)
  return
 }
 const profile=[[-.045,.156],[.016,.156,'dark'],[.032,.126,'brushed'],[.035,.083,'titanium'],
  [.104,.072,'temper'],[.148,.066,'blueHeat'],[.212,.088,'bronze'],[.296,.116,'titanium'],
  [.366,.139,'straw'],[.381,.148,'brushed'],[.4,.148,'temper'],[.4,.139,'steel'],
  [.309,.11,'soot'],[.232,.079,'temper'],[.161,.045,'char'],[.155,0,'black']]
 barrel(b,p,end,profile.map(([h,r,m])=>[h*k,r*k,m]),k>1?24:14)
}

function jets(b,q){
 const {fine,box,rod,pipe}=b,at=radial(q),forward=cos(q)>0
 const c=6.53,h=5.06
 for(const s of sides){
  rod(at(4.88,5.09,.58*s),at(c,5.13,.22*s),.082,'alloy',8,.065)
  rod(at(5.25,4.62,.245*s),at(c,4.99,.22*s),.055,'brushed',8)
  if(fine){
   pipe([at(4.91,5.1,.33*s),at(5.32,5.195,.36*s),at(6.18,5.204,.15*s),
    at(c,5.14,.16*s)],.029,s<0?'black':'steel',8)
   for(const r of [5.24,5.81,6.12])box(at(r,5.095),[.072,1.08-(r-5.24)*.42,.121],'dark',.018,q)
  }
 }
 box(at(c,.316+h),[.336,.432,.022],'ivory',.006,q)
 if(fine){
  // Two bowed supply lines arrive on the back face of the block.
  for(const s of sides){
   pipe([at(5.12,5.139,s*.16),at(5.428,5.212,s*.156),at(5.68,5.237,s*.147),
    at(5.99,5.208,s*.115),at(6.16,5.22,s*.121),at(6.242,5.172,s*.12)],.034,s<0?'steel':'gold',8)
   for(const r of [5.43,5.94])box(at(r,5.208,s*.139),[.063,.099,.123],'brushed',.008,q)
   rod(at(6.106,5.221,s*.125),at(6.21,5.221,s*.125),.059,'titanium',10)
  }
  // Recessed 38 mm work lights. The split optic washes the two
  // window posts and the identification panel above the recess.
  for(const t of [-.248,.248]){
   box(at(c-.28,h+.309,t),[.084,.069,.025],'alloy',.006,q)
   rod(at(c-.28,h+.322,t),at(c-.28,h+.331,t),.019,'ivory',6)
  }
  const warn=CREW_LABELS.indexOf('CAUTION')
  b.grid(1,1,(u,v)=>b.vert(at(c+(v-.5)*.103,h+.329,(.5-u)*.394),'ink',1,u,1-(warn+1-v)/CREW_LABELS.length))
 }
 box(at(c,h),fine?[.69,.89,.61]:[.657,.795,.569],'silver',.084,q)
 jet(b,at(c+.32,h-.04),[cos(q),sin(q),-.18],1)
 const s=Math.sign(sin(q))
 jet(b,at(c,h,-s*.42),forward?[.999,-.0436,0]:at(0,0,-s),forward?1.42:.95)
 jet(b,at(c,h,s*.42),at(0,.08,s),.94)
 jet(b,at(c,h-.29),at(.21,-1),.84)
 if(!fine){
  box(at(c+.35,h+.209),[.023,.486,.12],'ivory',0,q)
  return
 }
 for(const t of [-.31,.31]){
  box(at(c,h+.294,t),[.61,.043,.04],'brushed',.007,q)
  box(at(c+.326,h,t),[.042,.044,.52],'dark',.008,q)
 }
 box(at(c+.35,h+.209),[.023,.486,.12],'ivory',.006,q)
 mark(b,at(c+.364,h+.21),q,.44,.1,'CAUTION')
}

export function mark(b,p,q,w,h,label){
 const j=CREW_LABELS.indexOf(label)
 b.grid(1,1,(u,v)=>b.vert(plus(p,radial(q)(0,(v-.5)*h,(u-.5)*w)),'ink',1,u,1-(j+1-v)/CREW_LABELS.length))
}

function fill(b){
 const q=PI/2,at=radial(q),{box,fine,rod,pipe}=b
 box(at(4.611,1.48),[.452,1.21,.68],'silver',.035,q)
 box(at(4.841,1.48),[.042,1.178,.656],'paint',.014,q)
 if(fine){
  // Captive cable and a guarded shutoff at each fill coupling.
  for(const k of sides){
   box(at(4.614,1.461,.6*k),[.451,.041,.487],'dark',.008,q)
   for(const z of [1.28,1.66])rod(at(4.786,z,.583*k),at(4.786,z,.643*k),.029,'brushed',6)
   pipe([at(4.632,1.211,k*.47),at(4.701,1.103,k*.513),at(4.894,1.153,k*.526),
    at(4.987,1.297,k*.441),at(5,1.461,k*.394)],.011,'steel',6)
   box(at(4.881,1.741,.287*k),[.047,.348,.062],'brushed',.01,q)
   rod(at(4.364,1.498,k*.51),at(4.36,1.811,k*.458),.048,'carbon',10)
  }
  box(at(4.984,1.505),[.054,.038,.461],'alloy',.007,q)
  box(at(4.903,1.718),[.173,.043,.04],'steel',.007,q)
  box(at(4.903,1.292),[.173,.043,.04],'steel',.007,q)
 }
 for(const s of sides){
  const t=s*.286,A=at(4.855,1.5,t),B=at(5.09,1.5,t)
  if(fine){
   const on=barrel(b,A,B,[[0,.219],[.032,.219,'dark'],[.044,.196,'brushed'],[.044,.163,'titanium'],
    [.111,.163,'alloy'],[.111,.18,'steel'],[.163,.18,'brushed'],[.184,.161,'titanium'],
    [.184,.126,'black'],[.154,.119,'steel'],[.126,.082,'dark'],[.125,0,'rubber']],28)
   for(let k=0;k<8;k++)rod(on(.032,.194,k*PI/4),on(.053,.194,k*PI/4),.013,'alloy',6)
   box(at(5.058,1.49,t),[.044,.18,.046],'accent',.006,q)
   for(const d of [-1,1])rod(at(4.86,1.48+d*.27,.54*s),at(4.879,1.48+d*.27,.54*s),.019,'steel',6)
  }else rod(A,B,.17,'dark',8)
  pipe([at(4.56,1.51,t),at(4.33,1.51,2*t),at(3.97,1.43,2*t),at(3.68,1.43)],.081,'silver',10)
  rod(at(4.51,1.49,t),at(4.17,1.52,s*1.855),.063,'steel',8)
 }
 if(fine)mark(b,at(4.866,1.217),q,.49,.113,'CAUTION')
}

export function service(b){
 const {fine,rod,box}=b
 for(const [i,t] of TANKS.entries()){
  const q=i*PI/4
  vessel(b,t,q)
  if(i%2){truss(b,q);jets(b,q)}
 }
 fill(b)
 // Thrust cylinder behind the tanks and lapped copper drip shield.
 rod([0,0,2.53],[0,0,4.98],1.75,'copper',fine?40:12,1.9,false)
 rod([0,0,4.89],[0,0,5.14],4.91,'dark',fine?72:32)
 for(let i=0;i<8;i++){
  const q=i*PI/4
  b.grid(fine?45:6,fine?9:1,(u,v)=>{
   const a=q+(u-.5)*PI/4
   const fold=fine?.008*sin(37*u+7*v+i)+.005*cos(91*u-4*v+i):0
   b.vert(radial(a)(4.979+fold,4.834+.364*v),'flashing',1,u+.17*i,v)
  })
  if(fine){
   box(radial(q+PI/8)(4.982,5.02),[.084,.063,.374],'brushed',.01,q+PI/8)
   const at=radial(q)
   rod(at(2,4.83),at(4.93,4.83),.082,'black',10)
   // Folded seam and a bolted cleat at every blanket join. Run the
   // oxidiser vent down the inner face of the bearer.
   for(const t of [-1.49,-.53,.53,1.49]){
    const a=radial(q+t/5)
    box(a(4.998,5.189),[.066,.097,.088],'titanium',.009,q+t/5)
    rod(a(5.029,5.188),a(5.042,5.188),.021,'steel',6)
   }
   if(i%2===0){
    for(const s of sides){
     b.pipe([at(3.971,4.475),at(4.016,4.574,s*.224),at(4.293,4.64,s*.764),
      at(4.382,4.655,s*1.176),at(4.399,4.8,s*1.604)],.039,'brushed',8)
     rod(at(3.971,4.426),at(4.07,4.802,s*1.352),.057,'titanium',10)
     box(at(4.07,4.828,s*1.352),[.22,.17,.135],'steel',.023,q)
    }
    rod(at(3.97,4.546),at(3.97,4.718),.154,'gold',16)
    rod(at(3.97,4.696),at(3.97,4.749),.17,'brushed',16)
   }
  }
 }
 for(const h of [4.83,5.19])rod([0,0,h-.015],[0,0,h+.02],5.002,'brushed',fine?96:36,5.002,false)
}
