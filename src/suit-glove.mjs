// Elbow and wrist coordinates are in metres. The local arm extends down
// -Z, thumb forward (+Y), with the back of each glove facing outwards.
import * as T from 'three'

export const forearmLength=.235
const white='e8e7e1',hem='c9c8bf',grip='626975',seal='343b45',steel='bcc4cb'
const V=(...p)=>new T.Vector3(...p)
const pigment=new Map()

// Sweep closed cross-sections along a phalanx, the palm or the sleeve.
// Share normals across the sewn panels. Caps and shoulders keep sharp
// edges. Mirroring a left hand also reverses the order of its corners.
function tailor(side){
 const batches=new Map()
 function sweep(rows,finish){
  const n=rows[0].length,points=rows.flat(),normals=points.map(()=>V()),faces=[]
  for(const p of points)p.x*=side
  function face(i,j,k,paint,cap=false){
   if(side<0)[j,k]=[k,j]
   const a=points[i],normal=V().subVectors(points[j],a).cross(V().subVectors(points[k],a)).normalize()
   const corners=[i,j,k]
   if(!cap)for(const v of corners)normals[v].add(normal)
   faces.push({corners,paint,normal,cap})
  }
  for(let r=1;r<rows.length;r++){
   const start=r*n
   for(let i=0;i<n;i++){
    const j=start+i,k=start+(i+1)%n
    const paint=finish(r,i)
    face(j-n,j,k,paint)
    face(j-n,k,k-n,paint)
   }
  }
  for(const r of [0,rows.length-1]){
   const center=points.push(rows[r].reduce((p,q)=>p.add(q),V()).divideScalar(n))-1
   for(let i=0;i<n;i++){
    const a=r*n+i,b=r*n+(i+1)%n
    face(center,r?b:a,r?a:b,finish(r||1,i),true)
   }
  }
  normals.forEach(v=>v.normalize())
  for(const {corners,paint:[kind,tint],normal,cap} of faces){
   if(!batches.has(kind))batches.set(kind,{position:[],color:[],normal:[]})
   const b=batches.get(kind)
   if(!pigment.has(tint))pigment.set(tint,new T.Color('#'+tint))
   for(const i of corners){
    b.position.push(...points[i])
    b.normal.push(...(cap||normals[i].dot(normal)<.64?normal:normals[i]))
    pigment.get(tint).toArray(b.color,b.color.length)
   }
  }
 }
 function parts(){
  return Array.from(batches,([kind,data])=>{
   const g=new T.BufferGeometry()
   for(const [key,a] of Object.entries(data))g.setAttribute(key,new T.Float32BufferAttribute(a,3))
   return [kind,g]
  })
 }
 return {sweep,parts}
}
const circle=(n,fn)=>Array.from({length:n},(_,i)=>fn(2*Math.PI*i/n,i))

