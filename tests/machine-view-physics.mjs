import assert from 'node:assert/strict'
import {socketAt,rackState,turns} from '../src/machine-view.mjs'
import {rackIds} from '../src/machines.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' ≠ '+b)
const xyz=(position,want)=>position.forEach((x,i)=>near(x,want[i]))
// 25 columns × 19 rows in 1920 × 1720 mm. The corner
// sockets are 12 × 76.8 and 9 × (1720/19) mm from centre.
xyz(socketAt('standard',0),[-.9216,0,-.8147368421052632])
xyz(socketAt('standard',237),[0,0,0])
xyz(socketAt('standard',474),[.9216,0,.8147368421052632])
// 17 × 14 in 770 × 620 mm. Row 6 is half a pitch low.
for(const type of ['B','C']){
 xyz(socketAt(type,0),[-.36235294117647,0,-.28785714285714])
 xyz(socketAt(type,110),[0,0,-.02214285714286])
 xyz(socketAt(type,237),[.36235294117647,0,.28785714285714])
 // One quarter, half and three quarters of the unloading stroke.
 // 238 × (1 − x²(3 − 2x)) = 200.8125, 119, 37.1875.
 for(const [p,n] of [[0,238],[.025,200],[.05,119],[.075,37],[.1,0]]){
  const job={id:'lCoil',input:{[rackIds[type]]:1},stage:'sinter',p}
  assert.equal(rackState({job,stock:{}},type).count,n)
 }
}
// Count completed sockets only. Uniform temperature ramp between
// 300 K and 1260, 1120 and 875 K in the no-storage display model.
for(const [type,counts,kelvin] of [
 ['standard',[118,237,356],[540,780,1020]],
 ['B',[59,119,178],[505,710,915]],
 ['C',[59,119,178],[443.75,587.5,731.25]]
])for(let i=0;i<3;i++){
 const job={id:rackIds[type],p:(i+1)*.25,stage:'mount'},m={job,stock:{},kw:1}
 assert.equal(rackState(m,type).count,counts[i])
 job.stage='warm'
 near(rackState(m,type).kelvin,kelvin[i])
}
// Rated speed 25 rev/s for the 60 s trial. Closed loop follows
// the actual four-bit commands and may remain stationary.
for(const [p,n] of [[.01,15],[.25,375],[.5,750],[1,1500]]){
 near(turns({stage:'spin',p}),n)
 near(turns({stage:'control',p,turns:17}),17)
 near(turns({stage:'warm',p}),0)
}
console.log('PASS  Rack socket pitch, cathode warm-up and test shaft phase')
