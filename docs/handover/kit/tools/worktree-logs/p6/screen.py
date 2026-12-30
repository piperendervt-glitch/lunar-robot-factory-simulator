"""Stationary RGB checks. Run from work. Each capture owns one fresh browser."""
from pathlib import Path
import sys, json, base64, time, argparse
from playwright.sync_api import sync_playwright
from entry_landing import pp,ROOT,baseline
from PIL import Image,ImageChops,ImageDraw
HERE=Path(__file__).resolve().parent
PREP="""mode=>{
 const r=mode==='game'?rtScene.renderer:T.view.renderer,gl=r.getContext(),render=r.render
 window.meter={}
 r.render=function(scene,...args){
   if(scene.material?.uniforms?.frameSeed&&scene.material.fragmentShader.includes('vec3 filmColour'))window.meter=scene.material.uniforms
   return render.call(this,scene,...args)
 }
 window.snapshot=()=>{
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,raw=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
  let s='';for(let i=0;i<raw.length;i+=32768)s+=String.fromCharCode(...raw.subarray(i,i+32768))
  return {w,h,rgb:btoa(s),gl:gl.getError(),values:Object.fromEntries(['gain','filmGain','frameSeed','knee','indoor','filmTone','visor','emulsion','bloom'].map(k=>[k,meter[k]?.value]))}
 }
 if(mode==='game')return
 const U=T.u
 U.freeze=U.manual=true
 window.drawStill=async()=>{
  // Warm any new stationary history. The simulation stays at the same time.
  const f=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const dots=[]
  T.view.scene.traverse(o=>{if(o.material?.fragmentShader?.includes('vLight*disc*'))dots.push(o)})
  const one=()=>mode==='future'?T.view.draw(U,0):T.step(0)
  const shots=[]
  // Repeat exactly as many draws on the version without the motes.
  for(const mask of (dots.length||mode!=='future'?[false,true]:[false])){
   for(const o of dots)if(mask)o.onBeforeRender=()=>o.geometry.setDrawRange(0,0)
   for(let i=0;i<4;i++){one();await f()}
   meter.frameSeed.value=0
   for(let i=0;i<32;i++){
    one()
    if(i%4===3){gl.finish();if(gl.isContextLost())throw Error('context lost')}
   }
   shots.push({...snapshot(),mask,dots:dots.length,level:U.graphics.level,eye:T.view.camera.position.toArray(),az:U.az,alt:U.alt,utc:T.view.utc,elapsed:U.frame.elapsed,room:T.inside?.door?.room})
   for(const o of dots)if(mask){o.onBeforeRender=()=>{};o.geometry.setDrawRange(0,Infinity)}
  }
  return shots
 }
}"""
def save(name,shot):
    assert shot['w'] and shot['h'] and not shot['gl'],name
    path=out/(name+('-clear' if shot.get('mask') else ''))
    img=Image.frombytes('RGBA',(shot['w'],shot['h']),base64.b64decode(shot.pop('rgb'))).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
    assert img.getbbox(),name
    img.save(path.with_suffix('.png'))
    path.with_suffix('.json').write_text(json.dumps(shot,ensure_ascii=False,indent=1),encoding='utf8')
    print(path.name,shot,flush=True)
def base():
    pp.base(p,pp.ROOT/'logs/scale65/ready.json')
    views=json.loads((pp.ROOT/'logs/scale65/views-before.json').read_text())
    p.evaluate(PREP,'game')
    for level in ['high','photoreal']:
        print(level,p.evaluate(pp.QUALITY,[level,{}]),flush=True)
        p.evaluate(pp.VIEW,views['near'] if 'near' in views else views['wide'])
        p.evaluate('()=>lab.prepareView()')
        save(level,p.evaluate("""async()=>{
         const f=()=>new Promise(requestAnimationFrame)
         for(let i=0;i<48;i++){await f();lab.adapt(.016)}
         for(let i=0;i<4;i++){await f();lab.adapt(60)}
         for(let i=0;i<16;i++){await f();lab.adapt(0)}
         return snapshot()
        }"""))
def capture(name):
    for shot in p.evaluate('drawStill()'):save(name,shot)
