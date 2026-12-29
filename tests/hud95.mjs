// The menus on the visor: when the list shows, how the picture follows the
// head, and what the card of the day paints.
import assert from 'node:assert/strict'
import {vrOptions} from '../src/vr-options.mjs'
import {Quaternion,Vector3,Euler} from 'three'
import {glance,trail,look,bearing,onTape,keys} from '../src/visor-hud.mjs'

const deg=Math.PI/180
const hold=(s,q,sec)=>{let v;for(let i=0;i<Math.round(sec*72);i++)v=glance(s,{dt:1/72,...q});return v}
let s={}
// Straight ahead and a passing look at the ground leave the view clear.
assert.equal(hold(s,{pitch:0},2),0)
assert.equal(hold(s,{pitch:-35*deg},look.wait-.1),0)
assert.equal(hold(s,{pitch:0},.1),0)
// A look down that stays brings the list, and it holds until the head is up.
assert.equal(hold(s,{pitch:-35*deg},1),1)
assert.equal(hold(s,{pitch:-24*deg},1),1)
assert.equal(hold(s,{pitch:-10*deg},.4),0)
// Between the two angles it does not come by itself.
assert.equal(hold({},{pitch:-24*deg},2),0)
// Looking at the raised glove or reaching for a handrail keeps the list away.
assert.equal(hold({},{pitch:-35*deg,wrist:10*deg},2),0)
assert.equal(hold({},{pitch:-35*deg,busy:true},2),0)
// Hidden and shown in steps, never beyond the ends.
s={};for(let i=0;i<400;i++){const v=glance(s,{pitch:(i%90<50?-35:0)*deg,dt:1/40});assert.ok(v>=0&&v<=1)}

// The head turns 200 degrees a second: never more than five behind.
const at=new Quaternion(),head=new Quaternion(),e=new Euler()
let far=0
for(let i=0;i<72;i++){head.setFromEuler(e.set(0,200*deg*i/72,0));trail(at,head,1/72);far=Math.max(far,at.angleTo(head))}
assert.ok(far<=look.slack+1e-6&&far>.5*look.slack,'lag '+far/deg)
for(let i=0;i<36;i++)trail(at,head,1/72)
assert.ok(at.angleTo(head)<.1*deg,'settles in half a second')
// A tremor of half a degree at 9 Hz is less than half as large on the visor.
let most=0
for(let i=0;i<144;i++){
 trail(at,head.setFromEuler(e.set(0,.5*deg*Math.sin(2*Math.PI*9*i/72),0)),1/72)
 if(i>72)most=Math.max(most,Math.abs(new Vector3(0,0,-1).applyQuaternion(at).x))
}
assert.ok(most<.25*deg,'tremor '+most/deg)
// Bearings run clockwise from north, x east and y north.
for(const [x,y,b] of [[0,1,0],[1,0,90],[0,-3,180],[-2,0,270],[1,1,45]])assert.ok(Math.abs(bearing(x,y)/deg-b)<1e-9,x+' '+y)
// East of north is right of the middle, also across north.
for(const [b,h,a] of [[90,0,90],[90,90,0],[10,350,20],[350,10,-20],[180,90,90]])assert.ok(Math.abs(onTape(b*deg,h*deg)/deg-a)<1e-9,[b,h])
// Every way of walking has its list, in both languages, for both players.
const was=vrOptions.mode
for(const mode of ['stick','room','arms','feet'])for(const visit of [true,false]){
 vrOptions.mode=mode
 const rows=keys(visit)
 assert.ok(rows.length>=7&&rows.length<=10,mode+rows.length)
 for(const [caps,ja,en] of rows){
  assert.ok(caps.length&&caps.every(k=>/^[A-Z ]+$/.test(k)));assert.match(ja,/[ぁ-んァ-ヶ一-龠]/);assert.doesNotMatch(en,/[ぁ-んァ-ヶ一-龠]/)
 }
 assert.equal(rows.some(r=>r[0][0]==='Y'),visit)
}
vrOptions.mode=was
console.log('PASS 95 · visor menus: a look down, a raised wrist, following the head, bearings, controls')
