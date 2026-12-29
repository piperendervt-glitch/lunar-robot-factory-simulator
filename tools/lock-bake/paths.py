"""python tools/lock-bake/paths.py  (from the project root, offline Chrome)
Generate fixture visibility using the same projected cones as the renderer.
Separate fully covered or open cells from penumbrae. Do not quantize a soft
edge to binary visibility. A mixed cell requests the original edge integral.
"""
import json, pathlib, subprocess, zlib
import numpy as np
from playwright.sync_api import sync_playwright
from scipy.ndimage import minimum_filter, maximum_filter

def node(source):
    return subprocess.check_output(['node','--input-type=module','-e',source],encoding='utf8')
params=json.loads(node("""
import {lockBlockers} from './src/future-lock-blockers.mjs'
import {liveOptics} from './src/future-lock-fixtures.mjs'
import {diffusers} from './src/future-airlock-spec.mjs'
console.log(JSON.stringify({lockBlockers,lamps:liveOptics.map(q=>q.at),length:diffusers.length}))
"""))
out=pathlib.Path('src/tex')
# Each of the two 73 mm strips has four equal segments. In the plane normal
# to X only distance from that strip matters. A nonuniform grid resolves the
# near field at about 1 mm without oversampling the ends of the tunnel.
def weights():
    x=np.exp2(np.arange(1024)*np.log2(20)/1023)-1
    r=np.exp2(np.arange(512)*np.log2(81)/511)*.1-.1
    length=params['length']
    t=(np.arange(4)-1.5)*length/4
    d=(x[None,:,None]+t)**2+r[:,None,None]**2
    # Store the fourth root to keep narrow taps within half precision.
    w=np.maximum(1.e-6,d*(d+length*.073/(4*np.pi)))**(-.25)
    values=w.astype('<f2').view('<u2')
    values[:,1:]=np.diff(values,axis=1)
    return values.tobytes()

# Each invocation produces three white emitter masks or five amber masks
# for one aisle. Accumulate coverage over the 8 corners of a 25 mm voxel.
source="""#version 300 es
precision highp float;
precision highp int;
uniform float slice;
uniform bool aisle;
out vec4 mask;
"""+params['lockBlockers']+"""
const vec3 lamp[3]=vec3[3]("""+','.join('vec3('+','.join(map(str,p))+')' for p in params['lamps'])+""");
void main(){
 vec2 c=gl_FragCoord.xy;
 vec3 p=vec3(c.x*.025-10.,mod(c.y,320.)*.025-4.,(slice+floor(c.y/320.)+.5)*.025-.05);
 if(aisle)p=vec3(c*.005-vec2(10.,3.2),.006);
 int bits=0;
 for(int i=0;i<(aisle?5:3);i++){
  vec3 e;
  if(aisle)e=vec3(2.*(clamp(floor(p.x*.5+.5),-5.,5.)+float(i-2)),3.005*sign(p.y),.579);
  else e=lamp[i];
  float t=fittingPath(p,e,aisle?.096:.0875);
  bits|=(t<=0.?0:t>=1.?1:2)<<(2*i);
 }
 mask=vec4(float(bits&255),float(bits>>8),0.,0.)/255.;
}"""
render=r"""async src=>{
 const canvas=document.createElement('canvas')
 canvas.width=4000;canvas.height=2560
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
 const program=gl.createProgram()
 function attach(type,source){
  const s=gl.createShader(type)
  gl.shaderSource(s,source);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 attach(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
 attach(gl.FRAGMENT_SHADER,src)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program);gl.disable(gl.DITHER)
 window.raster=(z)=>{
  const a=z<0,w=a?4000:800,h=a?1280:2560
  gl.viewport(0,0,w,h)
  gl.uniform1f(gl.getUniformLocation(program,'slice'),z)
  gl.uniform1i(gl.getUniformLocation(program,'aisle'),+a)
  gl.drawArrays(gl.TRIANGLES,0,3)
  const v=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,v)
  if(gl.isContextLost()||gl.getError())throw Error('readPixels')
  let str=''
  for(let j=0;j<v.length;j+=32768){
   const bytes=[]
   for(let k=j;k<Math.min(j+32768,v.length);k+=4){bytes.push(v[k]);if(a)bytes.push(v[k+1])}
   str+=String.fromCharCode(...bytes)
  }
  return btoa(str)
 }
}"""
def compress(v,count):
    # Two samples across each coarser cell, plus a one-sample safety skirt.
    # Never interpolate a constant visibility across a boundary.
    pick=tuple(slice(1,None,2) for _ in v.shape)
    result=np.zeros(v[pick].shape,v.dtype)
    for k in range(count):
        component=((v>>(k*2))&3).astype('u1')
        lo=minimum_filter(component,4)[pick]
        hi=maximum_filter(component,4)[pick]
        mask=np.where(lo==hi,lo,2).astype(v.dtype)
        result|=mask<<(k*2)
        print(k,np.bincount(mask.ravel()))
    return result

def guard_ribs(white):
    # With the strip on the same longitudinal station as a rib the
    # occluded interval starts at x = station +/- 73 mm and may end
    # before the next 25 mm sample. Keep that rim analytic. The wall
    # predicate of fittingPath uses 3.72 m; allow a whole voxel diagonal.
    z,y=np.ogrid[:128,:160]
    rim=((z+.5)*.05-.05-2.24)**2+((y+.5)*.05-4)**2>3.63**2
    for k,lamp in enumerate(params['lamps']):
        column=round((10+lamp[0])*20)
        for j in (column-2,column+1):
            m=white[:,:,j]
            m[rim]=(m[rim]&(255-(3<<(2*k))))|(2<<(2*k))
    return white

if __name__=='__main__':
    import base64
    subprocess.run(['nvidia-smi','--query-gpu=utilization.gpu','--format=csv'],check=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
        page=browser.new_page(offline=True)
        page.evaluate(render,source)
        def get(z,dtype):
            return np.frombuffer(base64.b64decode(page.evaluate('z=>raster(z)',z)),dtype)
        amber=get(-1,'<u2').reshape(1280,4000)
        white=np.stack([get(i,'u1') for i in range(0,256,8)]).reshape(256,320,800)
        browser.close()
    white=guard_ribs(compress(white,3))
    amber=compress(amber,5)
    # The low lights change station at odd metre boundaries. Keep the
    # source number discrete even when straddling the join.
    for i in range(100,2000,200):amber[:,i-2:i+2]=682
    data=weights()+white.tobytes()+amber.tobytes()
    packed=zlib.compress(data,9)
    path=out/'lock-paths.bin'
    path.write_bytes(packed)
    print(path,len(data),len(packed))
