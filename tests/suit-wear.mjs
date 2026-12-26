// Measure deposited mass in joint space, including the overlap between
// the gaiter and the overshoe when the leg folds underneath the body.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {suitModel,soilSuit} from '../src/suit-model.mjs'
import {ankleHeight,shinLength} from '../src/suit-limbs.mjs'

for(const fallen of [false,true]){
 const suit=suitModel({fallen})
 const {position,surf,clothUV,dust,weather}=suit.children[0].geometry.attributes
 const links=new Map(suit.userData.links.map(link=>[link.name,link]))
 const p=new Vector3()
 soilSuit(suit,.35)
 for(const side of [-1,1]){
  function mean(name,select){
   const link=links.get(name==='plss'?name:name+side)
   const local=link.matrix.clone().invert()
   let n=0,sum=0
   for(let i=link.first;i<link.end;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(local)
    const h=p.z+ankleHeight+(name==='shin'?shinLength:0)
    if(!select(h,p.x*side,p.y,surf.getY(i),clothUV.getX(i)))continue
    sum+=dust.getX(i)/.35
    n++
   }
   assert.ok(n>20,link.name+' insufficient samples '+n)
   return sum/n
  }
  const vamp=mean('boot',(h,x,y,r)=>h>.055&&h<.09&&y>.1&&r>.9)
  const ankle=mean('boot',(h,x,y,r)=>h>.125&&h<.16&&r>.9)
  const hem=mean('shin',(h,x,y,r,u)=>h>.16&&h<.19&&u>0)
  const calf=select=>mean('shin',(h,x,y,r,u)=>h>.205&&h<.327&&u>0&&select(x,y))
  const upper=mean('shin',(h,x,y,r,u)=>h>.34&&h<.39&&u>0)
  const inside=calf(x=>x<-.06),outside=calf(x=>x>.06)
  const back=calf((x,y)=>y<-.06),front=calf((x,y)=>y>.06)
  const corner=mean('plss',(h,x)=>h<-.125&&x>.16)
  const center=mean('plss',(h,x)=>h<-.125&&Math.abs(x)<.09)
  console.log(fallen?'down':'stand',side,[vamp,ankle,hem,inside,outside,back,front,upper,corner,center].map(x=>x.toFixed(3)).join(' '))
  assert.ok(vamp>ankle&&Math.abs(ankle-hem)<.16,'continuous gradient across ankle')
  assert.ok(hem>inside&&hem>back&&Math.min(front,outside)>upper,'less dust towards knee')
  assert.ok(inside>outside+.03&&back>front+.03,'spray inside and behind')
  assert.ok(corner>center+.15,'rub on bottom corners of life support cover')
 }
 soilSuit(suit,0)
 assert.ok(dust.array.every(v=>v===0)&&weather.array.every(v=>v===0),'no deposits on clean suit')
}
console.log('PASS leg gradient, spray direction, pack corners and clean state')
