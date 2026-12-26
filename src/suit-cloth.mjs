import * as T from 'three'
import {cloth} from './suit-cloth-data.mjs'
import {courses} from './suit-weave.mjs'
import {patch,section,sealEnd,chalk,piping,rad,restSpread} from './suit-cut.mjs'

// Take up the remaining ease between the real seams on the posed
// patterns. These broad rolls move the mesh, including its cast shadow
// and everything sewn to it. The small wrinkles stay in the baked chart.
const bell=x=>Math.exp(-x*x)
const step=T.MathUtils.smoothstep
function tailor(name,side,fallen,u,t,p){
 const a=2*Math.PI*u,x=Math.cos(a),y=Math.sin(a)
 const h=1000*p[2]
 // Signed arc distance from the front meridian, positive to the outside.
 const s=(side||1)*(Math.PI/2-a)
 let lift=0
 // Compress the spacing of the courses along the rising edge. Material
 // from the pinched valley rolls back out onto the wider, stretched lip.
 // Widths, lengths, offsets and peak-to-valley depths in mm.
 let takeUp=0
 function roll(d,q,w,l,depth){
  const k=d/w,envelope=bell(q/l)
  takeUp-=.64*w*(k-.046)*bell((k-.046)/.204)*envelope
  return depth*envelope*(.47*bell((k-.208)/.283)-.79*bell((k+.068)/.15))
 }
 if(name==='hut'){
  if(!fallen){
   // Remove the diagonal bias of the old overlapping tunic. The first
   // courses turn inside the trouser panel rather than hanging over it.
   p[2]-=.028*x*(1-t)**4
   lift-=10*(1-step(t,0,.052))
  }
  if(y>.25){
   const q=1000*p[0]
   const r=Math.abs(q),free=1-step(r,92,134)
   // Bend the courses themselves up the bias from the neck to the
   // load tapes. One row follows each valley all the way round the
   // turn. Cutting diagonally across the coarse squares instead left
   // isolated dimples where the fold crossed a mesh vertex.
   const row=t*48
   if(row>30&&row<47&&r<134){
    const skew=Math.tanh(q/54)
    const neck=-2+21*step(r,0,126)+3*skew
    const panel=-3*bell((r-72)/31)+13*step(r,74,121)-2*skew
    const draw=neck*step(row,35,38)*(1-step(row,38,46))
     +panel*step(row,30,35)*(1-step(row,35,38))
    p[2]+=.001*free*draw
    // Leave the centre taut over the console. The returns from its
    // upper corners pass below the main roll from the shoulder tape.
    const yoke=.81+.19*bell((q-42)/72)
    const corners=.32+.68*bell((r-73)/44)
    const pleat=row-1.4*step(r,0,115)
    lift+=free*(yoke*(6.9*bell((pleat-40)/1.49)-11.1*bell((pleat-38)/1.06))
     +corners*(8.5*bell((row-36.3)/1.19)-12*bell((row-35)/.91)))
   }
   lift+=free*(roll(h-69+.19*q-.002*q*q,q+40,78,103,13)
    +roll(h-96+.52*q,q-74,46,58,10))
  }
 }else if(name==='hips'){
  if(!fallen){
   // Tuck the front under the buckle, while the flanks remain snug
   // against the underside of the belt.
   lift+=(5-5.5*bell(x/.31)*step(y,0,.6))*step(t,.67,.77)*(1-step(t,.795,.89))
   // Let the two leg crowns emerge gradually under the seat.
   lift-=22*bell((Math.abs(x)-.49)/.38)*bell((h+53)/48)
  }
 }else if(y>0){
  const edge=step(y,0,.48),r=side>0?1:-1
  if(name==='thigh'){
   const q=115*s
   // The turned-in crown stays behind the draped hip. At the right
   // outseam the leg used to poke through above the hip crease.
   if(!fallen&&side>0)lift-=17*step(h,-29,53)*step(x,.05,.68)*step(y,0,.42)
   const area=step(t,.015,.16)*(1-step(t,.65,.78))*(1-.78*step(-q,76,142))
   lift+=edge*area*(
    roll(h+113-.48*q-.0014*q*q+14*r,q+27,81,130,17)
    +roll(h+160-.15*q-.0016*q*q+7*r-9*step(-q,0,64),q-32,72,114,16)
    +roll(h+217+.32*q+.0016*Math.min(q,0)**2+9*r,q+13,75,129,18))
   takeUp*=area
  }else if(name==='shin'){
   const q=90*s
   lift+=edge*step(t,.04,.24)*(1-step(t,.77,.988))*(
    roll(h+275-.54*q+11*r,q-38,64,115,12)
    +roll(h+201+.27*q-.0018*q*q+15*r,q+19,91,118,18)
    +roll(h+138+.57*q+4*r,q-22,64,93,15))
   takeUp*=step(t,.04,.24)*(1-step(t,.77,.988))
  }else if(name==='upper'){
   const q=99*s
   lift+=edge*step(t,.04,.21)*(1-step(t,.67,.8))*(
    roll(h+161-.44*q+7*r,q+12,65,107,12)
    +roll(h+89-.33*q-.002*q*q+9*r,q-9,86,115,14)
    +roll(h+26-.62*q+11*r,q+47,54,82,10))
  }else if(name==='fore'){
   const q=73*s
   lift+=edge*step(t,.05,.25)*(1-step(t,.72,.95))*(
    roll(h+144+.39*q+6*r,q-27,83,79,14)
    +roll(h+81-.42*q+9*r,q+24,68,82,13))
  }
  p[2]+=.001*edge*takeUp
 }
 p[0]+=.001*x*lift
 p[1]+=.001*y*lift
 return p
}

