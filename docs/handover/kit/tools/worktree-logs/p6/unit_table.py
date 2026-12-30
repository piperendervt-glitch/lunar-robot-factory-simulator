"""Create the complete material tables and check the HUD and unit limits.

python -B logs/p6/unit_table.py logs/p6/trace-tour.units.json logs/p6/trace-arrival.units.json
"""
from collections import Counter
from itertools import groupby
import json
from pathlib import Path
import sys


def ranges(values):
    result = []
    for _,items in groupby(enumerate(sorted(values)),lambda x:x[1]-x[0]):
        group = [n for i,n in items]
        result.append(str(group[0]) if len(group)==1 else f'{group[0]}–{group[-1]}')
    return ', '.join(result)


def units(p):
    return f"{p['vertex']} | {p['fragment']} | {p['total']}"


def maximum(programs):
    return units({k:max(p[k] for p in programs) for k in ('vertex','fragment','total')})


def names(p,key):
    return ' '.join(s['name'].replace('[0]','')+('×'+str(s['size']) if s['size']>1 else '')
                    for s in p['samplers'] if key in s['stages']) or '—'


def table(path,landing):
    route = 'arrival' if landing else 'tour'
    data = json.loads(path.read_text(encoding='utf8'))
    programs = {p['id']:p for p in data['programs']}
    materials = sorted(data['materials'],key=lambda m:(m['id'],m['program']))
    phases = list(dict.fromkeys(k for m in data['materials'] for k in m['phases']))
    # Location order in the trace, including transitions and repeated stops.
    trace_file = path.with_name(path.name.replace('.units.json','.json'))
    if trace_file.exists():
        trace = json.loads(trace_file.read_text(encoding='utf8'))
        phases = list(dict.fromkeys(['entry']+[k for k in trace if k in phases]+phases))
    links = Counter(m['program'] for m in materials)
    title = '連絡艇' if landing else '案内'
    materials_count = len({m['id'] for m in materials})
    print(title, len(programs), 'programs,', materials_count, 'materials,',len(materials),
          'combinations,',len(phases),'phases, max',maximum(programs.values()),'warnings',data['warnings'])
    lines = [f'# {title}のテクスチャ割当', '',
             f"[測定値]({path.name})。材質 {materials_count} 個、材質とプログラムの組み合わせ {len(materials)} 組、"
             f"待機中を含め観測したプログラム {len(programs)} 本。警告 {data['warnings']} 件。", '',
             '「通算」は頂点と断片で共有する同名の一様変数を 1 個として数える。'
             '配列は長さの分だけ使う。最大値は列ごとに別々に求めた。'
             '描画要求に色、影、映り込み、待機中の試し描きと 0 要素での準備を含めた。'
             '地点番号はこの表の参照用で、移動・扉の切替の途中も別に集計した。', '',
             '## 場所ごとの最大', '',
             '| 番号 | 計測地点・操作 | 材質数 | プログラム数 | 頂点 | 断片 | 通算 |',
             '|---:|---|---:|---:|---:|---:|---:|']
    numbers = {name:i for i,name in enumerate(phases,1)}
    for name,i in numbers.items():
        rows = [m for m in materials if name in m['phases']]
        used = {m['program'] for m in rows}
        if not used:
            continue
        peak = maximum([programs[q] for q in used])
        lines.append(f"| {i} | {name} | {len({m['id'] for m in rows})} | {len(used)} | {peak} |")
    lines += ['', '## 各材質で使った数', '',
              '材質とプログラムの番号はこの実行中だけの Three.js の ID。'
              '同じ材質が光源構成の異なる部屋で別プログラムを使う場合には行を分けた。'
              '例は最初にこの組み合わせを使った枝。', '',
              '| 材質 | プログラム | 頂点 | 断片 | 通算 | 種類と名称 | 枝の例 | 地点番号 |',
              '|---:|---:|---:|---:|---:|---|---|---|']
    for m in materials:
        p = programs[m['program']]
        where = ranges(numbers[name] for name in m['phases'])
        name = m['name'] or m.get('cache') or ''
        if '(' in name or '{' in name:
            name = ''
        desc = (m['type']+' '+name).strip().replace('|','/')
        path_name = m['example'].replace('|','/')
        lines.append(f"| {m['id']} | {p['id']} | {units(p)} | {desc} | {path_name} | {where} |")
    lines += ['', '## プログラム別の内訳', '',
              '待機時にリンクだけ行い、実際には呼ばなかったプログラムは材質数 0。', '',
              '| プログラム | 材質数 | 頂点 | 断片 | 通算 | 頂点で使う絵 | 断片で使う絵 |',
              '|---:|---:|---:|---:|---:|---|---|']
    for i,p in sorted(programs.items()):
        lines.append(f"| {i} | {links[i]} | {units(p)} | {names(p,'vertex')} | {names(p,'fragment')} |")
    path.with_name(f'units-{route}.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
    assert not data['warnings'],data['offenders']
    for p in programs.values():
        assert not p['unknown'] and set(p['shared'])<={'earlyBed'}, p
        assert all(p[k]<=data['limits'][k] for k in ('vertex','fragment')),p
        assert p['total']<=16, p
    def hud(phase,where,hint):
        page = data['hud'][phase]
        assert where in page['1700'],(phase,page)
        assert ('R STICK PUSH' in page['1320'])==hint,(phase,page)
        assert bool(set(page['1320']) & {'操作の一覧','CONTROLS'})==hint,(phase,page)
        print('HUD',phase,where,'stick',hint)
    if landing:
        for k in ('cabin-high','cabin-lap','cabin-low','cabin-down'):
            hud(k,'S04',False)
        for k in ('bridge-list','bridge','hall','cabin-return'):
            hud(k,'CABIN',True)
    else:
        for k in ('lock','foot'):
            hud(k,'EVA',True)
        for k in ('leg0-50','leg1-124','leg2-172','leg3-92'):
            hud(k,'LTV',True)


if __name__=='__main__':
    for i,name in enumerate(sys.argv[1:]):
        table(Path(name),bool(i))
