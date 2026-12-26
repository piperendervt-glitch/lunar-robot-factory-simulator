import assert from 'node:assert/strict'
import {trailStones,stoneMesh} from '../src/stones.mjs'

// Candidate blocks before the wheel paths and graded pads are cleared.
// The site is patchy, so sample 4 ha rather than a single close-up.
const counts=[0,0,0,0,0],sizes=[.03,.05,.10,.30,.50]
let burial=0
for(let i=800;i<1000;i++)for(let j=-2150;j< -1950;j++)for(const s of trailStones(i,j)){
 assert.ok(s.d>=.03&&s.d<=1)
 if(s.d>=.30)assert.equal(s.sunk,1/3)
 else assert.ok(s.sunk>=.52&&s.sunk<=.74)
 for(const [k,d] of sizes.entries())if(s.d>=d)counts[k]++
 burial+=s.sunk
}
const expected=.26*(.03**-2.1-1)/(.1**-2.1-1)
assert.ok(Math.abs(counts[0]/40000-expected)<.05)
assert.ok(Math.abs((burial-counts[3]/3)/(counts[0]-counts[3])-.63)<.001)
for(const [k,d] of sizes.entries()){
 const fraction=(d**-2.1-1)/(.03**-2.1-1)
 assert.ok(Math.abs(counts[k]/counts[0]-fraction)<.007)
}
assert.deepEqual(trailStones(825,-1923),trailStones(825,-1923))

// All distances retain several oblique fractures above the bed.
const block={x:0,y:0,z:0,d:.2,turn:0,long:1,flat:.8,sunk:.5,tone:.5,lean:0,trail:true}
for(const near of [.5,11,20,48])for(let shape=0;shape<24;shape++){
 const {position:p,normal:n,color:c}=stoneMesh([{...block,shape,near}])
 const breaks=new Set()
 let low=0,high=0
 for(let i=0;i<p.length;i+=3){
  const z=p[i+2]
  assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-5)
  if(n[i+2]>.19&&n[i+2]<.94&&z>0)breaks.add(Math.round(Math.atan2(n[i],n[i+1])*6))
  if(z>.024)assert.ok(c[i]>.12&&c[i]<.145)
  low=Math.min(low,z)
  high=Math.max(high,z)
 }
 assert.ok(low<0&&high>.04&&breaks.size>=5)
}
console.log('PASS trail fragments',counts,'mean burial',burial/counts[0])