// Finish the woven chest at the neck dam. The last eight courses climb
// towards the tapes on either side of the shallow V. The return above
// the chest box is a trough and a full roll, both in the cloth itself.
function yoke(p,u,j){
 const a=2*Math.PI*u,x=Math.cos(a),y=Math.sin(a)
 const front=step(y,.56,.91)*(1-step(Math.abs(p[0]),.078,.144)),t=(j-40)/8
 const r=Math.hypot(x,.07)-.07
 p[2]-=t*step(y,.31,.84)*Math.max(0,y)**3*(.044-.065*r)
 const back=Math.max(0,-y)
 p[2]+=t*(.01*back**6-.014*back-.012*step(Math.abs(p[0]),.097,.177))
 const bias=.32*x+4*x*x+.46*Math.sin(8*x)
 const fold=5.3*bell((j-44.3-bias)/1.25)-9.6*bell((j-42.4-bias)/1.05)
 p[1]+=.001*front*((40-10*x*x)*t+fold)
 p[1]-=.035*back**3*t
 p[3]+=t*(.79-p[3])
}

// Shape the sleeve head on the arm, leaving the underarm and the
// elbow darts in their original courses. The outward meridian has to
// turn down sooner than the short inside edge under the shoulder tape.
const capCos=Math.cos(restSpread*rad),capSin=Math.sin(restSpread*rad)
function sleeveHead(p,side,u,j){
 const x=side*Math.cos(2*Math.PI*u),y=Math.sin(2*Math.PI*u)
 const a=(j-33)*Math.PI/32,b=Math.max(0,a)
 const r=Math.cos(b),t=step(j,22,36)
 const across=.009*(1-Math.sin(b))+.098*r*x
 const h=-.004+.064*Math.sin(a)-.022*r*x
 // A diagonal tuck where the armhole pulls across the front.
 const dart=j-36+6*x+side
 const tuck=(.004*bell((dart-2)/1.8)-.005*bell(dart/1.35))*bell((x-.48)/.32)
 const depth=r*y*(.098-.012*y+.018*x)+Math.max(y,0)*tuck
 p[0]+=t*(side*(capCos*across+capSin*h)-p[0])
 p[1]+=t*(depth-p[1])
 p[2]+=t*(capCos*h-capSin*across-p[2])
}

// Fair the outer meridian through the change of curvature from the
// long sleeve to the cap. Keep the separate darts across the front.
function roundCap(points,n,side){
 for(let i=0;i<n;i++){
  const weight=step(side*Math.cos(2*Math.PI*i/n),.32,.8)
  if(!weight)continue
  const column=Array.from({length:points.length/n},(_,j)=>points[j*n+i])
  for(let j=20;j<39;j++){
   const w=weight*step(j,20,25)*(1-step(j,33,39))
   const p=points[j*n+i]=column[j].slice()
   for(let k=-8;k<=8;k++){
    const t=w*(9-Math.abs(k))/81
    for(let d=0;d<3;d++)p[d]+=t*(column[j+k][d]-column[j][d])
   }
  }
 }
}

