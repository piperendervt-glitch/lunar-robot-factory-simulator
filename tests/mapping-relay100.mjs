// A long narrow survey can run out of radio contact before either lane ends.
import assert from 'node:assert/strict'
import {advanceTicks,command} from '../src/sim.mjs'
import {surveyTrial} from '../src/mapping-trial.mjs'
import {ICE_BASIN,ground} from '../src/terrain.mjs'
import {cellAt} from '../src/mapping-record.mjs'
import {suggestPosts,pillarAwake} from '../src/pillar.mjs'
import {PILLAR,WORM} from '../src/mapping-spec.mjs'
import {radioLinks} from '../src/radio.mjs'

const w=surveyTrial(),m=w.mapping,t=m.worms[0],p=m.pillars[0]
const run=(seconds,until)=>advanceTicks(w,30*seconds,undefined,until)
const send=a=>assert.equal(command(w,'mapping',[a]),'')
send({do:'strip',points:[{x:10,y:-10},ICE_BASIN]})
const area=m.areas[0]
assert.ok(area.strip&&area.y1-area.y0>200)
assert.deepEqual(suggestPosts(w,area,4),[])
run(5400)
assert.ok(t.area===area.id&&t.phase==='wait'&&t.why==='radio'&&t.signal)
const {x,y}=t.signal,from={x:t.x,y:t.y},before=JSON.stringify(w)
const contact=q=>radioLinks(w,[{x:q.x,y:q.y,z:ground(q.x,q.y,w)+WORM.height}]).at(-1)
assert.ok(cellAt(w,x,y)&&!contact(t.signal))

// A regular oversized box, another strip, or a missing observation should
// never trigger a suggestion for this train. Deny access to live terrain.
const chart={...w,get terrain(){assert.fail('live terrain in relay suggestion')}}
assert.deepEqual(suggestPosts(chart,{...area,strip:null},4),[])
assert.deepEqual(suggestPosts(chart,{...area,id:-1},4),[])
assert.ok(!cellAt(w,ICE_BASIN.x,ICE_BASIN.y))
const unknown={...m, worms:[{...t,signal:ICE_BASIN}]}
assert.deepEqual(suggestPosts({mapping:unknown},area,4),[])
const posts=suggestPosts(chart,area,4)
assert.ok(posts.length>0&&posts.length<=4)
for(const q of posts){
 assert.ok(cellAt(w,q.x,q.y)&&q.grade<=PILLAR.level&&q.seen>0&&q.link)
 assert.ok(Math.abs(q.x-t.x)<=100&&Math.abs(q.y-t.y)<=100)
}
assert.deepEqual(suggestPosts(w,area,1),[posts[0]])
assert.equal(JSON.stringify(w),before)

// Use the first proposal and the ordinary deployment order. On this seed
// the next, lower spot beyond the rim again loses the link to a 3 m tower.
const site=posts[0]
send({do:'post',id:p.id,x:site.x,y:site.y})
run(3600,()=>p.phase==='watch')
assert.ok(p.phase==='watch'&&p.mast===1&&pillarAwake(w,p))
assert.ok(p.x===site.x&&p.y===site.y&&p.metres>0&&p.used>0)
assert.ok(contact({x,y}))
run(60,()=>t.phase==='survey'&&!t.why)
assert.ok(t.phase==='survey'&&!t.why&&!t.signal)
assert.ok(Math.hypot(t.x-x,t.y-y)<.05)
run(300,()=>t.phase==='wait'&&t.why==='radio')
assert.ok(t.signal&&!contact(t.signal)&&contact(t))
assert.ok(Math.hypot(t.x-x,t.y-y)<.05&&Math.hypot(t.x-from.x,t.y-from.y)>.4)
console.log('PASS long strip relay at',site.x,site.y,'resumed through the first gap, stopped at the next obstruction')

const start={x:t.x,y:t.y},energy=t.used,metres=t.metres
send({do:'bypass',id:t.id})
assert.ok(t.leg.reverse&&t.leg.detour&&t.path.length)
assert.equal(t.x,start.x)
assert.equal(t.y,start.y)
assert.equal(command(w,'mapping',[{do:'bypass',id:t.id}]),'busy')
run(2000,()=>t.phase==='wait'&&t.why==='radio')
const gain=Math.hypot(t.x-start.x,t.y-start.y)
assert.ok(gain>10&&t.used>energy&&t.metres>metres+gain)
assert.ok(t.signal&&contact(t)&&!contact(t.signal))
console.log('PASS operator-requested detour, advanced',gain.toFixed(2),'m, still obeys radio shadows')
