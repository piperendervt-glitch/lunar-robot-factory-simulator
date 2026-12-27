import assert from 'node:assert/strict'
import {fineBank,pocket,scattering} from '../src/future-scatter.mjs'
import {atMark,rideDuration,speed,travel} from '../src/future-ride.mjs'

const near=(x,y,e=1e-5)=>assert.ok(Math.abs(x-y)<e,[x,y])
const ride2=2+atMark(2)/speed+41
near(ride2,189.39241)
// Time each continuous interval of loose soil over the 300 s film.
// Do not count the final stop, even if the last patch is still soft.
const runs=[]
let open
for(let i=0;i<=30000;i++){
 const t=i/100
 if(t<rideDuration()&&fineBank(travel(t))>.5)open??=t
 else if(open!=null){
  if(t-open>=5&&t-open<=15)runs.push([open,t])
  open=null
 }
}
assert.ok(runs.length>=6&&runs.some(([a,b])=>a<ride2&&ride2<b))

// Read the two sets of launch speeds sent to the renderer without a graphics
// context. A launch test with the last contact exactly on the mark
// has zero timing correction and no light or noise assumptions.
function lobes(mark,t,grade=0){
 const spray=scattering({x:1,y:0,z:0},{uniforms:{},refresh(){}})
 const origin={x:0,y:1.075,z:0,c:1,s:0,side:1,source:'car',v:speed}
 spray.launch(0,0,[origin],{car:{s:mark}})
 spray.update(t,()=>grade)
 const data=[]
 const renderer={
  getClearColor(){},getClearAlpha(){},setClearColor(){},setRenderTarget(){},clear(){},
  render({geometry:g}){
   if(!g.attributes.centreTau)return
   for(let i=0;i<g.instanceCount;i++){
    const read=k=>Array.from(g.attributes[k].array.slice(4*i,4*i+4))
    data.push([read('centreTau'),read('axes'),read('heading')])
   }
  }
 }
 spray.draw(renderer,{near:.055,far:13000},{width:320,height:180})
 return data.filter(([,axes])=>axes[3]>0)
}
// The integral of the full projected kernel over concentric rings.
let integral=0
for(let i=0;i<10000;i++){
 const r=(i+.5)/10000,z=Math.sqrt(1-r*r)
 integral+=2*Math.PI*r*(2*z-2*z/3)*z**4/10000
}
near(integral,8*Math.PI/21)
const found=new Set()
for(let i=0;i<1000&&found.size<3;i++){
 const q=pocket(i,i+1)
 if(!q||fineBank(q.chain)!==1||found.has(q.up))continue
 // Measure the distribution before contact using a one-metre drop.
 const first=lobes(q.chain,1,-1),second=lobes(q.chain,2)
 assert.equal(first.length,10)
 const total=[0,0],seeds=new Set()
 for(const [j,[[x,y,z,opacity],[a,b,h,t],[c,s,shear,seed]]] of first.entries()){
  const edge=j>=5,i=j%5
  const speed=[.86,.68,.50,.32,.14][i]*q.up
  near(z,.022+speed-.812)
  near(h,.14*q.up)
  near(t,1)
  near(y-q.side*1.075,q.up*shear)
  near(c,1)
  near(s,0)
  assert.ok(h<=1.6*Math.min(a,b))
  const area=opacity*a*b*h*integral
  total[Number(edge)]+=area
  seeds.add(seed)
  if(i===0){
   const [next,axes]=second.find(([,,dir])=>dir[3]===seed)
   // At two seconds gravity has taken 3.248 m from a vertical
   // displacement of 8, 10 or 12 m. Release height is 22 mm.
   near(next[2]+axes[2],[4.774,6.774,8.774][q.up-4])
   near(next[0],2*x)
   near(next[1],2*y-q.side*1.075)
   near(axes[2],2*h)
   assert.ok(axes[2]<=1.6*Math.min(axes[0],axes[1]))
   const cut=Math.exp(-.16*(.77*q.up)**2)
   const limit=Math.exp(-.16*q.up**2)
   near(area,(edge?.0455:.117)*q.amount*(cut-limit)/(1-limit))
  }
 }
 near(total[0],.117*q.amount)
 near(total[1],.0455*q.amount)
 assert.equal(seeds.size,10)
 assert.equal(lobes(q.chain,7.5).length,0)
 found.add(q.up)
}
assert.equal(found.size,3)
console.log('PASS tyre ejection times, tread and edge trajectories, shared projected area and energy distribution',runs)
