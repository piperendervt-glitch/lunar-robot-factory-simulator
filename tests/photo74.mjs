import assert from 'node:assert/strict'
import {BufferAttribute,BoxGeometry,Mesh,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3} from 'three'
import {makeTile} from '../src/soil-tiles.mjs'
import {horizonMoments,sunlit} from '../src/soil-horizon.mjs'
import {discFraction,SUN_RADIUS} from '../src/physics.mjs'
import {ground,terrainState,STRIDE} from '../src/terrain.mjs'
import {terrainMesh,N,drawnHeight,putHeight} from '../src/ground-grid.mjs'
import {markLimit} from '../src/track-surface.mjs'
import './tracks74.mjs'
import './photo74-high.mjs'
import {filmDensity} from '../src/exposure.mjs'
import {lunarDisk,rimGain} from '../src/regolith.mjs'
import {offscreenSun} from '../src/sensor.mjs'

for(const [input,value] of [[0,0],[.01,0],[.05,.04322112],[.1,.10898011],[.25,.25268037],
 [.5,.41511845],[1,.60328076],[2,.77063067],[5,.90955528],[50,.99752656],[500,1]]){
 assert.ok(Math.abs(filmDensity(input)-value)<1e-7)
}
const i=Math.sin(Math.PI/90)
for(const [degrees,reference] of [[0,1.7],[5,1.3728],[30,.9896],[90,.7522],[145,.7893],[175,1.0310]]){
 const phase=Math.cos(degrees*Math.PI/180)
 assert.ok(Math.abs(lunarDisk(i,i,phase)*rimGain(i,phase)-reference)<.0001)
}
console.log('PASS 74 film density, opposition surge and forward scattering')

{
 const scene=new Scene(),cam=new PerspectiveCamera(37,1,.1,100)
 const sun=new Vector3(.37,0,-1).normalize()
 const panel=new Mesh(new BoxGeometry(),new MeshBasicMaterial())
 panel.castShadow=true
 panel.position.copy(sun).multiplyScalar(4)
 scene.add(panel)
 scene.updateMatrixWorld()
 scene.userData.solarSight=.8
 assert.equal(offscreenSun(scene,cam,sun),0)
 panel.visible=false
 assert.equal(offscreenSun(scene,cam,sun),.8)
 scene.userData.solarSight=0
 assert.equal(offscreenSun(scene,cam,sun),0)
 console.log('PASS 74 terrain and a caster occulting the Sun outside the frame')
}

const n=1024,at=(x,y)=>(x&1023)+n*(y&1023)
function distribution(tile,items,c,p,diameters,max){
 const step=tile.span/n
 assert.ok(items.every(({diameter:d})=>d>=diameters[0]*step&&d<max*step))
 const counts=diameters.map(d=>{
  const count=items.filter(item=>item.diameter>=d*step).length
  // Stratification introduces at most one partial bin and rounding the
  // total population introduces at most half a particle.
  const expected=c*tile.span**2*((d*step)**(-p)-(max*step)**(-p))
  assert.ok(Math.abs(count-expected)<1.5,`${d} px, got ${count}, expected ${expected}`)
  return count
 })
 return counts.join('/')
}

function relief(tile){
 const {span,data,z,craters,pebbles,limit}=tile
 assert.equal(data.length,4*n*n)
 assert.equal(z.length,n*n)
 const pits=distribution(tile,craters,.079,2,[8,16,32,64,128],192)
 const stones=distribution(tile,pebbles,.013,2.11,[3,4,6,8,12],14)
 const fresh=craters.filter(c=>c.fresh>.5).length/craters.length
 assert.ok(fresh>.1&&fresh<.2)
 console.log('PASS 74',span,'m cumulative crater and pebble counts',pits,stones)

 // A seamless tile has normal adjacent differences across the wrap,
 // not two equal rows. Verify the encoded derivative on both sides too.
 const step=span/n,encode=s=>Math.max(0,Math.min(255,Math.round(255*(.5-s/.6))))
 let xx=0,yy=0,xEdge=0,yEdge=0
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=at(x,y),east=z[at(x+1,y)],north=z[at(x,y+1)]
  assert.equal(z[k],Math.fround(limit*(2*data[4*k]/255-1)))
  const sx=((east-z[k])/step)**2,sy=((north-z[k])/step)**2
  xx+=sx;yy+=sy
  if(x===n-1)xEdge+=sx
  if(y===n-1)yEdge+=sy
  if(x===0||y===0||x===n-1||y===n-1){
   assert.equal(data[4*k+1],encode((east-z[at(x-1,y)])/(2*step)))
   assert.equal(data[4*k+2],encode((north-z[at(x,y-1)])/(2*step)))
  }
 }
 for(const [sum,edge] of [[xx,xEdge],[yy,yEdge]]){
  const rms=Math.sqrt(sum)/n,seam=Math.sqrt(edge/n)
  assert.ok(Math.abs(rms-(span===12.8?.035:.055))<.005)
  assert.ok(seam>.6*rms&&seam<1.4*rms,`wrap ${seam} vs field ${rms}`)
 }
 console.log('PASS 74',span,'m RMS of x, y slopes and corresponding seams',
  ...[xx/n/n,yy/n/n,xEdge/n,yEdge/n].map(v=>Math.sqrt(v).toFixed(5)))
}

