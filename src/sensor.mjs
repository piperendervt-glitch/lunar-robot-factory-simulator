import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SENSOR,adapt,histogram,exposureTarget,meterSize,response,defaultOptics} from './exposure.mjs'

const unit=SENSOR.toFixed(1)
const common=`
uniform sampler2D frame;
uniform vec2 pitch;
uniform vec3 sun;
varying vec2 uvFrame;
vec3 sampleAt(vec2 p){return clamp(texture2D(frame,p).rgb,0.,65504.)/${unit};}
// Sample after depth occlusion, so a hill or vehicle can shade the lens.
float solarImage(){
 if(sun.z<=0.)return 0.;
 vec2 offset=vec2(.0028*pitch.x/(sun.z*pitch.y),0.);
 float disc=smoothstep(2.,7.,luminance(sampleAt(sun.xy)));
 disc+=smoothstep(2.,7.,luminance(sampleAt(sun.xy+offset)));
 disc+=smoothstep(2.,7.,luminance(sampleAt(sun.xy-offset)));
 return disc/3.;
}
`
function quad(uniforms,code){
 return new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 uvFrame;void main(){uvFrame=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:common+code
 }))
}

// Meter the actual linear image before the display curve.
const measure=`
void main(){
 float y=luminance(sampleAt(uvFrame));
 float bin=clamp(round(8.*(log2(max(y,exp2(-30.)))+30.)),0.,255.);
 gl_FragColor=vec4(bin/255.,solarImage(),0.,1.);
}`

const display=`
uniform float gain,knee,eye,bloom;
// A small, symmetric scattering kernel. Only the excess above mid-grey
// contributes. No random term or time-dependent modulation of point images.
vec3 spread(vec2 p){
 vec3 c=sampleAt(p)*gain;
 float y=luminance(c);
 return c*max(0.,y-.4)/((y+.01)*(y+1.));
}
void main(){
 vec3 c=sampleAt(uvFrame);
 float y=luminance(c);
 vec2 h=vec2(4.5*pitch.x,0.),v=vec2(0.,4.5*pitch.y);
 float local=.25*luminance(sampleAt(uvFrame+h)+sampleAt(uvFrame-h)+sampleAt(uvFrame+v)+sampleAt(uvFrame-v));
 float x=6.*y+(gain-6.)*y/(1.+eye*(gain-6.)*sqrt(y*local)/.06);
 float r=y/knee;
 float toe=eye*.012*r/(1.+r)*smoothstep(.24,1.24,r)/(1.+100.*x);
 // Compress luminance without bleaching stellar colours until saturation.
 vec3 chroma=c/max(1.e-12,y);
 vec3 colour=(x/(.78+x)+toe)*mix(chroma,vec3(1.),.8*smoothstep(.45,4.,x));
 if(bloom>0.){
  vec2 a=pitch*vec2(1.4,0.),b=pitch*vec2(2.3,2.3);
  vec2 d=vec2(b.x,-b.y);
  vec2 v=vec2(0.,1.4*pitch.y);
  colour+=bloom*(.004*(spread(uvFrame+a)+spread(uvFrame-a)+spread(uvFrame+v)+spread(uvFrame-v))
                +.001*(spread(uvFrame+b)+spread(uvFrame-b)+spread(uvFrame+d)+spread(uvFrame-d)));
 }
 // The visible solar image, including depth occlusion, drives veiling glare.
 if(sun.z>0.){
  float angle=length((uvFrame-sun.xy)*vec2(pitch.y/pitch.x,1.))*sun.z;
  float veil=solarImage()*(.42*exp(-angle*28.)+.57*exp(-angle*160.));
  colour=mix(colour,vec3(1.,.95,.83),veil);
 }
 gl_FragColor=vec4(colour,1.);
 #include <colorspace_fragment>
}`

export function sensor(renderer){
 const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 const meter=new T.WebGLRenderTarget(...meterSize,{depthBuffer:false})
 const bytes=new Uint8Array(meter.width*meter.height*4)
 const frame={value:hdr.texture}
 const uniforms={frame,pitch:{value:new T.Vector2()},sun:{value:new T.Vector3()},
  gain:{value:6},knee:{value:1},eye:{value:1},bloom:{value:1}}
 const sample=quad(uniforms,measure),output=quad(uniforms,display)
 const size=new T.Vector2()
 let ev,target=0,pending=false,age=0
 const read=()=>{target=exposureTarget(histogram(bytes),bytes[1]/255)}
 function draw(world,camera,light,peak,dt,{optics=defaultOptics,lite},manual=false){
  const {x,y}=renderer.getDrawingBufferSize(size)
  if(hdr.samples!==(lite?0:4)){hdr.dispose();hdr.samples=lite?0:4}
  hdr.setSize(x,y)
  renderer.setRenderTarget(hdr)
  renderer.render(world,camera)
  uniforms.pitch.value.set(1/x,1/y)
  const sun=uniforms.sun.value
  sun.copy(light).transformDirection(camera.matrixWorldInverse)
  if(sun.z<0){
   sun.applyMatrix4(camera.projectionMatrix)
   const inside=Math.abs(sun.x)<1&&Math.abs(sun.y)<1
   sun.set(.5+.5*sun.x,.5+.5*sun.y,inside?2/camera.projectionMatrix.elements[5]:0)
  }else sun.z=0
  age+=dt
  if(manual||ev==null||!pending&&age>=.1){
   renderer.setRenderTarget(meter)
   sample.render(renderer)
  }
  if(manual||ev==null){
   renderer.readRenderTargetPixels(meter,0,0,...meterSize,bytes)
   read()
   ev??=target
  }else if(!pending&&age>=.1){
   age=0;pending=true
   renderer.readRenderTargetPixelsAsync(meter,0,0,...meterSize,bytes).then(read).finally(()=>{pending=false})
  }
  ev=adapt(ev,target,dt,optics.speed)
  const result=response(ev,optics,peak)
  for(const k in result)uniforms[k].value=result[k]
  uniforms.bloom.value=optics.bloom
  renderer.setRenderTarget(null)
  output.render(renderer)
  if(__QA__)return {ev,target,peak}
 }
 return {draw}
}