// The two layers meet along the front of the armhole. Ease both
// tangents over the seam allowance as it rolls over the shoulder.
function armhole(geometry,arm){
 const {position:p,normal:n}=geometry.attributes
 const v=new T.Vector3(),d=v.clone(),target=v.clone()
 const local=arm?.clone().invert()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i)
  if(arm)v.applyMatrix4(arm)
  const x=Math.abs(v.x),z=v.z
  if(z<.199||v.y<.028)continue
  const centre=.198-.01*step(z,.26,.38)
  const weight=(1-step(Math.abs(x-centre),.013,.043))*step(z,.199,.255)*step(v.y,.028,.09)
  if(!weight)continue
  d.fromBufferAttribute(n,i)
  target.set(Math.sign(v.x)*.06,Math.max(.015,v.y-.02),Math.max(0,z-.33)*1.23)
  if(arm)target.transformDirection(local)
  else target.normalize()
  d.lerp(target,.94*weight*step(d.dot(target),.05,.56)).normalize()
  n.setXYZ(i,d.x,d.y,d.z)
 }
}

// Overlap the two cuts inside the garment. Ease the tangents through
// the intersection as if the cloth passed continuously over the hip.
// The tangent is constrained by the thigh radius and the sweep of the
// trouser front. Never touch the inward-facing underturn or the knee.
function hipTangent(geometry,frame=new T.Matrix4()){
 const {position:p,normal:n}=geometry.attributes
 const v=new T.Vector3(),d=new T.Vector3(),target=new T.Vector3()
 const back=frame.clone().invert()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(frame)
  if(v.y<.028||v.z<-.136||v.z>.061)continue
  const x=Math.abs(v.x),s=Math.sign(v.x)
  const cut=-.112+.6*Math.min(x,.134)+Math.max(0,x-.134)*.31+(s<0?.008:0)
  const w=step(v.y,.028,.08)*(1-step(x,.168,.235))*(1-step(Math.abs(v.z-cut),.011,.048))
  if(!w)continue
  d.fromBufferAttribute(n,i)
  target.set(s*(x-.085)*6,1,-.34*(1-step(x,.015,.133))).transformDirection(back)
  // The cloth rolls into the fork over several courses. Fade the
  // constraint as it turns away so adjacent facets never alternate
  // between the underlying cut and a fully forward-facing normal.
  const follow=step(d.dot(target),.13,.65)
  d.lerp(target,.91*w*follow).normalize()
  n.setXYZ(i,d.x,d.y,d.z)
 }
}

// Area weighting gives almost no influence to the shortest, steepest
// courses. Fit the cloth's tangent at the centre of each unevenly spaced
// triple instead. The derivative of the interpolating quadratic weights
// the segment slopes by the lengths of their opposite intervals.
function rollNormals(geometry,n,m,chest){
 const {position:p,normal:g}=geometry.attributes
 const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3()
 const across=new T.Vector3(),smooth=new T.Vector3()
 for(let j=2;j<m-2;j++)for(let i=1;i<n/2;i++){
  const k=j*n+i
  d.fromBufferAttribute(p,k)
  a.fromBufferAttribute(p,k-n).sub(d).negate()
  b.fromBufferAttribute(p,k+n).sub(d)
  if(a.z<=0||b.z<=0)continue
  // Blend with the area average and bound the influence of a very
  // narrow course so the crease cannot step across cell diagonals.
  const w=chest?.56*step(d.z,.25,.28)*(1-step(d.z,.34,.38))*(1-step(Math.abs(d.x),.08,.13)):
   .44*step(Math.sin(2*Math.PI*i/n),.05,.62)
  if(!w)continue
  const ratio=T.MathUtils.clamp(b.z/a.z,.625,1.6)
  d.copy(a).multiplyScalar(ratio).addScaledVector(b,1/ratio)
  across.fromBufferAttribute(p,k+1).sub(b.fromBufferAttribute(p,k-1))
  across.cross(d).normalize()
  smooth.fromBufferAttribute(g,k).lerp(across,w).normalize()
  g.setXYZ(k,smooth.x,smooth.y,smooth.z)
 }
}

