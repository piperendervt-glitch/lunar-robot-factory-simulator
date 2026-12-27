import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial} from 'three'
import {pack} from '../src/assemblies.mjs'
import {box,withDetail} from '../src/mesh.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {panelMasks,panelStock} from '../src/future-panel-stock.mjs'
import {plan} from '../src/future-plan.mjs'
import {slotView,printStock} from '../src/future-print.mjs'
import {storeCooling} from '../src/future-processing.mjs'
import {storeService} from '../src/future-service-detail.mjs'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,[a,b])
// A diffuse receiver sees the projected solid angle, not an arbitrary
// darkness. Check the two lips, the diagonal packing and the flat limit.
near(slotView(.075,0),1)
near(slotView(.075,.46*(.088-.0375)),.850106)
near(slotView(.091,.78*(.069-.038)),.883050)
near(slotView(printStock.packedWidth/Math.hypot(11/30,.5),.016),.924159)
near(.5+.5*slotView(1.28,.5),.894012)
near(slotView(2,1),Math.SQRT1_2)

// The three material fractions can be averaged at any distance without
// losing their total area, bleeding into the lettering, or double counting.
const bytes=Uint8Array.from({length:4*512*384},(_,i)=>i%251)
panelMasks(bytes)
for(let i=0;i<bytes.length;i+=4){
 assert.equal(bytes[i+3],(i+3)%251)
 assert.ok(bytes[i]+bytes[i+1]+bytes[i+2]<=255)
}
const at=(x,y)=>4*(Math.floor(x)+512*(383-Math.floor(y)))
for(const [u,v,w,h,...coverage] of [
 [4,4,120,242,.102,.025,.003],[4,254,120,126,.076,.050,.006],
 [132,4,120,242,.118,.021,.003],[132,254,120,126,.088,.043,.006],
 [260,4,248,376,.071,.144,.004]
]){
 const sum=[0,0,0]
 for(let i=u;i<u+w;i++)for(let j=v;j<v+h;j++)
  for(let c=0;c<3;c++)sum[c]+=bytes[at(i,j)+c]
 sum.forEach((s,c)=>near(s/(255*w*h),coverage[c],.001))
}
for(const start of [4,132]){
 for(const y of [-.282,.282]){
  const x=start+120*(.5+y/.646)
  assert.equal(bytes[at(x,4+242*(.695-.6505)/.397)+2],255)
  assert.equal(bytes[at(x,254+126*(1.248-1.0835)/.193)+2],255)
 }
 // No stripes or repeated channels through the centre of either lid.
 for(let i=start+13;i<start+107;i++)for(const j of [130,150,170,190,312,326,348]){
  const k=at(i,j)
  assert.equal(bytes[k]+bytes[k+1]+bytes[k+2],0)
 }
}

// The facing of the two lids may be marked but the pigment, cut and
// chassis of either vehicle must not change, whichever car is built first.
const kit={mesh:(fn,fine)=>new Mesh(fine?withDetail(()=>pack(fn)):pack(fn),new MeshBasicMaterial())}
for(const fine of [false,true]){
 const body=lead=>car(carSpec,kit,false,fine,false,lead).root.children[0].geometry.attributes
 const front=body(true),own=body(false)
 for(const key of ['position','normal','color','surf','dust','weather']){
  assert.equal(front[key].count,own[key].count)
  assert.ok(front[key].array.every((v,j)=>v===own[key].array[j]))
 }
 const seams=front.edgeDist,seen=[0,0]
 for(let i=0;i<seams.count;i++){
  assert.ok(!own.edgeDist||own.edgeDist.getZ(i)<=2048)
  if(seams.getZ(i)<=2048)continue
  seen[(seams.getZ(i)-2050)/2]++
  near(front.position.getX(i),seams.getZ(i)===2050?-2.1115:-2.1125)
  near(front.normal.getX(i),-1)
  near(Math.abs(seams.getY(i)-2.5),.5)
  const port=front.position.getY(i)>0
  near(Math.abs(seams.getX(i)-(port?4.5:2.5)),.5)
 }
 assert.deepEqual(seen,[12,12])
}
for(const part of ['shed','cooler','skirt']){
 const post=part==='shed',cool=part==='cooler'
 const g=pack(()=>post?box(0,0,10,1.012,1.205,20.981,'96958f'):cool?storeCooling(plan.store):storeService())
 const {position,color,surf}=g.attributes,xyz=position.array.slice(),base=color.array.slice()
 panelStock(g,part)
 assert.deepEqual(position.array,xyz)
 const {edgeDist}=g.attributes
 let marked=0,returns=0
 for(let i=0;i<position.count;i+=6){
  const ratio=color.getX(i)/base[3*i]
  if(cool&&Math.abs(surf.getX(i)-.35)<1e-5){
   near(surf.getY(i),.76)
   near(color.getX(i),.042)
   near(position.getZ(i),1.56+(returns-3)*.314-.0525*Math.sin(.21)-.0155*Math.cos(.21))
   returns++
   continue
  }
  if(edgeDist.getZ(i)<2048){near(ratio,1);continue}
  assert.ok(ratio>=.84999&&ratio<=1.15001)
  for(let j=i;j<i+6;j++){
   near(color.getX(j)/base[3*j],ratio)
   near(edgeDist.getZ(j),post?2054:cool?2056:2058)
  }
  near(edgeDist.getX(i+2)-edgeDist.getX(i),cool?6:1)
  near(edgeDist.getY(i+2)-edgeDist.getY(i),post?8:1)
  if(part==='skirt')near(edgeDist.getX(i),2+marked)
  marked++
 }
 assert.equal(marked,post?4:cool?1:6)
 assert.equal(returns,cool?7:0)
}
console.log('PASS 72x printed slots, material areas, lead lids, shed posts and cooler')
