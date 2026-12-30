import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {centre,posts,pitch,discPoints,solarRadius,samples,sections,sunSections} from './future-sun-survey.mjs'
import {volumeBake} from './future-sun-volume.mjs'

// The full disc has 15 equal-area strips. 15 divides 255, so full Sun
// adds to exactly one in each normalised channel.
export {samples}
export const span=[819.2,1228.8]
const half=span.map(x=>x/2)
export const coordinates=`(vWorld.xy-vec2(${centre[0]}.,${centre[1]}.))/vec2(${span})+.5`

// The mesh depth is compared in light space, but its integral lives in
// plan view. Rasterising from each solar direction preserves gaps under
// decks and between the chords of an open truss.
// WebGL 2 does not require linear float textures. Nearest filtering
// snaps a ground receiver to 1 m squares even on the 10 cm atlas.
// The sections pack different solar directions side-by-side, so
// interpolate only along the transverse (y) coordinate there.
function accumulate(surface,depth,axis,cuts,h,slope){
 const defines=surface.magFilter===T.LinearFilter?{}:{MANUAL_SURVEY_FILTER:1}
 const uniforms={surface:{value:surface},sourceDepth:{value:depth},axis:{value:axis},
  cuts:{value:cuts},cutHeight:{value:Math.floor((h-posts)/sections)},slope:{value:slope},
  sunAt:{value:new T.Matrix4()},strip:{value:0}}
 return new FullScreenQuad(new T.ShaderMaterial({uniforms,defines,
  depthWrite:false,depthTest:false,blending:T.AdditiveBlending,transparent:true,toneMapped:false,
  vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   varying vec2 coord;
   uniform highp sampler2DShadow sourceDepth;
   uniform highp sampler2D surface;
   uniform vec2 axis;
   uniform mat4 sunAt;
   uniform float strip;
   vec2 bedAt(vec2 uv){
    #ifndef MANUAL_SURVEY_FILTER
     return textureLod(surface,uv,0.).rg;
    #else
    vec2 q=uv*vec2(textureSize(surface,0))-.5,f=fract(q);
    ivec2 k=ivec2(floor(q));
    return mix(mix(texelFetch(surface,k,0).rg,texelFetch(surface,k+ivec2(1,0),0).rg,f.x),
               mix(texelFetch(surface,k+ivec2(0,1),0).rg,texelFetch(surface,k+ivec2(1),0).rg,f.x),f.y);
    #endif
   }
   ${volumeBake}
   void main(){
    vec2 xy=(coord-.5)*vec2(${span});
    vec2 s=vec2(dot(xy,axis),dot(xy,vec2(-axis.y,axis.x)));
    vec2 bed=bedAt(.5+s/${(pitch*posts).toFixed(1)});
    vec3 p=vec3(xy+vec2(${centre[0]}.,${centre[1]}.),bed.r);
    vec3 q=(sunAt*vec4(p,1.)).xyz*.5+.5;
    float f=clamp(bed.g*${samples}.-strip,0.,1.);
    float pass=texture(sourceDepth,q);
    gl_FragColor=vec4(f*pass/${samples}.,sectionLight(),0.,1.);
   }`}))
}

export function* bakeSun(renderer,{stock,loose},survey,light,report){
 const {u,v,el,edge}=light
 const max=renderer.capabilities.maxTextureSize
 const w=Math.min(8192,max),h=Math.min(12288,max)
 const atlas=new T.WebGLRenderTarget(w,h,{format:T.RGFormat,depthBuffer:false,
  magFilter:T.LinearFilter,minFilter:T.LinearMipmapLinearFilter})
 const surface=new T.DataTexture(survey.map instanceof Float32Array?survey.map:survey,posts,posts,T.RGFormat,T.FloatType)
 const cuts=new T.DataTexture(survey.cuts??sunSections(surface.image.data,light),sections*(samples+1),posts,T.RedFormat,T.FloatType)
 for(const grid of [surface,cuts]){
  if(renderer.extensions.has('OES_texture_float_linear'))grid.magFilter=grid.minFilter=T.LinearFilter
  grid.needsUpdate=true
 }
 const camera=new T.OrthographicCamera()
 camera.up.set(0,0,1)
 const focus=new T.Vector3(...centre,-166),axis=new T.Vector2(u,v)
 const diameter=2*(Math.abs(v)*half[0]+Math.abs(u)*half[1])+18
 const width=Math.min(max,Math.ceil(diameter/.095)),height=Math.min(max,4096)
 const depth=new T.DepthTexture(width,height,T.UnsignedIntType)
 depth.compareFunction=T.LessEqualCompare
 depth.minFilter=depth.magFilter=T.LinearFilter
 const map=new T.WebGLRenderTarget(width,height,{format:T.RedFormat,depthTexture:depth})
 const screen=accumulate(surface,depth,axis,cuts,h,Math.tan(el))
 const sky=new T.Scene()
 sky.matrixWorldAutoUpdate=false
 const material=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 for(const o of stock){
  // A read-only view of the current stock buffers. In particular the
  // eye's onBeforeRender must never shorten a machine's instance list.
  sky.children.push(Object.assign(Object.create(o),{visible:true,material,children:[],
   onBeforeRender:T.Object3D.prototype.onBeforeRender,onAfterRender:T.Object3D.prototype.onAfterRender}))
 }
 const points=discPoints(samples,(edge-el)/solarRadius)
 const start=performance.now()
 Object.assign(report,{w,h,width,height,samples,meshes:stock.length,
  triangles:stock.reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count*(o.count??1)/3,0)})
 let complete=false
 report.ms=[]
 const colors=new T.Color(),beam=new T.Vector3()
 try{
  for(let i=0;i<samples;i++){
   const [a,b]=points[i],e=el+b*solarRadius,az=a*solarRadius/Math.cos(el)
   beam.set(u*Math.cos(az)-v*Math.sin(az),v*Math.cos(az)+u*Math.sin(az),Math.tan(e)).normalize()
   const thick=94+Math.abs(beam.z)*(Math.abs(u)*half[0]+Math.abs(v)*half[1]+15)
   Object.assign(camera,{left:-diameter/2,right:diameter/2,top:thick,bottom:-thick,near:1,far:2601})
   // Stratify the raster phase as well as the ray. A level roof must
   // not round in the same direction on all fifteen depth maps.
   const offset=2*thick*(((7*i+12)%samples-7)/samples)/height
   camera.top-=offset
   camera.bottom-=offset
   camera.position.copy(focus).addScaledVector(beam,1301)
   camera.lookAt(focus)
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   const {sunAt,strip}=screen.material.uniforms
   sunAt.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   strip.value=samples-1-i
   const {xr,shadowMap,autoClear}=renderer,old=renderer.getRenderTarget()
   const vr=xr.enabled,shadow=shadowMap.autoUpdate,alpha=renderer.getClearAlpha()
   renderer.getClearColor(colors)
   try{
    xr.enabled=shadowMap.autoUpdate=renderer.autoClear=false
    renderer.setRenderTarget(map)
    renderer.clearDepth()
    renderer.render(sky,camera)
    renderer.setRenderTarget(atlas)
    if(!i){renderer.setClearColor(0,0);renderer.clearColor()}
    atlas.texture.generateMipmaps=i===samples-1
    screen.render(renderer)
   }finally{
    renderer.setClearColor(colors,alpha)
    renderer.setRenderTarget(old)
    xr.enabled=vr
    shadowMap.autoUpdate=shadow
    renderer.autoClear=autoClear
   }
   report.ms.push(Math.round(performance.now()-start))
   if(i%5===4&&i<samples-1)yield
  }
  report.submitMs=performance.now()-start
  complete=true
  return atlas
 }finally{
  if(!complete)atlas.dispose()
  map.dispose()
  surface.dispose()
  cuts.dispose()
  for(const mesh of loose)mesh.dispose()
  screen.material.dispose()
  material.dispose()
 }
}
