// Light that the eye scatters round a lamp. It gives the lamps of a room
// their brightness, which a screen can only show as white. Taken from the
// linear picture at an eighth of its size, blurred and added before the
// response curve.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'

const pass=(uniforms,fragmentShader)=>new FullScreenQuad(new T.ShaderMaterial({uniforms,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,
 vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}'}))
export function roomGlow(renderer){
 const make=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const a=make(),b=make(),gather={picture:{value:null},grid:{value:new T.Vector2()},floor:{value:1}},spread={picture:{value:null},step:{value:new T.Vector2()}}
 // Sixteen taps of four pixels each cover the eight by eight block. Weighting
 // by brightness keeps a lamp a few pixels wide from flickering.
 const down=pass(gather,`uniform sampler2D picture;uniform vec2 grid;uniform float floor;varying vec2 at;
  void main(){
   vec3 s=vec3(0.);
   for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    vec3 c=clamp(texture2D(picture,at+(vec2(i,j)*2.-3.)*grid).rgb,0.,65504.);
    float y=dot(c,vec3(.2126,.7152,.0722));
    if(y>floor)s+=c*(1.-floor/y);
   }
   gl_FragColor=vec4(s/16.,1.);
  }`)
 const blur=pass(spread,`uniform sampler2D picture;uniform vec2 step;varying vec2 at;
  void main(){
   vec3 s=vec3(0.);float n=0.;
   for(int i=-7;i<=7;i++){float w=exp(-abs(float(i))*.42);s+=w*texture2D(picture,at+float(i)*step).rgb;n+=w;}
   gl_FragColor=vec4(s/n,1.);
  }`)
 return {
  materials:[down.material,blur.material],
  // `floor` is the brightness from which light counts as a lamp's.
  draw(picture,x,y,floor){
   const w=Math.max(8,Math.round(x/8)),h=Math.max(8,Math.round(y/8))
   a.setSize(w,h);b.setSize(w,h)
   gather.picture.value=picture;gather.grid.value.set(1/x,1/y);gather.floor.value=floor
   renderer.setRenderTarget(a);down.render(renderer)
   // The scatter is an angle, so its reach follows the height of the view.
   const reach=Math.max(1,h/110)
   for(const [from,to,u,v] of [[a,b,reach/w,0],[b,a,0,reach/h]]){
    spread.picture.value=from.texture;spread.step.value.set(u,v)
    renderer.setRenderTarget(to);blur.render(renderer)
   }
   return a.texture
  },
  dispose(){for(const t of [a,b])t.dispose();for(const q of [down,blur]){q.material.dispose();q.dispose()}}
 }
}
