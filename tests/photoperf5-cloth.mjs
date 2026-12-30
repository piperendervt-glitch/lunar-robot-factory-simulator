import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {suitModel,soilSuit} from '../src/suit-model.mjs'
import {shade,packColour} from '../src/ray-part.mjs'

// White garment cloth from suit83, plus the stitched glove binding.
// The assignment stripe on a tour suit uses the default amber dye.
// Exclude the intentionally dark glove knit (.99), glove protector,
// elbow and knee facings (.84). The dark hood, hoses, equipment covers
// and load webbing (.96) have their own finishes, outside this cloth.
const soil=.1345,white=['pelvis','hut','shoulder','arm','elbow','forearm','hand','thigh','knee','shin','boot']
const excluded=new Set(['hand990','hand840','elbow840','knee840'])
function check(settings){
 const root=suitModel(settings),mesh=root.children[0]
 soilSuit(root,settings.driving?.18:settings.riding?.12:.25)
 const {color,clothLight,surf,weather,wear}=mesh.geometry.attributes
 const minimum=new Map(),ignored=new Set(),tucks=new Map()
 for(const {name,first,end} of root.userData.links){
  const part=name.replace(/-?1$/,'')
  if(!white.includes(part))continue
  for(let i=first;i<end;i++){
   const kind=Math.round(surf.getY(i)*1000)
   const pass=clothLight.getX(i)
   assert.ok(pass>0&&pass<=1)
   if(excluded.has(part+kind)){
    ignored.add(part+kind)
    assert.equal(pass,1)
    continue
   }
   if(kind!==940)continue
   const g=color.getY(i),y=.2126*color.getX(i)+.7152*g+.0722*color.getZ(i)
   // Check the clean and weathered substrates before illumination.
   const covered=g+(soil-g)*weather.getX(i)
   minimum.set(part,Math.min(minimum.get(part)??1,g,y,covered))
   if(pass===1)continue
   assert.ok(part==='arm'||part==='boot')
   const fold=tucks.get(part)??{min:1,max:0,sample:i}
   const lit=Math.fround(g*pass)
   fold.min=Math.min(fold.min,lit)
   fold.max=Math.max(fold.max,lit)
   tucks.set(part,fold)
   if(part==='arm'){
    // In the seam allowance only 41% reaches the yarn. The old fines
    // still cover their share of the surface above the folded layer.
    const fill=soil*.52*wear.getW(i)
    assert.ok(Math.abs(lit-((g-fill)*.41+fill))<.00001)
   }
  }
 }
 assert.deepEqual(ignored,excluded)
 for(const part of white){
  if(settings.far&&part==='hand')continue // No separate stitches on this cut.
  assert.ok(minimum.get(part)>soil,part+' minimum '+minimum.get(part))
 }
 if(!settings.driving||settings.far)return
 // Keep the shadows and the variation in the folds, including the
 // darkest points of the original close-up. No floor on the light.
 const sh={...ShaderLib.standard,uniforms:{}}
 mesh.material.onBeforeCompile(sh)
 assert.match(sh.vertexShader,/vColor\.rgb\s*\*=\s*clothLight/)
 const ray=shade({tint:[1,1,1],color:color.array,clothLight:clothLight.array,surf:surf.array})
 for(const [part,before] of [['arm',.07780215],['boot',.13115573]]){
  const {min,max,sample:i}=tucks.get(part)
  assert.ok(Math.abs(min-before)<1e-6&&max-min>.08,part+' fold '+[min,max])
  const rgb=[0,1,2].map(k=>Math.fround(color.array[3*i+k]*clothLight.getX(i)))
  assert.equal(ray(i)[0],packColour(...rgb))
 }
}
check({person:1,driving:true})
check({person:2,riding:true})
check({person:2,riding:true,farLegs:true})
check({person:3})
check({person:1,fallen:true})
check({person:3,far:true})
console.log('PASS minimum reflectance of each white cloth, separate light on tucked sleeves and boot straps')