// A woven identifier holds one bay of the pattern taut lengthwise.
// Ease the surplus into the adjacent bays, leaving a gentle fullness
// between tacks. Keep the same physical width on the distant cut.
function tension(name,side,n,m,count,rows,vertices){
 const arm=name==='fore'
 if(!arm&&name!=='thigh')return
 const i=side<0?n/2-(arm?6:8):arm?5:7
 const col=Math.floor((i+.5)*count/n)
 const lo=Math.round((arm?3:12)*rows/m),hi=Math.round((arm?15:26)*rows/m)
 const a=2*Math.PI*(i+.5)/n+(arm?.045*side:0),x=Math.cos(a),y=Math.sin(a)
 const width=arm?.011:.013
 const height=row=>{
  const j=Math.round(row*m/rows),k=j*n+i
  return (vertices[k][2]+vertices[k+1][2])*.5
 }
 const start=height(lo),length=height(hi)-start
 for(let row=Math.max(0,lo-2);row<=Math.min(rows,hi+2);row++){
  const j=Math.round(row*m/rows),h=height(row),t=(h-start)/length
  const r=arm?.074+.003*t+.0013*Math.sin(Math.PI*t):
   .104+.015*t+.0015*Math.sin(Math.PI*t)
  const along=1-step(Math.max(lo-row,row-hi),0,count===n?3:1)
  if(!along)continue
  for(const sign of [-1,1]){
   const edge=col+(sign+1)/2
   const p=vertices[j*n+Math.round(n*edge/count)],offset=.5*sign*width
   const shift=[x*r-y*offset-p[0],y*r+x*offset-p[1],h-p[2]]
   for(let d=0;d<3;d++){
    const b=edge+sign*d
    if(b<0||b>=count)break
    const f=along*(1-step(d,0,3))
    const q=vertices[j*n+Math.round(n*b/count)]
    for(let axis=0;axis<3;axis++)q[axis]+=shift[axis]*f
   }
  }
 }
 return {col,lo,hi}
}

