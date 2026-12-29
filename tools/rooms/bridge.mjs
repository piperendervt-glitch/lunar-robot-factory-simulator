// The way from the shuttle into the base: the bellows and cab of the movable
// bridge, its three sleeves, the hall over the rim of the pad and the first
// stretch of the tube to the homes. Axes and sizes from arrival-spec.mjs.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,cushion,rnd,reseed,bush,leaf,potAt,mug,rail,pipe,picture,pictures,pressureDoor,helmet,lookout,bottle,ball,both,TAU} from './kit.mjs'
import {hatch as roundHatch} from './home.mjs'
import {cab,sleeves,bridgeWindows,pane,hall,tube} from '../../src/arrival-spec.mjs'
const {sin,cos,PI,min,max,abs,sqrt}=Math
// One flat wall face with rectangular holes. It stands on the line x = at,
// looking along s, or on y = at when turned.
function face(s,at,a0,a1,z0,z1,holes,m,turned=false,reveal=.14,edge=M.charcoal){
 const p=(a,z,d=0)=>turned?[a,at+s*d,z]:[at+s*d,a,z]
 const quad=(a,b,c,d)=>{if(b>a+1e-4&&d>c+1e-4){const k=(turned?-s:s)<0;sheet(k?[[p(a,c),p(b,c)],[p(a,d),p(b,d)]]:[[p(b,c),p(a,c)],[p(b,d),p(a,d)]],m)}}
 let from=a0
 for(const [a,b,c,d] of holes){
  quad(from,a,z0,z1);quad(a,b,z0,c);quad(a,b,d,z1);from=b
  // Reveal, glass and a thin dark frame.
  const k=(turned?-s:s)<0,q=(u,v)=>sheet(k?[[p(...u),p(...v)],[p(...u,reveal),p(...v,reveal)]]:[[p(...v),p(...u)],[p(...v,reveal),p(...u,reveal)]],edge)
  q([b,c],[a,c]);q([a,d],[b,d]);q([a,c],[a,d]);q([b,d],[b,c])
  sheet(k?[[p(a,c,reveal-.02),p(b,c,reveal-.02)],[p(a,d,reveal-.02),p(b,d,reveal-.02)]]:[[p(b,c,reveal-.02),p(a,c,reveal-.02)],[p(b,d,reveal-.02),p(a,d,reveal-.02)]],M.glassDark)
 }
 quad(from,a1,z0,z1)
}
const slats=(s,x,a,b,c,d)=>{const n=Math.round((d-c)/.075);for(let k=0;k<n;k++){const z=c+(k+.5)*(d-c)/n;const f=[[a,z-.034,.05],[b,z-.034,.05],[b,z+.034,.085],[a,z+.034,.085]].map(([y,q,t])=>[x+s*t,y,q]);sheet(s<0?[[f[0],f[1]],[f[3],f[2]]]:[[f[1],f[0]],[f[2],f[3]]],M.enamelGrey)}}
// ---- Bellows and cab. Towards the hatch is +y in the first group.
function mouth(){
 const {w,h,r,out,yaw}=cab
 group([0,0,0],yaw,()=>{
  // Folds of the concertina, dark, with a fold every nine centimetres.
  const y0=out-1.35,n=14
  for(let i=0;i<n;i++){
   const y=y0+1.30*(i+.5)/n,d=.045,e=1.30/n/2
   for(const s of both){const X=s*(w+.02);sheet(s<0?[[[X,y-e,0],[X+s*d,y,0]],[[X,y-e,h+.02],[X+s*d,y,h+.02]]]:[[[X+s*d,y,0],[X,y-e,0]],[[X+s*d,y,h+.02],[X,y-e,h+.02]]],M.rubber);sheet(s<0?[[[X+s*d,y,0],[X,y+e,0]],[[X+s*d,y,h+.02],[X,y+e,h+.02]]]:[[[X,y+e,0],[X+s*d,y,0]],[[X,y+e,h+.02],[X+s*d,y,h+.02]]],M.rubber)}
   sheet([[[w+.06,y-e,h],[w+.06,y,h+d]],[[-w-.06,y-e,h],[-w-.06,y,h+d]]],M.rubber);sheet([[[w+.06,y,h+d],[w+.06,y+e,h]],[[-w-.06,y,h+d],[-w-.06,y+e,h]]],M.rubber)
   B(0,y,-.02,2*w+.1,2*e-.012,.04,i%2?M.floorDark:M.rubber)
  }
  B(0,out-.02,.02,2*w,.16,.05,M.orange,.02,.01)
  // Straight throat between drum and folds.
  const a=sqrt(r*r-w*w)-.12
  for(const s of both){B(s*(w+.07),(a+y0)/2,h/2,.14,y0-a+.04,h,M.whiteSoft,.01);B(s*(w-.015),(a+y0)/2,.98,.03,y0-a,.10,M.orange,.01,.008)}
  B(0,(a+y0)/2,h+.07,2*w+.28,y0-a+.04,.14,M.whiteSoft,.01);B(0,(a+y0)/2,-.05,2*w+.2,y0-a+.04,.10,M.floorDark)
  lamp(0,(a+y0)/2,h-.012,.9,.16,.01,900,'neutral');B(0,(a+y0)/2,h-.004,1.0,.24,.02,M.charcoal,.01)
  // The shuttle's own hatch, shut, in its lit frame.
  const Y=out+.06
  for(const s of both)B(s*(w-.09),Y,h/2,.22,.16,h,M.steel,.03,.015)
  B(0,Y,h-.06,2*w,.16,.16,M.steel,.03,.015);B(0,Y+.10,h/2,2*w,.06,h,M.charcoal)
  B(0,Y+.04,1.10,1.44,.10,2.02,M.whiteSoft,.09,.03)
  for(const z of [.45,1.1,1.75])for(const s of both)B(s*.62,Y-.03,z,.18,.07,.10,M.steel,.015,.01)
  along([0,Y,1.46],[0,Y-.06,1.46],()=>{C(0,0,.03,.24,.06,M.steelDark,40,.012);C(0,0,.062,.185,.01,M.dim,40)})
  R([0,Y,.92],[0,Y-.10,.92],.05,M.steelDark,20);R([-.25,Y-.10,.92],[.25,Y-.10,.92],.02,M.orange,14)
  for(const z of [1.0,1.44])B(w-.10,Y-.14,z,.05,.16,.05,M.steelDark,.01);R([w-.10,Y-.22,.87],[w-.10,Y-.22,1.57],.018,M.steel,14)
 })
 // The drum, open towards the hatch and towards the sleeves.
 const R0=r-.08,skin=(a0,a1,z0,z1,m,q=R0)=>{const n=max(1,Math.ceil((a1-a0)*12));sheet([z0,z1].map(z=>Array.from({length:n+1},(_,i)=>{const a=a1-(a1-a0)*i/n;return [q*cos(a),q*sin(a),z]})),m)}
 const g=PI/2+yaw,e=Math.asin((w+.02)/R0),G=PI/2,E=Math.asin(1.3/R0),turns=(a)=>((a%TAU)+TAU)%TAU
 const gaps=[[turns(G-E),turns(G+E)],[turns(g-e),turns(g+e)]].sort((a,b)=>a[0]-b[0])
 const walls=[[gaps[0][1],gaps[1][0]],[gaps[1][1],gaps[0][0]+TAU]]
 for(const [a,b] of walls){skin(a,b,0,.12,M.charcoal,R0-.004);skin(a,b,.12,1.05,M.enamelGrey);skin(a,b,1.05,1.10,M.orange,R0-.006);skin(a,b,1.10,2.5,M.whiteSoft)}
 for(const [a,b,h1] of [[G-E,G+E,sleeves[0].h],[g-e,g+e,h]])skin(a,b,h1,2.5,M.whiteSoft)
 C(0,0,-.05,r+.3,.1,M.floorDark,64);lathe([[.003,r-.28],[.009,r-.27],[.009,r-.21],[.003,r-.20]].reverse(),M.steel,72)
 sheet([[[-r,-r,2.5],[-r,r,2.5]],[[r,-r,2.5],[r,r,2.5]]],M.whiteSoft)
 lathe([[2.44,.72],[2.40,.74],[2.40,.92],[2.44,.94]],M.charcoal,48)
 for(let i=0;i<12;i++)group([0,0,0],i*TAU/12,()=>lamp(.83,0,2.398,.12,.36,.01,150,'neutral'))
 // The operator's place on the wide side of the wall: desk, screens, chair.
 const m=(walls[1][0]+walls[1][1])/2,o=(walls[0][0]+walls[0][1])/2,wide=walls[1][1]-walls[1][0]>walls[0][1]-walls[0][0]?m:o
 group([0,0,0],wide,()=>{B(R0-.22,0,.92,.42,1.3,.05,M.laminate,.03,.012);B(R0-.12,0,.45,.2,1.1,.88,M.enamelGrey,.03,.01);for(let i=0;i<8;i++)B(R0-.30,-.42+i*.12,.955,.05,.05,.02,[M.green,M.steel,M.steel,M.orange,M.steel,M.steel,M.red,M.steel][i],.008,.005);R([R0-.32,.2,.95],[R0-.35,.22,1.10],.014,M.black,10);ball(R0-.35,.22,1.12,.028,'black',14)})
 {const p=q=>[(R0-.07)*cos(wide+q),(R0-.07)*sin(wide+q)];for(const [q,n] of [[-.21,'DOCK'],[.21,'DESCENT']]){const [x,y]=p(q);picture(n,x,y,1.52,n==='DOCK'?.62:.42,.44,wide+q-PI/2,{cd:85,mean:.22});group([0,0,1.52],wide+q,()=>B(R0-.035,0,0,.05,n==='DOCK'?.67:.47,.49,M.black,.012))}}
}
// ---- The sleeves. One panel, one rib and one lamp at a time.
function gallery(){
 for(const [i,{w,h}] of sleeves.entries()){
  const y0=i?sleeves[i-1].y1:sqrt((cab.r-.08)**2-w*w),y1=sleeves[i].y1,l=y1-y0,m=(y0+y1)/2
  const list=bridgeWindows.filter(y=>y>y0&&y<y1).map(y=>[y-pane.w/2,y+pane.w/2,pane.z0,pane.z1])
  B(0,m,-.05,2*w,l,.1,M.floorDark)
  B(0,m,.006,1.3,l-.1,.012,M.carpet);for(const s of both){B(s*.70,m,.008,.05,l-.1,.016,M.orange,.004);B(s*(w-.02),m,.07,.04,l,.14,M.charcoal,.01)}
  for(const s of both){
   // Sun side: the same openings with their slats down.
   if(s<0)face(s,s*w,y0,y1,0,h,list,M.whiteSoft)
   else{face(s,s*w,y0,y1,0,h,list,M.whiteSoft,false,.14);for(const [a,b,c,d] of list){slats(s,s*w,a+.01,b-.01,c,d);B(s*(w+.17),(a+b)/2,(c+d)/2,.04,b-a,d-c,M.black)}}
   for(const [a,b,c,d] of list){
    B(s*(w-.03),(a+b)/2,c-.02,.10,b-a+.10,.035,M.bamboo,.012,.01)
    for(const [z,k] of [[d+.02,.03]])B(s*(w-.012),(a+b)/2,z,.03,b-a+.1,k,M.charcoal,.006)
    for(const q of [a-.03,b+.03])B(s*(w-.012),q,(c+d)/2,.03,.05,d-c+.08,M.charcoal,.006)
   }
   // Hand rail and a service channel under the ceiling.
   for(let y=y0+.5;y<y1-.2;y+=1.8)B(s*(w-.05),y,.93-.30,.08,.04,.04,M.steelDark,.006)
   R([s*(w-.095),y0+.2,.63],[s*(w-.095),y1-.2,.63],.021,M.stainless,16)
   B(s*(w-.13),m,h-.10,.26,l,.16,M.enamelGrey,.04,.02)
   for(let y=y0+.9;y<y1-.6;y+=1.8)lamp(s*(w-.13),y,h-.183,.07,1.5,.008,620,'neutral')
   B(s*(w-.13),m,h-.181,.10,l-.1,.006,M.charcoal)
  }
  sheet([[[-w,y0,h],[-w,y1,h]],[[w,y0,h],[w,y1,h]]],M.whiteSoft)
  for(let y=y0+.6;y<y1-.2;y+=.6)B(0,y,h-.012,2*w-.56,.02,.024,M.enamelGrey)
  // Where one sleeve slides in the next: a deep frame with a rubber lip.
  const y=y1,next=sleeves[i+1]||{w:w+.2,h:h+.1}
  for(const s of both){B(s*(w+.09),y,h/2,.18,.10,h,M.steel,.02,.01);B(s*(w-.005),y-.07,h/2,.02,.05,h,M.rubber,.005);B(s*(w+.09),y+.055,h/2,.18,.012,h-.1,M.orange,.004)}
  B(0,y,h+.05,2*next.w,.10,.14,M.steel,.02,.01);B(0,y,.012,2*w,.16,.028,M.steel,.05,.01)
 }
 picture('GATE',-sleeves[0].w+.012,2.55,1.55,.34,.46,PI/2,{cd:60,mean:.25})
 picture('S04',sleeves[1].w-.012,18.2,1.75,.9,.18,-PI/2,{})
 picture('MOONBASE',sleeves[2].w-.012,44.4,1.55,1.5,1.0,-PI/2,{})
}
// ---- The hall.
const {y0:H0,y1:H1,w:HW,h:HH}=hall
function chairs(x,y,n,yaw,tint){
 group([x,y,0],yaw,()=>{
  // Facing +y. Beam seat of n places.
  const L=n*.64
  B(0,0,.33,L+.1,.07,.07,M.steelDark,.01);for(const s of both){B(s*(L/2-.35),0,.17,.06,.06,.32,M.stainless,.01);B(s*(L/2-.35),0,.015,.07,.62,.03,M.stainless,.02,.01)}
  for(let i=0;i<n;i++){const u=(i-(n-1)/2)*.64;cushion(u,.05,.43,.57,.52,.10,M[tint],.04,.015);tilt([u,-.24,.46],-.16,()=>{cushion(0,0,.27,.57,.09,.50,M[tint],.04,0);B(0,-.055,.26,.52,.02,.44,M.charcoal,.02)})}
  for(let i=0;i<=n;i+=2){const u=(i-n/2)*.64;B(u,.02,.63,.05,.44,.035,M.bamboo,.014,.01);R([u,-.12,.34],[u,-.12,.62],.014,M.stainless,10)}
 })
}
function lounge(){
 reseed(41)
 const m=(H0+H1)/2,l=H1-H0
 B(0,m,-.05,2*HW,l,.1,M.floor)
 // A carpet of blue under the seats on either side of the way through.
 for(const s of both)B(s*4.75,51.7,.006,5.0,8.2,.012,M.carpet,.05)
 B(0,m,.004,.10,l,.008,M.orange)
 const front=hall.front.map(([a,b])=>[a,b,hall.z0,hall.z1]),rear=hall.rear.map(([a,b])=>[a,b,hall.z0,hall.z1])
 const mouthW=sleeves[2].w+.19,mh=sleeves[2].h+.02
 // Panelled walls: warm bamboo low, white over it.
 const wallFace=(s,at,a0,a1,holes,turned)=>face(s,at,a0,a1,0,HH,holes,M.whiteSoft,turned,.26)
 wallFace(-1,H0+.3,-HW+.3,-mouthW,front.filter(f=>f[0]<0),true);wallFace(-1,H0+.3,mouthW,HW-.3,front.filter(f=>f[0]>0),true)
 sheet([[[mouthW,H0+.3,mh],[-mouthW,H0+.3,mh]],[[mouthW,H0+.3,HH],[-mouthW,H0+.3,HH]]],M.whiteSoft)
 const tr=tube.r+.12,top=tube.axis+tr
 wallFace(1,H1-.3,-HW+.3,-tr,rear.filter(f=>f[0]<0),true);wallFace(1,H1-.3,tr,HW-.3,rear.filter(f=>f[0]>0),true)
 // Round mouth of the tube in a square of panel.
 {const n=40,ring=q=>Array.from({length:n+1},(_,i)=>{const a=-PI/2+TAU*i/n,c=cos(a),s=sin(a),k=q?tr/max(abs(c),abs(s)):tube.r;return [k*c,H1-.3,max(0,tube.axis+k*s)]});const o=ring(1),q=ring(0);for(let i=0;i<n;i++)if(o[i][2]>0||o[i+1][2]>0)sheet([[o[i],o[i+1]],[q[i],q[i+1]]],M.whiteSoft)}
 sheet([[[-tr,H1-.3,top],[tr,H1-.3,top]],[[-tr,H1-.3,HH],[tr,H1-.3,HH]]],M.whiteSoft)
 lathe2(tube.r+.02,H1-.33)
 for(const s of both){
  const holes=s<0?hall.side.map(([a,b])=>[a,b,hall.z0,hall.z1]):hall.side.map(([a,b])=>[a,b,hall.z0,hall.z1])
  wallFace(s,s*(HW-.3),H0+.3,H1-.3,holes,false)
  if(s>0)for(const [a,b,c,d] of holes){slats(s,s*(HW-.3)+.06,a+.02,b-.02,c,d);B(HW-.3+.22,(a+b)/2,(c+d)/2,.03,b-a,d-c,M.black)}
 }
 // Mullions, sills of warm wood, skirting.
 const mull=(f,turned,at,s)=>{for(const [a,b,c,d] of f){for(let k=1;k<3;k++){const u=a+(b-a)*k/3;turned?B(u,at+s*.10,(c+d)/2,.09,.22,d-c,M.charcoal,.02,.01):B(at+s*.10,u,(c+d)/2,.22,.09,d-c,M.charcoal,.02,.01)}
  turned?B((a+b)/2,at-s*.06,c-.03,b-a+.1,.36,.05,M.bamboo,.02,.012):B(at-s*.06,(a+b)/2,c-.03,.36,b-a+.1,.05,M.bamboo,.02,.012)}}
 mull(front,true,H0+.3,-1);mull(rear,true,H1-.3,1);mull(hall.side.map(([a,b])=>[a,b,hall.z0,hall.z1]),false,-(HW-.3),-1);mull(hall.side.map(([a,b])=>[a,b,hall.z0,hall.z1]),false,HW-.3,1)
 for(const s of both){B(s*(HW-.32),m,.07,.04,l-.7,.14,M.charcoal,.01);for(const [y,k] of [[H0+.32,1],[H1-.32,-1]])B(s*(HW-.3+mouthW)/2,y,.07,HW-.3-mouthW,.04,.14,M.charcoal,.01)}
 // Ceiling: white, with a raft of bamboo slats over each half.
 sheet([[[-HW,H0,HH],[-HW,H1,HH]],[[HW,H0,HH],[HW,H1,HH]]],M.whiteSoft)
 for(const s of both){
  for(let i=0;i<30;i++)B(s*(1.55+i*.19),m-.3,HH-.34,.045,l-3.2,.11,M.bamboo,.008)
  for(const y of [H0+2.6,m-.3,H1-3.2])B(s*4.3,y,HH-.26,5.8,.05,.06,M.charcoal,.01)
  for(const x of [2.2,4.3,6.4])for(const y of [H0+2.6,m-.3,H1-3.2])R([s*x,y,HH-.24],[s*x,y,HH],.01,M.steel,8)
  // Lines of light in the raft, and a wash up on the white behind it.
  for(let i=0;i<3;i++)for(const y of [50.0,54.0,58.0]){lamp(s*(2.4+i*1.9),y,HH-.405,.10,3.0,.01,1250,'neutral');lamp(s*(2.4+i*1.9),y,HH-.27,.10,3.0,.01,650,'warm','+z')}
  // Trunks of the roof, slim and round, clad half way in bamboo.
  C(s*1.95,52.2,HH/2,.16,HH,M.whiteSoft,40);lathe3(s*1.95,52.2,.172,.1,1.35)
 }
 for(let k=0;k<5;k++)lamp(0,H0+2.3+k*2.8,HH-.012,1.3,.16,.01,900,'neutral')
}
function lathe2(r,y){tilt([0,y,tube.axis],PI/2,()=>lathe([[.02,r-.06],[.02,r+.10],[-.10,r+.10],[-.12,r+.06],[-.12,r-.04],[-.10,r-.06],[.02,r-.06]].reverse(),M.steel,72))}
function lathe3(x,y,r,a,b){group([x,y,0],0,()=>lathe([[a,r-.01],[a,r],[b,r],[b,r-.01]],M.bamboo,40))}
function life(){
 // Seats to the pad, seats to the base.
 for(const s of both){chairs(s*4.7,49.6,s<0?6:6,PI,'navy');chairs(s*4.7,52.4,6,PI,'rust')}
 chairs(-5.0,58.3,4,0,'navy')
 // Low tables with what somebody left on them.
 for(const [x,y] of [[-3.0,51.0],[5.9,51.0]]){C(x,y,.40,.42,.035,M.bamboo,48,.012);C(x,y,.2,.035,.38,M.stainless,20);C(x,y,.015,.26,.03,M.stainless,40,.01)}
 mug(-3.12,50.9,.418,'glazeRust',.6);mug(6.0,51.1,.418,'glaze',2.2);B(-2.85,51.08,.424,.21,.28,.012,M.book2,.004)
 // Planters: the first green a visitor sees.
 for(const [x,y,w,l] of [[-2.35,56.0,1.1,2.6],[2.55,56.3,1.2,1.2]]){
  B(x,y,.26,w,l,.50,M.bambooDark,.05,.02);B(x,y,.505,w-.10,l-.10,.02,M.soil)
  for(let i=0;i<l*2.2;i++)for(const s of both)bush(x+s*w*.21,y-l/2+.3+i*(l-.6)/max(1,Math.floor(l*2.2)),.50,rnd(.45,.95),.34,30,[['leaf','leafLight','leafDark'],['leafDark','leaf'],['leafLight','leaf']][i%3],rnd(.17,.28),rnd(.05,.1))
 }
 // Desk of the arrivals officer, with the big board over it.
 group([4.6,60.4,0],0,()=>{
  B(0,-.35,.55,2.6,.10,1.08,M.bamboo,.03,.012);B(0,-.06,1.10,2.8,.78,.05,M.laminate,.05,.012);B(0,.05,.74,2.5,.62,.04,M.laminate,.02)
  for(const s of both)B(s*1.27,.0,.55,.08,.66,1.08,M.enamelGrey,.02,.01)
  B(-.5,.05,1.34,.62,.03,.40,M.black,.02,.01);R([-.5,.08,1.1],[-.5,.08,1.3],.02,M.steelDark,10)
  mug(.55,-.1,1.127,'glazeBlue',.3);B(.95,.0,1.135,.22,.30,.015,M.paper,.004)
 })
 picture('ARRIVALS',4.75,H1-.325,3.86,3.6,.62,0,{cd:140,mean:.2});B(4.75,H1-.31,3.86,3.7,.03,.70,M.black,.02)
 picture('TOBASE',0,H1-.45,top()+.32,2.0,.30,0,{cd:120,mean:.35});B(0,H1-.42,top()+.32,2.08,.05,.38,M.charcoal,.02)
 picture('TOGATE',0,H0+.325,3.45,2.0,.30,PI,{cd:120,mean:.35});B(0,H0+.312,3.45,2.08,.02,.38,M.charcoal,.02)
 picture('BASEMAP',-(HW-.345),59.4,1.72,3.0,1.9,PI/2,{cd:70,mean:.2});B(-(HW-.31),59.4,1.72,.03,3.12,2.02,M.black,.03)
 // Lockers for the suits by the way out, helmets on them.
 for(let i=0;i<3;i++){const y=57.0-i*.72;B(HW-.68,y-.0,1.05,.70,.70,2.1,M.enamel,.014,.01);B(HW-1.04,y,1.05,.02,.66,2.02,[M.enamelGrey,M.blue,M.enamelGrey][i],.008,.004);B(HW-1.06,y-.26,1.05,.03,.022,.18,M.steel,.006,.006);for(let k=0;k<5;k++)B(HW-1.053,y,1.8+k*.034,.006,.34,.012,M.black);if(i!==1)helmet(HW-.75,y,2.105,PI+.3*(i-1))}
 // Pressure door in the flank.
 const n=pictures.length
 group([HW-.32,hall.lock.y,0],PI/2,()=>pressureDoor(0,'TOPAD'))
 for(const q of pictures.slice(n)){const {x,y}=q;q.x=HW-.32-y;q.y=hall.lock.y+x;q.yaw+=PI/2}
 // Luggage on a cart.
 group([1.3,48.0,0],.35,()=>{B(0,0,.22,.7,1.3,.05,M.stainless,.05,.01);for(const s of both)for(const q of both)group([s*.26,q*.5,.08],0,()=>tilt([0,0,0],0,()=>along([-.02,0,0],[.02,0,0],l=>C(0,0,l/2,.08,l,M.black,24))));for(const s of both)R([s*.32,-.62,.24],[s*.32,-.70,1.02],.016,M.stainless,12);R([-.32,-.70,1.02],[.32,-.70,1.02],.016,M.stainless,12);B(.0,.22,.46,.52,.66,.42,M.sand,.05,.03);B(-.05,.18,.80,.44,.56,.26,M.orange,.05,.03);cushion(.1,-.36,.42,.40,.36,.36,M.moss,.05,.03)})
 lookout(-HW+.62,H1-.6,3.4,-PI/4+PI/2,.3)
}
const top=()=>tube.axis+tube.r+.12
// ---- First stretch of the tube, with the round door at its end.
function pipeway(){
 const {r,axis,y0,y1}=tube,n=48,half=sqrt(r*r-axis*axis)
 const seg=(a,b)=>sheet([a,b].map(y=>Array.from({length:n+1},(_,i)=>{const t=-PI/2+TAU*i/n;return [r*cos(t),y,axis+r*sin(t)]})),M.whiteSoft)
 for(let y=y0-.3;y<y1-.01;y+=2)seg(y,min(y1,y+2))
 B(0,(y0+y1)/2-.15,-.05,2*half+.02,y1-y0+.3,.1,M.floorDark);B(0,(y0+y1)/2,.006,1.2,y1-y0-.2,.012,M.carpet)
 for(const s of both)B(s*.66,(y0+y1)/2,.009,.05,y1-y0-.2,.018,M.orange,.004)
 for(let y=y0+.6;y<y1-.4;y+=1.7){
  tilt([0,y,axis],PI/2,()=>lathe([[-.06,r-.002],[-.05,r-.07],[.05,r-.07],[.06,r-.002]].reverse(),M.enamelGrey,72,-.75+0,TAU))
  for(const s of both)B(s*(r-.16),y+.85,axis+.0,.05,.05,.05,M.steelDark,.01)
  lamp(0,y+.85,axis+r-.035,.16,1.2,.01,700,'neutral');B(0,y+.85,axis+r-.025,.26,1.3,.02,M.charcoal,.01)
 }
 for(const s of both){R([s*(r-.17),y0+.2,axis-.1],[s*(r-.17),y1-.4,axis-.1],.021,M.orange,16);pipe([[s*(r-.32),y0,axis+r-.34],[s*(r-.32),y1-.1,axis+r-.34]],.035,s>0?'whiteSoft':'copper',14);pipe([[s*(r-.42),y0,axis+r-.27],[s*(r-.42),y1-.1,axis+r-.27]],.02,'stainless',12)}
 const k=pictures.length
 group([0,y1-14,-.30],PI,()=>roundHatch())
 pictures.splice(k)
 picture('HOMESIGN',-.0,y1-.42,2.06,.9,.20,0,{cd:70,mean:.35});B(0,y1-.40,2.06,.96,.03,.26,M.charcoal,.01)
 R([.95,y1-.40,.72],[.95,y1-.40,1.42],.018,M.steel,14);for(const z of [.80,1.34])B(.95,y1-.32,z,.05,.16,.05,M.steelDark,.01)
}
export const room={
 build(){mouth();gallery();lounge();life();pipeway();for(const p of pictures)if(p.cd)p.cd*=2.2},
 bounds:[[-8,-4.4,0],[8,79,4.4]],probes:[1.4,1.45,1.05],texel:.026,map:4096,coarse:1.6,
 levels:[{z:0}],
 data:{gain:3,key:126,share:.45,door:{x:0,y:.2,yaw:PI/2},grip:[.95,tube.y1-.40,1.07],grit:.0,wear:.4,air:56,floor:'floor',
  envs:[{at:[0,20,1.5],box:[[-1.46,1.5,0],[1.46,46,2.64]]},{at:[-.6,54.0,1.8],box:[[-7.7,46.3,0],[7.7,61.7,4.3]]},{at:[0,70,1.2]}]}
}
