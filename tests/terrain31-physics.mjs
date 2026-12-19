import assert from 'node:assert/strict'
import {terrainState,addSoil,lastEdit,terrainDelta} from '../src/terrain.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
// A 3:4:5, 5:12:13 or 8:15:17 pair. The earlier scoop region plus
// the 10 cm lattice diagonal must fit inside the merged survey circle.
for(const [x,y,d] of [[3,4,5],[-5,12,13],[8,-15,17]]){
 const w={terrain:terrainState()}
 addSoil(w,0,0,15,.05)
 addSoil(w,x,y,15,.05)
 near(lastEdit(w.terrain,0).radius,d+.05+Math.SQRT2*.1)
 near(lastEdit(w.terrain,1).radius,.05+Math.SQRT2*.1)
 // 15 kg at 1500 kg/m³ deposited on a single 0.01 m² node raises
 // it 1 m. At one half and one quarter of the basis area, 0.5/0.25.
 near(terrainDelta(x,y,w),1)
 near(terrainDelta(x+.05,y,w),.5)
 near(terrainDelta(x-.05,y-.05,w),.25)
}
console.log('PASS terrain edit bounds and bilinear support')
