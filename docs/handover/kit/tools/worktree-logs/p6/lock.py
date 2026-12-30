"""Per-object GPU queries and one-at-a-time shader experiments. No page edits."""
from trial import pp, FAKE, HERE, ROOT, Smi, baseline, sync_playwright
import sys, time, json, psutil, base64
def visit(p,page):
    p.set_default_timeout(400000)
    p.add_init_script("window.fakeLayers=true;\n"+FAKE.read_text(encoding='utf8')+
                      "\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0})")
    p.goto((ROOT/'play'/page).as_uri()+'#visit',wait_until='commit')
    pp.boost()
    btn=p.locator('[data-key="trial:vr"]')
    btn.wait_for()
    p.evaluate('()=>lab.trial.follow({dt:0,due:()=>true})')
    btn.click()
    p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
    print(p.evaluate((HERE/'journey.js').read_text(encoding='utf8'),True),flush=True)
    if 'pics' in sys.argv:
        p.evaluate('()=>{helmetAir.film.mass.fill(0);helmetAir.film.step=()=>{}}')
    p.evaluate('async()=>{await J.run(.9);T.u.helmet.guide=null;await J.run(.7)}')

setup=r"""()=>{
 const r=T.view.renderer, scene=T.view.scene, gl=S.gl, ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const lock=scene.getObjectByName('airlock'),info=lock.children.map((o,i)=>[i,o.type,o.name,o.geometry?.attributes.position.count,o.material?.id])
 const [hull,deck,left,right]=lock.children
 const tags=new Map([[hull,'hull'],[deck,'deck'],[left,'left'],[right,'right']])
 if(!deck.material.defines.LOCK_TYRE||left.material!==hull.material)throw Error(JSON.stringify(info))
 const pending=[],prev=r.renderBufferDirect, keys={},compiled={}
 let measuring=false, current='base',all=false
 const key=o=>{
  if(tags.has(o))return tags.get(o)
  const names=[]
  for(let q=o;q&&q!==scene;q=q.parent)names.unshift(q.name||q.type)
  return names.join('/')+'#'+o.id
 }
 r.renderBufferDirect=function(c,s,g,m,o,group){
  const which=key(o)+(m.colorWrite?'':'-depth'),active=measuring&&(all||tags.has(o))&&s===scene&&r.getRenderTarget()?.width===1189&&c.isPerspectiveCamera
  if(!active)return prev.apply(this,arguments)
  const q=gl.createQuery(),before=r.info.render.triangles
  gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
  prev.apply(this,arguments)
  gl.endQuery(ext.TIME_ELAPSED_EXT)
  pending.push([q,which])
  const pr=r.properties.get(m).currentProgram
  keys[which]??={tri:r.info.render.triangles-before,m:m.id,len:pr?.fragmentShader?gl.getShaderSource(pr.fragmentShader)?.length:null}
 }
 const replace=(s,k)=>{
  if(k==='finish')return s.replace(/float enamelPixel=[\s\S]*?(?=bool inLock=)/,'')
  if(k==='scans')return replace(s,'finish').replaceAll('if(stockReady&&','if(false&&')
  if(k==='direct')return s.replace(/float (fixtureDirect|whiteIrradiance|stripDirect)\([^{]+\{/g,'$& return 0.;').replace(/vec3 stripImage\([^{]+\{/g,'$& return vec3(0.);')
  if(k==='fixed')return s.replace(/float (clearanceAt|fittingPath)\([^{]+\{/g,'$& return 1.;')
  if(k==='motion')return s.replace(/float (movingPath|travelPath)\([^{]+\{/g,'$& return 1.;')
  if(k==='visitor')return s.replace(/float travelPath\([^{]+\{/g,'$& return movingPath(p,lamp,size);')
  if(k==='shade')return replace(replace(s,'motion'),'fixed')
  if(k==='amber')return s.replace('if(abs(q.y)>1.35&&abs(q.y)<3.005)','if(false)')
  if(k==='solar')return s.replace(/if\(receiveShadow\)\{\s*vec3 local=cameraPosition[\s\S]*?directLight.color\*=vis;\s*\}/g,'')
  if(k==='outside')return s.replace(/if\(!inLock\)\{\s*skyReturn=incident[\s\S]*?(?=vec3 cabin=lockPoint;)/,'skyReturn=vec4(0.);\n')
  if(k==='floor')return s.replace(/float edge=abs\(vWorld.y\)[\s\S]*?\.52\*valley\);/,'vec2 q=vWorld.xy;float valley=0.,deposit=0.,lane=sign(q.y),swept=0.,drag=0.,dust=0.;')
  return s
 }
 for(const m of new Set([...tags.keys()].map(o=>o.material))){
  const init=m.onBeforeCompile,old=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>old+(current==='base'?'':'-'+current)
  m.onBeforeCompile=function(sh,...args){
   init.call(this,sh,...args)
   const f=sh.fragmentShader
   sh.fragmentShader=replace(f,current)
   ;(compiled[current]??={})[m.id]=[f.length,sh.fragmentShader.length,sh.fragmentShader!==f]
  }
 }
 window.experiment=async([k,n,full])=>{
  current=k
  for(const o of tags.keys())o.material.needsUpdate=true
  const step=()=>{const f=S.step;S.step=null;f();if(S.session.before){gl.deleteSync(S.session.before);S.session.before=null}}
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  S.pose=()=>({yaw:0,pitch:-.03,x:0,y:0,z:0})
  for(let i=0;i<5;i++)step()
  gl.flush();await wait(25)
  all=full
  measuring=true
  for(let i=0;i<n;i++){step();if(i%3===2)await wait(1)}
  measuring=false;gl.flush()
  const rows={}
  for(const [q,name] of pending){
   while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await wait(5)
   ;(rows[name]??=[]).push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
   gl.deleteQuery(q)
  }
  pending.length=0
  if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('disjoint')
  return {rows:Object.fromEntries(Object.entries(rows).map(([name,v])=>[name,{...keys[name],n:v.length,ms:v.reduce((a,b)=>a+b)/n}])),compiled:compiled[k],state:J.status()}
 }
 return info
}"""
def profile(p,out):
    p.evaluate('()=>J.pose([0,-.03])')
    out['parts']=p.evaluate(setup)
    print(out['parts'],flush=True)
    keys=['base','scans','finish','fixed','motion','shade','amber','solar','outside','direct','floor','base']
    if 'p6' in out['page']:keys.insert(4,'visitor')
    for stage in ['lock','exit']:
        if stage=='exit':
            p.evaluate("async()=>{T.trial.skip('lock');await J.run(.8);J.pose([0,-.03])}")
        rows=out[stage]=[]
        with Smi() as gpu:
            psutil.cpu_percent(None)
            for i,k in enumerate(keys+keys[::-1] if 'quick' not in sys.argv else ['base']):
                res=p.evaluate('args=>experiment(args)',[k,20,i==0])
                assert res['state']['stage']==('foot' if stage=='exit' else 'lock')
                print(stage,k,{n:round(d['ms'],3) for n,d in res['rows'].items() if n in ['hull','left','right','deck']},res.get('compiled'),res['state']['stage'],flush=True)
                rows.append(dict(key=k,**res))
            out[stage+'PC']=psutil.cpu_percent(None)
        out[stage+'GPU']=gpu.value
