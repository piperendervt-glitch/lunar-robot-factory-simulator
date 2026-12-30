import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Check the coefficients in the XR shader against hand-calculated
// daylight responses. No GPU or display required.
const source=readFileSync(new URL('../src/sensor.mjs',import.meta.url),'utf8')
const body=source.match(/vec3 resolveRidges\([^]*?\n\}/)[0]
assert.match(body,/if\(!lensHood\|\|depth<=ridgeBand\.x\)return c;/)
assert.match(body,/if\(depth>\.95\*planes.y\)\{\s*if\(!nativeRidges\)return c;/)
assert.match(body,/if\(min\(horizontal,vertical\)>=textureLod\(zMap,p,0\.\).r\)return c;/)
assert.equal(body.match(/sampleAt\(/g).length,4)
assert.match(body,/abs\(dot\(edge,sign\(sides-y\)\)\)/)
assert.match(body,/weight=share\*edge\*smoothstep\(ridgeBand.x,ridgeBand.y,depth\)/)
const [,min,max,start,end]=body.match(/share=mix\(([.\d]+),([.\d]+),smoothstep\(([.\d]+),([.\d]+),support\)\)/).map(Number)
const [,low,high]=body.match(/edge=smoothstep\(([.\d]+),([.\d]+),contrast\)/).map(Number)
const response=y=>y/(.78/6+y)
const [,black,white]=body.match(/share\*=mix\(([.\d]+),1\.,smoothstep\(0\.,([.\d]+),y\)\)/).map(Number)
const [,a,b,begin,full]=body.match(/else if\(nativeRidges\)share=mix\(share,mix\(([.\d]+),([.\d]+),smoothstep\(1\.,3\.5,support\)\),smoothstep\(([.\d]+),([.\d]+),depth\)\)/).map(Number)
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function resolve(y,sides,depth=100){
 const edges=sides.map(s=>{
  const contrast=Math.abs(s-y)/Math.max(s,y,1e-7)
  const t=Math.max(0,Math.min(1,(contrast-low)/(high-low)))
  return t*t*(3-2*t)
 })
 const support=Math.abs(edges.reduce((a,e,i)=>a+e*Math.sign(sides[i]-y),0))
 const u=Math.max(0,Math.min(1,(support-start)/(end-start)))
 let share=min+(max-min)*u*u*(3-2*u)
 if(depth===Infinity)share*=black+(1-black)*smooth(y/white)
 else share+=(a+(b-a)*smooth(u)-share)*smooth((depth-begin)/(full-begin))
 let centre=1,light=0,norm=0
 for(const [i,s] of sides.entries()){
  const w=share*edges[i]
  centre-=w
  norm+=w/(.78/6+s)
  light+=w*response(s)
 }
 assert.ok(centre>=0)
 return response((light+centre*response(y))/(norm+centre/(.78/6+y)))
}
function close(actual,expected){assert.ok(Math.abs(actual-expected)<1e-10)}
for(const y of [.0001,.01,.1,1,10]){
 const r=response(y)
 close(resolve(y,[0,0,0,0]),.36*r)
 close(resolve(0,[y,y,y,y]),.64*r)
 close(resolve(y,[0,0,y,y]),.765536*r)
 close(resolve(0,[0,0,0,y]),.094*r)
 close(resolve(y,[.97*y,y,y,1.03*y]),r)
 // Two equal and opposite high-contrast neighbours cancel in support.
 close(resolve(y,[0,10*y,y,y]),.812*r+.094*response(10*y))
 for(const z of [.01,.1,1,10]){
  // A step has one contrasting neighbour on either side of the edge.
  close(resolve(y,[z,y,y,y])+resolve(z,[y,z,z,z]),r+response(z))
 }
}
// A partially covered sky pixel keeps the original spill above
// the transition. An isolated sky pixel never reaches the filter.
close(resolve(0,[1,0,0,0],Infinity),.3*.094*response(1))
close(resolve(.001,[1,.001,.001,.001],Infinity),resolve(.001,[1,.001,.001,.001]))
for(const [depth,share] of [[165,.094],[222.5,.0895],[280,.085],[500,.085]]){
 close(resolve(0,[0,0,1,0],depth),share*response(1))
 close(resolve(1,[1,0,1,1],depth),(1-share)*response(1))
}
close(resolve(1,[0,0,0,0],500),.4*response(1))
console.log('PASS XR distant peaks, dips, lines, spill and ramps')
