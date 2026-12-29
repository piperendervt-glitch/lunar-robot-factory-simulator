// Shapes, finishes and lamps for the rooms of the projected base. A finish
// travels through the mesh exporter as a colour that is only a number.
// Metres, z up. Albedo is linear. Lamps are given in lumens.
import {geometry,box,cyl,rod,lathe,sheet,loft,group,tilt,along} from '../../src/mesh.mjs'
export {box as B,cyl as C,rod as R,lathe,sheet,loft,group,tilt,along}
export const TAU=2*Math.PI,both=[-1,1]
const {sin,cos,PI,hypot}=Math

// scan: substrate number of scan-assets.mjs. grain: 0 none, 1 square tiles,
// 2 bamboo strips, 3 ribbed, 4 quilted, 5 woven, 6 fired courses.
export const finishes=[]
const byName=new Map()
// beam: sunlight sent through an opening, {way, lux, spread}. spot: how far a
// lamp's light is gathered forward, as a power of the cosine.
function add(name,rgb,rough,{metal=0,scan=0,grain=0,pitch=.6,glow=null,two=0,relief=1,beam,spot}={}){
 const id=finishes.length
 finishes.push({name,rgb,rough,metal,scan,grain,pitch,glow,two,relief,beam,spot})
 byName.set(name,'!'+(0x010000+id).toString(16).padStart(6,'0'))
}
export const M=new Proxy({},{get:(_,k)=>{const v=byName.get(k);if(!v)throw Error('finish '+String(k));return v}})
export const finishOf=b=>b
add('enamel',[.70,.69,.655],.42,{scan:6})
add('enamelGrey',[.40,.41,.41],.45,{scan:6})
add('sand',[.52,.47,.385],.5,{scan:6})
add('ceramic',[.47,.445,.405],.88,{scan:24,grain:6,pitch:.1})
add('ceramicWhite',[.68,.665,.63],.8,{scan:24,grain:6,pitch:.1,relief:.5})
add('floor',[.36,.355,.34],.37,{scan:7,grain:1,pitch:.6})
add('floorDark',[.085,.088,.09],.55,{scan:7,grain:3,pitch:.05})
add('basalt',[.085,.088,.092],.17,{scan:24,grain:1,pitch:.45,relief:.4})
add('steel',[.55,.56,.57],.33,{metal:1,scan:1})
add('steelDark',[.21,.215,.22],.42,{metal:.9,scan:14})
add('alloy',[.62,.62,.61],.44,{metal:1,scan:2})
add('copper',[.72,.37,.22],.34,{metal:1,scan:1})
add('black',[.022,.023,.024],.5,{scan:7})
add('rubber',[.03,.03,.031],.82,{scan:7})
add('charcoal',[.06,.063,.067],.55,{scan:6})
add('orange',[.56,.155,.028],.42,{scan:6})
add('green',[.035,.20,.09],.42,{scan:6})
add('blue',[.045,.115,.24],.42,{scan:6})
add('red',[.46,.032,.022],.38,{scan:6})
add('yellow',[.68,.43,.04],.45,{scan:6})
add('bamboo',[.50,.335,.175],.44,{grain:2,pitch:.028})
add('bambooDark',[.25,.145,.07],.42,{grain:2,pitch:.028})
add('oat',[.53,.475,.38],.92,{grain:5,pitch:.006})
add('navy',[.045,.075,.135],.92,{grain:5,pitch:.006})
add('moss',[.115,.155,.075],.92,{grain:5,pitch:.006})
add('rust',[.36,.125,.05],.92,{grain:5,pitch:.006})
add('linen',[.70,.68,.63],.9,{grain:5,pitch:.004})
add('quilt',[.62,.61,.57],.86,{grain:4,pitch:.3})
add('leaf',[.075,.21,.032],.74,{two:1})
add('leafLight',[.16,.32,.055],.74,{two:1})
add('leafDark',[.035,.11,.024],.72,{two:1})
// Living leaves: one sheet that passes on as much light as it returns. The
// figure is the share sent to each side. Grain 7 draws the veins.
const live={two:2,grain:7,pitch:0}
add('blade',[.050,.125,.026],.5,{...live,pitch:.7})
add('bladeLight',[.095,.20,.040],.52,{...live,pitch:.7})
add('bladeDark',[.030,.085,.021],.46,{...live,pitch:.7})
add('lettuce',[.15,.275,.060],.5,{...live,pitch:.9})
add('lettuceRed',[.105,.038,.040],.46,{...live,pitch:.9})
add('wheat',[.085,.155,.038],.6,live)
add('straw',[.36,.26,.10],.7,live)
add('ear',[.40,.31,.155],.85)
add('earGreen',[.21,.25,.09],.8)
add('unripe',[.20,.31,.055],.28)
add('fruit',[.43,.032,.012],.24)
add('stem',[.13,.17,.06],.7)
add('bark',[.16,.10,.06],.85,{scan:24,relief:.4})
add('soil',[.055,.04,.028],.96,{scan:24})
add('clay',[.40,.215,.12],.8,{scan:24,relief:.3})
add('glaze',[.74,.735,.71],.12)
add('glazeBlue',[.05,.13,.22],.12)
add('glazeRust',[.33,.10,.035],.14)
add('paper',[.76,.74,.68],.85)
add('book1',[.30,.055,.045],.7)
add('book2',[.05,.16,.19],.7)
add('book3',[.60,.46,.20],.7)
add('brick',[.33,.225,.15],.88,{scan:24,grain:6,pitch:.12})
add('lagging',[.60,.605,.60],.38,{metal:.75,scan:4,relief:.35})
add('iron',[.33,.32,.31],.55,{metal:.85,scan:14})
add('slag',[.05,.047,.045],.75,{scan:24})
add('tomato',[.55,.05,.015],.25)
add('whiteSoft',[.74,.735,.71],.6)
add('crust',[.42,.20,.075],.8,{scan:24,relief:.4})
add('panelBlue',[.045,.075,.135],.6)
add('panelMoss',[.115,.155,.075],.6)
add('panelRust',[.36,.125,.05],.6)
add('panelOat',[.53,.475,.38],.6)
add('laminate',[.46,.465,.46],.42,{})
add('carpet',[.085,.10,.128],.95,{grain:5,pitch:.005})
add('acoustic',[.24,.235,.23],.95,{grain:3,pitch:.03})
add('fire',[.42,.25,.15],.9,{scan:24,grain:6,pitch:.115})
add('grating',[.17,.175,.18],.5,{metal:.8,grain:3,pitch:.034})
add('floorWorks',[.21,.205,.195],.47,{scan:7,grain:1,pitch:1.2})
add('dim',[.012,.014,.016],.07)
// Bright stock: plated, drawn, rolled, galvanised, gilt and spun copper.
add('chrome',[.62,.625,.63],.09,{metal:1})
add('stainless',[.56,.565,.56],.24,{metal:1,scan:3,relief:.5})
add('duct',[.55,.565,.58],.27,{metal:1,scan:3})
add('visor',[.86,.60,.24],.05,{metal:1})
add('brightCopper',[.80,.45,.30],.17,{metal:1,scan:3,relief:.5})
add('gloss',[.73,.725,.70],.14)
add('glossBlack',[.012,.012,.013],.08)
// Clear glass. The first number is what it lets through.
add('glass',[.93,.95,.94],.05,{two:3})
// Glass that has darkened by itself against the low Sun.
add('glassDark',[.045,.052,.052],.04,{two:3})
// Coated against reflections, for windows one looks out of.
add('glassClear',[.95,.96,.95],.04,{two:3})
// Self-luminous finishes are made on demand, one per lamp output.
const lamps=new Map()
export function glow(rgb,cd,extra={}){
 const key=rgb.join()+'/'+cd.toFixed(2)+JSON.stringify(extra)
 if(!lamps.has(key)){
  const name='glow'+lamps.size
  add(name,[.7,.7,.7],.5,{glow:rgb.map(c=>c*cd),...extra});lamps.set(key,byName.get(name))
 }
 return lamps.get(key)
}
export const white={warm:[1.13,.985,.72],neutral:[1.04,.995,.90],day:[1,1,1],cool:[.94,1.01,1.08],amber:[1.35,.93,.38],dusk:[.62,1.0,1.9]}
// Diffuser of a lit fitting, facing one way: '-z','+x',... Lumens in all.
export function lamp(x,y,z,w,l,h,lm,tint='neutral',dir='-z',extra){
 const a=dir[1]==='z'?w*l:dir[1]==='x'?l*h:w*h
 const g=glow(white[tint],lm/(PI*a),extra),s=dir[0]==='-'?-1:1,k=dir[1],u=w/2,v=l/2,t=h/2
 const q=k==='z'?[[x-u,y-v*s,z+s*t],[x+u,y-v*s,z+s*t],[x+u,y+v*s,z+s*t],[x-u,y+v*s,z+s*t]]:
  k==='x'?[[x+s*u,y-v*s,z-t],[x+s*u,y+v*s,z-t],[x+s*u,y+v*s,z+t],[x+s*u,y-v*s,z+t]]:
  [[x+u*s,y+s*v,z-t],[x-u*s,y+s*v,z-t],[x-u*s,y+s*v,z+t],[x+u*s,y+s*v,z+t]]
 sheet([[q[0],q[1]],[q[3],q[2]]],g)
}

