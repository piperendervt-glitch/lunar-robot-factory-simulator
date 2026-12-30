"""Frames with the original visit loop. Never use fastest subwindows."""
import json,statistics
from pathlib import Path
here=Path(__file__).parent
results={}
labels={'old':'出発点','a':'A 硬い影','soft':'A 例外解除試行','p6':'B～D 込み・硬い影','lit':'A 確定・4倍','final':'P6 最終'}
def md(*a):print(*a,file=report)
def read(f):return json.loads(f.read_text(encoding='utf8'))
def med(v):return statistics.median(v)
def num(v):return '—' if v is None else f'{v:.2f}'.rstrip('0').rstrip('.')
def row(*a):md('|',' | '.join(map(str,a)),'|')
with (here/'speed.md').open('w',encoding='utf8') as report:
 md('# 入場後の間隔と PC の負荷\n')
 md('模擬 Quest 3、rate 0、秒数は通常 5 秒。各回の全コマ間隔の中央値。CPU は頁の経過時間、PC は全体の使用率。GPU は起動直前と各区間の使用率。PC 40% 超または GPU 起動前 30% 超で「ほかの仕事あり」と注記した。負荷の原因は特定していない。\n')
 row('版・回','場所','目標幅×高さ・MSAA','コマ数','中央 ms','95% ms','CPU ms','PC %','GPU 前→中 %','命令','三角形','注記')
 row(*['---']*12)
 for f in sorted(here.glob('pace-*.json'),key=lambda f:f.stat().st_mtime):
  _,version,trial,key=f.stem.split('-')
  d=read(f)
  for name,r in d.items():
   if 'all' not in r:continue
   a=r['all']
   results.setdefault(name,{}).setdefault(version,[]).append(a['p50'])
   row(f'[{labels[version]} {key}]({f.name})',name,' × '.join(map(str,r['begin']['target'])),a['n'],a['p50'],a['p95'],a['page'],r['pcLoad'],str(r['gpuBefore'])+' → '+str(r['gpuBusy']),round(r['calls']),round(r['tris']),'ほかの仕事あり' if r['otherWork'] or r['pcLoad']>40 else '')
 md('\n## 比較\n\n複数回のときは各回の中央値をもう一度中央値でまとめた。単位は ms。初回と例外の試行は補強材境界と手の影の調整途中。最後の 2 版はともに減圧室でも 4 倍。末列はその差で B・C・D を含む。\n')
 row('地点',*labels.values(),'P6 − A')
 row(*['---']*(len(labels)+2))
 for name,d in results.items():
  x={k:med(v) for k,v in d.items()}
  line=[name,*[num(x.get(k)) for k in labels],num(x['final']-x['lit']) if 'final' in x and 'lit' in x else '—']
  row(*line);print(*line)
with (here/'entries.md').open('w',encoding='utf8') as report:
 md('# 入場の待ち\n')
 md('ボタンを押してから entered と ready になるまで。秒、同じ経路で順序を逆にした。GPU 使用率は起動直前と実行中。案内の実行中は二回の起動間の空白を含む範囲の最大値。end-original と end-a が準備順変更後の最終版。early は先行試験で、その他は順番を変える前の記録。\n')
 row('経路','頁','入場','準備完了','PC %','GPU 前→中 %','プログラム','注記')
 row(*['---']*8)
 for folder in [here,here/'entry-a',*sorted(here.glob('entry-*-*')),here/'early',here/'end-original',here/'end-a']:
  if not folder.is_dir():continue
  for f in sorted(folder.glob('entry-*.json')):
   samples={}
   for pair in read(f):
    for r in pair['pages']:
     tag=r['page']
     samples.setdefault(tag,[]).append(r['ready'])
     run='' if folder==here else ' '+folder.name
     row(f'[{f.stem}{run}]({f.relative_to(here).as_posix()})',tag,r['entered'],r['ready'],r['pc'],str(r['gpuBefore'])+' → '+str(r.get('gpuBusy',max(pair['series']))),r['programs'],'ほかの仕事あり' if r['otherWork'] or r['pc']>40 else '')
   print(f.stem,{k:med(v) for k,v in samples.items()})
