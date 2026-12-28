// node tools/lock-bake/sources.mjs path/to/emitters.txt
import {writeFileSync} from 'node:fs'
import {Color} from 'three'
import {liveOptics,whiteNits,amberNits} from '../../src/future-lock-fixtures.mjs'
import {diffusers} from '../../src/future-airlock-spec.mjs'
import {plan,futureGround} from '../../src/future-plan.mjs'
import {lunarSky} from '../../src/future-sky.mjs'
import {sunGrid,apronFlux} from '../../src/future-sun-grid.mjs'

const sun=lunarSky(plan.utc),apron=apronFlux(sunGrid(futureGround,sun,plan),plan.airlock)
const rows=[[sun.x,sun.y,sun.z,apron]]
function face(at,normal,width,height,rgb,kind=0){
 rows.push([kind,...at,...normal,width,height,...rgb])
}
const light=(tint,cd)=>new Color(tint).multiplyScalar(cd).toArray()
for(const [index,{at,normal}] of liveOptics.entries()){
 for(const side of [-.051,.051])face([at[0],at[1]+side*normal[2],at[2]-side*normal[1]],normal,diffusers.length,.073,[whiteNits,whiteNits,whiteNits],4+index)
}
for(let x=-8;x<=8;x+=2)for(const s of [-1,1]){
 face([x,3.005*s,.579],[0,-s,0],.068,.327,light(0xff9d37,amberNits))
 // The downward optic projects the remaining aisle light on the deck.
 // Treat the first leg as a spot, as in the live panel-light shader.
 rows.push([1,x,s*3.005,.4155,0,-s*.19,-.4155,.54,.4,...light(0xffac40,450)])
}
face([9.27,0,5.27],[-1,0,0],3.2,.6,[261,378,566])
// Blue light passing through the upper and lower opal return lips.
for(const z of [4.97,5.57])face([9.36,0,z],[1,0,0],3.2,.042,[2,95,500])
face([2.55,-2.93,2.04],[0,1,0],1.2,.4,[244,487,339])
face([.83,-2.93,2.04],[0,1,0],1.2,.4,[249,354,557])
writeFileSync(process.argv[2],rows.map(a=>a.join(' ')).join('\n'))
