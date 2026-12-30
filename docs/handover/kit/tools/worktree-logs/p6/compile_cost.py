"""Independent link times on the same WebGL context, after entry."""
from lock import *
test=r"""async()=>{
 const [shell,deck]=T.view.scene.getObjectByName('airlock').children
 const gl=S.gl,khr=gl.getExtension('KHR_parallel_shader_compile')
 const all=[]
 const walker=T.view.scene.getObjectByName('wearer').children[0]
 for(const o of [deck,shell,walker]){
  const pr=T.view.renderer.properties.get(o.material).currentProgram
  if(!pr)continue
  const vs=gl.getShaderSource(pr.vertexShader),src=gl.getShaderSource(pr.fragmentShader)
  const name=o===deck?'deck':o===shell?'shell':'walker'
  if(o!==walker&&!src.includes('bool mapped=response'))throw Error('missing fixed path')
  const variants={
   base:src,
   loops:src.replace('for(int i=0;i<3;i++){\n   vec3 f=stripFront','for(int i=0;i<stripCount;i++){\n   vec3 f=stripFront')
    .replace('uniform sampler2D aisleShade;','uniform sampler2D aisleShade; uniform int aisleCount;')
    .replace('for(int k=0;k<5;k++){\n       int i=station','for(int k=0;k<aisleCount;k++){\n       int i=station')
  }
  if(o===deck)variants.fixed=variants.loops.replace('receiver==0?42:int','int').replace('receiver!=0?fixtureDirect(p,n,v.yzw):whiteIrradiance(p,n,v.yzw)','fixtureDirect(p,n,v.yzw)')
  if(o===walker)delete variants.loops
  else if(variants.loops===src || (o===deck&&variants.fixed===variants.loops))throw Error('substitution')
  const times=[]
  for(const n of [0,1]){
   const names=Object.keys(variants)
   if(n)names.reverse()
   for(const kind of names){
    const text=variants[kind].replace(/void\s+main\s*\(\s*\)\s*{/, 'void measureOriginal(){')+
        '\nvoid main(){measureOriginal();gl_FragColor.r += '+(0.0001234+all.length*.000019).toFixed(8)+';}\n'
    const start=performance.now(),program=gl.createProgram()
    for(const [type,body] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,text]]){
     const shader=gl.createShader(type)
     gl.shaderSource(shader,body);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(program);gl.flush()
    if(khr)while(!gl.getProgramParameter(program,khr.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,4))
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)+gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join(','))
    gl.getActiveUniform(program,0)
    all.push({name,kind,n,ms:+(performance.now()-start).toFixed(1)})
    gl.deleteProgram(program)
   }
  }
 }
 return all
}"""
if __name__=='__main__':
    idle=baseline()
    with sync_playwright() as pw:
        b,p,errors=pp.launch(pw,size=(1600,850))
        try:
            visit(p,'qa.html')
            with Smi() as gpu:
                psutil.cpu_percent(None)
                rows=p.evaluate(test)
                cpu=psutil.cpu_percent(None)
            print('COMPILE',rows,flush=True)
            (HERE/'compile_cost.json').write_text(json.dumps(dict(gpuBefore=idle,gpu=gpu.value,cpu=cpu,rows=rows,errors=errors),indent=1),encoding='utf8')
        finally:b.close()

