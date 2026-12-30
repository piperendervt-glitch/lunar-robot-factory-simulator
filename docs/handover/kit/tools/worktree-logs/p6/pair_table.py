from pathlib import Path
import json,statistics,sys
folder=Path(__file__).parent
med=statistics.median
def report(*a):print(*a,file=f)
def row(*r):report('|',' | '.join(map(str,r)),'|')
with (folder/'pair.md').open('w',encoding='utf8') as f:
    report('# B　同じ頁で形だけを替えた試験\n')
    report('計測用の [検証版](variant.py) では、待機中に旧形、手と前腕だけ詳細、靴まで詳細の三種類を登録した。灯具と屋外の反射、材質、動く人や手の影は共通。各地点で 8 秒間、[11 コマごとに正逆と開始順を交代](pair.py)。切替前後と GPU の待ちの影響を避け、各組の先頭 3 コマと最後の 1 コマは除いた。3 条件すべてがそろう組だけで全標本の間隔の中央値と、33 コマの組内で求めた差の中央値を別に集計した。PC は全体の使用率。最後の 2 列は同じ組での旧形からの増加。単位は ms。\n')
    row('場所','組','PC %','GPU 前→中 %','負荷','旧形','手・前腕','靴も','手・前腕 Δ','靴も Δ')
    row(*['---']*10)
    for path in sorted(folder.glob('pair-*.json')):
        for name,r in json.loads(path.read_text(encoding='utf8')).items():
            if 'mixed' not in r:continue
            samples=r['mixed']
            ids=[sorted({z[4] or 0 for z in samples if z[0]==mode}) for mode in range(3)]
            chunk=r['chunk']
            groups=[[] for i in range(3)]
            for base in range(0,len(samples)-chunk*3+1,chunk*3):
                for j in range(base,base+chunk*3,chunk):
                    m=samples[j][0]
                    groups[m].append([samples[i+1][1]-samples[i][1] for i in range(j+3,j+chunk-1)])
            if not groups[0]:continue
            times=[round(med(sum(g,[])),2) for g in groups]
            differences=[f'{med([med(a)-med(b) for a,b in zip(groups[i],groups[0])]):+.2f}' for i in [1,2]]
            print(name,ids,times,differences,flush=True)
            row(f'[{name}]({path.name})',len(groups[0]),r['pcLoad'],f"{r['gpuBefore']} → {r['gpuBusy']}",'ほかの仕事あり' if r['otherWork'] or r['pcLoad']>40 else '',*times,*differences)
