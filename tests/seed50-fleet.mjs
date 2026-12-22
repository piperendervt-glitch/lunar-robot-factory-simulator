import assert from 'node:assert/strict'
import {init,command,advanceTicks,step,rates,order,shippingQuote,roverInventory,BAY,restorePower} from '../src/sim.mjs'
import {bill} from '../src/machines.mjs'
import {fleet,locate} from '../src/dispatch-ui.mjs'
import {resizeRovers} from '../src/rover-ui.mjs'

function base(n=9){
 const w=init()
 w.free=true;w.credits=1000
 Object.assign(w.rovers[0],{x:-4,y:-4})
 for(let i=1;i<n;i++)w.rovers.push({...structuredClone(w.rovers[0]),x:i*2,y:-9,standby:true})
 return w
}
function list(w,ja){
 const D=(en,jp)=>ja?jp:en
 const button=(k,t)=>'<button data-key="'+k+'">'+t+'</button>'
 return fleet(w,[],{D,ja,button,name:k=>k==='rover'?D('Mining rover','採掘ローバー'):k,
  duration:String,elapsed:String,onSupplyRun:()=>false})
}
{
 // Wait at the actual hoist with a completed tenth lunar machine. Moving
 // the obstructing vehicle releases it without another order or kit.
 let w=base()
 Object.assign(w.rovers[8],BAY)
 Object.assign(w.equipment,{mre:1,lathe:1})
 const b=bill('lRover')
 for(const [k,v] of Object.entries(b.input)){
  const stock=k==='feed'?w:Object.hasOwn(w.metal.stock,k)?w.metal.stock:w.equipment
  stock[k]+=v
 }
 assert.equal(command(w,'metal',['lRover']),'')
 assert.equal(roverInventory(w).total,10)
 assert.equal(command(w,'assemble',[true]),'busy')
 advanceTicks(w,400000*30,undefined,()=>w.metal.ready)
 assert.equal(w.metal.ready?.id,'lRover')
 assert.equal(w.rovers.length,9)
 assert.equal(roverInventory(w).assembling,1)
 assert.equal(roverInventory(w).exitFree,false)
 assert.match(list(w,true),/搬出口に機体あり/)
 w=restorePower(JSON.parse(JSON.stringify(w)))
 assert.equal(command(w,'target',[8,'point',null,{x:1,y:-6}],8),'')
 advanceTicks(w,60*30,undefined,()=>w.rovers.length===10)
 assert.equal(w.rovers[9].machine.id,'lRover')
 assert.equal(w.rovers[9].local,b.local)
 assert.ok(Math.hypot(w.rovers[8].x-BAY.x,w.rovers[8].y-BAY.y)>1.5)
 assert.equal(w.metal.stock.lRover,0)
 assert.equal(roverInventory(w).assembling,0)
 assert.equal(roverInventory(w).total,10)
 assert.equal(locate(w,{kind:'rover',id:9}),w.rovers[9])
 for(const ja of [true,false]){
  const html=list(w,ja)
  assert.ok(html.includes(ja?'採掘ローバー 10':'Mining rover 10'))
  for(const item of ['data-section="rover9"','inspect:rover:9','locate:rover:9','option value="9"'])assert.ok(html.includes(item),item)
 }
}
{
 // The original kit line uses the same physical exit as the workshop.
 const w=base()
 w.cells.push(...['belt','coil','fab'].map((k,i)=>({...w.cells[0],id:w.uid++,k,x:[0,1,0][i],y:[1,0,-1][i],cost:32.88})))
 const spares=w.spares
 w.feed=60
 assert.equal(command(w,'assemble',[true]),'')
 advanceTicks(w,20000*30,undefined,()=>w.rovers.length===10)
 assert.equal(w.rovers.length,10)
 assert.equal(w.made,1)
 assert.equal(w.feed,0)
 assert.equal(w.spares,spares-120)
 assert.equal(roverInventory(w).exitFree,false)
}
{
 // A load is addressable even after its numeric suffix grows to two digits.
 const w=base(36)
 assert.equal(command(w,'configure',['rover35',1,'off']),'')
 const loads=rates(w).loads.filter(l=>l.kind==='rover')
 assert.deepEqual(loads.map(l=>l.id),w.rovers.map((_,i)=>'rover'+i))
 assert.deepEqual(loads.filter(l=>!l.enabled).map(l=>l.id),['rover35'])
 assert.match(list(w,false),/Mining rover 36/)
 assert.match(list(w,true),/inspect:rover:35/)
 assert.equal(roverInventory(w).dockBusy,false)
 assert.equal(shippingQuote(w,'small',{}).roverRoom,1)
 assert.equal(shippingQuote(w,'small',{rover:2}).err,'mass')
 assert.equal(shippingQuote(w,'medium',{rover:1}).roverRoom,1)
 assert.equal(shippingQuote(w,'medium',{feed:510}).roverRoom,0)
 assert.equal(shippingQuote(w,'medium',{rover:3}).err,'volume')
 assert.equal(shippingQuote(w,'medium',{rover:3},null,{size:'small'}).err,'')
 assert.equal(shippingQuote(w,'large',{}).roverRoom,5)
 assert.equal(order(w,'small',{rover:1}),'')
 assert.equal(roverInventory(w).total,37)
 assert.match(list(w,true),/飛行中 1/)
 assert.equal(roverInventory({...w,port:{extra:{items:{rover:2}}}}).inFlight,3)
 w.order.left=1
 advanceTicks(w,30)
 assert.equal(roverInventory(w).packed,1)
 step(w)
 assert.equal(w.rovers.length,37)
 assert.ok(w.rovers[36].ramp)
 assert.equal(roverInventory(w).total,37)
 const draft=[]
 assert.equal(resizeRovers(draft,Number.MAX_SAFE_INTEGER),'volume')
 assert.equal(draft.length,0)
}
