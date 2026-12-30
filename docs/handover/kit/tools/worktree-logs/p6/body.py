"""PP_WORK=work python logs/p6/body.py before qa-m51.html [arrival|tour]. One page only.
The M1 manual runner supplies the itinerary. Keep the lock exit at the
initial standing point. Take the outside walking pictures after leave().
"""
import argparse, base64, json, math, sys, time
from pathlib import Path
sys.dont_write_bytecode = True
from trial import pp, FAKE, ROOT, HERE, baseline, sync_playwright

arg=argparse.ArgumentParser()
arg.add_argument('name')
arg.add_argument('page')
arg.add_argument('route',choices=['arrival','tour','both'],default='both',nargs='?')
arg.add_argument('--units',action='store_true')
arg.add_argument('--repeat-turn',action='store_true')
opt=arg.parse_args()

atrest=[.28,-.75,.05,0,-1.3]
waist=[.32,-.69,-.15,.12,-1.2]
poses=dict(low=(-1.17,[waist]),chest=(-.8,[[.13,-.30,-.33,.25,.5]]),face=(-.14,[waist,[.10,-.05,-.30,.35,.6]]),
           palm=(-.53,[[.16,-.22,-.37,-1.32,.3,-.4]]),back=(-.54,[[.19,-.24,-.38,1.25,.3,2.0]]),
           reach=(-.36,[[.23,-.20,-.68,0,0]]),held=(-.98,[[.11,-.33,-.19,.9,.15]]),lost=(-1.1,[]),
           down=(-1.42,[[.2,-.55,-.2,.1,-.9]]))

