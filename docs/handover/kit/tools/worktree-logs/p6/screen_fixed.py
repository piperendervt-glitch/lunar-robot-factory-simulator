"""Follow-up controls, all taken in the first tab of fresh profiles.
Turn off just the old motes for the controls. Do not advance the trial during the stills.
Take a second exposure-matched shot in each case to isolate shading from the meter."""
from pathlib import Path
import json,time,sys
import screen as S
from screen import ROOT,HERE,pp,sync_playwright,baseline
prefix=S.PREP.split(' window.drawStill=')[0]
fresh='--fresh' in sys.argv
if fresh:sys.argv.remove('--fresh')
key='steady-' if fresh else 'fixed-'
S.PREP=prefix+"""
 const inert=()=>T.view.scene.traverse(o=>{
   if(o.material?.fragmentShader?.includes('vLight*disc*'))o.material.visible=false
 })
 inert()
 window.drawStill=async()=>{
    const f=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    if(mode!=='future')T.step(0)
    if(U.helmet)U.helmet.breath={active:false}
    inert()
    const draw=()=>T.view.draw(U,0)
    const shots=[]
    const one=(mask,suffix='')=>shots.push({...snapshot(),mask,suffix,meters:seen.slice(),level:U.graphics.level,eye:T.view.camera.position.toArray(),
      az:U.az,alt:U.alt,utc:T.view.utc,elapsed:U.frame.elapsed,room:T.inside?.door?.room})
    for(let i=0;i<12;i++){draw();if(i%3===2){gl.finish();await f()}}
    const render=r.render
    let override=null,seen=[]
    r.render=function(scene,...args){
     if(scene.material?.uniforms===window.meter){
       if(override)for(const k of ['gain','filmGain','knee','indoor'])meter[k].value=override[k]
       seen.push([meter.gain.value,meter.filmGain.value,meter.knee.value,meter.indoor.value])
     }
     return render.call(this,scene,...args)
    }
    for(const mask of [false,true]){
      if(mask)override=window.reference
      if(window.freshHistory){
        // A single discarded non-temporal frame resets steady(). Restore
        // the full original preset before taking either comparison.
        const g=U.graphics
        try{U.graphics={...g,aa:0};draw()}finally{U.graphics=g}
      }
      meter.frameSeed.value=0
      for(let i=0;i<32;i++){
       draw()
       if(i%4===3){gl.finish();if(gl.isContextLost())throw Error('context lost')}
       if(!mask&&i===7)one(false,'-8')
      }
      one(mask)
      shots.at(-1).meters=seen
      seen=[]
    }
    if(window.freshHistory){
      override=null
      U.filmSample={x:0,y:0}
      meter.frameSeed.value=0
      try{
        for(let i=0;i<8;i++)draw()
        one(false,'-centre')
      }finally{delete U.filmSample}
    }
    r.render=render
    return shots
 }
}"""
def capture(name):
    target=json.loads((HERE/'screen-new'/(name+'.json')).read_text())['values']
    S.p.evaluate('([ref,f])=>{window.reference=ref;window.freshHistory=f}',[target,fresh])
    for img in S.p.evaluate('drawStill()'):
        base=name+img.pop('suffix')
        history=img.pop('meters')
        path=S.out/(base+('-clear' if img['mask'] else '')+'-meter.json')
        path.write_text(json.dumps(history),encoding='utf8')
        S.save(base,img)
S.capture=capture
with sync_playwright() as pw:
    for mode in sys.argv[1:]:
        for tag in ['main','new']:
            print(mode,tag,baseline(),time.ctime(),flush=True)
            pp.QA=ROOT/'play'/('qa-m51.html' if tag=='main' else 'qa.html')
            S.out=HERE/(key+tag)
            S.out.mkdir(exist_ok=True)
            b,S.p,errors=pp.launch(pw,size=(1920,1080))
            S.p.set_default_timeout(400000)
            try:
                if mode=='future':S.future()
                else:S.visit(mode)
            finally:
                b.close()
                print('errors',errors[:3],time.ctime(),flush=True)
            time.sleep(2)