const angles=[.5,1.5,2.2],scales=[4,16,64]
function horizons(tile){
 const {span,z}=tile,bytes=horizonMoments(tile)
 assert.equal(bytes.length,n*n*16)
 const radians=angles.map(deg=>deg*Math.PI/180)
 const results=scales.map(()=>angles.map(()=>({count:0,exact:0,float:0,packed:0,error:0})))
 // One 64² patch per 256² square. Two patches per
 // azimuth, including lines that cross either or both tile seams.
 for(let b=0;b<16;b++){
  const a=(3*b+4*(b>>3))%8,dx=Math.round(Math.cos(a*Math.PI/4)),dy=Math.round(Math.sin(a*Math.PI/4))
  const u=((b%4)*4+(b>>2))*64,v=b*64,step=Math.hypot(dx,dy)*span/n
  const base=Math.floor(a/2)*4*n*n+(a%2)*2
  let level=[]
  for(let y=v;y<v+64;y++)for(let x=u;x<u+64;x++){
   const k=at(x,y),key=base+4*k
   // Independent exhaustive search of one period, including zero rise
   // at the last sample. No upper hull, clipping or mip approximation.
   let top=0
   for(let j=1;j<=n;j++)top=Math.max(top,(z[at(x+j*dx,y+j*dy)]-z[k])/j)
   const h=top/step,t=Math.min(1,h/.125)
   assert.ok(Math.abs(bytes[key]-255*t)<.500001)
   assert.ok(Math.abs(bytes[key+1]-255*t*t)<.500001)
   level.push([h,h*h,bytes[key],bytes[key+1],...radians.map(el=>discFraction(el,Math.atan(h)))])
  }
  // Carry the exact mean of the finite-disc irradiances alongside
  // unbounded float moments and a simulated 8-bit box-filter pyramid.
  for(let side=2;side<=64;side*=2){
   const next=[],width=128/side,index=scales.indexOf(side)
   for(let y=0;y<width;y+=2)for(let x=0;x<width;x+=2){
    const k=x+y*width
    const cell=level[k].map((value,j)=>(value+level[k+1][j]+level[k+width][j]+level[k+width+1][j])*.25)
    cell[2]=Math.round(cell[2]);cell[3]=Math.round(cell[3])
    next.push(cell)
    if(index<0)continue
    for(const [j,el] of radians.entries()){
     const row=results[index][j],truth=cell[4+j],rise=Math.tan(el),radius=Math.tan(SUN_RADIUS)
     const packed=sunlit(rise,cell[2]*.125/255,cell[3]*.125**2/255,radius)
     row.count++;row.exact+=truth;row.packed+=packed
     row.float+=sunlit(rise,cell[0],cell[1],radius)
     row.error+=Math.abs(truth-packed)
    }
   }
   level=next
  }
 }
 console.log('span, area side, angle, dense / float / RGBA8 / mean absolute error')
 for(const [i,rows] of results.entries())for(const [j,row] of rows.entries()){
  const {count,exact,float,packed,error}=row
  console.log(span,scales[i],angles[j],...[exact,float,packed,error].map(v=>(v/count).toFixed(4)))
  assert.ok(Math.abs(float-exact)/count<.05)
  assert.ok(Math.abs(packed-exact)/count<(angles[j]===.5?.08:.03))
  assert.ok(error/count<(angles[j]===.5?.085:.055))
 }
 console.log('PASS 74',span,'m eight full horizon sweeps and filtered sunlight fractions')
}

function wheelHeight(big,fine){
 const w={terrain:terrainState()},offset=big.limit+fine.limit
 w.terrain.dz[9+STRIDE*7]=-.09
 w.terrain.dz[-6-STRIDE*3]=.06
 const {mesh,xy}=terrainMesh(),p=mesh.attributes.position
 const moved=new BufferAttribute(new Float32Array(p.count),1),base=new Float64Array(p.count)
 for(let i=0;i<N*N;i++){
  const x=xy[2*i],y=xy[2*i+1]
  base[i]=ground(x,y)
  putHeight(p,moved,base,i,ground(x,y,w)-base[i])
 }
 // Interpolation and parallax can change which sample is seen but
 // cannot exceed its range. The embossing envelope is piecewise linear.
 let envelope=0
 for(const depth of [-markLimit,-markLimit/2,0,markLimit/2,markLimit]){
  const flatten=Math.abs(depth)/markLimit
  envelope=Math.max(envelope,offset*(1-flatten)+Math.abs(depth))
 }
 let worst=0
 for(let i=-130;i<=130;i++)for(let j=-130;j<=130;j++){
  const x=i/10,y=j/10
  const difference=Math.abs(drawnHeight(p,x,y)-ground(x,y,w))
  worst=Math.max(worst,difference+envelope)
 }
 mesh.dispose()
 assert.ok(worst<.02,`visual surface can deviate by ${worst} m`)
 console.log('PASS 74 edited 10 cm wheel grid, worst case with optical relief (mm)',1000*worst)
}

{
 const big=makeTile(12.8),fine=makeTile(1.5)
 for(const tile of [big,fine]){
  relief(tile)
  horizons(tile)
 }
 wheelHeight(big,fine)
}