// Thread emerges from the darker channel, runs to the next puncture
// and returns through the facing. Leave the gaps between stitches open.
export function thread(count,corner){
 const pos=[],colour=[],index=[],normals=[],c=new T.Color('#f5f4e8')
 for(let k=0;k<count;k++){
  const i=4*k
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   const [x,y,z,l,normal]=corner(k,u,v)
   pos.push(x,y,z)
   if(normal)normals.push(...normal)
   colour.push(c.r*l,c.g*l,c.b*l)
  }
  index.push(i,i+1,i+2,i,i+2,i+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setIndex(index)
 if(normals.length)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else g.computeVertexNormals()
 return ['cloth',g.toNonIndexed()]
}

// The two cuts of each panel share their silhouette, dart locations and
// anchor points. A point is addressed in columns (around) and rows (up).
// Attachments sample the actual triangles so that they follow the cloth.
export function panel(name,side,fallen,far,sampleOnly=false,fit=null,jointFrame,seated=false){
 const [native,m,packed]=cloth[name+side+Number(!!fallen)]
 const bytes=atob(packed)
 const octet=i=>bytes.charCodeAt(i)
 const signed=i=>(octet(i)<<24)>>24
 const word=i=>(octet(i)+256*signed(i+1))/32000
 // The fitted leg uses the same number of columns above and below
 // the knee. Preserve material coordinates in each original chart.
 const n=fit?48:native
 const index=(i,j)=>(i+n)%n+n*j
 const fitted=[]
 const raw=k=>[word(k),word(k+2),word(k+4),octet(k+9)/255]
 for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
  const a=i*native/n,b=Math.floor(a)
  let p=raw(10*(b+j*native))
  if(fit){
   const q=raw(10*((b+1)%native+j*native))
   p=fit(name,i/n,j,m,p.map((x,k)=>x+(a-b)*(q[k]-x)))
  }
  tailor(name,side,fallen,i/n,j/m,p)
  // The rear gusset settles onto the sloped saddle behind the thighs.
  if(seated)p[2]-=.029*(1-step(p[2],-.12,-.015))*(1-step(p[1],0,.125))
  fitted.push(p)
 }
 // Let the waist drape over the hip instead of pinching in along the
 // former dart. Smooth across the cut, not down the leg, so that the
 // two relaxed diagonal folds keep their separate roots at the belt.
 if(name==='hips'){
  for(let pass=0;pass<3;pass++){
   const before=fitted.map(v=>v.slice(0,2))
   for(let j=1;j<m;j++)for(let i=5;i<19;i++){
    const k=index(i,j),p=fitted[k]
    const amount=.32*step(i,5,10)*(1-step(i,14,19))
     *step(p[2],-.034,.006)*(1-step(p[2],.068,.11))
    for(let d=0;d<2;d++)p[d]+=amount*(before[k-1][d]+before[k+1][d]-2*p[d])
   }
  }
 }
 // Ease the shoulder under the load strap. Filter in the circumferential
 // and longitudinal directions at the crown only, leaving the elbow free.
 if(name==='upper'||name==='hut'){
  const smooth=fitted.slice()
  for(let j=1;j<m;j++)for(let i=0;i<n;i++){
   const k=index(i,j),p=fitted[k]
   const w=name==='upper'?step(p[2],-.055,.025)*(1-step(j,m-4,m)):
    step(p[2],.27,.33)*step(Math.abs(p[0]),.104,.17)*(1-step(j,m-4,m))
   if(!w)continue
   const q=smooth[k]=p.slice()
   for(let d=0;d<3;d++)q[d]+=.21*w*(fitted[index(i-1,j)][d]+fitted[index(i+1,j)][d]+fitted[k-n][d]+fitted[k+n][d]-4*p[d])
  }
  for(let i=0;i<smooth.length;i++)fitted[i]=smooth[i]
 }
 if(!sampleOnly&&(name==='hut'||name==='upper'||name==='elbow')){
  for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
   const p=fitted[index(i,j)]
   if(name==='hut'&&j>40)yoke(p,i/n,j)
   if(name==='upper'&&j>23)sleeveHead(p,side,i/n,j)
   // Flatten just the inside of the sleeve where the elbow bears on
   // the hose keeper. The outer canvas and the pipe stay round.
   if(!fallen&&(name==='upper'||name==='elbow')){
    const h=p[2]*1000
    const w=name==='upper'?step(h,-270,-230)*(1-step(h,-176,-74)):step(h,-61,42)
    p[0]+=side*.025*w*step(-side*p[0],.012,.078)
   }
  }
 }
 if(!sampleOnly&&name==='upper')roundCap(fitted,n,side)
 const vertex=k=>fitted[k]
 const count=far?(side?12:16):n,rows=far?Math.ceil(m/5):m
 const band=tension(name,side,n,m,count,rows,fitted)
 const X=[],Y=[]
 for(let i=0;i<n;i++){
  X.push(Math.cos(i*2*Math.PI/n)*.001)
  Y.push(Math.sin(i*2*Math.PI/n)*.001)
 }
 function point(i,j,lift=0,light=1){
  const a=Math.floor(i),b=Math.floor(j),x=i-a,y=j-b
  const u=vertex(index(a,b)),v=vertex(index(a+1,b))
  const w=y&&vertex(index(a,b+1)),q=y&&vertex(index(a+1,b+1))
  // The SW/NE diagonal is the same as in patch(). Interpolation is
  // barycentric, including on the tiny return lips at the hem.
  const val=k=>!x&&!y?u[k]:x>=y?
   (1-x)*u[k]+(x-y)*v[k]+(y?y*q[k]:0):
   (1-y)*u[k]+(y-x)*w[k]+x*q[k]
  const c=(a+n)%n,d=(c+1)%n
  return [val(0)+lift*(X[c]*(1-x)+X[d]*x),val(1)+lift*(Y[c]*(1-x)+Y[d]*x),val(2),val(3)*light]
 }
 if(sampleOnly)return {n,m,point}
 const geometry=new T.BufferGeometry(),pos=[],normals=[],colors=[],indices=[]
 const colour=new T.Color('#'+chalk)
 for(let row=0;row<=rows;row++)for(let col=0;col<count;col++){
  const i=Math.round(n*col/count),j=Math.round(m*row/rows),k=index(i,j)
  const [x,y,z,l]=vertex(k)
  pos.push(x,y,z)
  if(!fit){
   const a=signed(10*k+6),b=signed(10*k+7),c=signed(10*k+8),s=1/Math.sqrt(a*a+b*b+c*c)
   normals.push(a*s,b*s,c*s)
  }
  colors.push(colour.r*l,colour.g*l,colour.b*l)
  if(row<rows){
   const u=row*count+col,v=row*count+(col+1)%count
   indices.push(u,v,v+count,u,v+count,u+count)
  }
 }
 if(name==='hips'||name==='upper'){
  // Close the polar fan separately to keep its ring normal.
  const top=name==='upper'
  sealEnd(pos,colors,indices,count,top?count*rows:0)
  for(let i=0;i<=count;i++)normals.push(0,0,top?1:-1)
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 if(fit){
  // Matched normals along both sides of each bent-leg chart cut.
  for(const row of [0,rows])for(let col=0;col<count;col++){
   const p=vertex(index(Math.round(n*col/count),row?m:0))
   if(p.length>4)geometry.attributes.normal.setXYZ(row*count+col,p[4],p[5],p[6])
  }
 }else if(!far){
  // Keep the high-cut wrinkles but antialias their normals towards the
  // delivered surface; the latter spans twice the original grid spacing.
  const a=geometry.attributes.normal.array
  const detail=name==='elbow'?.68:.15
  for(let i=0;i<a.length;i++)a[i]=(1-detail)*a[i]+detail*normals[i]
  geometry.normalizeNormals()
 }
 if(!far&&!fallen&&(name==='thigh'||name==='shin'||name==='hut'))rollNormals(geometry,n,m,name==='hut')
 if(name==='hut'||name==='upper'&&jointFrame)armhole(geometry,jointFrame)
 if(!fallen&&(name==='hips'||name==='thigh'&&jointFrame))hipTangent(geometry,jointFrame)
 const parts=[['cloth',geometry.toNonIndexed()]]
 if(!far)courses(parts[0],name,side,count,rows)
 // The turn of a half-millimetre thread cannot catch the sun from
 // behind the sleeve. Follow the very same triangle and normal as the
 // backing panel, including the diagonal where a stitch spans two faces.
 function sewn(i,j,lift,light){
  const p=point(i,j,lift,light)
  const a=Math.floor(i),b=Math.floor(j),x=i-a,y=j-b
  const normal=geometry.attributes.normal
  const v=new T.Vector3().fromBufferAttribute(normal,index(a,b)).multiplyScalar(1-Math.max(x,y))
  const w=new T.Vector3()
  if(x!==y)v.addScaledVector(w.fromBufferAttribute(normal,x>y?index(a+1,b):index(a,b+1)),Math.abs(x-y))
  if(x&&y)v.addScaledVector(w.fromBufferAttribute(normal,index(a+1,b+1)),Math.min(x,y))
  p.push(v.normalize())
  return p
 }
 // A folded seam with a recessed stitch line and overcast thread.
 function seam(i,lo,hi,tint=chalk){
  if(far)return
  const at=typeof i==='function'?i:()=>i
  // Use millimetres rather than a fraction of a bay. The circumference
  // and therefore the bay width change greatly along each sleeve.
  const step=[]
  for(let j=lo;j<=hi;j++){
   const a=point(at(j)-.5,j),b=point(at(j)+.5,j)
   step.push(.001/Math.max(.006,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])))
  }
  const fold=[[-1,.02,.78],[-.64,.32,1],[0,.36,.78],[.3,.29,.72],[.69,.36,.98],[1,.02,.79]]
  parts.push(patch('cloth',tint,5,hi-lo,(u,v,j)=>{
   const [offset,h,l]=fold[Math.round(5*u)]
   return sewn(at(lo+j)+step[j]*offset,lo+j,h,l)
  }))
  parts.push(thread(2*(hi-lo),(j,u,v)=>{
   const row=lo+(j+(v?.87:.12))/2
   return sewn(at(row)+step[j>>1]*(.03+.53*u),row,.48,v?.85:.67)
  }))
 }
 function topstitch(row,h){
  if(far)return
  parts.push(thread(2*n,(j,u,v)=>sewn((j+.12+u*.69)/2,row+.16*v,h,u?.85:.67)))
 }
 function stripe(tape){
  // Dye the delivered triangles themselves. Lighting, shadow casting,
  // ray intersections and the baked fabric chart all share the cut.
  const {col,lo,hi}=band,c=new T.Color('#'+tape)
  const color=parts[0][1].attributes.color
  for(let j=lo;j<hi;j++)for(let k=0;k<6;k++){
   const index=6*(j*count+col)+k,l=color.getY(index)/colour.g
   color.setXYZ(index,c.r*l,c.g*l,c.b*l)
  }
 }
 return {parts,n,m,point,sewn,seam,stripe,topstitch}
}

export function sleeve(far,side,tape,fallen=false){
 const {parts,n,m,seam,stripe}=panel('fore',side,fallen,far)
 stripe(tape)
 seam(side<0?n/2+3:n-3,0,m)
 parts.push(section('cloth',piping,far?12:n,far?[[-.211,.059],[-.211,.071],[-.199,.074]]:
  [[-.209,.059],[-.211,.063],[-.211,.071],[-.21,.073],[-.207,.074],[-.195,.076],[-.193,.075],[-.191,.071]]))
 return parts
}
