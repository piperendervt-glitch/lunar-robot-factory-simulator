"""Emit per-draw tables from the XR depth and colour timers."""
from pathlib import Path
import statistics,json,sys
here=Path(__file__).parent
parts=['hull','left','right','deck','hull-depth']
tests=dict(base='通常',finish='塗装・傷・汚れの重ね合わせ',fixed='固定物の遮蔽',motion='動く物の遮蔽',shade='両方の遮蔽',amber='床の琥珀色の反射',solar='太陽の影',outside='屋外の照り返し',direct='白色灯の直接光と映り込み',floor='床の摩耗・足跡')
tests['scans']='写真・仕上げ全体'
tests['visitor']='本人の遮蔽だけ'
def summary(file):
    data=json.loads((here/(file+'.json')).read_text(encoding='utf8'))
    assert not data['errors']
    print('##',data['page'])
    for stage in ('lock','exit'):
        rows=data[stage]
        ref=rows[0]['rows']
        print('\n###',dict(lock='閉扉',exit='出口')[stage],'　PC',data[stage+'PC'],'%、GPU',data[stage+'GPU'],'%、起動前 GPU',data['idle'],'%','（ほかの仕事あり）' if data[stage+'PC']>40 or data['idle']>30 else '')
        print('\n主描画の全命令を囲った回での合計 %.3f ms。' % sum(v['ms'] for v in ref.values()))
        print('\n| 外した計算 | 外殻・設備 | 左扉 | 右扉 | 床 | 外殻の深度 | 合計 | 短縮 |')
        print('|---|---:|---:|---:|---:|---:|---:|---:|')
        for k,name in tests.items():
            groups=[p['rows'] for p in rows if p['key']==k]
            if not groups:continue
            ms=[statistics.median(g.get(c,{}).get('ms',0) for g in groups) for c in parts]
            if k=='base':base=sum(ms)
            print('|',name,'|',' | '.join(f'{v:.3f}' for v in ms+[sum(ms)]),'|',f'{base-sum(ms):+.3f}','|')
        print('\n<details><summary>描画ごとの GPU 時間（全 %d 項目）</summary>\n'%len(ref))
        print('| 形 | 材質 ID | 断片の文字数 | 命令/コマ | 三角形/命令 | ms/コマ |')
        print('|---|---:|---:|---:|---:|---:|')
        for k,v in sorted(ref.items(),key=lambda p:-p[1]['ms']):
            print('|',k,'|',v['m'],'|',v['len'],'|',round(v['n']/ref['hull']['n']*2,2),'|',v['tri'],'|',f"{v['ms']:.4f}",'|')
        print('\n</details>\n')
with (here/'draws.md').open('w',encoding='utf8') as f:
    sys.stdout=f
    print('# A　主描画の分解\n')
    print('lock.py の profile。位置は中心から X −5、Y +1.65 m、角度は正面から下へ 0.03 rad。両眼の 1189 × 1272 の描画先だけを EXT_disjoint_timer_query_webgl2 で囲み、同一条件を正逆で計測。各条件は 5 コマ慣らして 20 コマの平均を採り、同じ条件の中央値。間隔の判定用とは別。各行はその機能だけを抜いた残り時間、右端が短縮分。負値には GPU クロックの変化や最適化の違いも含む。白色灯を外すと未使用の遮蔽もなくなるなど、各行には重複がある。固定物の遮蔽を外す実験でも、もとの直接光の地図に含まれる影は残る。下の詳細は通常の最初の回を表示する。')
    for arg in sys.argv[1:]:
        summary(arg)

