// The visit by shuttle: what happens when, where its doors lead, and that a
// pair of boots gets from each of them to all the others.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {arrivalState,arrivalGround,bridgeDoor,bridgeExits,cabinExits,cabinAt,bridgeAt,seatEye,settle} from '../src/trial-arrival.mjs'
import {descentAt,flightTime,berth} from '../src/arrival-path.mjs'
import {shuttleSpec} from '../src/shuttle-spec.mjs'
import {cab,hall,toWorld,toLocal,origin} from '../src/arrival-spec.mjs'
import {doors} from '../src/trial-doors.mjs'
import {readRoom} from '../src/room-view.mjs'
import {futureGround} from '../src/future-plan.mjs'
import {between,docking} from '../src/trial-pass.mjs'
import {reach} from './trial-rooms.mjs'

const near=(a,b,e,why)=>assert.ok(Math.abs(a-b)<e,`${why||''} ${a} ≠ ${b}`)
// The way down waits until the scene can be drawn, and runs once.
const t=arrivalState(),seen=[]
t.advance(5);assert.equal(t.frame.arrival.t,0);assert.deepEqual(t.take(),[])
assert.equal(t.stage,'seat');assert.equal(t.frame.arrival.inside,'cabin')
t.open()
for(let i=0;i<(flightTime+20)*30;i++){t.advance(1/30);for(const e of t.take())seen.push([e.type,t.frame.arrival.t])}
assert.deepEqual(seen.map(e=>e[0]),['chair','touchdown','dock'])
near(seen[1][1],flightTime,.04);near(seen[2][1],flightTime+settle,.04)
assert.equal(t.frame.arrival.p.height,0);assert.equal(t.frame.arrival.bridge,0)
assert.ok(!t.board()&&!t.canLeave()&&t.near()>1e6,'no ride in this visit')
t.stand();assert.equal(t.stage,'foot');assert.equal(t.frame.arrival.bridge,1);assert.equal(t.frame.arrival.chair,null)
// Eye of the passenger: behind the pane, over the floor of the cabin.
const eye=seatEye(descentAt(flightTime+settle))
near(Math.hypot(eye[0]-berth.x,eye[1]-berth.y),3.36,1e-9);near(eye[2]-berth.z,shuttleSpec.floor+1.24,1e-9)
// The bridge meets the hatch. Its floor is that of the cabin.
const mouth=toWorld(-Math.sin(cab.yaw)*cab.out,Math.cos(cab.yaw)*cab.out),craft=cabinAt(descentAt(flightTime+settle))
near(Math.hypot(mouth[0]-craft.x,mouth[1]-craft.y),5.27,.02,'hatch');near(origin.z,craft.z,1e-9)
assert.ok(Math.cos(Math.atan2(mouth[1]-craft.y,mouth[0]-craft.x)-craft.yaw)>.9999,'the mouth lies in front of the hatch')
const back=toLocal(...toWorld(3,40,1));near(back[0],3,1e-9);near(back[1],40,1e-9);near(back[2],1,1e-9)
// Sounds in the dark stay within the time that it lasts.
for(const w of [between,docking(false),docking(true)])assert.ok(w.cues.every(c=>c[0]<w.hold)&&w.air(0)===1)

// Doors: inside the rooms one can stand at each, and walk between all.
const load=n=>readFileSync(new URL('../src/rooms/'+n+'.bin',import.meta.url))
const rooms={bridge:await readRoom(load('bridge')),cabin:await readRoom(load('cabin'))}
const exits={bridge:bridgeExits(doors),cabin:cabinExits(rooms.cabin)}
for(const [name,room] of Object.entries(rooms)){
 const at=reach(room),to=(x,y)=>Math.min(...at.map(p=>Math.hypot(p[0]-x,p[1]-y)))
 for(const d of exits[name]){
  assert.ok(to(d.spawn.x,d.spawn.y)<.12,name+' '+d.from+': free to stand')
  assert.ok(d.rails.every(r=>to(r[0],r[1])<1.1),name+' '+d.from+': rail within reach')
 }
 if(name==='bridge')for(const [x,y] of [[-6,56],[6,54],[-6.6,47.6],[4.5,57.5],[0,20],[0,70]])assert.ok(to(x,y)<.8,'hall '+[x,y]+' '+to(x,y))
 else for(const a of [1,3,5,7])assert.ok(to(2.2*Math.cos(a*Math.PI/4),2.2*Math.sin(a*Math.PI/4))<.6,'round the trunk')
}
const ways=Object.fromEntries(exits.bridge.map(d=>[d.from,d.to?.room||null]))
assert.deepEqual(ways,{hatch:'cabin',lock:null,tube:'home'})
assert.equal(exits.cabin[0].to.room,'bridge')
for(const d of [...exits.bridge,...exits.cabin])if(d.to&&d.to.room in exits)assert.ok(exits[d.to.room].some(q=>q.from===d.to.at),'there is a place to arrive at')

// Outside: the door at the foot of the lift, open ground round it, and
// nothing to walk through under the hall and the ship.
const bare={loaded:1,support:futureGround,solid:()=>false},g=arrivalGround(bare),{out}=bridgeDoor
assert.ok(!g.solid(out.x,out.y,out.z,.27));near(out.z,futureGround(out.x,out.y),1e-9)
assert.ok(bridgeDoor.rails.every(r=>Math.hypot(r[0]-out.x,r[1]-out.y)<2.4&&Math.abs(r[2]-futureGround(r[0],r[1])-1.3)<.01))
let reached=false
for(let k=0;k<30;k++){const x=out.x-Math.cos(out.yaw)*k*.1,y=out.y-Math.sin(out.yaw)*k*.1;if(g.solid(x,y,out.z,.27))break;reached||=bridgeDoor.rails.some(r=>Math.hypot(r[0]-x,r[1]-y)<1.9)}
assert.ok(reached,'the grip is reached before the cage')
assert.ok(g.solid(berth.x,berth.y,berth.z,.27)&&!g.solid(berth.x+4,berth.y,berth.z,.27))
const post=toWorld(hall.w-1.2,hall.y0+3.4);assert.ok(g.solid(post[0],post[1],0,.27))
assert.ok(doors.every(d=>d.room!=='bridge'),'the other visit has no such door')
console.log('PASS shuttle visit: way down, doors and footing')
