"""Run node tests/line-scenes.mjs and node build.mjs --qa first.
Set QA_HTML to the earlier build and pass 'before' for the paired overview.
"""
import json, subprocess, sys
from pathlib import Path
out = Path('logs/lines26')
poses = json.loads((out/'poses.json').read_text(encoding='utf8'))
before = 'before' in sys.argv
steps = []

def frame(world, name, az, alt, dist, focus=None, quality='high'):
    camera = dict(az=az, alt=alt, dist=dist, mode='base', snap=True,
                  focus=focus or poses[world])
    steps.append(dict(world=world, shot=name, js="""()=>{
      lab.cmd('gPreset:%s'); lab.cmd('close'); lab.cmd('m:base')
      if(!lab.u.clean)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s)
      lab.adapt(40); lab.adapt(40)
      return [lab.w.t,lab.u.exposure?.ev]
    }""" % (quality,json.dumps(camera))))

frame('initial','distant-'+('before' if before else 'after'),1.87,.12,600,[0,0,0])
frame('initial','basin-'+('before' if before else 'after'),.95,.32,1720,[0,0,0])
if not before:
    frame('install','builder',1.96,.32,5.1)
    frame('road','paving',.84,.32,5.1)
    frame('rail','wagon',2.69,.24,3.12)
    frame('rope','suspension',2.44,.16,6.35)
    frame('rope','cableway',2.53,.24,28.4,[4,-19,3.3])
    frame('pipe','insulation',2.55,.22,1.04)
    frame('grid','transformer',1.44,.19,2.6,[11.4,-35.77,2.03])
    frame('grid','overhead',1.36,.16,16,[11,-36,4.9])
    frame('grid','span',1.44,-.15,8,[10,-34,4.2])
    frame('stress','layout',2.28,.27,26.4,[6,-28,3.7])

for i in range(0,len(steps),8):
    result=subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps[i:i+8])],
                          capture_output=True,text=True,check=True)
    print(result.stdout)
    assert 'no console errors' in result.stdout

groups=[
    ('施工と運搬',[
        ('builder','回収車の荷台で舗装材を据える結合ロボット'),('paving','焼結した舗装面と路肩'),
        ('wagon','月産レールを走る積載台車'),('suspension','索道の吊り具と原土の入った荷箱'),
        ('cableway','支柱間の垂れと積み替え場'),('insulation','保温管と継手')]),
    ('送電設備',[
        ('transformer','変圧器と開閉器'),('overhead','発電塔側の端末'),
        ('span','焼結材の碍子と架空線'),('layout','描画負荷試験用の配置　レール 1 km・架空線 2 km')]),
    ('敷設計画と運用',[
        ('drawing','始点・経由点・終点と工事の見積もり'),('logistics-map','地図で見る物流網'),
        ('dispatch','機体の配車と運行指示'),('flows','生産の流れと輸送量'),
        ('grid','電力網の状態'),('shifts','稼働時間と優先順位')]),
    ('遠景の比較　同じ時刻、同じ視点',[
        ('distant-before','変更前　距離 600 m'),('distant-after','変更後　距離 600 m'),
        ('basin-before','変更前　距離 1,720 m'),('basin-after','変更後　距離 1,720 m')])]
html="""<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>月面工場の物流と送電</title><style>
body{width:92%;max-width:1360px;margin:3vw auto 6em;background:#0a151e;color:#eff5f7;font:16px/1.7 Meiryo,sans-serif}
h1{font-size:clamp(24px,3vw,42px);margin:.35em 0}h2{font-size:1.18em;margin-top:2.1em;border-top:1px solid #33475a;padding-top:1em}
small,a{color:#8fe2d8}p{max-width:62em;color:#c3d0de}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(480px,100%),1fr));gap:1.6em}
img{display:block;margin:.6em 0;width:100%;height:auto;border-radius:6px}
</style><small>月面ロボット工場　／　依頼 26</small><h1>月面工場の物流と送電</h1>
<p>画像を選ぶと原寸で開きます。設備の近景は撮影用にドックへ部材を用意し、各設備を個別に施工して撮影しました。
描画負荷試験では完成した線路と送電線を配置しています。遠景に加えた小さなくぼみと起伏の陰影は見た目だけの創作で、測量値や走行面に変更はありません。</p>"""
for title,shots in groups:
    frames=[f'<a href="{name}.png">{caption}<img loading="lazy" src="{name}.png" alt="{caption}"></a>'
            for name,caption in shots if (out/(name+'.png')).is_file()]
    if frames:
        html+='<h2>'+title+'</h2><section>'+''.join(frames)+'</section>'
(out/'index.html').write_text(html+'</html>',encoding='utf8')
