"""Show contributions of moving occluders at the normal binocular exposure."""
from lock import *
from PIL import Image, ImageDraw
from io import BytesIO
import numpy as np
def inspect(p):
    p.evaluate("""()=>{
     const [hull,deck]=T.view.scene.getObjectByName('airlock').children
     const renderer=T.view.renderer,read=renderer.readRenderTargetPixels
     const mode=window.suppress={value:0}
     renderer.readRenderTargetPixels=function(t,x,y,w,h,data,...rest){
      if(w===64&&h===36&&mode.value){data.set(window.card);return}
      const v=read.apply(this,arguments)
      if(w===64&&h===36)window.card=data.slice()
      return v
     }
     for(const m of [hull.material,deck.material]){
      const before=m.onBeforeCompile,k=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>k+'-test-motion'
      m.onBeforeCompile=function(s,...args){
       before.call(this,s,...args)
       s.uniforms.suppress=mode
       const a=s.fragmentShader
       if(!a.includes('if(lockOccupied&&')||!a.includes('float movingPath('))throw Error('probe')
       s.fragmentShader='uniform int suppress;\\n'+a
         .replace('if(lockOccupied&&','if(suppress!=1&&lockOccupied&&')
         .replace(/float movingPath\\([^{]+\\{/,'$& if(suppress==2)return 1.;')
         .replace('bool mapped=response>=2;', 'if(suppress==4&&receiver==2)response=2;if(suppress==5&&receiver==4)response=1;$&')
         .replace('#include <opaque_fragment>', 'if(suppress>=3)outgoingLight=totalDiffuse+totalEmissiveRadiance;\\n$&')
      }
      m.needsUpdate=true
     }
    }""")
    sheet=Image.new('RGB',(1440,3*548),(17,21,24))
    for j,(key,x,y,yaw,pitch,hs,cut) in enumerate([
            ('car',-2.8,1.7,-.6,-.55,[.28,-.75,.05],2),
            ('gloves low',7.1,1.45,-.44,-.56,[.28,-.75,.05],1),
            ('gloves forward',7.1,1.45,-.44,-.56,[.18,-.36,-.48],1)]):
        p.evaluate("""async([x,y,a,b,hs])=>{
            suppress.value=0
            const l=T.plan.airlock
            await J.put({x:l.x+x,y:l.y+y,z:l.z,yaw:0})
            S.session.inputSources.forEach((q,i)=>{
                q.gripSpace.pose=q.targetRaySpace.pose={x:(i?1:-1)*hs[0],y:hs[1],z:hs[2],yaw:0,pitch:-1.3}
            })
            J.pose([a,b]);await J.run(.8,.05)
        }""",[x,y,yaw,pitch,hs])
        images=[]
        for mode in (0,cut):
            url=p.evaluate('([m,a,b])=>{suppress.value=m;J.pose([a,b]);return S.picture(0)}',[mode,yaw,pitch])
            images.append(Image.open(BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB'))
        a,b=[np.asarray(q,dtype='f') for q in images]
        delta=(b-a)@np.array([.2126,.7152,.0722],dtype='f')
        print(key,round(float(delta.max()),3),int((delta>.5).sum()),flush=True)
        images.append(Image.fromarray(np.clip(np.abs(a-b)*20,0,255).astype('u1')))
        for i,im in enumerate(images):
            sheet.paste(im.resize((480,513),Image.Resampling.LANCZOS),(480*i,548*j+30))
            ImageDraw.Draw(sheet).text((480*i+10,548*j+5),key+' / '+['P6','without this occlusion','absolute difference x20'][i],font_size=16)
    sheet.save(HERE/'blockers.jpg',quality=96)
    # Can the chart type on its own replace the remaining groove and
    # return tests? Compare diffuse-only passes at unchanged exposure.
    tests=[]
    sheet=Image.new('RGB',(960,4*245),(17,21,24))
    for j,(key,x,y,yaw,pitch) in enumerate([
        ('entry',-5,1.65,0,-.03),('car',-.75,1.72,-1.52,-.2),
        ('liner',2.5,1.7,1.48,.2),('hatch',7.1,1.45,-.44,-.05)]):
        p.evaluate("""async([x,y,a,b])=>{
          suppress.value=0
          const l=T.plan.airlock
          await J.put({x:l.x+x,y:l.y+y,z:l.z,yaw:0})
          J.pose([a,b]);await J.run(.85,.05);J.pose([a,b])
        }""",[x,y,yaw,pitch])
        for m in [3,4,5]:
            url=p.evaluate('([m,a,b])=>{suppress.value=m;J.pose([a,b]);return S.picture(0)}',[m,yaw,pitch])
            img=Image.open(BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB')
            a=np.asarray(img,dtype='f')
            if m==3:
                prior=a
                continue
            delta=np.abs((a-prior)@np.array([.2126,.7152,.0722],dtype='f'))
            iy,ix=np.unravel_index(np.argmax(delta),delta.shape)
            k='liner' if m==4 else 'return'
            tests.append(dict(view=key,change=k,mean=round(float(delta.mean()),6),max=round(float(delta.max()),3),
                              pixels=int((delta>6).sum()),x=int(ix),y=int(iy)))
            l=max(0,min(int(ix)-120,img.width-240))
            t=max(0,min(int(iy)-110,img.height-220))
            for i,c in enumerate([prior,a]):
                x0=480*(m-4)+i*240
                sheet.paste(Image.fromarray(c[t:t+220,l:l+240].astype('u1')),(x0,j*245+25))
                ImageDraw.Draw(sheet).text((x0+8,j*245+3),key+' / '+k+' / '+['P6','flat chart'][i],font_size=15)
    sheet.save(HERE/'charts.png')
    (HERE/'charts.json').write_text(json.dumps(tests,indent=1),encoding='utf8')
if __name__=='__main__':
    print('GPU',baseline(),flush=True)
    sys.argv.append('pics')
    with sync_playwright() as pw:
        b,p,errors=pp.launch(pw,size=(1600,850))
        try:
            p.on('console',lambda m:print(m.text[:500],flush=True) if m.type=='error' else None)
            visit(p,'qa.html')
            inspect(p)
            print('errors',errors[:4])
        finally:b.close()
