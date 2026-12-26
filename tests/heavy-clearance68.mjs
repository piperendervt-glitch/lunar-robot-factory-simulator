import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {initializeChassis,heavyCollision,sweepRadius} from '../src/heavy.mjs'
import {departure,heavyClearance,routeWarning,sight} from '../src/heavy-clearance.mjs'
import {heavyDriving} from '../src/heavy-ui.mjs'
import {atlasSymbols} from '../src/atlas.mjs'
import {seatPark} from '../src/park.mjs'
import {initEarth,earthDisplay} from '../src/earth.mjs'

const close=(a,b,eps=.002)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const en=a=>a,ja=(a,b)=>b
const rig=(x=10,y=11,a=0)=>initializeChassis({kind:'excavator',id:194,x,y,a})
{
 // Commissioning layout. Each end of the turn hits the same parked rover,
 // but with a different drum. No command is sent by any of the previews.
 const w=init(),t=rig(),r=w.rovers[0]
 Object.assign(r,{x:6.928945175747239,y:6.96758081867946})
 w.heavy.push(t,{kind:'shop',id:190,x:-23,y:7,ready:true})
 w.park.units.push(seatPark(w,{kind:'pv',id:'p1',x:21,y:7,k:'pv',ready:true,soil:0,panels:40,cell:'earth',metres:100,kg:769}))
 const before=structuredClone(w)
 const room=heavyClearance(w,t)
 const {front,rear,left,right}=room
 close(sweepRadius,5.08)
 close(front.at,.92);assert.equal(front.park.id,'p1')
 close(rear.at,18.92);assert.equal(rear.other.id,190)
 const d=Math.hypot(r.x-t.x,r.y-t.y),a=Math.atan2(t.y-r.y,t.x-r.x)
 const cap=Math.acos((d*d+3.3**2-(1.78+.6)**2)/(2*d*3.3))
 close(left.at,a-cap);close(right.at,Math.PI-a-cap)
 for(const [hit,sign] of [[left,1],[right,-1]]){
  assert.equal(hit.rover,r);assert.equal(hit.u,-sign*3.3)
  assert.equal(heavyCollision(w,t,t.x,t.y,sign*(hit.at-.002)),undefined)
  assert.equal(heavyCollision(w,t,t.x,t.y,sign*hit.at).rover,r)
 }
 const tower={x:26,y:11},turn={x:10,y:42}
 assert.equal(departure(w,t,room,tower).stage,'straight')
 assert.equal(departure(w,t,room,turn).stage,'turn')
 assert.equal(departure(w,t,room,{x:10.5,y:11}),undefined)
 assert.equal(departure(w,t,room,{x:1e200,y:11}),undefined)
 for(const D of [ja,en]){
  const text=heavyDriving(w,t,{lift:1,spin:0},{D,button:()=>'',key:()=>''})
  for(const fragment of ['0.92 m','18.92 m','5.08 m',D('rear drum','後ろのドラム'),D('rover 01','ローバー 01')])assert.ok(text.includes(fragment))
  assert.ok(routeWarning(w,t,room,turn,D,'').includes(D('will hit','当たります')))
  assert.ok(routeWarning(w,t,room,tower,D,'').includes(D('solar park','発電所')))
  const marker=atlasSymbols(w,[],D).find(s=>s.obj?.kind==='heavy'&&s.obj.id===t.id)
  assert.equal(marker.x,t.x);assert.equal(marker.y,t.y)
 }
 assert.deepEqual(w,before)
}
{
 const w=init(),t=rig(38,36,Math.PI/2)
 w.heavy.push(t)
 const r=w.rovers[0]
 Object.assign(r,{x:t.x,y:t.y+sight+10})
 const room=heavyClearance(w,t)
 for(const hit of Object.values(room))assert.equal(hit,undefined)
 const line=departure(w,t,room,{x:t.x,y:t.y+sight+15})
 close(line.hit.at,sight+10-sweepRadius-.6)
 r.y=t.y+8
 const ahead=heavyClearance(w,t)
 close(ahead.front.at,8-sweepRadius-.6)
 t.a=-Math.PI/2
 close(heavyClearance(w,t).rear.at,ahead.front.at)
}
{
 // The unrolled panel starts abruptly four metres along a fallen tower.
 const w=init(),t=rig(46,55.4)
 w.heavy.push(t)
 w.park.units.push({id:'p1',x:50,y:47,ready:true,fallen:true,panels:40,fallX:1,fallY:0,reach:30})
 const {front}=heavyClearance(w,t)
 close(front.at,50+4-1.65-t.x)
 assert.ok(!heavyCollision(w,t,t.x+front.at-.002,t.y,0))
 assert.equal(heavyCollision(w,t,t.x+front.at,t.y,0).park.id,'p1')
}
{
 // Operators in different cabs read their own reported position. Moving
 // a vehicle after transmission must not change an Earth-side forecast.
 const w=init(),one=rig(45,35),two={...rig(72,89),id:195}
 w.realism.earthOnly=true
 w.heavy.push(one,two)
 Object.assign(w.rovers[0],{x:53,y:35})
 initEarth(w)
 const received=earthDisplay(w),[a,b]=received.heavy
 const cab=t=>heavyDriving(received,t,{id:t.id,lift:1,spin:0},{D:en,button:()=>'',key:()=>''})
 const first=cab(a)
 assert.ok(first.includes('Last report')&&first.includes('rover 01'))
 assert.ok(!cab(b).includes('rover 01'))
 Object.assign(w.rovers[0],{x:80,y:89})
 assert.equal(cab(a),first)
 assert.ok(!cab(b).includes('rover 01'))
 assert.equal(heavyClearance(w,one).front,undefined)
 close(heavyClearance(w,two).front.at,8-sweepRadius-.6)
}
{
 const w=init(),t=rig(38,36)
 w.heavy.push(t)
 Object.assign(w.rovers[0],{x:48,y:41})
 const room=heavyClearance(w,t)
 assert.equal(departure(w,t,room,{x:48,y:36,a:Math.PI/2}).stage,'arrive')
 Object.assign(w.rovers[0],{x:35,y:32})
 const {left}=heavyClearance(w,t)
 assert.equal(command(w,'heavy',[{work:'drive',id:t.id,turn:1}]),'')
 advanceTicks(w,600,undefined,()=>!!t.fault)
 assert.equal(t.fault,'collision')
 close(t.a,left.at,.18/30+.002)
 assert.equal(w.rovers[0].damage,1)
}
console.log('PASS 68b · heavy turn envelope, first contacts, bilingual warnings, unchanged commands and damage')