def visit(mode):
    p.goto(pp.QA.as_uri()+('#arrival' if mode=='landing' else '#visit'),wait_until='commit')
    enter=p.locator('[data-key="trial:flat"]')
    enter.wait_for()
    p.evaluate("""()=>{window.T=lab.trial;T.follow({dt:0,due:()=>true});T.u.freeze=true}""")
    enter.click()
    p.wait_for_function('()=>T.entered')
    p.evaluate("""async()=>{
     const job=T.jobs()[0]
     if(job)while(!job.next().done)await new Promise(r=>setTimeout(r))
     T.trial.open()
     T.u.freeze=T.u.manual=true
     window.run=async dt=>{
      while(dt>1e-7){T.quiet(Math.min(.2,dt));dt-=.2}
     }
     window.until=async test=>{
       for(let i=0;!test();i++){
        if(i>2000)throw Error('timed out')
        T.quiet(.1)
        if(T.pass?.job&&!T.pass.scene)await new Promise(r=>setTimeout(r,12))
       }
     }
    }""")
    p.evaluate(PREP,mode)
    if mode=='visit':
        p.evaluate("async()=>{await T.photo('high',12);T.quiet(.4)}")
        capture('lock')
        p.evaluate("""async()=>{
         T.trial.skip('lock');T.quiet(.01)
         const a=T.plan.airlock,x=a.x+17,y=a.y+4
         T.walk.put(T.u,{x,y,z:T.futureGround(x,y),yaw:Math.PI});T.u.alt=-.42
         await T.photo('high',12);T.quiet(.4)
        }""")
        capture('walk')
        p.evaluate("""async()=>{
         T.trial.board();await until(()=>T.trial.stage==='seat'&&T.u.frame.run>=50)
         T.u.az=T.u.frame.car.yaw-Math.PI/2+.98;T.u.alt=-.15
         await T.photo('high',12);T.quiet(.4)
        }""")
        capture('seat')
    else:
        p.evaluate("async()=>{await run(15);T.u.alt=-.32;T.step(0);await T.photo('high',12)}")
        capture('cabin')
        p.evaluate("""async()=>{
          await until(()=>T.trial.stage==='foot'&&!T.pass)
          const s=T.inside.scene,[x,y,z]=s.out(0,19.6,0)
          T.walk.put(T.u,{x,y,z,yaw:s.door().yaw});T.u.alt=-.1
          T.quiet(.4)
        }""")
        capture('bridge')
        p.evaluate("""async()=>{
          T.go(T.inside.scene.exits.find(d=>d.to===null))
          await until(()=>!T.pass)
          const o=T.arrivalDoor.out
          T.walk.put(T.u,{...o,x:o.x+3*Math.cos(o.yaw),y:o.y+3*Math.sin(o.yaw),yaw:o.yaw+Math.PI})
          T.quiet(.4)
        }""")
        capture('outside')
def future():
    p.goto(pp.QA.as_uri(),wait_until='commit')
    p.locator('[data-key="homePage:visit"]').click()
    p.locator('[data-key="future"]').click()
    p.locator('[data-key="future:flat"]').click()
    p.wait_for_function('()=>lab.future.entered&&lab.future.ready')
    p.evaluate('()=>{window.T=lab.future;T.u.freeze=T.u.manual=true}')
    p.evaluate(PREP,'future')
    p.evaluate("""async()=>{
     T.seek(1);T.departure();T.state.seated||(()=>{throw Error('not seated')})()
     T.advance(7.5+155);T.u.az=T.state.car.yaw-Math.PI/2;T.u.alt=-.09
     await T.photo(null,'high',12)
    }""")
    capture('future')
def compare():
    pairs=[]
    for name in ['high','photoreal','lock','walk','seat','cabin','bridge','outside','future']:
        post=HERE/'screen-new'/(name+'.png')
        pre=HERE/'screen-main'/(name+'.png')
        if not pre.exists() or not post.exists(): continue
        a,b=Image.open(pre),Image.open(post)
        clear=pre.with_name(name+'-clear.png')
        c=Image.open(clear) if clear.exists() else a
        match=post.with_name(name+'-clear.png')
        def diff(img,ref):
            d=ImageChops.difference(img,ref)
            m=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'))
            return [m.width*m.height-m.histogram()[0],m.getextrema()[1],m.getbbox()]
        pairs.append(dict(name=name,raw=diff(a,b),clear=diff(c,Image.open(match) if clear.exists() and match.exists() else b),dimensions=b.size))
    print(pairs)
    (HERE/'screen.json').write_text(json.dumps(pairs,indent=1),encoding='utf8')
    for i in range(0,len(pairs),4):
        sub=pairs[i:i+4]
        result=Image.new('RGB',(1280,392*len(sub)),(20,24,30))
        for j,q in enumerate(sub):
            for k,key in enumerate(['main','new']):
                im=Image.open(HERE/('screen-'+key)/(q['name']+'.png'))
                x,y=640*k,392*j
                result.paste(im.resize((640,360),Image.Resampling.LANCZOS),(x,y+30))
                ImageDraw.Draw(result).text((x+16,y+7),q['name']+'    '+('M51' if not k else 'P6'),fill='white',font_size=17)
        result.save(HERE/('screen-'+str(i//4+1)+'.jpg'),quality=93)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('modes',nargs='*')
    ap.add_argument('--tags',nargs='+',default=['main','new'])
    ap.add_argument('--width',type=int,default=1920)
    args=ap.parse_args()
    with sync_playwright() as pw:
        for mode in args.modes:
            for tag in args.tags:
                print(mode,tag,baseline(),time.ctime(),flush=True)
                pp.QA=ROOT/'play'/('qa-m51.html' if tag.startswith('main') else 'qa.html')
                out=HERE/('screen-'+tag)
                out.mkdir(exist_ok=True)
                b,p,errors=pp.launch(pw,size=(args.width,args.width*9//16))
                p.set_default_timeout(400000)
                p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
                try:
                    if mode=='game':base()
                    elif mode=='future':future()
                    else:visit(mode)
                finally:
                    b.close()
                    print('errors',errors[:3],time.ctime(),flush=True)
    compare()
