// The sunbreak is thin enough for a post to cover less than one
// photosite. Resampling an already averaged colour on every pan spreads
// its outline across the wall. Retain the original developed samples
// of this static wall and count the ones falling inside each new pixel.
import * as T from 'three'
import {offsets} from './steady.mjs'

const taps=8,width=768,height=256
const vertexShader=`
 uniform vec4 rectangle;
 void main(){
  gl_Position=vec4(rectangle.xy+position.xy*rectangle.zw,0.,1.);
 }`

// Only store actual intersections with the screen wall. Alpha contains
// eye depth in metres. A foreground crane or a view through the open
// lower third leaves a hole rather than colouring the next eight views.
const record=`
 uniform sampler2D film,depth;
 uniform vec2 planes;
 uniform vec3 eye,extent;
 uniform mat3 axes;
 uniform vec4 lens;
 uniform vec2 shift,offset;
 void main(){
  vec2 p=gl_FragCoord.xy-offset;
  float d=texelFetch(depth,ivec2(p),0).r;
  float z=planes.x*planes.y/(planes.x+(1.-d)*(planes.y-planes.x));
  vec3 ray=vec3((p+shift-lens.xy)/lens.zw,-1.);
  vec3 point=eye+axes*ray*z;
  bool hit=all(lessThan(abs(point),extent));
  gl_FragColor=hit?vec4(texelFetch(film,ivec2(p),0).rgb,z):vec4(0.);
 }`

const integrate=`
 uniform sampler2D samples,picture;
 uniform vec4 lens;
 uniform vec2 offset;
 uniform int count;
 uniform mat4 frames[${taps}];
 uniform vec4 bounds[${taps}];
 uniform float strength;
 void main(){
  vec2 p=gl_FragCoord.xy;
  float z=texelFetch(samples,ivec2(p+offset),0).a;
  if(z<=0.)discard;
  // Express the central ray in the current eye frame. Frame matrices
  // already include the distance between eyes, subtracted on the CPU.
  vec4 point=vec4((p-lens.xy)/lens.zw,-1.,1./z);
  vec3 sum=vec3(0.);
  float n=0.,travel=0.;
  for(int i=0;i<count;i++){
   vec4 q=frames[i]*point;
   vec2 cell=q.xy/q.w-bounds[i].xy;
   if(q.w>0.&&all(greaterThanEqual(cell,vec2(0.)))&&all(lessThan(cell,bounds[i].zw))){
    vec4 s=texelFetch(samples,ivec2(cell)+ivec2(0,i*${height}),0);
    // A new foreground object inside the crop cannot inherit the
    // wall's colour. Also reject a more distant surface seen through
    // an opening in a different view.
    if(s.a>0.&&abs(s.a-q.w*z)<max(.35,.006*q.w*z)){
     sum+=s.rgb;n+=1.;
     travel=max(travel,length(q.xy/q.w-p));
    }
   }
  }
  // The .157 by .221 m section is resolved up close. Give the normal
  // reconstruction full control again when even the narrow face spans
  // several pixels, or if too few samples survived a cut or occlusion.
  float size=.157*lens.w/z;
  float a=strength*smoothstep(2.,7.,n)*(1.-smoothstep(1.5,3.,size));
  // A slow pan leaves most of each photosite in the next exposure.
  // Keep the longer, smoothly interpolated history there: repeatedly
  // rounding those tiny displacements to a new nearest tap shimmers.
  // Fade to independent samples as the footprints go from half a
  // pixel apart to fully separated. Measure per exposure, not per
  // window, so that adding a new slot cannot itself start the fade.
  float stepPixels=travel/max(1.,float(count-1));
  a*=smoothstep(.5,1.,stepPixels);
  if(a<=0.)discard;
  vec3 c=mix(texelFetch(picture,ivec2(p),0).rgb,sum/n,a);
  float noise=fract(52.982*fract(dot(p,vec2(.06711,.00584))))-.5;
  c+=noise*(sqrt(12.)*.4/255.)*smoothstep(0.,.012,dot(c,vec3(.2126,.7152,.0722)));
  gl_FragColor=vec4(c,1.);
 }`