export function forearmParts(far,side,tape,raised=false){
 const {sweep,parts}=tailor(side),n=far?8:28
 if(raised){
  // The display arm turns back to the shoulder under the screen. Keep
  // the sections normal to the bend, bunching the gusset on the inside.
  const line=new T.CatmullRomCurve3(side===-1?[
   V(0,0,-.01),V(.013,.032,.068),V(.075,.12,.111),V(.25,.236,.124),V(.53,.34,.125)
  ]:[
   V(0,0,-.01),V(0,.01,.124),V(-.073,.103,.27),V(-.14,.22,.355)
  ])
  const rows=[1,.87,.72,.64,.6,.58,.55,.52,.50,.46,.435,.41,.39,.36,.31,.29,.25,.23,.2,.18,.15,.13,.09,.06,.04,0]
  sweep(rows.map(t=>{
   const c=line.getPointAt(t),axis=line.getTangentAt(t)
   const u=V().crossVectors(V(0,1,0),axis).normalize(),v=V().crossVectors(axis,u)
   return circle(n,(a,i)=>{
    if(i===22)a=-1.19
    if(i===23)a=-1.16
    const x=Math.cos(a),y=Math.sin(a)
    const slack=(1+.7*x+.55*y)*(1-t)
    const seam=i===22||i===23
    const folds=Math.sin(40*t-1.3*x)+.46*Math.sin(69*t+.87*y)+.36*Math.cos(5*a-t)
    const r=.084+.011*t+.0034*slack*folds+(seam?.0016:0)
    return c.clone().addScaledVector(u,x*r).addScaledVector(v,y*r)
     .addScaledVector(axis,.012*Math.sin(Math.PI*t)*(x-.8*y))
   })
  }),(r,i)=>r>=12&&i>=2&&i<=13?['pad','4f515b']:['cloth',i===22||r===6?hem:white])
 }
 // Pleats shorten on the inside of the elbow and open out over the
 // extensor side. The reinforced strip follows the longitudinal seam.
 const profile=far?[[0,77],[75,77],[158,73],[210,69]]:[
  [0,73],[22,74],[39,71],[51,75],[62,70],[69,71],[80,77],[89,76],
  [102,69],[110,73],[121,76],[135,72],[143,69],[154,74],[164,73],
  [177,70],[179,72],[197,71],
  [199,69],[207,70],[210,69],[211,63]
 ]
 const start=far?1:4
 sweep(profile.map(([d,r])=>circle(n,(a,i)=>{
  // Keep the same cut width when the silhouette drops to eight sides.
  if(far&&i===1)a=.90
  if(far&&i===2)a=1.12
  const x=Math.cos(a),y=Math.sin(a)
  const seam=i===start||i===start+1
  // Flexion is forwards and medially in the forearm frame. The
  // uncompressed cut fits under the turned edge of the elbow pad.
  const h=far||d>=177?0:Math.sin(Math.PI*d/177)
  const slack=Math.max(0,.4+.54*(.78*y-.62*x)+.22*Math.sin(2*a+d/32))
  const base=74-.025*Math.max(0,d-70)
  const fold=h*(1.05*Math.sin(5*a+d/46)+.8*Math.cos(7*a-d/68))
  const radius=(h?base+slack*(r-base)+fold:r)+(seam?1.5:0)
  const z=d+h*(9*x+5*Math.sin(2*a+d/30)+6*Math.cos(a-d/35))
  return V(radius*x,radius*y,-z).multiplyScalar(.001)
 })),(r,i)=>{
  // Start below the elbow gusset so that no coloured fragments peek
  // through between folds when the arm flexes.
  if(i===start&&profile[r-1][0]>=(far?75:102)&&profile[r][0]<=210)return ['cloth',tape]
  if(!far&&[179,199,210].includes(profile[r][0]))return ['cloth',hem]
  return ['cloth',white]
 })
 // Two bevelled halves meet at the dark quick-disconnect seal. The
 // glove seats inside the smaller diameter on the distal side.
 const bearing=far?[[206,66],[227,66],[239,57]]:[
  [205,63],[210,67],[214,67],[216,65],[217,63],[221,63],
  [222,66],[224,67],[230,67],[232,65],[233,60],[238,60],[240,56]
 ]
 sweep(bearing.map(([d,r])=>circle(n,a=>V(r*Math.cos(a),r*Math.sin(a),-d).multiplyScalar(.001))),
  (r,i)=>far?(r===2?['rubber',seal]:['metal',steel])
   :r===5||r>=11?['rubber',seal]:['metal',r===8&&i%3===0?'929ca5':steel])
 return parts()
}

// Finger lengths include the cap, whose hemisphere starts on the last
// phalanx. The folded textile ends at the lip of the moulded rubber.
function digit(sweep,far,curve,radius,roll=0){
 const thumb=roll!==0,n=far?6:thumb?18:12
 const sections=far?[[0,1.06],[.46,1],[.83,.96],[1,.95],[1,.51,.8]]:[
  [0,1.10],[.12,1.07],[.22,1.04],[.26,.98],[.31,1.06],[.37,1.01],
  [.40,.93],[.44,1.055],[.49,1.04],[.53,.955],[.58,1.035],[.63,1],
  [.66,.94],[.71,1.04],[.76,1.01],[.785,.95],[.84,1.015],[.875,.97],
  [.89,.93],[.91,.97],[1,.956],[1,.87,.4],[1,.63,.72],[1,.32,.90],[1,.12,.95]
 ]
 sweep(sections.map(([t,r,tip=0])=>{
  const c=curve.getPointAt(t),axis=curve.getTangentAt(t)
  const u=V().crossVectors(axis,V(0,1,0)).normalize(),v=V().crossVectors(u,axis)
  return circle(n,a=>{
   // The concave side bunches up at the joints. On the back the same
   // panels stretch, so the folds there are shallower.
   const x=Math.cos(a),y=Math.sin(a)
   // The thumb bends across the palm. Rotate the crease with the
   // gripping face and ease the cloth on the stretched outer edge.
   const back=Math.cos(a-roll)
   // The first third of the thumb is supported by the broad web of
   // the palm. Let the creases emerge nearer the free joint.
   const gather=thumb?(.50-.32*back)*T.MathUtils.smoothstep(t,.21,.59):1-.3*back
   const w=tip||far||thumb&&t>=.875?r:1+(r-1)*gather
   const bias=.0025*Math.sin(a-roll)*Math.sin(2*Math.PI*t)
   return c.clone().addScaledVector(u,w*radius*x).addScaledVector(v,w*radius*y)
    .addScaledVector(axis,tip*radius+bias)
  })
 }),(r,i)=>{
  if(r>=(far?3:18))return ['rubber',grip]
  const inside=Math.cos(2*Math.PI*(i+.5)/n-roll)
  if(!far&&inside<-.42)return ['rubber',r===6||r===12?'aeac97':grip]
  return ['cloth',!far&&Math.abs(inside)<.42?'cec5aa':white]
 })
}