def measure(arrival):
    out=HERE/('body-'+opt.name)
    out.mkdir(exist_ok=True)
    idle=baseline()
    print('GPU before',idle,'%',opt.page,flush=True)
    with sync_playwright() as pw:
        b,p,errors=pp.launch(pw,size=(1600,850))
        p.set_default_timeout(400000)
        p.on('console',lambda msg:print(msg.text[:1700],flush=True) if msg.type=='error' else None)
        p.add_init_script('window.fakeLayers=true;\n'+FAKE.read_text(encoding='utf8')+
                          '\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
        p.goto((ROOT/'play'/opt.page).as_uri()+('#arrival' if arrival else '#visit'),wait_until='commit')
        pp.boost()
        button=p.locator('[data-key="trial:vr"]')
        button.wait_for()
        p.evaluate((HERE/'body-probes.js').read_text(encoding='utf8'))
        if opt.units:
            p.evaluate((HERE/'monitor.js').read_text(encoding='utf8'))
            p.evaluate((HERE/'units.js').read_text(encoding='utf8'))
        p.evaluate('()=>lab.trial.follow({dt:0,due:()=>true})')
        button.click()
        p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
        print('entry',p.evaluate((HERE/'journey.js').read_text(encoding='utf8'),True),flush=True)
        logfile=out/('arrival.json' if arrival else 'tour.json')
        stats=json.loads(logfile.read_text(encoding='utf8')) if opt.repeat_turn else {}
        def go(code):
            return p.evaluate('async()=>{'+code+'}')
        go("""window.hands=hs=>{
          if(!hs.length){S.session.inputSources=[];return}
          S.hands()
          S.session.inputSources.forEach((s,i)=>{
           const [x,y,z,yaw,pitch,roll]=hs[i]||hs[0],sign=i?1:-1
           const pose={x:x*sign,y,z,yaw:-sign*yaw,pitch}
           if(roll){
            const a=[pitch/2,pose.yaw/2,sign*roll/2]
            const [b,c,d]=a.map(Math.cos),[e,f,g]=a.map(Math.sin)
            pose.q=[e*c*d+b*f*g,b*f*d-e*c*g,b*c*g-e*f*d,b*c*d+e*f*g]
           }
           s.gripSpace.pose=s.targetRaySpace.pose=pose
          })
        }
        // At dt=0 M1 takes a new meter reading. Reuse the down-shot
        // card for the probes so changes in exposure cannot mask a test.
        const render=T.view.renderer,read=render.readRenderTargetPixels
        render.readRenderTargetPixels=function(t,x,y,w,h,data,...rest){
         if(w===64&&h===36&&window.replay&&window.reference){data.set(window.reference);return}
         const value=read.apply(this,arguments)
         if(w===64&&h===36&&!window.replay)window.reference=data.slice()
         return value
        }
        window.film=T.view.scene.children.find(o=>o.material?.uniforms?.film?.value?.image?.width===48)
        window.root=T.view.scene.getObjectByName('wearer')
        window.bodyShot=(pose,hs,skip)=>{
          if(hs)hands(hs)
          T.u.helmet.guide=null
          const mesh=root.children[0],r=T.view.renderer,original=r.renderBufferDirect
          if(skip==='film')film.material.visible=false
          if(skip&&skip!=='film')r.renderBufferDirect=function(c,w,g,m,o,group){
           if(o!==mesh||!m.isMeshStandardMaterial)return original.apply(this,arguments)
           if(skip==='suit')return
           const {start,count}=g.drawRange,[left,body]=g.userData.ranges||[3408,14574]
           const hut=[left+816,1764]
           const arm=skip.endsWith('-1')?0:left+body
           const span=skip==='hut'?hut:skip.startsWith('arm')?[arm,756]:
            skip.startsWith('elbow')?[arm+756,576]:
            skip.startsWith('forearm')?[arm+1332,left===3408?744:14448]:
            [arm+1332+(left===3408?744:14448),left===3408?1332:44316]
           try{
            g.setDrawRange(...span)
            return original.apply(this,arguments)
           }finally{
            g.setDrawRange(start,count)
           }
          }
          J.pose(pose)
          r.renderBufferDirect=original
          if(skip==='film')film.material.visible=true
          const h=window.walkBody
          const prog=r.properties.get(mesh.material).currentProgram?.program,gl=r.getContext(),samplers={}
          if(prog)for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
             const u=gl.getActiveUniform(prog,i)
             if([gl.SAMPLER_2D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D].includes(u.type))samplers[u.name]=u.size
          }
          return {...J.status(),film:Math.max(...helmetAir.film.mass),draw:{...mesh.geometry.drawRange},
           probes:window.bodyProbes,prog:mesh.material.customProgramCacheKey(),samplers,
           head:[h?.headYaw,h?.headPitch],pose,hs}
        }
        T.u.helmet.guide=null""")
        def shot(k,pose,hs=None,skip=None,eyes='LR'):
            p.evaluate('k=>{window.phase=k}',k)
            stats[k]=r=p.evaluate('a=>bodyShot(...a)',[pose,hs,skip])
            r['page']=opt.page
            print(k,r['stage'],r['room'],r['gl'],r['head'],r['film'],flush=True)
            for eye in eyes:
                img=p.evaluate('i=>S.picture(i)',int(eye=='R'))
                (out/f'{k}-{eye}.png').write_bytes(base64.b64decode(img.split(',')[1]))
            logfile.write_text(json.dumps(stats,indent=1),encoding='utf8')
        def setof(place):
            go('T.u.helmet.guide=null;T.u.helmet.body=0;J.pose([0,-.03]);await J.run(.32,.32)')
            if place=='exit':
                go('J.pose([0,-.03]);window.replay=true')
                shot('exit-snap',[0,poses['down'][0]],poses['down'][1])
                go('window.replay=false')
            for k,(pitch,hs) in poses.items():
                if k in ('reach','held','lost') and place not in ('lock','outside'):continue
                shot(place+'-'+k,[0,pitch],hs)
            if place in ('lock','exit','moon'):
                print('probe check',go('window.replay=true;return [mode(0),window.reference?.length]'),flush=True)
                variants=[1,6,7,9,10] if opt.name=='before' else [2,3,4,5,6,7,8,9,10]
                if place!='lock':variants=[1,10] if opt.name=='before' else [4,8,10]
                if place=='moon' and opt.name!='before':variants.append(11)
                for n in variants:
                    go('mode(%d)'%n)
                    shot(place+'-probe'+str(n),[0,poses['down'][0]],poses['down'][1],eyes='L')
                go('mode(0);window.replay=false')
            elif place in ('outside','home10') and opt.name!='before':
                go('window.replay=true;mode(11)')
                shot(place+'-probe11',[0,poses['down'][0]],poses['down'][1],eyes='L')
                go('mode(0);window.replay=false')
            go('hands([%s]);J.pose([0,-.03])'%atrest)
        if arrival:
            go('await J.flight(3);J.pose([Math.PI,-.03]);T.trial.skip("flight");await J.dock();T.u.helmet.guide=null;await J.walk(11);await J.local(0,19.6)')
            shot('bridge-other',[1.57,-.17],[atrest])
            go('await J.local(0,16);T.u.helmet.body=-65*Math.PI/180;await J.local(0,19.6)')
            shot('bridge-window',[1.57,-.17],[atrest])
            shot('bridge-clear',[1.57,-.17],None,'suit','L')
            for link in ['arm-1','arm1','hut','forearm-1','forearm1','hand-1','hand1','elbow-1','elbow1']:
                shot('bridge-'+link,[1.57,-.17],None,link,'L')
            go('await J.run(1.2)')
            shot('bridge-settled',[1.57,-.17],[atrest])
            if opt.repeat_turn:
                b.close()
                return
            setof('bridge')
            go('J.pose([1.57,-.17]);await J.local(0,47)')
            shot('hall-turn',[math.pi,-.03],[atrest])
            shot('hall-clear',[math.pi,-.03],None,'suit','L')
            for link in ['arm-1','arm1','hut','forearm-1','forearm1','hand-1','hand1','elbow-1','elbow1']:
                shot('hall-'+link,[math.pi,-.03],None,link,'L')
            go('await J.run(1.2)')
            shot('hall-settled',[math.pi,-.03],[atrest])
            setof('hall')
            go("""await J.local(6.6,59.4,-Math.PI/2);const {x,y,z}=T.walk.e
             await J.pass(J.exit('lock'),null,{x,y,z})""")
            # Same film mass and view for both draws, irrespective of automatic breath phase.
            go("""for(let i=0;i<30 && Math.max(...helmetAir.film.mass)<.07;i++)await J.run(.1)""")
            shot('outside-M1',[0,-.03],[atrest])
            shot('outside-film',[0,-.03],None,'film','L')
            shot('outside-clear',[0,-.03],None,'suit','L')
            setof('outside')
            go('await J.outside()')
            shot('terminal',[0,-.03],[atrest])
            shot('terminal-film',[0,-.03],None,'film','L')
            go('const o=J.home10.out;await J.put({...o,y:o.y-2,yaw:o.yaw+Math.PI})')
            setof('home10')
            go('await J.outside();await J.pass(T.arrivalDoor,"bridge");await J.pass(J.exit("hatch"),"cabin")')
            setof('cabin')
        else:
            go('await J.run(2)')
            setof('lock')
            go("""T.trial.skip('lock');for(let i=0;i<100 && T.trial.stage!=='foot';i++)await J.run(.2);await J.run(.4)""")
            setof('exit')
            go("""const [x,y,z]=J.F.handles[1];await J.put({x:x-.3,y:y+.4,z:z-1.6})""")
            shot('board-before',[0,-.8],poses['chest'][1])
            go('await J.board(0)')
            shot('board-after',[0,-.8],poses['chest'][1])
            go('T.trial.skip("drive");await J.stop();await J.leave();const c=J.F.car;await J.put({x:c.x+3.4,y:c.y,z:c.z,yaw:0});await J.walk(1.2)')
            setof('moon')
        print('errors',errors[:3],flush=True)
        if opt.units:
            (out/('arrival.units.json' if arrival else 'tour.units.json')).write_text(json.dumps(p.evaluate('()=>p6Units.result()'),indent=1),encoding='utf8')
        b.close()

if __name__=='__main__':
    if opt.route!='tour':measure(True)
    if opt.route!='arrival':measure(False)
