"""After port29-scenes.mjs, driver-scenes.mjs and the QA build."""
import json, subprocess, sys
from pathlib import Path

root=Path('logs/port29')
poses=json.loads((root/'cameras.json').read_text(encoding='utf8'))
steps=[]
for name,world in [('overview','overview'),('transfer','transfer'),('corridor','corridor'),
                   ('section','hundred'),('test','test'),('orbit','orbit')]:
    camera=poses[name]
    steps.append(dict(world=world,shot=name,js="""()=>{
      lab.cmd('gPreset:high')
      lab.cmd('close')
      lab.cmd('m:base')
      if(!lab.u.clean)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s,{snap:true})
      lab.adapt(40)
      lab.adapt(40)
      return [lab.w.t,lab.u.exposure?.ev]
    }"""%json.dumps(camera)))

for name,world,cmd in [('ballistic','hundred','driver:surface'),('hazard','hazard','driver:surface'),
                       ('orbit-plan','orbit-ready','driver:orbit'),('operations','transfer','spaceport')]:
    steps.append(dict(world=world,shot=name,viewport=[1280,1340],js="""()=>{
      lab.cmd('m:base')
      if(lab.u.clean)lab.cmd('clean')
      if(!document.getElementById('tabs').innerText.includes('基地'))lab.cmd('lang')
      lab.cmd('%s')
      return document.querySelector('#modal .modal').scrollWidth
    }"""%cmd,wait=160))
if len(sys.argv)>1:
    steps=[s for s in steps if s['shot'] in sys.argv[1:]]
for i in range(0,len(steps),6):
    result=subprocess.run([sys.executable,'tests/shot.py',str(root),json.dumps(steps[i:i+6])],
                          capture_output=True,text=True)
    print(result.stdout,flush=True)
    if result.stderr:print(result.stderr)
    result.check_returncode()
    assert 'no console errors' in result.stdout

plates=[
    ('overview','着陸パッド群','手前は基地、奥は有人船・補給船・空きパッド。回収車が引いた配線が各標識まで延びる。'),
    ('transfer','小型着陸機へ給油','着陸機の左右の弁に青と橙の継手を装着。液化済みの水素と酸素をホースで移す。'),
    ('corridor','乗降中の与圧通路','有人船のランプからエアロックへ。蛇腹の継ぎ目の下で展開脚が荷重を支える。'),
    ('operations','宇宙港の運用','各パッドの使用状況と砂の飛散予測。現地の水素と酸素は液化と蒸発を別に計上する。'),
    ('section','試験線 100 m','敷地 A から方位 128°。起点の昇降口から奥へ、加速と制動を兼ねるコイルが並ぶ。'),
    ('test','試射','試射中は焼結材の容器をバケットに固定する。制動後も載せたまま起点へ戻す。'),
    ('ballistic','弾道輸送 10.01 km','左の水色の各線は地形上の建設可能長。射線上の黄色の十字が着弾予測点、赤が失敗時の落下予測点。'),
    ('hazard','落下域とパッド','月産の開閉器で投入エネルギーが ¼ に低下した想定。予測範囲に試験用パッドを置くと警告が出る。発射は指示していない。'),
    ('orbit-plan','周回速度までの計画','方位 45°、施工長 5 km。射出だけでは月面に戻る。予測を確認し、再落下前に受け取る捕集船と契約する。'),
    ('orbit','分離直後','1,680 m/s を目標に射出。白い容器が先へ進み、赤い縁のバケットだけが制動区間で減速する。')]
if all((root/(key+'.png')).exists() for key,_,_ in plates):
    html="""<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>敷地 A · 宇宙港とマスドライバー</title>
<style>
body{margin:0 auto;padding:clamp(18px,4vw,60px);color:#eaf6ff;background:#09111b;font:16px/1.7 system-ui;max-width:1540px}
header{border-bottom:1px solid #2b4153;padding-bottom:22px}
header p{max-width:60em}h1{font-size:clamp(26px,4vw,48px);letter-spacing:.02em;margin:.18em 0}
small,b{font:600 15px monospace;color:#69e3d4;letter-spacing:.07em}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(470px,100%),1fr));gap:42px 24px;margin-top:32px}
figure{margin:0}h2{font-size:20px;margin:.6em 0 .1em}b{margin-right:14px;color:#ffce77}
img{display:block;width:100%;border-radius:6px}a{display:block;text-decoration:none;color:inherit}
p{color:#b0c5d8;margin:.3em 0}a:focus-visible,a:hover{outline:2px solid #69e3d4;outline-offset:4px}
</style><header><small>LOLA / SITE A　　29</small><h1>宇宙港とマスドライバー</h1>
<p>画像を選ぶと原寸で開きます。撮影用の保存データでは施工済みの設備と必要な在庫を用意し、補給・乗降・射出をゲーム内の手順で進めました。標準構成からの実走結果は MODEL.md に記載しています。</p></header><main>"""
    # Pair images of the same aspect ratio so the captions align.
    order=[0,1,2,4,5,9,6,7,3,8]
    for i,j in enumerate(order,1):
        key,title,desc=plates[j]
        html+=f'<figure><a href="{key}.png"><img src="{key}.png" alt="{title}"></a><figcaption><h2><b>{i:02}</b>{title}</h2><p>{desc}</p></figcaption></figure>\n'
    (root/'index.html').write_text(html+'</main></html>\n',encoding='utf8')
