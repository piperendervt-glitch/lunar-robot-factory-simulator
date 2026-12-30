import assert from 'node:assert/strict'
import {N,terrainMesh,ringHeight} from '../src/ground-grid.mjs'
import {volumeBake,volumeRead} from '../src/future-sun-volume.mjs'

const {mesh,xy}=terrainMesh(true),p=mesh.attributes.position
const counts=new Map()
for(let i=N*N;i<p.count;i++){
 const x=xy[2*i],y=xy[2*i+1],r=Math.max(Math.abs(x),Math.abs(y))
 counts.set(r,(counts.get(r)||0)+1)
 // A non-planar field catches reversed diagonals and the closing seam.
 p.setXYZ(i,x,y,Math.sin(x*.3)+Math.cos(y*.14))
}
for(let r=49;r<=80;r++)assert.equal(counts.get(r),1024)
for(let r=82;r<=156;r+=2)assert.equal(counts.get(r),1024)
for(let r=160;r<240;r+=4)assert.equal(counts.get(r),1024)
for(let r=240;r<=600;r+=4)assert.equal(counts.get(r),512)
assert.equal(counts.get(768),512)
const indices=mesh.index.array
assert.equal(p.count,294145)
assert.equal(indices.length/3,587776)
let area=0,checked=0,worstCos=1
for(let i=6*(N-1)**2;i<indices.length;i+=3){
 const a=indices[i],b=indices[i+1],c=indices[i+2]
 const ax=xy[2*a],ay=xy[2*a+1],bx=xy[2*b],by=xy[2*b+1],cx=xy[2*c],cy=xy[2*c+1]
 const cross=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
 assert.ok(cross>0)
 area+=cross/2
 const x=(ax+bx+cx)/3,y=(ay+by+cy)/3
 const radius=Math.max(Math.abs(x),Math.abs(y))
 if(radius<49)continue
 // A fixed diagonal used to leave angles up to 135 degrees near
 // corners. Check the regular bands, excluding the 2:1 stitch.
 if(radius<236||radius>=240){
  const ab=(bx-ax)**2+(by-ay)**2,bc=(cx-bx)**2+(cy-by)**2,ca=(ax-cx)**2+(ay-cy)**2
  const longest=Math.max(ab,bc,ca)
  const cosine=(ab+bc+ca-2*longest)/(2*Math.sqrt(ab*bc*ca/longest))
  worstCos=Math.min(worstCos,cosine)
 }
 const z=ringHeight(p,null,x,y,NaN,true)
 assert.ok(Math.abs(z-(p.getZ(a)+p.getZ(b)+p.getZ(c))/3)<1e-8,[x,y,z])
 checked++
}
assert.equal(area,4*(768**2-48**2))
assert.ok(worstCos>Math.cos(125*Math.PI/180))

// Read the paired shader expressions and check the physical spacing,
// including the old 133 m range and the shoulder on a 13 m dwelling.
const rise=new Function('t','exp2','return '+volumeBake.match(/if\(t>26\.\)h=([^;]+)/)[1])
const row=new Function('h','log2','return '+volumeRead.match(/if\(h>2\.6\)t=([^;]+)/)[1])
const height=t=>rise(t,x=>2**x)
assert.ok(height(63)>133)
for(let t=26;t<=63;t+=.25){
 assert.ok(Math.abs(row(height(t),Math.log2)-t)<1e-10)
 if(height(t)<13)assert.ok(height(t+1)-height(t)<1.7)
}
assert.ok(Math.abs(height(26)-2.6)<1e-8)
assert.match(volumeBake,/MANUAL_SURVEY_FILTER/)
console.log('PASS tour LOD, stitched terrain contacts and solar section heights',{checked})
