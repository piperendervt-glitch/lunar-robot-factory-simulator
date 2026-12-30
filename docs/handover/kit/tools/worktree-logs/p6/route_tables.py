"""Build the E appendix and check the pass accounting of both pages."""
import gzip
import json
import sys
from collections import Counter,defaultdict
from pathlib import Path
from statistics import mean,median,quantiles
import math
import re
HERE=Path(__file__).resolve().parent
POINTS={'leg0-50':'0・50 秒','leg0-155':'0・155 秒','leg0-295':'0・295 秒','stop':'展望台前',
        'stop-back':'展望台後','leg2-172':'2・172 秒','stop-pad':'着陸場'}
PAGES={'m51':'出発点','main51':'本線'}
def load(file):
    if file.exists():return json.loads(file.read_text(encoding='utf8'))
    return json.loads(gzip.decompress(Path(str(file)+'.gz').read_bytes()))
def tab(h,rows):
    lines=['| '+' | '.join(map(str,x))+' |' for x in [h,['---']*len(h),*rows]]
    return '\n'.join(lines)+'\n'
def main(d):
    return d['type'] in ('L','R')
def match(stats,label,mode):
    return [d for d in stats['full'] if main(d)==mode and (label is None or label==d['label'])]
def differences(rows,indices):
    # The timer stores ms to three places. Keep equal solar + car
    # times tied even when their floating-point differences cancel.
    samples=[sum(a[i]-b[i] for i in indices) for a,b in rows]
    return [x if round(x,3) else 0 for x in samples]
def group(stats,label,mode):
    d=match(stats,label,mode)
    pairs=stats['timed'][label]
    x=differences(pairs,[1] if mode else [2,3])
    q1,_,q3=quantiles(x,n=4,method='inclusive')
    checks=differences(pairs,[4] if mode else [5,6])
    if min(checks)!=len(d) or max(checks)!=len(d):
        print('variable branch count',label,mode,len(d),checks)
        label+=' ※'+str(round(median(checks)))
    s=sum(1 for a in x if a>0)
    b=[label,len(d),f"{sum(a['tri'] for a in d):,}",f"{median(x):+.2f}",f"{q1:+.2f} ～ {q3:+.2f}",s]
    if mode:
        return b+[sum(a['type']=='L' for a in d),sum(not a.get('passed',True) for a in d)]
    return b+[sum(a['type']==t for a in d) for t in ('near','far','cab')]+[
        sum(not a.get('passed',True) or a.get('noReceiver',False) for a in d)]
def batches(rows,kind):
    q=defaultdict(list)
    for d in rows:
        q[d['type'],d['label'],d[kind]].append(d)
    return q
def components(r):
    """Branch details. Count shared shape references and, for the
    distant excavator only, the documented stock clones."""
    out=[]
    tests=[
        ('展望台の柵','lookoutRail',None),
        ('標識','signs',None),
        ('灯具・レンズ',None,r'light|lens|beacon|luminaire|projector|lamps|^taxi$|^dispatch(Go|Hold)$|^flood-frames$'),
        ('太陽電池',None,r'^(roof-)?panels$'),
        ('石と堆積','stones',None),
        ('工場の台車の車輪','works/stageTender/wheels',None),
        ('掘削機の遠景','excavators',r'^heavy-[0-9]+-(?:upper|chassis|wheel|arm|pins|motor|screw|drum)0$'),
        ('発射軌道','field/driver',r'^rail-'),
        ('列車','train',None),
        ('他の車','fleet',None)]
    for title,label,pattern in tests:
        data=[a for a in r['full'] if (not label or a['label']==label) and
            (not pattern or re.search(pattern,a['mesh'],re.I))]
        a=[d for d in data if main(d)]
        b=[d for d in data if not main(d)]
        def item(q,flag):
            if label=='excavators':
                def shared(x):
                    fields=x['exact'].rsplit('/',5)
                    assert fields[1]==str(x['shape'])
                    fields[1]=x['mesh'].split('-')[-1]
                    return dict(x,exact='/'.join(fields))
                q=list(map(shared,q))
            return [len(q),len(batches(q,'exact')),len(batches(q,'family')),
                sum(1 for d in q if not d['passed'] or not flag and d.get('noReceiver'))]
        if not data:continue
        out.append([title]+item(a,True)+item(b,False))
    return out