export function gloveParts(far,side,holding=false){
 const {sweep,parts}=tailor(side),n=far?8:24
 // The pressure bladder flattens at the knuckles and widens to the
 // finger spacing. A second layer of cloth protects the back of the hand.
 const palm=far?[[0,48,52],[26,40,52],[61,32,56],[83,25,57],[98,13,50]]:[
  [-32,46,47],[-4,48,52],[7,48,53],[11,46,51],[16,44,52],[23,42,52],[29,38,51],
  [33,40,52],[44,35,54],[53,32,55],[56,31,55],[58,34,57],[61,34,57],
  [74,31,58],[82,28,58],[84,26,57],[87,24,57],[92,19,55],[99,10,51]
 ]
 const flatten=x=>Math.sign(x)*Math.abs(x)**.78
 sweep(palm.map(([d,w,h])=>circle(n,(a,i)=>{
  // Two narrow stitched darts gather the wrist cloth into the knuckle pad.
  const k=Math.min(i,n-i)
  if(!far&&(k===2||k===3))a=(i===k?1:-1)*(k===2?.52:.55)
  const x=Math.cos(a),y=Math.sin(a),knuckle=Math.max(0,d-44)/55
  const shift=holding?Math.max(0,Math.min(d*.19,9)):0
  const dart=!far&&d>0&&d<56&&(k===2||k===3)?1.6:0
  return V(shift+(w+dart)*flatten(x),h*flatten(y),-d+(8*y*y-6*y)*knuckle).multiplyScalar(.001)
 })),(r,i)=>{
  const back=Math.cos(2*Math.PI*(i+.5)/n)
  if(back<-.28&&r>=(far?2:6))return ['rubber',grip]
  if(!far&&r>=3&&r<11&&(i===2||i===21))return ['cloth',hem]
  if(!far&&back>.1&&r>=11&&r<=15)return ['pad',r===11||r===15?'b0b2aa':'d7d7cb']
  return ['cloth',white]
 })
 for(let i=0;i<4;i++){
  const y=.0435-i*.029,r=[.0146,.0149,.0145,.0132][i]
  const length=[.090,.100,.094,.080][i],d=.082-i*.002,arc=.025+r*1.05
  // Close around the 50 mm service handle. With no tool the MCP, PIP
  // and DIP remain only slightly flexed, under pressure.
  const controls=holding?
   [0,.23,.5,.75,1].map(u=>{
    const a=length*u/arc
    return V(arc*Math.cos(a)-.044,y,-.084-arc*Math.sin(a))
   }):
   [[0,.003,0],[.37,-.005,0],[.68,-.020,1],[1,-.045,1]].map(([t,x,s])=>
    V(x*(.9+i*.09),y*(1+.11*t),-d-length*t+s*.009))
  digit(sweep,far,new T.CatmullRomCurve3(controls),r)
 }
 const thumb=holding?[
  [-.008,.025,-.025],[-.041,.049,-.042],[-.073,.047,-.048],[-.086,.033,-.066]
 ]:[
  [-.010,.028,-.03],[-.021,.058,-.054],[-.037,.078,-.078],[-.057,.078,-.098]
 ]
 digit(sweep,far,new T.CatmullRomCurve3(thumb.map(p=>V(...p))),.0175,Math.PI*(holding?.75:.5))
 return parts()
}
