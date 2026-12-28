// A glasshouse of the projected base from inside: the cap of the outside
// model with its own ribs, beds one can walk between, and a tree to sit
// under. Forward is +y, away from the lock. Origin in the middle of the floor.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,white,rnd,reseed,leaf,potAt,mug,ball,pipe,picture,both,TAU} from './kit.mjs'
import {glazing} from '../../src/future-glazing.mjs'
import {domeSpec} from '../../src/future-dome-spec.mjs'
const {sin,cos,PI,abs,sqrt,hypot,max,min,atan2}=Math
const cap=domeSpec.radius,drop=cap-domeSpec.height,roof=r=>sqrt(cap*cap-r*r)-drop
const grid=glazing(),Y0=-11.88
const DZ=.025
function shell(){
 C(0,0,-.1,13.66,.2,M.floor,96)
 // The outside model draws the same ring and cap in its own light. These
 // are their inner faces, a few millimetres nearer, in the light of the beds.
 lathe([[.36,14.3],[.36,13.60],[.33,13.56],[-.02,13.56]],M.enamelGrey,96)
 const at0=([x,y,z])=>[x,y,z-DZ]
 for(const [a,b] of grid.edges)R(at0(grid.points[a]),at0(grid.points[b]),.063,M.enamel,10)
 for(const [x,y,z] of grid.points){
  if(z<.1)continue
  const n=[x/cap,y/cap,(z+drop)/cap],at=d=>[x+d*n[0],y+d*n[1],z-DZ+d*n[2]]
  R(at(-.085),at(.09),.115,M.alloy,18);R(at(-.107),at(-.085),.05,M.steelDark,12)
  const u=hypot(n[0],n[1])>.05?[-n[1]/hypot(n[0],n[1]),n[0]/hypot(n[0],n[1]),0]:[1,0,0],v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
  for(let i=0;i<6;i++){const c=.084*cos(i*TAU/6),s=.084*sin(i*TAU/6),p=at(-.085).map((q,k)=>q+c*u[k]+s*v[k]);R(p,p.map((q,k)=>q-.013*n[k]),.010,M.steel,6)}
 }
}
function lock(){
 // Inner face of the entrance, and the door in it.
 B(0,Y0-1.05,1.13,4.42,2.1,2.26,M.enamelGrey,.02);B(0,Y0-.94,2.335,4.92,2.4,.28,M.enamel,.03,.015)
 const y=Y0+.01
 for(const s of both)B(s*.98,y+.08,1.08,.26,.16,2.16,M.enamel,.03,.015);B(0,y+.08,2.09,2.22,.16,.22,M.enamel,.03,.015)
 B(0,y+.07,1.0,1.70,.12,1.96,M.sand,.06,.03);for(const z of [.42,1.02,1.62])B(0,y+.15,z,1.54,.06,.09,M.sand,.01,.012)
 for(const s of both)for(const z of [.42,1.62])B(s*.80,y+.17,z,.20,.07,.11,M.steel,.02,.012)
 group([0,y+.16,1.36],0,()=>tilt([0,0,0],-TAU/4,()=>{C(0,0,.02,.16,.05,M.steelDark,32,.012);C(0,0,.05,.12,.012,M.dim,32)}))
 group([0,y+.27,.84],0,()=>tilt([0,0,0],TAU/4,()=>{let a;for(let i=0;i<=28;i++){const b=[.2*cos(i*TAU/28),.2*sin(i*TAU/28),0];if(a)R(a,b,.014,M.orange,8);a=b}for(let i=0;i<3;i++)R([0,0,0],[.2*cos(i*TAU/3+.5),.2*sin(i*TAU/3+.5),0],.01,M.steel,8);C(0,0,.05,.03,.14,M.steelDark,14)}))
 for(const s of both){for(const z of [.95,1.45])B(s*.98,y+.21,z,.05,.12,.05,M.steelDark,.01);R([s*.98,y+.28,.85],[s*.98,y+.28,1.55],.018,M.steel,14)}
 B(0,y+.55,.012,2.0,1.0,.02,M.rubber,.03,.006)
 picture('DOMESIGN',0,y+.166,2.09,1.5,.13,PI,{})
 B(1.55,y+.03,1.5,.62,.05,.46,M.black,.012,.01);picture('GREEN',1.55,y+.058,1.5,.58,.42,PI,{cd:800,mean:.25})
 picture('AIR',-1.5,y+.018,1.55,.24,.32,PI,{cd:800,mean:.25});B(-1.5,y,1.55,.28,.03,.36,M.black,.01)
 B(0,y+.26,2.40,1.7,.16,.07,M.charcoal,.01);lamp(0,y+.26,2.36,1.6,.1,.02,3200,'warm')
}
// One leaf: a rib and two halves that rise from it, drawn from both sides.
// The colour carries the piece, so that the shader can find the veins.
const piece=(m,n,i,half)=>'!'+(parseInt(m.slice(1),16)&0xff00ff|(1+half+2*i+32*(n-1))<<8).toString(16).padStart(6,'0')
function frond(p,yaw,pitch,len,w,m,droop=.5,n=2,ruffle=0,wide=null){
 const c=cos(yaw),s=sin(yaw),K=[],L=[],Q=[];let x=0,z=0,a=pitch
 for(let i=0;i<=n;i++){
  const t=i/n,k=w*(wide?wide[i]:i===0?.30:i===n?.22:sin(PI*(.16+.62*t))**.7)/2,at=(o,d)=>[p[0]+c*x-s*o,p[1]+s*x+c*o,p[2]+z+d],f=ruffle*(i&1?1:-1)
  K.push(at(0,-k*.24));L.push(at(k,k*.2+f));Q.push(at(-k,k*.2-f));x+=cos(a)*len/n;z+=sin(a)*len/n;a-=droop*2/n
 }
 for(let i=0;i<n;i++){sheet([[L[i],L[i+1]],[K[i],K[i+1]]],piece(m,n,i,0));sheet([[K[i],K[i+1]],[Q[i],Q[i+1]]],piece(m,n,i,1))}
}
function lettuce(x,y,z,s,m){
 const a=rnd(TAU)
 for(let i=0;i<10;i++){const t=i/9,b=a+i*2.4;frond([x+.012*cos(b),y+.012*sin(b),z],b,.14+1.1*t+rnd(-.08,.08),s*(1.05-.42*t),s*(1.06-.36*t),m,.5-.75*t,4,s*.05,[.24,.62,.94,1.0,.46])}
}
function wheat(x,y,z){
 const h=rnd(.62,.86)
 for(let i=0;i<4;i++){const b=rnd(TAU);frond([x+rnd(-.025,.025),y+rnd(-.025,.025),z],b,rnd(1.1,1.42),h*rnd(.7,1),.019,M[i&1?'wheat':'bladeLight'],rnd(.25,.7),3)}
 for(let i=0;i<2;i++){
  const b=rnd(TAU),l=rnd(.03,.12),t=[x+l*cos(b),y+l*sin(b),z+h*rnd(.94,1.12)]
  R([x,y,z],t,.0028,M.wheat,3)
  const e=[t[0]+.35*l*cos(b),t[1]+.35*l*sin(b),t[2]+.085];along(t,e,q=>lathe([[0,.002],[q*.2,.0062],[q*.8,.0055],[q,.001]],M[rnd()<.35?'earGreen':'ear'],5))
  for(let k=0;k<2;k++)frond([(t[0]+e[0])/2,(t[1]+e[1])/2,(t[2]+e[2])/2],b+k*2.6,1.3,.12,.004,M.straw,.1,1)
 }
}
function tomato(x,y,z,h){
 const top=[x+rnd(-.04,.04),y,z+h];R([x,y,z],top,.007,M.stem,6);R([top[0],y,top[2]],[top[0],y,z+h+.42],.002,M.paper,3)
 for(let k=0;k<14;k++){
  const t=.12+.88*k/13,a=k*2.4+rnd(-.3,.3),p=[x+(top[0]-x)*t,y,z+h*t],len=rnd(.27,.40)*(1.1-.45*t),c=cos(a),s=sin(a)*.8
  const q=[p[0]+c*len*.9,p[1]+s*len*.9,p[2]+.05-.07*(1-t)];R(p,q,.003,M.stem,3)
  for(let j=0;j<7;j++){const v=j<6?.34+.28*(j>>1):1,b=a+(j<6?(j&1?1.1:-1.1):0);frond([p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v,p[2]+(q[2]-p[2])*v],b,.1,len*(j<6?.50-.05*(j>>1):.54),len*.33,M[k<4?'bladeDark':k<8?'blade':'bladeLight'],.4)}
 }
 for(let k=0;k<3;k++){
  const t=.16+.17*k+rnd(-.05,.05),a=rnd(TAU),r=.085,m=k<1?'fruit':k<2?(rnd()<.6?'fruit':'orange'):'unripe'
  if(rnd()<.25)continue
  for(let j=0;j<4;j++)ball(x+r*cos(a+.3*j)*(.7+.15*j),y+r*.9*sin(a+.3*j),z+h*t-.045*j,rnd(.024,.031),m,8)
 }
}
const shelves=(x0,x1,step,fn)=>{const n=max(1,Math.floor((x1-x0)/step)),g=(x1-x0)/n;for(let i=0;i<n;i++)fn(x0+g*(i+.5),i)}
function bed(x0,x1,y,kind,label){
 const z={lettuce:.78,wheat:.52,tomato:.46,herb:.70,red:.78,berry:.72}[kind],w=1.1,L=x1-x0,m=(x0+x1)/2,soil=kind==='wheat'||kind==='herb'
 for(const s of both){B(m,y+s*(w/2-.015),z-.07,L,.03,.20,M.enamel,.008,.006);R([x0,y+s*(w/2+.035),z-.20],[x1,y+s*(w/2+.035),z-.20],.019,M.steel,10)}
 for(const x of [x0+.015,x1-.015])B(x,y,z-.07,.03,w-.03,.20,M.enamel,.008,.006)
 B(m,y,z-.155,L-.04,w-.04,.03,M.charcoal);B(m,y,z-.02,L-.05,w-.05,.02,soil?M.soil:M.whiteSoft)
 shelves(x0,x1,1.7,x=>{for(const s of both){B(x,y+s*.42,(z-.17)/2,.05,.05,z-.17,M.charcoal,.006);B(x,y+s*.42,.01,.11,.11,.02,M.steelDark,.01)}B(x,y,z-.20,.05,.9,.05,M.charcoal)})
 R([x0+.1,y,z-.27],[x1-.1,y,z-.27],.032,M.whiteSoft,12)
 // Feed at the inner end: valve, riser and a card with the name.
 const e=abs(x0)<abs(x1)?x0:x1,d=e===x0?-1:1
 pipe([[e-d*.12,y+.36,z-.27],[e+d*.05,y+.36,z-.27],[e+d*.05,y+.36,.03]],.016,'blue',10,1.6);B(e+d*.05,y+.36,z-.36,.07,.05,.05,M.red,.01)
 picture(label,e+d*.004,y-.18,z-.065,.46,.13,d>0?-PI/2:PI/2,{})
 if(kind==='lettuce'||kind==='red')for(let r=0;r<4;r++)shelves(x0+.06,x1-.06,.285,(x,i)=>lettuce(x+(r&1?.05:-.05),y-.405+.27*r,z-.008,rnd(.125,.155),M[kind==='red'?'lettuceRed':i%9===4?'bladeLight':'lettuce']))
 else if(kind==='wheat')for(let r=0;r<7;r++)shelves(x0+.05,x1-.05,.15,x=>wheat(x+rnd(-.03,.03),y-.45+.15*r+rnd(-.025,.025),z-.01))
 else if(kind==='tomato'){
  for(const s of both){for(const x of [x0+.1,m,x1-.1])C(x,y+s*.30,z+1.0,.014,2.04,M.steel,10);R([x0+.1,y+s*.30,z+2.0],[x1-.1,y+s*.30,z+2.0],.006,M.steel,6);shelves(x0+.12,x1-.12,.46,x=>{C(x,y+s*.30,z+.03,.055,.08,M.black,12);tomato(x,y+s*.30,z+.06,rnd(1.35,1.62))})}
 }else shelves(x0+.05,x1-.05,.29,(x,i)=>{for(let r=0;r<3;r++){
  const v=y-.36+.36*r,k=(Math.floor(i/6)+r)%3,n=9
  for(let j=0;j<n;j++){const a=j*2.4+rnd(-.3,.3),t=j/n;const h=[.10,.22,.16][k]*(1-.6*t)+.02;if(j%2===0)R([x,v,z-.01],[x+.05*cos(a),v+.05*sin(a),z+h],.0025,M.stem,3);frond([x+.05*cos(a),v+.05*sin(a),z+h],a,rnd(.1,.7),[.10,.085,.14][k],[.075,.05,.022][k],M[['blade','bladeLight','bladeDark'][k]],rnd(.3,.6))}
  if(k===0&&kind==='berry')for(let j=0;j<3;j++)ball(x+rnd(-.1,.1),v+rnd(-.1,.1),z+rnd(.012,.05),.014,'fruit',8)
 }})
 // Bar lamps over the bed, hung from the ribs.
 const up=min(roof(hypot(max(abs(x0),abs(x1)),abs(y)))-.35,kind==='tomato'?2.86:2.42),n=L>5?2:1
 for(let i=0;i<n;i++){
  const a=x0+.15+(L-.3)*i/n+.05,b=x0+.15+(L-.3)*(i+1)/n-.05,c=(a+b)/2
  B(c,y,up+.035,b-a,.12,.05,M.enamelGrey,.012,.01);lamp(c,y,up+.006,b-a-.06,.075,.004,(b-a)*2300,'neutral','-z',{spot:3})
  for(const x of [a+.25,b-.25]){const t=roof(hypot(x,y))-.05;R([x,y,up+.06],[x,y,t],.004,M.steelDark,6)}
 }
}
function beds(){
 reseed(21)
 const edge=v=>sqrt(10.55**2-v*v)
 const kinds=[['tomato','lettuce','wheat','herb'],['tomato','red','lettuce','berry'],['wheat','lettuce','tomato','herb'],['berry','wheat','lettuce','red']]
 const names={tomato:'CROP TOMATO',lettuce:'CROP LETTUCE',red:'CROP RED LETTUCE',wheat:'CROP DWARF WHEAT',herb:'CROP HERBS',berry:'CROP STRAWBERRY'}
 let q=0
 for(const n of [1,-1])for(const e of [1,-1]){
  for(let j=0;j<4;j++){
   const y=n*(2+2.08*j)
   // Leave the south end open for the bench and the tanks.
   if(n<0&&j===3)continue
   const start=j===0?3.15:.95,end=edge(abs(y)+.55)
   const k=kinds[q][j];bed(e>0?start:-end,e>0?end:-start,y,k,names[k])
  }
  q++
 }
 // Low beds along the glass, in arcs between the four ways. Every strip runs
 // from the far end, so that its lit side faces the visitor.
 const arc=(a0,a1,kind)=>{
  const n=Math.ceil((a1-a0)*12.7/.25),ring=(r,z)=>Array.from({length:n+1},(_,i)=>{const a=a1-(a1-a0)*i/n;return [r*cos(a),r*sin(a),z]})
  sheet([ring(12.18,.0),ring(12.18,.44)],M.enamel);sheet([ring(12.18,.44),ring(12.24,.44)],M.enamel);sheet([ring(12.24,.44),ring(12.24,.38)],M.enamel);sheet([ring(12.24,.38),ring(13.5,.38)],M.soil);sheet([ring(13.5,.38),ring(13.62,.40)],M.enamel)
  for(const a of [a0,a1])group([0,0,0],a,()=>{B(12.86,0,.21,1.36,.05,.44,M.enamel,.01)})
  shelves(a0+.01,a1-.01,.034,(a,i)=>{for(let r=0;r<3;r++){
   const R0=12.48+.36*r,x=R0*cos(a+(r&1)*.017),y=R0*sin(a+(r&1)*.017),k=(Math.floor(i/11)+(r>1?1:0))%3
   if(k===0)lettuce(x,y,.375,rnd(.13,.18),M[i%2?'bladeDark':'blade'])
   else for(let j=0;j<8;j++){const b=j*2.4+rnd(-.3,.3),h=k===1?rnd(.12,.34):rnd(.04,.12);if(j%2===0)R([x,y,.37],[x+.06*cos(b),y+.06*sin(b),.38+h],.003,M.stem,3);frond([x+.06*cos(b),y+.06*sin(b),.38+h],b,rnd(.1,.8),k===1?.17:.11,k===1?.055:.08,M[k===1?'blade':'bladeLight'],rnd(.3,.6))}
   if(k===2&&i%2)for(let j=0;j<2;j++)ball(x+rnd(-.12,.12),y+rnd(-.12,.12),rnd(.39,.43),.015,'fruit',8)
  }})
 }
 // A ring of short bars over these beds, hung from the lowest ribs.
 for(let i=0;i<20;i++){const a=(i+.5)*TAU/20;if(abs(a-1.5*PI)<.3)continue
  group([12.72*cos(a),12.72*sin(a),0],a,()=>{B(0,0,1.35,.12,2.6,.05,M.enamelGrey,.012,.01);lamp(0,0,1.32,.075,2.5,.004,5200,'neutral','-z',{spot:2});for(const s of both)R([0,s*1.1,1.37],[-.1,s*1.1,roof(12.72)-.02],.004,M.steelDark,6)})}
 const way=.075;for(let i=0;i<4;i++){const a=i*PI/2+way,b=(i+1)*PI/2-way;if(i<2)arc(a,b);else arc(i===2?a:a+.16,i===2?b-.16:b)}
}
function heart(){
 // Round planter with a bench of bamboo, and one orange tree.
 lathe([[0,1.18],[.46,1.18],[.50,1.15],[.50,1.05],[.43,1.03],[.43,0]],M.clay,64);C(0,0,.41,1.04,.04,M.soil,48)
 lathe([[.40,1.24],[.40,1.72],[.44,1.72],[.44,1.24],[.40,1.24]],M.bamboo,64);for(let i=0;i<10;i++)group([0,0,0],i*TAU/10+.2,()=>{B(1.48,0,.19,.36,.05,.40,M.charcoal,.01)})
 reseed(5)
 const twig=(p,q,r0,r1,m='bark')=>along(p,q,h=>lathe([[0,r0],[h*.5,(r0+r1)/2*1.02],[h,r1]],M[m],9))
 const fork=[.05,.02,1.75];twig([0,0,.40],[.03,-.02,1.05],.085,.068);twig([.03,-.02,1.05],fork,.068,.058)
 for(let i=0;i<7;i++){
  const a=i*2.4,d=rnd(.55,.85),p=[fork[0]+d*cos(a),fork[1]+d*sin(a),2.15+.13*i];twig(fork,p,.036,.022)
  for(let j=0;j<4;j++){
   const b=a+(j-1.5)*.8,q=[p[0]+.42*cos(b),p[1]+.42*sin(b),p[2]+rnd(.05,.42)];twig(p,q,.015,.007)
   for(let k=0;k<70;k++){const u=rnd(TAU),v=rnd(-1,1),r=.36*rnd()**.4,w=sqrt(1-v*v);frond([q[0]+r*w*cos(u),q[1]+r*w*sin(u),q[2]+r*v*.8],rnd(TAU),rnd(-.4,.7),rnd(.085,.13),rnd(.042,.06),M[k%5===0?'bladeLight':k%3?'bladeDark':'blade'],.35)}
   if((i+j)%2===0)ball(q[0]+rnd(-.22,.22),q[1]+rnd(-.22,.22),q[2]-rnd(.16,.3),.041,'orange',12)
  }
 }
 for(let i=0;i<34;i++){const a=i*2.4,r=.35+.6*sqrt(rnd());for(let j=0;j<6;j++)frond([r*cos(a),r*sin(a),.43],a+j*1.05,rnd(.5,1.1),rnd(.12,.2),.03,M[i%3?'blade':'bladeLight'],.5)}
 mug(1.46,.35,.44,'glazeBlue',1)
 // Four round lamps on the ribs light the clearing.
 for(let i=0;i<4;i++){const a=i*PI/2+PI/4,x=1.9*cos(a),y=1.9*sin(a),t=roof(1.9);R([x,y,3.78],[x,y,t-.05],.006,M.steelDark,6);  group([x,y,0],0,()=>{lathe([[3.70,.20],[3.725,.205],[3.80,.09],[3.85,.03]],M.enamelGrey,32);lathe([[3.85,.02],[3.80,.08],[3.725,.195],[3.70,.20]].reverse().map(p=>p),M.whiteSoft,32)});lamp(x,y,3.722,.26,.26,.004,5200,'warm','-z',{spot:3})}
}
function yard(){
 // Water by the door on one side, the potting bench on the other.
 for(const [x,y,h] of [[-4.6,-9.35,1.9],[-3.2,-10.05,1.9]]){
  group([x,y,0],0,()=>{lathe([[.08,.0],[.08,.52],[.16,.58],[h-.12,.58],[h,.50],[h+.03,.0]],M.stainless,48);C(0,0,.05,.5,.1,M.charcoal,32);for(const z of [.45,1.0,1.55])lathe([[z-.03,.582],[z-.02,.592],[z+.02,.592],[z+.03,.582]],M.steel,40);C(0,0,h+.05,.13,.08,M.steelDark,20)})
  pipe([[x,y,h+.08],[x,y,h+.26],[x+.9,y+.25,h+.26]],.035,'steel',12,1.6)
 }
 picture('WATERTANK',-4.6+.36,-9.35+.475,1.24,.36,.24,2.5,{})
 B(-2.35,-9.35,.28,.55,.4,.3,M.charcoal,.03,.02);C(-2.35,-9.35,.52,.14,.22,M.orange,24,.02);pipe([[-2.35,-9.12,.3],[-2.35,-8.75,.3],[-2.35,-8.75,.06],[-.75,-8.75,.06]],.03,'steel',12,1.6)
 group([3.9,-9.6,0],-.42,()=>{
  B(0,0,.88,2.6,.72,.045,M.bamboo,.02,.01);for(const u of both)for(const v of both)B(u*1.2,v*.3,.43,.06,.06,.86,M.charcoal,.01);B(0,0,.25,2.4,.6,.03,M.steel,.01);B(0,-.34,1.12,2.6,.03,.42,M.enamelGrey,.01)
  const pots=[[-1.05,.05],[-.86,-.12],[-.80,.14],[-.62,-.02]];for(const [x,y] of pots){const t=potAt(x,y,.903,.075,.13,'clay');for(let j=0;j<8;j++)frond([x,y,t],j*2.4,rnd(.6,1.2),rnd(.1,.17),.035,M[j%2?'blade':'bladeLight'],.5)}
  for(let k=0;k<2;k++){B(.05+k*.62,-.02,.93,.55,.36,.05,M.black,.01);for(let i=0;i<8;i++)for(let j=0;j<5;j++){const x=-.18+k*.62+i*.066,y=-.15+j*.066;for(let l=0;l<2;l++)frond([x,y,.953],rnd(TAU),1.0,.05,.018,M.bladeLight,.4,1)}}
  B(1.1,.1,.96,.22,.16,.12,M.panelOat,.01);C(1.1,.1,1.03,.02,.03,M.steel,12)
  // Crates under and beside it, the morning's harvest in the open one.
  const crate=(x,y,z,m)=>{for(const s of both){B(x+s*.27,y,z+.13,.02,.38,.26,M[m],.006);B(x,y+s*.19,z+.13,.56,.02,.26,M[m],.006)}B(x,y,z+.012,.54,.38,.02,M[m])}
  crate(-.7,0,.265,'panelMoss');crate(0,0,.265,'panelMoss');crate(1.75,.1,0,'panelMoss');crate(1.75,.1,.27,'panelMoss')
  for(let i=0;i<20;i++)ball(1.75+rnd(-.2,.2),.1+rnd(-.13,.13),.45+rnd(.0,.06),.034,i%4?'fruit':'orange',10)
 })
 // The picking gantry waits over one bed of lettuce.
 const gx=5.2,gy=4.08
 for(const s of both){B(gx,gy+s*.62,.74,.42,.10,.10,M.charcoal,.02);B(gx,gy+s*.62,1.20,.10,.09,.88,M.enamel,.01);B(gx,gy+s*.62,1.68,.2,.18,.18,M.orange,.03,.02)}
 B(gx,gy,1.72,.11,1.2,.11,M.enamel,.01);B(gx,gy-.15,1.70,.26,.3,.22,M.orange,.04,.03);C(gx,gy-.15,1.45,.035,.34,M.steel,16);B(gx,gy-.15,1.27,.18,.12,.07,M.charcoal,.02);for(const s of both)B(gx+s*.07,gy-.15,1.19,.02,.07,.11,M.steelDark,.006)
 // Slow fans keep the leaves moving air.
 for(const [x,y] of [[4.8,.0],[-4.8,.0],[0,6.2],[0,-6.2]]){
  const z=roof(hypot(x,y))-.75;R([x,y,z],[x,y,z+.72],.018,M.steelDark,10);C(x,y,z,.09,.14,M.enamel,24,.02)
  for(let i=0;i<5;i++)group([x,y,z-.02],i*TAU/5+.3,()=>loft([.08,.35,.72].map((r,k)=>{const w=[.05,.075,.05][k],t=[.03,.018,.008][k];return [[r,-w,-t],[r,w,t],[r,w,t+.008],[r,-w,-t+.008]]}),M.bamboo))
 }
 // Main feed along the ring path.
 {let a;for(let i=0;i<=72;i++){const t=-PI/2+.22+i*(TAU-.44)/72,b=[11.72*cos(t),11.72*sin(t),roof(11.72)-.22];if(a)R(a,b,.03,M.whiteSoft,10);a=b}}
 // A trolley left in the west way.
 group([-8.7,-.05,0],.12,()=>{for(const z of [.28,.78]){B(0,0,z,.9,.5,.03,M.steel,.02,.01);for(const s of both)B(0,s*.25,z+.05,.9,.015,.08,M.steel)}for(const u of both)for(const v of both){R([u*.42,v*.22,.12],[u*.42,v*.22,.98],.013,M.steel,10);group([u*.42,v*.22,.06],0,()=>tilt([0,0,0],TAU/4,()=>C(0,0,0,.055,.03,M.black,20)))}R([.42,-.22,.98],[.42,.22,.98],.013,M.steel,10)
  for(let i=0;i<8;i++)lettuce(-.32+.2*(i%4),-.11+.22*(i>>2),.80,.12,M.lettuce)})
}
export const room={
 // The lamps give eight times this, 17 500 lux on the salad beds.
 build(){shell();lock();beds();heart();yard()},
 bounds:[[-14.4,-14.4,0],[14.4,14.4,7.1]],probes:[1.7,1.7,1.4],texel:.03,
 levels:[{z:0}],
 data:{key:200,share:.55,door:{x:0,y:Y0+1.15,yaw:PI/2},grip:[.98,Y0+.29,1.2],grit:.25,wear:.6,air:56,gain:8,
  envs:[{at:[0,-4.6,2.0],box:[[-11.5,-11.9,0],[11.5,11.5,5.2]]}]}
}