def compact(x):
    return f'{x:.2f}' if abs(x)>=.005 else '0.00'
def write(name,text):
    s='\n'.join(text)+'\n'
    if SUFFIX:
        s=s.replace('route-live.md','route-live'+SUFFIX+'.md').replace('E 補表','E 補表（M1 の方位を保持）')
        desc='この補表は計測手順を点検するための初回。早送り後の視線が車の正面からずれ、頁間でも異なったので、比較には [正面を合わせた再測定]('+name+') を使う。初回の本線は太陽影の二つの地図を同じ格子に重ねて集計した。格子は近の欄に合計して示し、寄与なし候補を少なめに見積もる。近・遠の命令と三角形は各地図の先頭の地形で区切った。'
        s=s.replace('\n\n','\n\n'+desc+'\n\n',1)
        name=name.replace('.md',SUFFIX+'.md')
    (HERE/name).write_text(s,encoding='utf8')
def report(pages):
    score=[];passes=[];misc=[];cover=[];casters=[];merge=[];quality=[];by_branch=[]
    ceilings=[];pose=[];major=[];parts=[];span=[]
    ranks=['# E 補表　枝別の命令、三角形、隠したときの頁の時間差',
        '', '同一頁で、同じ視点・同じ姿勢・同じ各眼の射影を保持し、各枝のメッシュの layers.mask を 0 にした。通常と非表示は隣り合う 2 回を 1 組にし、組ごとに順を反転させた。Δ は通常から非表示を引いた値の中央値（ms）。中央 50 % は差の第 1 ～第 3 四分位点。「正」は 8 組のうち正の差が出た組数。再描画ごとに fenceSync で完了を待ち、次の条件に前の GPU 待ちを持ち込まない。この待ちは差に入らない。',
        '', '主描画は左右合計。影は近・遠の両方と、この姿勢で更新された場合の車の地図。固定姿勢で車の影が再利用された地点は車の列がすべて 0 になる。実際の再利用や間引きは [走行表](route-live.md) に含む。地形の再計算や作業員の姿勢更新などは停止した。影の省略と主描画の省略は同じコマで実行して各区間の時間を分けた。描き順や隠れていた面の露出が変わるため、各行の差は足せない。負値もそのまま記載した。主描画と影で各 15 枝まで表示し、少ない場所は全枝を表示する。枝の区分と遮蔽の判定は [調査本文](route.md) を参照。',
        '', '※の数字は、枝を隠した時に実際に減った命令数。温室の枠を隠すと、枠が始める他の枝の深度先描きも止まるため、命令の所属と差が出る（future-dome.mjs の cropDepth）。',
        '']
    for key,title in POINTS.items():
        for name,page in pages.items():
            if key not in page or page[key].get('skip'): continue
            r=page[key];live=r['live'];raw=live['rows']
            if not SUFFIX:
                assert all(abs(x['errorDeg'])<.001 for x in [r['begin'],live['begin'],live['end']]),(name,key)
                assert all(x['gap']<250 and x['eyes']==2 for x in raw),(name,key)
                assert all(x['gl']==0 for x in [r['begin'],r['end'],live['begin'],live['end']]),(name,key)
            assert all(x['calls']==sum(b[1] for b in x['passes'].values()) and
                x['tris']==sum(b[2] for b in x['passes'].values()) for x in raw),(name,key)
            if 'far' not in r['profile']['projected']:
                # The original probe identified cameras by map width.
                # main51 uses 1024 and 2048, both initially counted as
                # near. Each full projection starts with its terrain.
                casts=[x for x in r['full'] if x['type']=='near']
                boundaries=[i for i,x in enumerate(casts) if x['label']=='terrain']
                assert boundaries[0]==0 and len(boundaries)==2
                assert [casts[i]['tri'] for i in boundaries]==[243096,467968]
                for d in casts[boundaries[1]:]:d['type']='far'
            tags=[title,PAGES[name]]
            ordered=sorted(raw,key=lambda x:x['page'])
            start=len(ordered)//10
            rows=ordered[start:-start]
            pc=live['pc'];gpu=live['gpu']
            flag='ほかの仕事あり' if max(pc,r['pc'])>40 or r['otherWork'] or r['gpuPre']>30 else ''
            def avg(fn):return mean(fn(x) for x in rows)
            def one(k,i=0):return avg(lambda x:x['passes'][k][i])
            def misc_time(k):return avg(lambda x:x['update'][k])
            def stat(k):
                return f"{one(k):.2f} / {one(k,1):.1f} / {one(k,2)/1000:,.1f} / {one(k,3):.1f}"
            def interval(*labels):
                calls=[sum(x['passes'][label][1] for label in labels) for x in raw]
                return f"{min(calls)} ～ {max(calls)}" if min(calls)!=max(calls) else min(calls)
            span.append(tags+[interval('left','right'),interval('sun'),interval('cab'),
                sum(x['passes']['sun'][1]==0 for x in raw),sum(x['passes']['cab'][1]==0 for x in raw),
                sum(x['gap']>1000/72 for x in raw),len(raw),max(x['gap'] for x in raw)])
            score.append(tags+[len(raw),r['gpuPre'],f"{pc}/{gpu}",f"{r['pc']}/{r['gpu']}",flag,
                live['summary']['gap'],live['summary']['ms'],compact(avg(lambda x:x['page'])),
                compact(one('left')+one('right')),compact(one('sun')),compact(one('cab')),
                compact(one('other')+one('hud')),compact(one('matrix')+one('list')+avg(lambda x:sum(x['update'].values())))])
            passes.append(tags+[stat(k) for k in ('left','right','sun','cab','hud','other')]+[
                f"{avg(lambda x:x['calls']):.1f} / {avg(lambda x:x['tris'])/1000:,.1f} / {sum(one(k,3) for k in rows[0]['passes']):.1f}"])
            misc.append(tags+[compact(misc_time(k)) for k in ('fit','tracks','traffic','ground','visor')]+
                [compact(one('matrix')),compact(one('list')),compact(misc_time('loop'))])
            q=match(r,None,True);s=match(r,None,False)
            unseen=[x for x in q if x.get('passed')==False]
            if 'invisible' in r['timed']:
                parts.extend([tags+item for item in components(r)])
                def drange(a):
                    q1,_,q3=quantiles(a,n=4,method='inclusive')
                    return f"{median(a):+.2f} ({q1:+.2f} ～ {q3:+.2f})"
                pairs=r['timed']['invisible']
                tests=r['profile']['matrix']
                graph=r['graph']
                hidden=sorted(graph.items(),key=lambda v:-v[1][3])
                ceilings.append(tags+[len(q),len(unseen),int(median(differences(pairs,[4]))),drange(differences(pairs,[1])),
                    tests['roots'],sum(g[3] for g in graph.values()),sum(g[2] for g in graph.values()),
                    drange([a-b for a,b in tests['rows']]),
                    '、'.join(f"{k} {v[3]}" for k,v in hidden[:3])])
                pose.append(tags+[r['begin']['errorDeg'],live['begin']['errorDeg'],live['end']['errorDeg'],
                    f"[左眼](route-pose/{name}-{key}{r.get('tag','')}.jpg)"])
                n0=sum(not x['passed'] for x in q)
                n1=sum(x['passed'] for x in q)
                candidates=[]
                for label in {d['label'] for d in q}:
                    draws=match(r,label,True)
                    if not any(d['passed'] for d in draws) and len(draws)>=2:
                        pairs=r['timed'].get(label)
                        candidates.append((len(draws),label,median(differences(pairs,[1])) if pairs else None))
                major.append(tags+[n0,n1,sum(a for a,_,_ in candidates),
                    '、'.join(f"{b} {a} ({v:+.2f})" if v is not None else f"{b} {a}" for a,b,v in sorted(candidates,reverse=True)[:7])])
            no_fragment=[x for x in unseen if x.get('empty')==False]
            hidden=[x for x in unseen if x.get('empty')]
            cover.append(tags+[len(q),len(unseen),sum(d['tri'] for d in unseen),len(no_fragment),
                sum(bool(d.get('box')) for d in no_fragment),sum(bool((d.get('box') or 0)&64) for d in no_fragment),len(hidden)]+
                [sum(bool(x.get(k)) for x in hidden) for k in ('minusBuildings','minusSoil','minusCar')])
            reject=lambda d: not d.get('passed',True) or d.get('noReceiver')
            casters.append(tags+[len(s),sum(not d['passed'] for d in s),
                sum(bool(d.get('noReceiver')) for d in s),sum(bool(reject(d)) for d in s)]+[
                str(sum(bool(reject(d)) and d['type']==kind for d in s))+'/'+str(sum(d['type']==kind for d in s))
                for kind in ('near','far','cab')])
            quality.append(tags+[f"{r['begin']['run']:.3f}",f"{live['end']['run']:.3f}",f"{round(math.degrees(r['begin']['az']),2)%360:.2f}",
                max(abs(x['calls']-sum(b[1] for b in x['passes'].values())) for x in raw),
                max(abs(x['tris']-sum(b[2] for b in x['passes'].values())) for x in raw),
                r['profile']['missed'],sum('passed' not in x for x in q),
                sum(d['passed'] and not d['empty'] for d in q),
                '/'.join(str(r['profile']['projected'].get(j,'−')) for j in ('near','far','cab'))])
            merge.append(tags+[len(q),len(batches(q,'exact')),len(batches(q,'family')),
                    len(s),len(batches(s,'exact')),len(batches(s,'family'))])
            for label in set(x['label'] for x in r['full']):
                a=match(r,label,True);b=match(r,label,False)
                if len(batches(a,'family'))<len(a) or len(batches(b,'family'))<len(b):
                    by_branch.append(tags+[label,len(a),len(batches(a,'exact')),len(batches(a,'family')),
                        len(b),len(batches(b,'exact')),len(batches(b,'family'))])
            ranks.append('## '+title+'　'+PAGES[name]+'\n')
            for mode,k in [(True,'main'),(False,'shadow')]:
                ranked=[group(r,label,mode) for label in r['counts'][k]]
                ranks.append(tab(['主描画' if mode else '影','命令','三角形','Δ ms','中央 50 %','正']+
                      (['左眼の命令','不可視'] if mode else ['近','遠','車','寄与なし候補']),ranked))
    head=['場所','頁']
    if ceilings:
        write('route-parts.md',['# E 補表　同じ形の繰り返し','',
          '「元」は実際の命令数。「同形」は同じ頂点・索引を繰り返す場合のみまとめた残数。ただし掘削機の遠景は future-traffic.mjs の distantDiggers がすでに共通部材として扱う 8 部品を、形の番号が異なっても同じ部品ごとに数えた。「同属性」は異なる形を同じ材質・頂点属性の組ごとに結合できると仮定した残数。個別の陰、汚れ、文字の UV と動く部品の位置を保てることが条件。眼では不可視、影では寄与なし候補の命令数も右端に記載した。','',
          '灯具・レンズは名前に light、lens、beacon、luminaire、projector、lamps を含む形と、誘導灯 taxi、信号 dispatchGo / dispatchHold、灯具の枠 flood-frames。太陽電池は panels と roof-panels。大きな形に含まれて別の命令を発行しない部品はここに現れない。該当する命令のない組合せは省略した。','',
          tab(head+['部品','主・元','同形','同属性','不可視','影・元','同形','同属性','寄与なし候補'],parts)])
        write('route-ceilings.md',['# E 補表　視野判定と行列更新の追加実験','',
            '## 省略できる時間の目安','',
            '候補を完全に知っていると仮定した診断。固定視点で 8 組、順を交互に反転し、通常から省略時を引いた時間の中央値（第 1 ～第 3 四分位点）を ms で示した。走行中に対象を選別する費用を含まない。','',
            '- 左右のどの命令でも深度試験を通らなかった物体だけを、両眼から一緒に外した。太陽影・車の影の描画は保持した。主は両眼の命令総数、不可視は命令ごと、物体単位は両眼をまとめた時に減った命令数。主の Δ には走査、視野判定、並べ替えも入る。','- 別の実験で、同じ姿勢で場面の updateMatrixWorld を 4 回ずつ繰り返し、visible が false の枝の子リストを一時的に空にした場合との差を 1 回分に換算した。枝数は子を持つ最上位の非表示の親。自動は形・グループ・骨で matrixAutoUpdate が真の数、非表示はそのうち見えないものの数。枝の親や葉だけの非表示メッシュは実験時も更新した。最後に親子関係を復元して全て再計算した。','',
            tab(head+['主','不可視','物体単位','主 Δ','枝数','非表示','自動','行列 Δ','非表示の上位 3 枝'],ceilings),
            '## 全命令が深度試験を通らなかった枝','',
            '2 命令以上の枝だけを各視点で数えた。右端はそのうち上位 7 枝の命令数。括弧内は [枝別](route-groups.md) で測った非表示差の中央値（ms）。時刻と視線が変われば別の物が写る。','',
            tab(head+['不可視','通過','枝全体で不可視','内訳'],major),
            '## 方位の検算','',
            '模擬ヘッドセットを傾ける前の方位と、車の正面の差（度）。展望台後の頭の回転はさらに 180°。縮小した左眼は固定測定直後のもの。','',
            tab(head+['固定','首振り開始','首振り終了','絵'],pose)])
    write('route-groups.md',ranks)
    write('route-live.md',['# E 補表　走行中と停車中の頁の内訳','',
        '## 1 コマの時間（ms）','',
        '模擬 Quest 3、片眼 1651 × 1766、rate 0。使用率は PC の全 CPU と GPU の順（%）。動作中は M1 と同じ首振りで 6 秒間、固定は枝別の交互測定。間隔と頁は全コマで求めた中央値。内訳は、頁の時間が短い方と長い方から各 10 % ずつ除いた同一のコマを平均し、合計も記した。CPU の時間は頁内で測った経過時間で、OS の割込み、GC や送信の詰まりも含む。GPU の実行時間とは異なる。','','',
        '各地点の計測開始前にも nvidia-smi で GPU の値を読んだ。試験の頁はこの時点で開いている。計測中の GPU は 200 ms 間隔の中央値、CPU は psutil による全コア平均。負荷欄は CPU が 40 % を超えた場合、または頁を開く前か地点の計測前の GPU が 30 % を超えた場合に記した。別の仕事の分だけを分離した値ではない。','',
        tab(head+['コマ','直前 GPU %','動作中 %','固定 %','負荷','間隔','頁','内訳計','左右','太陽影','車影','他描画','描画外'],score),
        '## 描画別の内訳','',
        '各列は ms / 命令 / 千三角形 / プログラム切替。右端は全描画の命令 / 千三角形 / 切替。Three.js の info.render の増分と WebGL の useProgram 呼出し。影を再利用したコマも分母に含めた。太陽は影を再利用するかの判断、車は 4096 × 3072 の車内影の代理形の更新・判定を含む。HDR の左右から入れ子の影・行列・描画リスト準備を除いた。HUD は両眼幅 3302 × 1766 に描く場面、他は現像、照り返し計算など。','',
        tab(head+['左眼','右眼','太陽影','車影','HUD','他','合計'],passes),
        '## 描画以外の内訳（ms）','',
        'QA の既存の tour tracks、tour terrain の区切りを利用。姿勢は view.draw 先頭から車と乗員の選択まで、轍は tour tracks。人・車・設備は轍の後から地形処理前までの車輪と乗員、他車、工場、係留地、家、作業員、鉄道、標識の更新など。地形は tour terrain（影の領域選択を含む）。計器等は地形後から車影前。行列は場面の updateMatrixWorld。視野等は場面の onBeforeRender 終了から影描画の呼出しまでの走査、視野判定、属性の用意と並べ替え。残りは試行・入力・音・露出などの更新と計時の誤差。','',
        tab(head+['姿勢','轍','人・車・設備','地形','計器等','行列','視野等','残り'],misc),
        '## 首を振った間の命令数の幅','',
        '各場所の全コマで調べた最小と最大。太陽 0 と車 0 はその影が 1 命令も出なかったコマ数。太陽には近だけの更新や遠だけの更新もある。「超過」は模擬 rate 0 の間隔が 1000/72 ms を上回ったコマ数で、実機の欠落コマ数は測っていない。','',
        tab(head+['主・左右','太陽影','車影','太陽 0','車 0','超過','コマ','最長間隔 ms'],span),
        '## 検算','',
        '各コマの合計から各パスを引いた絶対差の最大。開始は固定時の区間内時刻、終了は首振り後の区間内時刻。基準角は頭の回転を加える前の u.az（北から左へ正、展望台後はここに 180° 加算）。深度は近・遠・車の地図に両眼から逆投影できた格子数。未対応は照会先が不明な数、欠測は本来の主描画に照会の結果がない数、判定矛盾は深度を消すことで初めて不可視になった数。判定の範囲は [本文](route.md) を参照。','',
        tab(head+['開始','終了','基準角 °','命令差','三角差','未対応','欠測','判定矛盾','深度'],quality)])
    write('route-visibility.md',['# E 補表　固定した視点での遮蔽と一括描画の候補','',
        '## 左右の眼に写らない命令','',
        '「不可視」は完成深度に対する再描画で両眼を別々に数えた。内訳は「深度なしでも 0」と「遮蔽」。前者のうち箱全体が視野外と判断できる数、そのうち眼より後ろの数を示した。後者のうち、建物群・地形と石・乗車中の車と乗員を別々に深度から外すと見える数を右端に示す。複数の物体に隠れる場合や、同じ枝が自分を隠す場合があり、足し算はできない。','',
        tab(head+['命令','不可視','不可視の三角形','深度なしでも 0','視野外','眼の後ろ','遮蔽','建物','土・石','車'],cover),
        '## 影の寄与がない候補','',
        '「書込なし」は描画時に深度試験を通過した試料が 0 の命令。「受け手なし」は両眼の解決済み深度から推定。和集合が候補、右の 3 列は地図別の候補数 / 全命令数。間接光や別の頭の向きへの再利用までは判断できない。','',
        tab(head+['命令','書込なし','受け手なし','候補','近','遠','車'],casters),
        '## 同じ材質でまとめられる上限の試算','',
        '左右の眼、影の近・遠・車、枝、材質、面、描画順、影の有無、形の種類、変換の向きを区別。透明、骨付きは別々に保持。「同形」は形と索引範囲も一致。「同属性」は頂点属性の種類と並びが一致する異なる形の結合まで含む。表は残る命令数。描画順の制約、個別の処理、位置に応じた陰や質感、境界をまたいだ分の余計な描画は別途確認が必要。','',
        tab(head+['主','同形','同属性','影','同形','同属性'],merge),
        '### 減らせる候補のある枝のみ','',
        tab(head+['枝','主','同形','同属性','影','同形','同属性'],sorted(by_branch))])
if __name__=='__main__':
    SUFFIX='-m1' if '--m1' in sys.argv else ''
    label='' if SUFFIX else '-aligned'
    pages={key:load(HERE/f'route-{key}{label}.json') for key in [a for a in sys.argv[1:] if a in PAGES] or PAGES}
    if not SUFFIX and 'main51' in pages:
        original=pages['main51']['leg0-155']
        if abs(original['live']['end']['errorDeg'])>=.001:
            replacement=load(HERE/'route-main51-aligned-repeat.json')['leg0-155']
            pages['main51']['leg0-155']=dict(replacement,tag='-repeat')
    report(pages)
