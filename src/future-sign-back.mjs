// Service side of the departure board. The observer looks along +X,
// so the stamped number runs from +Y to -Y. All parts use the same
// metal draw and the same shadow receiver as the original cabinet.
import {box as B,rod as R,loft,sheet} from './mesh.mjs'
import {both,alloy,edge,steel,dark,rim,seal} from './heavy-geometry.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {ShapeUtils,Vector2} from 'three'

const rear=-.124,bar=.35

// A01, first assembly of the timetable. Leave the milled strokes open
// in a 3 mm face sheet, with the dark bed exposed at the bottom.
function number(){
 const half=.39,tall=.17,top=rear-.015
 B(rear-.006,0,0,.012,2*half,2*tall,seal)
 // Coordinates in mm, left to right when read from behind. Keep 14
 // and 16 mm bridges to support the islands in the A and the zero.
 const contour=(x,p)=>p.map(([u,z])=>new Vector2((x+u)*.001,z*.001))
 const border=contour(0,[[-390,-170],[390,-170],[390,170],[-390,170]])
 const holes=[contour(-198,[[-85,-114],[-20,114],[20,114],[85,-114],[50,-114],
  [35,-56],[7,-56],[7,-24],[27,-24],[0,77],[-27,-24],[-7,-24],[-7,-56],
  [-35,-56],[-50,-114]]),contour(198,[[-53,77],[-12,114],[17,114],[17,-82],
  [61,-82],[61,-114],[-60,-114],[-60,-82],[-16,-82],[-16,69],[-53,41]])]
 for(const s of both){
  const curve=[]
  for(const r of [74,41])for(const k of [1,-1]){
   const end=r===74?k:-k
   for(let i=0;i<=12;i++){
    const angle=Math.acos(8/r)*(k===1?1-i/12:i/12)
    const u=i===(k===1?0:12)?8:r*Math.cos(angle)
    curve.push([s*u,end*(40+r*Math.sin(angle))])
   }
  }
  holes.push(contour(0,s<0?curve.reverse():curve))
 }
 const points=[border,...holes].flat()
 for(const face of ShapeUtils.triangulateShape(border,holes)){
  const layer=x=>face.map(i=>[x,-points[i].x,points[i].y])
  loft([layer(top+.003),layer(top)],rim)
 }
 for(const s of both)R([top,.338*s,0],[top-.009,.338*s,0],.017,steel,6)
}

function conduit(){
 // A gasketed junction and its bolted lid. The lower gland feeds the
 // 28 mm conduit, with a 5 mm clearance behind the folded channel.
 const x=-.173,y=1.24,z=-.528
 B(-.171,y,.055,.094,.236,.180,dark,.014,.007)
 B(-.224,y,.055,.012,.236,.180,alloy,.012,.003)
 for(const u of both)for(const v of both){
  const p=y+u*.091,q=.055+v*.062
  R([-.230,p,q],[-.239,p,q],.011,steel,6)
 }
 R([x,y,-.035],[x,y,-.071],.028,steel,8)
 R([x,y,-.071],[x,y,z+.06],.014,seal)
 // Sweep a quarter bend with a continuous circular section.
 const bend=[]
 for(let i=0;i<=12;i++){
  const a=i*Math.PI/24
  const row=[]
  for(let j=0;j<12;j++){
   const b=j*Math.PI/6,r=.060+.014*Math.cos(b)
   row.push([x+.014*Math.sin(b),y-.060+r*Math.cos(a),z+.060-r*Math.sin(a)])
  }
  bend.push([...row,row[0]])
 }
 sheet(bend,seal)
 R([x,y-.060,z],[x,.041,z],.014,seal)
 R([x,.075,z],[x,.019,z],.023,steel,8)
 R([rear,0,z],[-.198,0,z],.043,dark,12)
 R([-.198,0,z],[-.211,0,z],.035,alloy,6)
 // Two saddles on each leg. Bolt both tabs through the rear skin.
 for(const [u,v,vertical] of [[y,-.15,true],[y,-.457,true],[.87,z,false],[.32,z,false]]){
  const a=vertical?0:.016,b=vertical?.016:0
  B(-.142,u,v,.036,vertical?.122:.032,vertical?.032:.122,steel)
  R([x,u-a,v-b],[x,u+a,v+b],.021,alloy)
  for(const s of both){
   const k=u+(vertical?s*.045:0),h=v+(vertical?0:s*.045)
   R([-.160,k,h],[-.170,k,h],.011,edge,6)
  }
 }
}

// A short fillet on either side of a stanchion. Its two legs touch
// the rear sheet and the upright. Vary the crown along the weld.
function weld(y,z,s){
 const rings=[]
 for(let i=0;i<=10;i++){
  const r=.0075+.0014*(i%2),v=z+.013*(i-5)
  const ring=[[rear,y,v],[rear,y+s*.012,v],[rear-r,y+s*r,v],[rear-.012,y,v]]
  rings.push(s<0?ring.reverse():ring)
 }
 loft(rings,steel)
}
export function timetableCase({w,h,feet},lip){
 const a=w/2+lip,c=h/2+lip,front=-.008
 // Keep the cabinet envelope. A grid on the rear skin lets dust
 // settle along the two rails without a separate decal or texture.
 const rimAt=x=>[[x,-a,-c],[x,a,-c],[x,a,c],[x,-a,c],[x,-a,-c]]
 sheet([rimAt(rear),rimAt(front)],edge)
 sheet([[ [front,-a,-c],[front,a,-c] ],[ [front,-a,c],[front,a,c] ]],edge)
 const grid=[]
 for(let j=-8;j<=8;j++){
  const row=[]
  for(let i=12;i>=-12;i--)row.push([rear,a*i/12,c*j/8])
  grid.push(row)
 }
 sheet(grid,edge)
 for(const {u} of feet){
  // Each post carries a welded upright. The existing cable passes
  // behind the channels with 5 mm clearance at the lower crossing.
  B(-.158,u,0,.068,.108,h,steel)
  for(const s of both)for(const z of [-bar,0,bar])weld(u+s*.054,z,s)
 }
 for(const z of [-bar,bar]){
  // A folded C section with the lips towards the case.
  B(-.247,0,z,.01,w-.128,.112,dark)
  for(const s of both)B(-.217,0,z+s*.05,.05,w-.128,.012,alloy)
  for(const {u} of feet){
   // The crush sleeve bears on the mounting flange, not on air.
   R([-.192,u,z],[-.242,u,z],.038,steel,8)
   R([-.252,u,z],[-.26,u,z],.044,steel,10)
   R([-.26,u,z],[-.283,u,z],.029,alloy,6)
  }
 }
 number()
 conduit()
}

export function timetableDust(g,h){
 const {position:p,normal:n,dust}=g.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(x>rear+.0001||Math.abs(z)>h/2+.0461)continue
  const trough=Math.min(Math.abs(z-bar-.06),Math.abs(z+bar-.06))
  const grain=.5+.26*Math.sin(9*y+3*z)+.22*Math.sin(47*z-16*y)
  const lip=Math.max(0,n.getZ(i)),lower=Math.max(0,.5-z/h)
  const cover=.034+.098*lower*lower+.08*grain+.21*lip+.11*Math.exp(-trough/.07)
  dust.setX(i,cover)
 }
 weatherVertices(g,'heavy',null)
}
