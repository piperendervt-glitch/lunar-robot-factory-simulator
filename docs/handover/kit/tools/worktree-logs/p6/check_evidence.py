"""Verify local evidence. No browser or external commands are used."""
import re,json
from pathlib import Path
here=Path(__file__).resolve().parent
def read(file):
    return (here/file).read_text(encoding='utf8')
def data(file):return json.loads(read(file))
def links():
    pages=[here/'report.md']
    seen=set()
    anchors=0
    broken=set()
    while pages:
        page=pages.pop()
        if page in seen:continue
        seen.add(page)
        s=page.read_text(encoding='utf8')
        assert not s.startswith('\ufeff'),page.name
        assert not re.search(r'%[a-zA-Z]+%',s),page.name
        for q in re.findall(r'\]\(([^)]+)\)',s):
            if q.startswith(('http://','https://','#')):continue
            anchors+=1
            p=(page.parent/q.split('#')[0]).resolve()
            if not p.exists():broken.add((page.name,q))
            elif p.suffix=='.md' and p.is_relative_to(here):pages.append(p)
    print('Reports',len(seen),'links',anchors,'missing',sorted(broken)[:10])
    assert not broken
def views():
    for name in ['lock','exit','moon','outside','cabin','hall','bridge','home10']:
        path=here/'body'/f'hands-{name}.jpg'
        assert path.exists() and path.stat().st_size>0
    for src in ('lock-hard','lock6-card'):
        pts=data('compare-'+src+'/stats.json')
        assert len(pts)==len({(d['place'],d['opened'],d['eye'],d['matte']) for d in pts})==48
        for matte in (True,False):
            stats=[p for p in pts if p['matte']==matte]
            print(src,'diffuse' if matte else 'normal',max(p['mean'] for p in stats),max(p['max'] for p in stats),sum(p['count'] for p in stats))
    for name in ['tour','arrival']:
        d=data('trace-'+name+'.checks.json')
        assert not d['faults'] and not d['errors']
        assert all(d['counts'][k]==0 for k in ['links','registered','disposed','indices','images','gl'])
        print(name,d['frames'],len(d['doors']),d['counts'])
    for name in ('entry-tour.json','entry-landing.json',*here.glob('*/entry-*.json')):
        pairs=data(name)
        assert len(pairs)==2 and all(len(p['pages'])==2 for p in pairs)
        assert [v['page'] for v in pairs[0]['pages']]==[v['page'] for v in reversed(pairs[1]['pages'])]
        assert all(not x.get('errors') for p in pairs for x in p['pages'])
    for k in ['qa-m51','qa-main51','qa','LunarRobotFactorySimulator']:
        print(k,(here.parents[1]/'play'/(k+'.html')).stat().st_size)
if __name__=='__main__':
    links()
    views()