// Soft upholstery: a rounded box with a crown, 2 to 6 cm of edge radius.
export function cushion(x,y,z,w,l,h,tint,r=.05,crown=.02,n=10){
 const rows=[],m=14
 const e=(a,k)=>Math.sign(a)*Math.abs(a)**k
 for(let j=0;j<=m;j++){
  const v=PI*(j/m-.5),row=[]
  for(let i=0;i<=4*n;i++){
   const u=TAU*i/(4*n)
   const k=.28,cx=e(cos(v),k)*e(cos(u),k),cy=e(cos(v),k)*e(sin(u),k),cz=e(sin(v),.45)
   const bulge=1-.25*(cx*cx+cy*cy)
   row.push([x+cx*w/2,y+cy*l/2,z+cz*(h/2+crown*bulge*(cz>0?1:0))])
  }
  rows.push(row)
 }
 sheet(rows,tint)
}
// Cloth lying over an edge or hanging. at(u,v) gives the surface.
export function cloth(at,nu,nv,tint){
 const rows=[],back=[]
 for(let j=0;j<=nv;j++){
  rows.push(Array.from({length:nu+1},(_,i)=>at(i/nu,j/nv)))
 }
 sheet(rows,tint)
 for(const r of rows)back.push([...r].reverse())
 sheet(back,tint)
}
let seed=7
export const rnd=(a=1,b)=>{seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0;const t=((seed^seed>>>14)>>>0)/4294967296;return b===undefined?t*a:a+t*(b-a)}
export const reseed=n=>{seed=n}
// One leaf: folded along the rib and drooping, seen from both sides.
export function leaf(p,yaw,pitch,len,w,tint,droop=.35){
 const c=cos(yaw),s=sin(yaw),n=4,L=[],Rr=[],K=[]
 let x=0,z=0,a=pitch
 for(let i=0;i<=n;i++){
  const t=i/n,k=w*sin(PI*Math.min(1,.12+.88*t))**.8*(1-.15*t)
  const at=(o,d)=>[p[0]+c*x-s*o,p[1]+s*x+c*o,p[2]+z+d]
  K.push(at(0,0));L.push(at(k/2,k*.16));Rr.push(at(-k/2,k*.16))
  x+=cos(a)*len/n;z+=sin(a)*len/n;a-=droop/n*2
 }
 for(let i=0;i<n;i++)for(const [A,Z] of [[L,K],[K,Rr]]){
  sheet([[A[i],A[i+1]],[Z[i],Z[i+1]]],tint)
  sheet([[Z[i],Z[i+1]],[A[i],A[i+1]]],tint)
 }
}
export function bush(x,y,z,h,r,n,tints=['leaf'],len=.16,w=.07){
 for(let i=0;i<n;i++){
  const a=i*2.39996+rnd(-.3,.3),k=Math.sqrt((i+.5)/n),up=h*(1-.75*k*k)*rnd(.75,1.05)
  const b=[x+.35*r*k*cos(a),y+.35*r*k*sin(a),z+up*.8]
  if(i%2===0)rod([x+.05*r*cos(a),y+.05*r*sin(a),z],b,.0035,M.stem,5)
  leaf(b,a,rnd(.1,.9),len*rnd(.7,1.15),w*rnd(.8,1.1),M[tints[i%tints.length]],rnd(.4,1.1))
 }
}
export function pot(x,y,z,r,h,tint='clay'){
 lathe([[0,0],[0,r*.76],[h*.06,r*.8],[h*.92,r],[h,r*1.02],[h,r*.9],[h*.9,r*.88],[h*.9,0]].map(([a,b])=>[z+a,b]),M[tint],24)
 return z+h*.9
}
const lathed=(x,y,fn)=>group([x,y,0],0,fn)
export const potAt=(x,y,z,r,h,tint)=>{let t;lathed(x,y,()=>{t=pot(0,0,z,r,h,tint);cyl(0,0,t-.005,r*.88,.012,M.soil,20)});return t}
export function mug(x,y,z,tint='glaze',yaw=0){
 group([x,y,z],yaw,()=>{
  lathe([[0,0],[0,.032],[.006,.037],[.088,.04],[.092,.0385],[.088,.036],[.012,.032],[.012,0]],M[tint],20)
  cyl(0,0,.068,.0345,.002,M.bark,16)
  let a=null
  for(let i=0;i<=8;i++){const t=PI*(i/8-.5),b=[.037+.03*cos(t),0,.048+.028*sin(t)];if(a)rod(a,b,.0052,M[tint],7);a=b}
 })
}
export function plate(x,y,z,r=.12,tint='glaze'){
 group([x,y,z],0,()=>lathe([[0,0],[0,r*.6],[.004,r*.64],[.018,r],[.021,r*.985],[.008,r*.62],[.007,0]],M[tint],32))
}
export function bowl(x,y,z,r=.075,tint='glazeBlue'){
 group([x,y,z],0,()=>lathe([[0,0],[0,r*.5],[.01,r*.55],[r*.4,r*.88],[r*.75,r],[r*.78,r*.97],[r*.4,r*.83],[.016,r*.45],[.014,0]],M[tint],28))
}
export function books(x,y,z,n,yaw=0,depth=.15){
 group([x,y,z],yaw,()=>{
  let u=0
  for(let i=0;i<n;i++){const w=rnd(.014,.036),h=rnd(.18,.25);box(u+w/2,0,h/2,w,depth*rnd(.85,1),h,M[['book1','book2','book3','paper','navy','moss'][Math.floor(rnd(6))]],.002);u+=w+.001}
 })
}
export function bolts(points,r=.008,tint='steel',dir=null){
 for(const p of points)if(dir)along(p,p.map((v,i)=>v+dir[i]*r*.7),h=>cyl(0,0,h/2,r,h,M[tint],8));else cyl(p[0],p[1],p[2]+r*.35,r,r*.7,M[tint],8)
}
// Handrail with brackets along a list of points.
export function rail(points,r=.019,tint='steel'){
 for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,M[tint],12)
 for(const p of points)lathe2(p,r)
}
function lathe2([x,y,z],r){group([x,y,z],0,()=>lathe(Array.from({length:7},(_,i)=>{const a=PI*(i/6-.5);return [r*sin(a),r*cos(a)]}),M.steel,12))}
export const ball=(x,y,z,r,tint,n=20)=>group([x,y,z],0,()=>lathe(Array.from({length:n/2+1},(_,i)=>{const a=PI*(i/(n/2)-.5);return [r*sin(a),r*cos(a)]}),M[tint],n))
export function pipe(points,r,tint,n=14,bend=2){
 // Rounded corners from short chords.
 const out=[points[0]]
 for(let i=1;i<points.length-1;i++){
  const [a,b,c]=[points[i-1],points[i],points[i+1]],d=(p,q)=>q.map((v,k)=>v-p[k]),L=v=>hypot(...v)
  const u=d(b,a),v=d(b,c),k=Math.min(r*bend,L(u)*.45,L(v)*.45),p=b.map((q,j)=>q+u[j]/L(u)*k),q=b.map((w,j)=>w+v[j]/L(v)*k)
  for(let j=0;j<=5;j++){const t=j/5;out.push(b.map((w,m)=>(1-t)**2*p[m]+2*t*(1-t)*w+t*t*q[m]))}
 }
 out.push(points.at(-1))
 for(let i=1;i<out.length;i++)rod(out[i-1],out[i],r,M[tint],n)
}
// Flat pictures: signs and displays. Drawn at run time, lit or luminous.
export const pictures=[]
export function picture(name,x,y,z,w,h,yaw,{cd=0,tilt:t=0,tint=[.6,.8,1],mean=.25}={}){
 pictures.push({name,x,y,z,w,h,yaw,tilt:t,cd,tint,mean})
}
// The square pressure door of the terrace buildings and glasshouses, set in
// a wall at y0 and seen from the room on its +y side.
export function pressureDoor(y0,sign='WORKSIGN'){
 const y=y0+.02
 box(0,y,1.6,2.9,.10,3.2,M.enamelGrey);for(const s of both)box(s*1.22,y+.1,1.42,.34,.20,2.84,M.enamel,.03,.015);box(0,y+.1,2.72,2.78,.20,.3,M.enamel,.03,.015)
 box(0,y+.11,1.28,2.06,.14,2.5,M.sand,.08,.03);for(const z of [.5,1.28,2.06])box(0,y+.2,z,1.86,.07,.10,M.sand,.01,.012)
 for(const s of both)for(const z of [.5,2.06]){box(s*.96,y+.22,z,.22,.08,.12,M.steel,.02,.012)}
 group([0,y+.21,1.66],0,()=>tilt([0,0,0],-TAU/4,()=>{cyl(0,0,.02,.2,.05,M.steelDark,32,.012);cyl(0,0,.05,.15,.012,M.dim,32)}))
 group([0,y+.33,1.05],0,()=>tilt([0,0,0],TAU/4,()=>{let a;for(let i=0;i<=28;i++){const b=[.24*cos(i*TAU/28),.24*sin(i*TAU/28),0];if(a)rod(a,b,.016,M.orange,8);a=b}for(let i=0;i<3;i++)rod([0,0,0],[.24*cos(i*TAU/3+.5),.24*sin(i*TAU/3+.5),0],.011,M.steel,8);cyl(0,0,.05,.035,.14,M.steelDark,14)}))
 for(const s of both){for(const z of [.95,1.45])box(s*1.22,y+.25,z,.05,.14,.05,M.steelDark,.01);rod([s*1.22,y+.33,.85],[s*1.22,y+.33,1.55],.018,M.steel,14)}
 box(0,y+.5,.012,2.4,1.0,.02,M.rubber,.03,.006)
 picture(sign,0,y+.205,2.72,1.5,.2,PI,{});box(0,y+.34,3.02,1.7,.16,.07,M.charcoal,.01);lamp(0,y+.34,2.98,1.6,.1,.02,1800,'neutral')
 picture('AIR',1.75,y+.09,1.62,.24,.32,PI,{cd:95,mean:.25});box(1.75,y+.07,1.62,.28,.03,.36,M.black,.01)
}
// A helmet of the suits, looking along +x: shell, gilt visor, neck ring.
export function helmet(x,y,z,yaw=0){
 group([x,y,z],yaw,()=>{
  lathe([[0,.128],[.012,.137],[.034,.137],[.040,.128]],M.chrome,40)
  const arc=(a0,a1,r,n)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [.165+r*sin(a),r*cos(a)]})
  lathe(arc(-.95,PI/2,.158,16),M.gloss,44)
  // The visor is a cap a little prouder than the shell, tipped forward.
  tilt([0,0,.165],0,()=>{const rows=[];for(let j=0;j<=12;j++){const v=-.62+1.22*j/12,row=[];for(let i=0;i<=20;i++){const u=(i/20-.5)*2.15;row.push([.1625*cos(v)*cos(u),.1625*cos(v)*sin(u),.1625*sin(v)])}rows.push(row)}sheet(rows,M.visor)})
  for(const s of both)group([0,s*.158,.165],0,()=>tilt([0,0,0],TAU/4,()=>cyl(0,0,0,.034,.022,M.steelDark,24,.004)))
 })
}
export function tumbler(x,y,z,r=.034,h=.095){
 group([x,y,z],0,()=>lathe([[0,0],[0,r*.86],[h,r],[h,r*.93],[.008,r*.80],[.008,0]],M.glass,28))
}
export function carafe(x,y,z,k=1){
 group([x,y,z],0,()=>{lathe([[0,0],[0,.050],[.02,.058],[.11,.056],[.17,.032],[.21,.030],[.235,.040]].map(([a,b])=>[a*k,b*k]),M.glass,32);cyl(0,0,.243*k,.026*k,.03*k,M.chrome,24,.004)})
}
// A jar with a lid of steel and something dry in it.
export function jar(x,y,z,r,h,tint){
 group([x,y,z],0,()=>{lathe([[0,0],[0,r],[h,r],[h+.012,r*.86]],M.glass,28);cyl(0,0,h*.36,r*.93,h*.70,M[tint],24,.004);cyl(0,0,h+.022,r*.92,.026,M.stainless,28,.005)})
}
// Round mirror for looking round a corner, bulging along the way given.
export function lookout(x,y,z,yaw,pitch=.35,r=.24){
 group([x,y,z],yaw,()=>tilt([0,0,0],TAU/4-0+pitch,()=>{lathe(Array.from({length:11},(_,i)=>{const a=.62*(1-i/10);return [-.012+r/sin(.62)*(cos(a)-cos(.62)),r*sin(a)/sin(.62)]}),M.chrome,48);lathe([[-.04,r*.9],[-.04,r+.016],[.004,r+.016],[.004,r-.004]],M.orange,48)}))
}
// A bottle for gas under pressure, standing, with its valve.
export function bottle(x,y,z,r=.085,h=1.05,band='blue'){
 group([x,y,z],0,()=>{lathe([[0,0],[0,r*.9],[.02,r],[h*.80,r],[h*.88,r*.86],[h*.94,r*.45],[h*.96,r*.32],[h,r*.32],[h,0]],M.stainless,32);lathe([[h*.70,r+.001],[h*.76,r+.001]],M[band],32);cyl(0,0,h+.03,.018,.07,M.chrome,14);lathe([[h+.055,.0],[h+.055,.034],[h+.075,.034],[h+.075,0]],M.black,16)})
}
// A pressure gauge on a wall, face along the yaw.
export function gaugeAt(x,y,z,yaw,r=.06){
 group([x,y,z],yaw,()=>tilt([0,0,0],TAU/4,()=>{lathe([[-.03,0],[-.03,r],[.012,r],[.014,r*.9],[.004,r*.88]],M.chrome,36);cyl(0,0,-.004,r*.88,.006,M.paper,32);group([0,0,0],.7,()=>box(r*.25,0,.002,r*.7,.004,.003,M.black));for(let i=0;i<9;i++)group([0,0,0],-.6+i*.52,()=>box(r*.76,0,.001,r*.14,.003,.002,M.black));lathe([[.008,r*.9],[.012,0]],M.glass,32)}))
}
export const stock=fn=>geometry(fn)
