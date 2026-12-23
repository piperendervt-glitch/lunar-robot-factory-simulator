// The map's soil strips, and dust that is repainted only when it can show.
import assert from 'node:assert/strict'
import {soilStrips,mappedSoil} from '../src/atlas.mjs'
import {STRIDE,SCALE,replayEdits} from '../src/terrain.mjs'
import {stain,coverage} from '../src/deposition.mjs'
import {model} from '../src/assemblies.mjs'
{
 const dz={}
 for(let j=-20;j<20;j++)for(let i=-30;i<30;i++)if((i*7+j*13)%5)dz[i+STRIDE*j]=(i+j)%11?-.01:.02
 dz[40+STRIDE*3]=0 // refilled exactly to the survey
 const w={terrain:{dz,rev:1}},nodes=new Map(mappedSoil(w).map(p=>[Math.round(p.x*SCALE)+','+Math.round(p.y*SCALE),p.dz<0]))
 let count=0
 const strips=soilStrips(w)
 for(const {x,end,y,cut} of strips)for(let i=Math.round(x*SCALE);i<=Math.round(end*SCALE);i++){
  assert.equal(nodes.get(i+','+Math.round(y*SCALE)),cut);count++
 }
 assert.equal(count,nodes.size)
 assert.ok(strips.length<nodes.size)
 assert.deepEqual(soilStrips({terrain:{dz,rev:1,estimated:true}}),[])
 // Edits from the worker rejoin the touched rows to the same strips.
 for(let n=1;n<40;n++){
  const writes={}
  for(let k=0;k<30;k++)writes[(k*n*7)%70-35+STRIDE*((k*k+n)%50-25)]=[-.03,.01,0][(k+n)%3]
  replayEdits(dz,writes,w.terrain.rev,n+1)
  w.terrain.rev=n+1
  const order=(a,b)=>a.y-b.y||a.x-b.x,plain=({x,end,y,cut})=>({x,end,y,cut})
  assert.deepEqual(soilStrips(w).map(plain).sort(order),soilStrips({terrain:{dz:{...dz},rev:1}}).map(plain).sort(order))
 }
 console.log('PASS map strips cover exactly the disturbed nodes and keep cut and fill apart')
}
{
 const {wheels,tool}=model('rover').parts,g=wheels[0].geometry,p=g.attributes.position,dust=g.attributes.dust
 const r={dust:{rear:.2,front:.1,scoop:0}}
 let paints=0,worst=0,version
 for(let i=0;i<3000;i++){
  r.dust.rear+=1e-5
  version=dust.version
  stain(g,'wheel',r)
  paints+=dust.version-version
  for(let k=0;k<p.count;k+=97){
   const exact=coverage((r.dust.rear+r.dust.front)*Math.min(1,Math.hypot(p.getX(k),p.getY(k))/.16))
   worst=Math.max(worst,Math.abs(exact-dust.getX(k)))
  }
 }
 assert.ok(paints<20&&worst<1/512+1e-6,[paints,worst].join())
 r.dust.rear=r.dust.front=0
 stain(g,'wheel',r)
 assert.ok(dust.array.every(v=>v===0),'cleaning shows at once')
 version=tool.geometry.attributes.dust.version
 r.dust.scoop=1e-9
 stain(tool.geometry,'scoop',r)
 assert.ok(tool.geometry.attributes.dust.version>version,'first dust shows at once')
 console.log('PASS wheel dust: '+paints+' repaints in 3,000 ticks, coverage within',worst.toFixed(5))
}
