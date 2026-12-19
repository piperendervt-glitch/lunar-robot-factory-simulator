"""Run after tests/control-campaign.mjs intro and the QA build."""
import json
import os
from pathlib import Path
import subprocess
import sys

steps = []
def scene(name, world, x, z, distance, az=.16, alt=.12):
    pose = dict(focus=[x,-1.13,z], az=az, alt=alt, dist=distance, snap=True)
    steps.append(dict(world='intro-'+world, shot=name, js="""()=>{
        lab.cmd('gPreset:ultra')
        if(!lab.u.clean)lab.cmd('clean')
        lab.u.optics.photo=false
        Object.assign(lab.u,%s)
        lab.adapt(40);lab.adapt(40)
        return [lab.w.t,lab.w.sun.vis]
    }""" % json.dumps(pose)))

scene('lvdt','sense',-8.91,.84,.52)
scene('contacts','trip',-8.91,.622,.5)
scene('memory','align',-8.91,1.61,.78)
scene('racks','align',-9.90,2.15,3.55,-.06,.075)
scene('reactor','regulate',-8.91,.39,.62)

def panel(world, name, key, target):
    steps.append(dict(world='intro-'+world,shot=name,viewport=[1250,920],js="""()=>{
        if(lab.u.clean)lab.cmd('clean')
        if(document.documentElement.lang!=='ja')lab.cmd('lang')
        lab.cmd('%s')
        const el=document.querySelector('%s')
        el.scrollIntoView({block:'start'})
        if(/undefined|NaN|Infinity/.test(el.innerText))throw Error('invalid content')
        return [el.innerText.slice(0,70),lab.modal]
    }""" % (key,target)))
panel('sense','sensor','metals:12','#lvdt')
panel('trip','stop','metals:12','#relayStop')
panel('align','comparison','metals:13','#coreCompare')
panel('regulate','heat','metals:14','#regulation')
panel('coldDrive','bill','bill:rover:2','#partsBill')
panel('coldDrive','notebook','notebook:lvdt','#experiments')
panel('rollCore','steel','metals:8','#steelTest')
steps.append(dict(js="""()=>{
    lab.cmd('textSize:130')
    for (const i of [8,10,12,13,14]){
       lab.cmd('metals:'+i)
       const root=document.querySelector('#modal section')
       for(const x of root.querySelectorAll('button,input,select')){
          const r=x.getBoundingClientRect(), b=root.getBoundingClientRect()
          if(r.width&&(r.right>b.right+1||r.left<b.left-1))throw Error('clipped '+x.outerHTML)
       }
    }
    return 'small display ok'
}""",viewport=[320,630]))
examples = dict(lvdt=dict(sensitivity=.0024,range=4,gain=20),relay=dict(volts=3.6,resetVolts=3.2,ms=12,ohms=260),
                core=dict(threshold=39,integral=.38),amp=dict(zero=.05,current=8,middle=.18,full=.44))
for name, values in examples.items():
    steps.append(dict(shot='example-'+name,viewport=[1240,1030],js="""()=>{
        lab.cmd('textSize:100')
        lab.cmd('notebook:%s')
        const root=document.querySelector('#experiments'), before=JSON.stringify(lab.w)
        function enter(input,v){
           input.value=v
           input.dispatchEvent(new Event('input',{bubbles:true}))
        }
        const first=root.querySelector('[data-ex-field]')
        enter(first,'12 mV')
        if(!root.querySelector('[aria-invalid="true"]')||!root.querySelector('footer button').disabled)
            throw Error('unit mismatch accepted')
        for(const [k,v] of Object.entries(%s))enter(root.querySelector('[data-ex-field="'+k+'"]'),v)
        enter(root.querySelector('[data-ex-memo]'),'試算用の入力例・実測前')
        const stored=JSON.parse(localStorage.getItem('lrfs.experiments.v1')).pages
        if(!stored[root.dataset.exPage]||root.querySelector('[aria-invalid="true"]')||
           before!==JSON.stringify(lab.w))throw Error('notebook isolation or persistence')
        root.scrollIntoView({block:'center'})
        return root.querySelector('.ex-results').innerText
    }""" % (name,json.dumps(values))))

out = Path('logs/controls25')
def capture(script, **env):
    result=subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(script)],
                          env={**os.environ,**env},check=True,capture_output=True,text=True)
    print(result.stdout)
    if 'no console errors' not in result.stdout:
        raise RuntimeError('console errors during capture')

capture(steps)
capture([dict(viewport=[900,1160],shot='page-'+name,js="""()=>{
    const sheet=document.getElementById('%s')
    sheet.scrollIntoView({block:'center'})
    if(sheet.scrollWidth>sheet.clientWidth||sheet.clientHeight>1124)throw Error('does not fit A4')
}""" % name) for name in examples],QA_HTML='docs/experiments.html')

groups=[
    ('ドック試験台と材料試験', [('lvdt','差動変圧器と角度検出'),('sensor','4 mm と 45° の測定'),('contacts','保持型継電器'),
        ('stop','焼結炉の非常停止'),('steel','低 Si 圧延材の試験'),('memory','3 ビットの磁気コアと配線'),
        ('racks','三極管架 B と磁気コア架'),('comparison','120 秒間の位置合わせ'),('reactor','可飽和リアクトル'),
        ('heat','焼結炉の加熱電力'),('bill','月産回収車の部品表と分業')]),
    ('実験ノートの入力例（実測前）',[('example-'+k,n) for k,n in zip(examples,['差動変圧器','保持型継電器','磁気コア','磁気増幅器'])]),
    ('印刷用手順書',[('page-'+k,n) for k,n in zip(examples,['差動変圧器','保持型継電器','磁気コア','磁気増幅器'])])]
html="""<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>月面工場の制御部品と卓上実験</title><style>
body{margin:4vw auto;width:92%;max-width:1340px;background:#0b1822;color:#f1f6fc;font:16px/1.6 Meiryo,sans-serif}
a{color:#81dfdf}h1{font-size:clamp(24px,3vw,42px)}h2{font-size:1.15em;margin-top:2em;border-top:1px solid #33475a;padding-top:1em}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(470px,100%),1fr));gap:1.6em}
img{display:block;margin:.6em 0;width:100%;height:auto;border-radius:6px}
</style><h1>月面工場の制御部品と卓上実験</h1>
<p>入門の実走と材料試験の分岐から撮影。画像を選ぶと原寸で開きます。</p>
<a href="../../play/LunarRobotFactorySimulator.html">工場を開く</a>　<a href="../../docs/experiments.html">手順書を開く</a>"""
for title,shots in groups:
    html+='<h2>'+title+'</h2><main>'
    for name,caption in shots:
        assert (out/(name+'.png')).stat().st_size>1000
        html+=f'<a href="{name}.png">{caption}<img loading="lazy" src="{name}.png" alt="{caption}"></a>'
    html+='</main>'
(out/'index.html').write_text(html+'</html>',encoding='utf8')