def pictures(p,out):
    folder=HERE/sys.argv[2]
    folder.mkdir(exist_ok=True)
    other=folder.with_name(folder.name+'-static')
    if 'static' in sys.argv:other.mkdir(exist_ok=True)
    if 'card' in sys.argv:
        # Removing specular must not change the exposure of the entire
        # image. Replay THIS page's own normal 64x36 reading at this pose.
        p.evaluate("""()=>{
         const r=T.view.renderer,orig=r.readRenderTargetPixels
         r.readRenderTargetPixels=function(t,x,y,w,h,d,...extra){
          if(w===64&&h===36&&window.glossOff){d.set(window.normalCard);return}
          const v=orig.apply(this,arguments)
          if(w===64&&h===36)window.normalCard=d.slice()
          return v
         }
        }""")
    p.evaluate("""()=>{
     const [hull,deck]=T.view.scene.getObjectByName('airlock').children
     const materials=[hull.material,deck.material]
     window.matte=v=>{window.glossOff=v;materials.forEach(m=>{m.checkMatte=v;m.needsUpdate=true})}
     window.removeVisitor=on=>{
      for(const m of materials){
       const u=T.view.renderer.properties.get(m).uniforms
       if(!u.lockOccupied)throw Error('missing visitor')
       m.visitor??=u.lockOccupied
       u.lockOccupied=on?{value:false}:m.visitor
      }
     }
     for(const m of materials){
      const orig=m.onBeforeCompile,key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+(m.checkMatte?'-matte':'')
      m.onBeforeCompile=function(s,...args){
       orig.call(this,s,...args)
       m.visitor=s.uniforms.lockOccupied
       if(!m.checkMatte)return
       if(!s.fragmentShader.includes('#include <opaque_fragment>'))throw Error('no output hook')
       s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
                     'outgoingLight = totalDiffuse + totalEmissiveRadiance;\\n$&')
      }
     }
    }""")
    for opened in [0,1]:
        if opened:
            p.evaluate("async()=>{T.trial.skip('lock');await J.run(.8)}")
        for name,x,y,a,b in [('entry',-5,1.65,0,-.03),('centre',0,-1.7,0,-.05),('car',-.75,1.72,-1.52,-.2),('inner',-7,1.3,-2.67,.04),('outer',7.1,1.45,-.44,-.05),('reverse',13,1.45,3.03,-.05)]:
            k=name+str(opened)
            out[k]=p.evaluate("""async([x,y,yaw,pitch])=>{const a=T.plan.airlock
             await J.put({x:a.x+x,y:a.y+y,z:a.z,yaw:0})
             J.pose([yaw,pitch]);await J.run(.85,.05);J.pose([yaw,pitch]);return {...J.status(),door:J.F.door}}""",[x,y,a,b])
            print(k,out[k]['feet'],out[k]['eye'],out[k]['door'],flush=True)
            assert out[k]['door']==opened
            for mode in ['','-matte']:
                if mode:
                    p.evaluate('angles=>{matte(true);J.pose(angles)}',[a,b])
                    out[k]['matteEV']=p.evaluate('()=>J.status().ev')
                for i in range(2):
                    data=p.evaluate('i=>S.picture(i)',i)
                    (folder/(k+mode+'-'+'LR'[i]+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
                if 'static' in sys.argv:
                    p.evaluate('angles=>{removeVisitor(true);J.pose(angles)}',[a,b])
                    for i in range(2):
                        data=p.evaluate('i=>S.picture(i)',i)
                        (other/(k+mode+'-'+'LR'[i]+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
                    p.evaluate('()=>removeVisitor(false)')
            p.evaluate('()=>matte(false)')
            (HERE/(sys.argv[2]+'.json')).write_text(json.dumps(out,indent=1),encoding='utf8')
if __name__=='__main__':
    page=sys.argv[1]
    out=dict(page=page,idle=baseline())
    print(out,flush=True)
    with sync_playwright() as pw:
        b,p,errors=pp.launch(pw,size=(1600,850))
        try:
            p.on('console',lambda msg: (errors.append(msg.text[:1200]),print(msg.text[:600],flush=True)) if msg.type=='error' else None)
            visit(p,page)
            if 'profile' in sys.argv:profile(p,out)
            if 'pics' in sys.argv:pictures(p,out)
        finally:
            b.close()
            out['errors']=errors
            (HERE/(sys.argv[2]+'.json')).write_text(json.dumps(out,indent=1),encoding='utf8')
