import assert from 'node:assert/strict'
import {Scene,ShaderLib,ShaderChunk,Vector3} from 'three'
import {MOON} from '../src/physics.mjs'
import {sunSections,sections,spacing,posts,samples,solarRadius,discPoints,visibleDisc} from '../src/future-sun-survey.mjs'
import {sunlight,siteReceiver,volumeRead} from '../src/future-sun-volume.mjs'
import {daylightAt,rideDay} from '../src/future-date.mjs'
import {solarShader} from '../src/shadows.mjs'
import {grainLight} from '../src/future-dust.mjs'
import {prepareVisit} from '../src/visit-warm.mjs'
import {curtain} from '../src/future-scatter.mjs'
import {walkingMaterial} from '../src/suit-material.mjs'

const {sky:{el},edge}=daylightAt(rideDay)
const disc=discPoints(samples,(edge-el)/solarRadius)
for(const H of [.5,1,2,5])for(const h of [0,.5,1,1.5,2,3,5]){
 for(const d of [35,70,95,137,180,274,470,685,900]){
  const a=Math.atan((H-h)/d)
  const expected=visibleDisc((el-a)/solarRadius)
  assert.ok(Math.abs(disc.filter(([,y])=>el+y*solarRadius>a).length/samples-expected)<.04)
 }
}

// Compare the production hull queries to exhaustive intersections of
// each ray with an undulating profile, including the lunar curvature.
const survey=new Float32Array(posts*posts*2)
for(const j of [0,711,posts-1])for(let i=0;i<posts;i++)
 survey[2*(j*posts+i)]=-186+5*Math.sin(i/87)+.9*Math.sin(i*.13+j)+.012*(i-800)
const cuts=sunSections(survey,{el,edge})
for(const j of [0,711,posts-1])for(let k=0;k<sections;k+=3){
 const a=posts/2+(k+.5-sections/2)*spacing
 const b=(j*sections+k)*(samples+1)
 assert.ok(Math.abs(cuts[b]-.5*(survey[2*(j*posts+a-1)]+survey[2*(j*posts+a)]))<.00002)
 for(const [s,[,y]] of disc.entries()){
  let horizon=-Infinity
  const slope=Math.tan(el+y*solarRadius)
  for(let i=a+spacing;i<posts;i++){
   const d=i+.5-a
   horizon=Math.max(horizon,survey[2*(j*posts+i)]-d*slope-d*d/(2*MOON.radius))
  }
  assert.ok(Math.abs(cuts[b+s+1]-horizon)<.00002)
 }
}
const scene=new Scene(),light=sunlight(scene)
assert.equal(light,sunlight(scene))
assert.notEqual(light,sunlight(new Scene()))
for(const defines of [{TOUR_SOFT_SUN:1},{TOUR_PAIRED_SUN:1},{}]){
 const sh={...ShaderLib.standard,uniforms:{},defines}
 solarShader(sh)
 assert.ok(!sh.fragmentShader.includes('siteDisc'))
 siteReceiver(sh,light)
 assert.ok(sh.fragmentShader.includes(volumeRead))
 assert.equal(sh.uniforms.surveyLight,light.surveyLight)
 assert.match(sh.fragmentShader,/exposedDisc\(solarVisibility\(\),cameraPosition-vViewPosition/)
 assert.match(sh.fragmentShader,/return min\(live,siteDisc\(point\)\)/)
 assert.doesNotMatch(sh.fragmentShader,/texelFetch\(rayAtlas/)
}
const plain={...ShaderLib.standard,uniforms:{}}
plain.fragmentShader=plain.fragmentShader.replace('#include <lights_fragment_begin>',ShaderChunk.lights_fragment_begin)
siteReceiver(plain,light)
assert.match(plain.fragmentShader,/getShadow\( directionalShadowMap[\s\S]*min\(directLight.color,directionalLight.color\*siteDisc/)
const suit=walkingMaterial({userData:{optical:{}}})
const garment={...ShaderLib.standard,uniforms:{},defines:{...suit.defines}}
suit.onBeforeCompile(garment)
assert.match(garment.fragmentShader,/ground,\.87\*daylight/)
assert.match(garment.fragmentShader,/beam\*returnFlux/)
siteReceiver(garment,light)
assert.doesNotMatch(garment.fragmentShader,/ground,\.87\*daylight|beam\*returnFlux/)
assert.match(garment.fragmentShader,/exposedDisc\(solarVisibility\(\)/)
suit.dispose()
const grains=grainLight(null,null,'',{},light)
assert.equal(grains.vertex.match(/surveyDepth\(p\.z,/g).length,4)
assert.match(grains.vertex,/receiver-d>24\.35\/\.004\*grainBias/)
assert.match(grains.vertex,/abs\(packedDepth\.a-1\.\/255\.\)/)
const noSurvey=grainLight(null,null,'',{})
assert.doesNotMatch(noSurvey.vertex,/surveyDepth/)
assert.equal(noSurvey.vertex.match(/unpackRGBAToDepth/g).length,4)
const spray=curtain(new Vector3(1,0,0),grains).root.material
assert.equal(spray.uniforms.surveyLight,light.surveyLight)
assert.match(spray.vertexShader,/min\(siteDisc\(p\),localSun\(p,r\)\)/)
assert.match(grains.vertex,/min\(siteDisc\(p\),grainSun\(p\)\)/)
// Room and site index uploads must share a single program. The material
// lives through both submissions, including cancellation during loading.
for(const cancel of [false,true]){
 let first,disposed=0
 const renderer={info:{programs:[]},xr:{isPresenting:false}}
 const view={host:{renderer,detector:{*link(){yield}}},*prepareLighting(){},
  *prepare(u,settings,entry,job){
   job.upload=function*(r,mat){
    assert.equal(r,renderer)
    assert.equal(mat,first)
    assert.equal(disposed,0)
    yield 'outdoor'
   }
  }}
 function* rooms(){
  return {*submit(upload){yield* upload()},*upload(mat){
   first=mat
   assert.ok(mat.isMeshBasicMaterial&&!mat.colorWrite&&!mat.depthWrite)
   mat.addEventListener('dispose',()=>disposed++)
  }}
 }
 const queue=prepareVisit(view,{graphics:{tourVR:true}},null,rooms())
 assert.equal(queue.next().value,'outdoor')
 assert.ok((cancel?queue.return():queue.next()).done)
 assert.equal(disposed,1)
}
console.log('PASS P7b solar sections, lunar horizon, suit return, terrain and particles')
