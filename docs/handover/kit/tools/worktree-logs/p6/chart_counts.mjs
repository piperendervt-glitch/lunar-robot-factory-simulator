// Classifications at mesh construction, and visibility lookups over the
// baked volumes. These counts are independent of a particular camera.
import {Mesh} from 'three'
import {readFileSync} from 'node:fs'
import {airlock} from '../../src/future-airlock.mjs'
import {pack} from '../../src/assemblies.mjs'
import {withDetail} from '../../src/mesh.mjs'
import {plan} from '../../src/future-plan.mjs'
import {fixtureMaps} from '../../src/future-lock-fixed.mjs'
const room=airlock(plan.airlock,{mesh(fn,fine=true){return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn))}})
const result={}
for(const [i,key] of ['hull','deck','left','right'].entries()){
 const ids=room.root.children[i].geometry.attributes.lockChart.array
 const parts=[0,0,0,0,0]
 for(let j=0;j<ids.length;j+=3)parts[ids[j]]++
 result[key]=parts
}
const maps=fixtureMaps(readFileSync(new URL('../../src/tex/lock-paths.bin',import.meta.url)))
for(const [key,n] of [['fixtureShade',3],['aisleShade',5]]){
 const data=maps[key].image.data
 const parts=[0,0,0]
 for(let i=0;i<data.length;){
  let mask=data[i++]
  if(n===5)mask+=data[i++]*256
  for(let j=0;j<n;j++,mask>>=2)parts[mask&3]++
 }
 result[key]=parts
}
console.log(JSON.stringify(result,null,1))