export function sashWindow({x,y,z,width:w,length:l,height:h}){
 // The upper two thirds of the east wall, between the end caps.
 const centre=new T.Vector3(x+w/2-.45,y,z+2*h/3)
 const extent=new T.Vector3(.49,l/2-1.59,h/3)
 const point=new T.Vector3(),clip=new T.Matrix4()
 const crop=new T.Vector4()
 function project(camera,W,H){
  if(camera.position.x<=centre.x+extent.x)return
  let left=W,bottom=H,right=0,top=0
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  for(let i=0;i<8;i++){
   point.set(i&1?1:-1,i&2?1:-1,i&4?1:-1).multiply(extent).add(centre).applyMatrix4(clip)
   if(point.z>=1||point.z<=-1)return
   const u=(1+point.x)*W/2,v=(1+point.y)*H/2
   left=Math.min(left,u);right=Math.max(right,u)
   bottom=Math.min(bottom,v);top=Math.max(top,v)
  }
  const x=Math.max(0,Math.floor(left)),y=Math.max(0,Math.floor(bottom))
  const w=Math.min(W,Math.ceil(right))-x,h=Math.min(H,Math.ceil(top))-y
  if(w<=0||h<=0||w>=width||h>=height)return
  return crop.set(x,y,w,h)
 }
 return {centre,extent,project}
}

export function sashCoverage(renderer,factory){
 const {centre,extent,project}=sashWindow(factory)
 const samples=new T.WebGLRenderTarget(width,taps*height,{depthBuffer:false,type:T.HalfFloatType,
  minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const poses=Array.from({length:taps},()=>new T.Matrix4())
 const frames=poses.map(()=>new T.Matrix4()),bounds=poses.map(()=>new T.Vector4())
 const rectangle=new T.Vector4(),offset=new T.Vector2(),lens=new T.Vector4(),shift=new T.Vector2()
 const axes=new T.Matrix3(),eye=new T.Vector3(),planes=new T.Vector2()
 const uniforms={rectangle:{value:rectangle},offset:{value:offset},lens:{value:lens}}
 const geometry=new T.PlaneGeometry(2,2)
 function pass(fragmentShader,values){
  const material=new T.ShaderMaterial({uniforms:{...uniforms,...values},
   vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false})
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  return mesh
 }
 const film={value:null},depth={value:null},picture={value:null},count={value:0},strength={value:0}
 const save=pass(record,{film,depth,axes:{value:axes},eye:{value:eye},extent:{value:extent},
  shift:{value:shift},planes:{value:planes}})
 const resolve=pass(integrate,{picture,count,strength,samples:{value:samples.texture},
  frames:{value:frames},bounds:{value:bounds}})
 const screen=new T.Camera(),raster=new T.Matrix4()
 let next=0,previous=-1,lastW,lastH
 return (camera,print,zMap,averaged,index)=>{
  const {width:W,height:H}=print
  const crop=project(camera,W,H)
  if(!crop||index<=1||previous!==index-1||W!==lastW||H!==lastH)next=count.value=0
  previous=index;lastW=W;lastH=H
  if(!crop)return
  const {x,y,z:w,w:h}=crop
  const e=camera.projectionMatrix.elements
  lens.set((1-e[8])*W/2,(1-e[9])*H/2,e[0]*W/2,e[5]*H/2)
  shift.set(...offsets[(index-1)%offsets.length])
  eye.subVectors(camera.position,centre)
  axes.setFromMatrix4(camera.matrixWorld)
  planes.set(camera.near,camera.far)
  film.value=print.texture;depth.value=zMap;picture.value=averaged
  const row=next*height
  offset.set(-x,row-y)
  bounds[next].set(x+shift.x,y+shift.y,w,h)
  raster.set(W/2,0,0,W/2,0,H/2,0,H/2,0,0,1,0,0,0,0,1)
  poses[next].multiplyMatrices(raster,camera.projectionMatrix).multiply(camera.matrixWorldInverse)
  next=(next+1)%taps
  count.value=Math.min(count.value+1,taps)
  for(let i=0;i<count.value;i++)frames[i].multiplyMatrices(poses[i],camera.matrixWorld)
  strength.value=T.MathUtils.smoothstep(Math.min(width-w,height-h),0,32)
  const target=renderer.getRenderTarget(),clear=renderer.autoClear
  try{
   renderer.autoClear=false
   renderer.setRenderTarget(samples)
   rectangle.set(w/width-1,(2*row+h)/samples.height-1,w/width,h/samples.height)
   renderer.render(save,screen)
   renderer.setRenderTarget(target)
   if(count.value>2){
    rectangle.set((2*x+w)/W-1,(2*y+h)/H-1,w/W,h/H)
    renderer.render(resolve,screen)
   }
  }finally{
   renderer.setRenderTarget(target)
   renderer.autoClear=clear
  }
 }
}
