"""Within-page cost of the geometry alone, using trial.py and the original positions."""
import trial,sys
trial.TIMING=trial.TIMING.replace('const rows=[];',"""
 const mixed=[],schedule=[0,1,2,2,1,0,1,2,0,0,2,1,2,0,1,1,0,2],chunk=11
 const next=i=>schedule[Math.floor(i/chunk)%schedule.length]
 globalThis.detailCut=next(0)
 const rows=[];
""").replace('rows.push(a);',"""
 mixed.push([detailCut,a[0],a[2],info.render.triangles,globalThis.activeIndex])
 globalThis.detailCut=next(mixed.length)
 rows.push(a);
""").replace('return {...best,all:', 'globalThis.detailCut=2; return {mixed,chunk,...best,all:')
sys.argv=[sys.argv[0],'logs/p6/pair-'+sys.argv[1]+'.json','--page','qa-p6pair.html','--secs','8',
          *(['--arrival','--only','bridge','hall','outside','home10'] if 'arrival' in sys.argv[1] else ['--only','lock','exit','foot','alight'])]
trial.main()
