"""Repeat the seated samples with the same bearing at the start of each swing."""
from common import *
import trial
reference=json.loads((HERE/'pace-before-tour-3.json').read_text(encoding='utf8'))
bearings={k:v['begin']['az'] for k,v in reference.items() if k.startswith(('leg0-','stop'))}
old=' const t0=performance.now()'
assert trial.TIMING.count(old)==1
trial.TIMING=trial.TIMING.replace(old,' const angles='+json.dumps(bearings)+';\n if(window.phase in angles)T.u.az=angles[window.phase];\n'+old)
for tag,page in [('after','qa.html'),('before','qa-p7start.html')]:
    before('bearing '+tag)
    sys.argv=[sys.argv[0],str(HERE/('bearing-'+tag+'.json')),'--page',page,'--secs','5','--only','ride','stop']
    trial.main()
pre,post=[json.loads((HERE/('bearing-'+tag+'.json')).read_text(encoding='utf8')) for tag in ('before','after')]
lines=['| 地点 | 開始方位 rad 前 / 後 | 前 p50 / p95 | 後 p50 / p95 | CPU / GPU % 前 | CPU / GPU % 後 | 後 主描画 ms |',
       '|---|---:|---:|---:|---:|---:|---:|']
for n in bearings:
    a,b=pre[n],post[n]
    columns=[n,' / '.join(f"{q['begin']['az']:.4f}" for q in (a,b))]
    columns.extend(f"{q['all']['p50']} / {q['all']['p95']}" for q in (a,b))
    columns.extend(f"{q['pcLoad']} / {q['gpuBusy']}" for q in (a,b))
    columns.append(str(b['gpu']['passes']['scene@1189x1272ms4'][0]))
    lines.append('| '+' | '.join(columns)+' |')
(HERE/'bearing.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
print('\n'.join(lines))
