import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {sheet} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'
import {canopyShader,coversLeaf,crops,shapeLeaves,lampLines} from '../src/future-crops.mjs'
import {cropField,growLight} from '../src/future-grow-light.mjs'
import {deckArea,deckLux,housePalette,reflectedBeds} from '../src/future-spill.mjs'
import {domeSpec} from '../src/future-dome-spec.mjs'

// s = .75 gives x = .5. The centre of the first lobe is at
// 2.56 t + .27 - .42/2 + .12 = .5, the gap at 1.
assert.equal(coversLeaf(.75,.125,.54),true)
assert.equal(coversLeaf(.75,.3203125,.54),false)
assert.equal(coversLeaf(.5,.3203125,.54),true)
assert.equal(coversLeaf(1/6,.5,.89),true)
assert.equal(coversLeaf(0,.5,.89),false)

// A horizontal 1 m test sheet. A hole must leave both the height
// and the optical thickness untouched in the 36.46 mm survey.
const domes=[{x:0,y:0,z:0},{x:-40,y:0,z:0}]
const leaf=pack(()=>sheet([[[0,0,1],[0,1,1]],[[1,0,1],[1,1,1]]],'405a3f'))
shapeLeaves(leaf)
const field=cropField(leaf,domes)
const {width,height,data}=field.image
let hits=0,misses=0
for(let i=0;i<27;i++)for(let j=0;j<27;j++){
 const s=(j+.5)*28/height,t=(i+.5)*28/height
 const k=4*(width*(height/2+j)+height/2+i)
 const present=coversLeaf(s,t,leaf.attributes.bladeST.getZ(0))
 assert.equal(data[k+2],present?40:0)
 assert.equal(data[k+3],present?16:0)
 if(present)hits++
 else misses++
}
assert.ok(hits>400&&misses>70)

const material={...ShaderLib.standard,uniforms:{}}
growLight(material,field,domes,{value:false})
const cut=shader=>shader.fragmentShader.match(/float t=leaflet.y[\s\S]*?if\(outline>1\.\)discard;/)?.[0]
assert.ok(cut(material))
for(const pass of [ShaderLib.basic,ShaderLib.depth]){
 const sh={...pass}
 canopyShader(sh)
 assert.equal(cut(sh),cut(material))
}

const tray=pack(()=>crops(0,false))
shapeLeaves(tray)
const {color,normal,bladeST}=tray.attributes
const pigments=new Set()
let healthy=0,aged=0
for(let i=0;i<color.count;i+=3){
 if(!bladeST.getZ(i))continue
 // Neither diagonal corner can carry a discontinuity in the fold.
 for(const [a,b] of [[0,3],[2,4]])for(let axis=0;axis<3;axis++)
  assert.equal(normal.getComponent(i+a,axis),normal.getComponent(i+b,axis))
 const r=color.getX(i),g=color.getY(i),b=color.getZ(i)
 if(r>.08)aged++
 else{
  assert.ok(r>=.04&&r<=.06&&g>=.10&&g<=.15&&b>=.03&&b<=.05)
  // Reflection + transmission leaves a nonnegative absorbed fraction.
  assert.ok(.041<=r&&.061<=g&&.029<=b&&r+.041<1&&g+.061<1&&b+.029<1)
  pigments.add([r,g,b].join())
  healthy++
 }
 i+=3
}
assert.equal(pigments.size,6)
assert.ok(healthy>9000&&aged>0)
// Light normally incident on the reverse of a young leaf. At 17500 lx,
// the RGB signal before division by pi is (721.0875,1067.5,499.8875).
for(const key of pigments){
 const rho=key.split(',').map(Number)
 for(const [j,tau] of [.041,.061,.029].entries()){
  const outgoing=17500*[1.005,1,.985][j]*(tau/rho[j])*rho[j]
  assert.ok(Math.abs(outgoing-[721.0875,1067.5,499.8875][j])<1e-6)
 }
}

// Compare support culling with all four reflected copies. A strip
// rejected behind an opaque plane must have nonpositive incidence
// over both 13 mm diffuser offsets, including its endpoints.
let kept=0,culled=0
const signs=[1,-1]
for(const [x0,x1,y,z] of lampLines())for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){
 const px=i*.93,py=j*.85,height=1.1
 const all=[],near=[]
 for(const a of signs)for(const b of signs){
  const u=a*px,v=y*b-py
  if(Math.abs(v)>=3.6||Math.max(x0-u,u-x1)>=3.6)continue
  all.push([a,b])
  const n=[Math.sin(i),Math.cos(j),Math.sin(.43*i+.87*j)]
  const extent=Math.max((x0-u)*a*n[0],(x1-u)*a*n[0])+n[1]*v+n[2]*(z-height)+.01299*Math.abs(n[1])
  if(extent<-.00001){
   for(const side of signs)for(let m=0;m<=4;m++){
    const dx=(x0+(x1-x0)*m/4)*a-px,dy=v+.01299*side
    assert.ok(dx*n[0]+dy*n[1]+(z-height)*n[2]<0)
   }
   culled++
  }else kept++
 }
 if(Math.abs(Math.abs(py)-y)<3.6&&Math.max(x0-Math.abs(px),Math.abs(px)-x1)<3.6){
  for(const a of Math.abs(px)+x0<3.6?signs:[Math.sign(px)])
   for(const b of Math.abs(py)+y<3.6?signs:[Math.sign(py)])near.push([a,b])
 }
 assert.deepEqual(near,all)
}
assert.ok(kept&&culled)
// Of the power aimed at the deck, 82% reaches the trays. The remaining
// 18% spread over pi * 13.68² - 380 m² is an upper bound on the aisle.
assert.ok(Math.abs(deckArea-(Math.PI*13.68**2-380))<1e-8)
assert.ok(Math.abs(deckLux*deckArea-.18*domeSpec.lampLumens)<1e-6)
assert.ok(reflectedBeds.includes(housePalette))
const albedo=housePalette.match(/mix\(vec3\(([.0-9]+)\),vec3\(([^)]+)\),share\)/)
const neutral=Number(albedo[1]),leafTint=albedo[2].split(',').map(Number)
assert.equal(neutral,.30)
// Equal projected factors on the underside of a zenith rib give a
// foliage fraction of .64*.82. The colour changes at fixed return.
const Y=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722
const share=.64/(1+deckArea*deckLux/(380*domeSpec.bedLux))
assert.ok(Math.abs(share-.5248)<1e-8)
for(const s of [0,share,.64,1]){
 const hue=leafTint.map((c,i)=>domeSpec.tint[i]*(s*c+(1-s)*neutral))
 const loss=.11/Y(hue)
 assert.ok(loss>0&&loss<=1)
 const rho=hue.map(v=>loss*v)
 assert.ok(Math.abs(Y(rho)-.11)<1e-8)
 if(s===share)assert.ok(rho[1]/rho[0]<1.3)
}
console.log('PASS leaf outline and optical depth, continuous normals, pigments, transmission and strip culling',{hits,misses,healthy,aged,kept,culled})
