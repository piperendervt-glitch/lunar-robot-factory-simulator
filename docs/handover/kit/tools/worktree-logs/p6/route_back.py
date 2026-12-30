"""Compare the same portions of the six-second rearward head turn."""
from statistics import mean,median_high
import sys
sys.dont_write_bytecode = True
from route_tables import tab,load,HERE,PAGES

def summarise(tag,rows,phases,averages):
    names=list(PAGES)
    if tag:names.reverse()
    for page in names:
        path=HERE/f'route-{page}-aligned{tag}.json'
        raw=load(path)
        r=raw['stop-back']
        v=r['live']
        items=v['rows']
        assert all(abs(d['errorDeg'])<.001 for d in (r['begin'],v['begin'],v['end']))
        assert all(d['calls']==sum(b[1] for b in d['passes'].values()) and
                   d['tris']==sum(b[2] for b in d['passes'].values()) for d in items)
        assert all(d['gap']<250 and d['passes']['cab'][1]==16 for d in items)
        phasesByTime=[[] for _ in range(6)]
        elapsed=0
        for item in items:
            elapsed+=item['gap']
            phasesByTime[min(5,int(elapsed//1000))].append(item)
        title=('追試' if tag else '正面合わせ')+'・'+PAGES[page]
        tail=len(items)//10
        central=sorted(items,key=lambda d:d['page'])[tail:-tail]
        def avg(labels,index=0):
            return f"{mean(sum(d['passes'][k][index] for k in labels.split()) for d in central):.2f}"
        averages.append([title,raw['_meta']['gpuBefore'],f"{r['pc']}/{r['gpu']}",
            f"{mean(d['page'] for d in central):.2f}",
            avg('left right',1),avg('left right'),avg('sun',1),avg('sun'),
            avg('cab'),avg('hud other'),avg('matrix'),avg('list'),
            sum(d['passes']['sun'][1]==0 for d in items)])
        def values(part):
            def med(f):
                return f'{median_high(map(f,part)):.2f}'.rstrip('0').rstrip('.')
            def m(label,i=0):
                return med(lambda x:sum(x['passes'][key][i] for key in label.split()))
            return [len(part),med(lambda x:x['gap']),med(lambda x:x['page']),m('left right',1),
                    m('left right'),m('sun',1),m('sun'),m('matrix'),m('list')]
        rows.append([f'[{title}]({path.name})',r['gpuPre'],f"{v['pc']}/{v['gpu']}",
            'ほかの仕事あり' if max(v['pc'],r['pc'])>40 or r['otherWork'] or r['gpuPre']>30 else '—',
            v['end']['errorDeg'],max(x['gap'] for x in items),
            f"[左眼](route-pose/{page}-stop-back{tag}.jpg)",*values(items)])
        for i,part in enumerate(phasesByTime):
            phases.append([title,i,*values(part)])

if __name__=='__main__':
    head=['コマ','間隔','頁','左右命令','左右','影命令','太陽影','行列','視野等']
    rows=[];phases=[];averages=[]
    summarise('',rows,phases,averages)
    if all((HERE/f'route-{p}-aligned-back2.json').exists() for p in PAGES):
        summarise('-back2',rows,phases,averages)
    doc=['# E 補表　展望台後の首振りを 1 秒ごとに見る','',
         '全コマの各列の中央値（偶数個では中央の大きい側）。時間は ms、使用率は %。方位差は首振り終了時の基準角と車の正面の差（度）。実際の頭は基準角の後方 180° を中心に振った。先頭は [全地点の表](route-live.md) と同じ測定。全地点の表の内訳には上下 10 % を除いた平均を使ったため、この表の各列の中央値とは少し異なる。','',
         tab(['測定','直前 GPU','CPU/GPU','負荷','方位差','最長間隔','固定']+head,rows),
         '次は [全地点の表](route-live.md) と同じ区間での平均。起動前 GPU と固定測定の CPU/GPU は %。太陽 0 は全コマのうち近・遠とも太陽の影の命令がなかったコマ数。','',
         tab(['測定','起動前 GPU','固定 CPU/GPU','頁','左右命令','左右','影命令','太陽影','車影','他描画','行列','視野等','太陽 0'],averages),
         '計測開始からの経過秒で区切った。最後の秒に端数を含めた。左右命令は主描画、影命令は太陽影だけで車の影を含まない。','',
         tab(['測定','秒']+head,phases)]
    (HERE/'route-back.md').write_text('\n'.join(doc),encoding='utf8')
