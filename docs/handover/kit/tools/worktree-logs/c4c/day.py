from common import *
from entry_landing import Smi
import trial
def day(page,tag):
    load=before('day '+tag)
    with sync_playwright() as pw:
        b,p,errors=pp.launch(pw,size=(1600,850))
        try:
            p.set_default_timeout(250000)
            p.on('console',lambda m: errors.append(m.text[:600]) if m.type=='error' else None)
            p.add_init_script("window.fakeLayers=true;\n"+FAKE.read_text(encoding="utf8")+"\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0})")
            p.goto((ROOT/'play'/page).as_uri()+'#visit',wait_until='commit')
            button=p.locator('[data-key="trial:vr"]')
            button.wait_for()
            p.evaluate("()=>lab.trial.follow({dt:0,due:()=>true})")
            button.click()
            p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
            p.evaluate((P6/'journey.js').read_text(encoding='utf8'),False)
            p.evaluate('()=>J.open()')
            with Smi() as smi:
                psutil.cpu_percent(None)
                change=p.evaluate("""async()=>{
                 const prev=T.view,start=performance.now(),old=prev.utc,previous=prev.scene.userData.bakeStats
                 T.follow(null)
                 T.press('sample');T.press('rise');T.press('visor')
                 while(T.view===prev){
                  if(performance.now()-start>180000)throw Error(JSON.stringify([prev.utc,J.status()]))
                  await new Promise(r=>setTimeout(r,10))
                 }
                 const seconds=(performance.now()-start)/1000
                 while(T.trial.frame.fade>0)await new Promise(r=>setTimeout(r,10))
                 return {old,next:T.view.utc,seconds,all:(performance.now()-start)/1000,previous,bake:T.view.scene.userData.bakeStats,info:J.status()}
                }""")
                change.update(cpu=psutil.cpu_percent(None),before=load)
            change.update(gpu=smi.value,errors=errors)
            print(change,flush=True)
            (HERE/('day-'+tag+'.json')).write_text(json.dumps(change,indent=1),encoding='utf8')
        finally:b.close()
for tag in sys.argv[1:]:
    day('qa-c3b.html' if tag.startswith('c3') else 'qa-p7b-start.html' if tag.startswith('pre') else 'qa-final.html',tag)
