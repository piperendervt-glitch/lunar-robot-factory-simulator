// The office stands inside the same scene as the crane. The glass
// transmits the actual eye ray, including its stereo offset and motion.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {office,deck,officeLift,officeRails,airRails,kilnRails} from './trial-annex.mjs'
import {SENSOR} from './exposure.mjs'

const L=SENSOR/136000,ivory=0xe3e5dc,iron=0x596974,dark=0x303c43,brass=0xe5963f,blue=0x16627c
function stock(parent,at,origin,board){
 const root=new T.Group(),parts=[]
 root.position.set(at.x-origin[0],at.y-origin[1],at.z-origin[2])
 parent.add(root)
 function add(g,c,x,y,z,f){
  const {position:p,normal:n}=g.attributes,tint=new T.Color(c),rgb=[]
  for(let i=0;i<p.count;i++){
   const a=x+p.getX(i),b=y+p.getY(i),h=z+p.getZ(i)
   // Two ceiling strips at +/-1.65 m along the room. Estimate
   // projected area of the nearest strip with a diffuse wall return.
   const d=Math.abs(b)-1.65,k=2.91-h,dist=.43+a*a+d*d+k*k
   const facing=Math.max(0,-a*n.getX(i)-Math.sign(b)*d*n.getY(i)+k*n.getZ(i))
   const flux=f??(h<0?8:17+190*Math.max(0,k)*facing/(dist*dist))
   rgb.push(tint.r*flux*L,tint.g*flux*L,tint.b*flux*L)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  parts.push(g.translate(x,y,z))
 }
 const box=(x,y,z,w,d,h,c,f)=>add(new T.BoxGeometry(w,d,h),c,x,y,z,f)
 function sign(x,y,z,angle,text,w,h){
  if(typeof document==='undefined')return
  const q=board(x,y,z,text,w,h)
  q.rotation.order='ZXY';q.rotation.z=angle
  q.material.color.setScalar(138*L)
  root.add(q)
 }
 function hatch(y,side,title,band){
  box(0,y,1.26,1.87,.14,2.52,dark)
  for(const s of [-1,1]){
   box(.415*s,y+.084*side,1.17,.808,.048,2.31,ivory)
   box(.31*s,y+.11*side,1.57,.316,.028,.37,iron)
   box(.31*s,y+.128*side,1.57,.267,.016,.308,dark)
   box(.49*s,y+.116*side,.39,.609,.013,.08,band)
   for(const z of [.89,1.35])box(.57*s,y+.138*side,z,.073,.093,.067,iron)
  }
  sign(0,y+.126*side,2.425,side===1?Math.PI:0,title,1.76,.173)
 }
 function finish(){
  const g=mergeGeometries(parts)
  root.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})))
  for(const p of parts)p.dispose()
  return root
 }
 return {root,box,sign,hatch,finish}
}
export function annexRooms(parent,origin,board,sleeves){
 const {root,box:B,sign,hatch,finish}=stock(parent,office,origin,board)
 B(0,0,-.09,3.46,6.92,.18,iron)
 B(0,0,3.04,3.46,6.92,.15,ivory)
 B(-1.672,0,1.49,.12,6.84,3.04,ivory)
 B(1.67,0,.36,.14,6.84,.72,iron)
 B(1.67,0,2.768,.14,6.84,.47,ivory)
 for(let i=0;i<=8;i++)B(0,(i-4)*.82,.002,3.12,.013,.004,dark)
 for(const s of [-1,1]){
  B(0,3.42*s,1.49,3.4,.12,3,ivory)
  B(0,1.65*s,2.934,.411,2.83,.047,iron)
  B(0,1.65*s,2.899,.332,2.69,.032,0xfff9ed,526)
  B(1.576,0,1.62+s*.925,.17,6.82,.084,iron)
  B(1.49,0,.71,.24,6.82,.047,ivory)
  B(.983*s,0,.006,.024,6.32,.006,brass)
  B(1.61,3.02*s,-3,.116,.131,6,iron)
 }
 for(let i=-2;i<=2;i++){
  B(1.666,1.66*i,1.62,.109,.098,1.87,iron)
  B(1.595,1.66*i,1.62,.036,.069,1.87,ivory)
 }
 const glass=new T.Mesh(new T.PlaneGeometry(6.61,1.825),new T.MeshBasicMaterial({
  color:new T.Color(.15,.21,.25),transparent:true,opacity:.1,side:T.DoubleSide,depthWrite:false,toneMapped:false}))
 glass.position.set(1.67,0,1.62);glass.rotation.y=-Math.PI/2;root.add(glass)
 hatch(-3.34,1,'連絡通路 / HOMES + GROW',blue)
 hatch(3.34,-1,'減圧 / HALL 1  ·  EVA',brass)
 sign(-1.58,0,2.36,Math.PI/2,'HALL 1    /    整備事務所    MAINTENANCE',3.21,.25)
 for(const s of [-1,1]){
  const y=s*1.22
  B(-1.27,y,.772,.677,1.85,.06,0xb79670)
  B(-1.28,y,.726,.628,1.831,.033,iron)
  for(const t of [-1,1]){
   B(-1.27,y+t*.86,.35,.59,.06,.7,iron)
   B(-1.477,y+t*.36,1.64,.065,.028,.93,iron)
  }
  B(-1.465,y,1.291,.09,.923,.562,dark)
  B(-1.38,y,.918,.056,.092,.25,iron)
  B(-1.34,y,.812,.236,.312,.025,iron)
  sign(-1.408,y,1.46,Math.PI/2,s>0?'01   /   CRANE':'02   /   BOGIE',.83,.138)
  for(let i=0;i<6;i++){
   const d=.158+.53*(.5+.43*Math.sin(i*7.6+s))
   B(-1.41,y-.373+d/2,1.335-i*.046,.013,d,.019,i===3?brass:0x68cbce,97)
  }
  B(-1.06,y,.818,.157,.449,.031,dark)
  for(let j=0;j<4;j++)for(let i=-6;i<=6;i++)B(-1.11+.033*j,y+i*.031,.839,.027,.027,.012,iron)
  B(-1.14,y+.55,.813,.28,.29,.019,blue)
  B(-1.133,y+.554,.827,.233,.25,.014,ivory)
  for(let i=0;i<7;i++)B(-1.52,y-.5+i*.14,1.981,.174,.122,.264,[iron,blue,dark,brass][i%4])
  B(-1.51,y,1.826,.21,1.78,.051,iron)
  B(-.487,y,.48,.477,.469,.103,blue)
  B(-.247,y,.741,.081,.464,.53,blue)
  B(-.49,y,.24,.082,.082,.44,iron)
  B(-.49,y,.041,.46,.39,.079,iron)
 }
 // The lift lands against the curved western lining. Its recessed
 // jamb is below the office and clear of the crane runway supports.
 B(-2.23,2.23,-3.01,1.05,2.12,6.04,iron)
 B(-1.667,2.23,-4.83,.118,1.68,2.35,dark)
 for(const s of [-1,1]){
  B(-1.585,2.23+s*.38,-4.88,.043,.742,2.24,ivory)
  B(-1.556,2.23+s*.38,-5.54,.025,.72,.112,brass,42)
 }
 sign(-1.54,2.23,-3.48,Math.PI/2,'加圧 / HALL 1 OFFICE',1.86,.236)
 finish()
 const k=stock(parent,deck,origin,board),b=k.box
 b(0,1.22,-.018,3.15,12.29,.045,iron,36)
 for(let j=-12;j<19;j++)b(0,.371*j,.012,2.94,.019,.014,dark,26)
 for(const s of [-1,1]){
  b(s*1.49,1.22,.083,.098,12.2,.155,brass,54)
  for(let j=0;j<=9;j++)b(s*1.49,-4.74+1.29*j,.61,.054,.054,1.22,iron,61)
  for(const h of [.64,1.22])b(s*1.49,1.08,h,.078,11.77,.073,brass,58)
 }
 for(const h of [.64,1.22])b(0,-4.74,h,3,.074,.074,brass,58)
 b(0,7.46,1.48,3.09,.79,2.96,iron,48)
 k.hatch(6.96,-1,'加圧 / LIFT  ·  HOMES',blue)
 k.finish()
 const m=sleeves([...officeRails,...airRails,...officeLift.rails,...kilnRails].map(([x,y,z,r])=>[x-origin[0],y-origin[1],z-origin[2],r]),.44,.032)
 parent.add(m)
 return m
}
