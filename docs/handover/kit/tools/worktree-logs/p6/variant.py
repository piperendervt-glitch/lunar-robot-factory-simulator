"""Build instrument-free cuts by feeding esbuild the corresponding files
saved before implementation, without touching the current source tree."""
from pathlib import Path
import sys, tempfile, zipfile, subprocess, json
base=Path(tempfile.gettempdir())/'lrfs-p6-reference.zip'
variant=sys.argv[1]
assert variant in ['a','b','soft','a-soft','full','nofoot','a4','a6','a4-soft','pair','baseline']
code=Path('build.mjs').read_text(encoding='utf8')
A={'future-lock-light','future-lock-finish','future-room-light','future-bounce','future-airlock','scan-finish','scan-assets','future-lock-blockers'}
if variant in ('b','baseline'):
    code='\n'.join(s for s in code.splitlines() if '__LOCK_PATHS__' not in s)
with zipfile.ZipFile(base) as z:
    before={}
    for name in z.namelist():
        file=Path(name)
        if not file.is_file() or file.read_bytes()==z.read(name):continue
        if variant=='baseline' or variant=='b' and file.stem in A or variant.startswith('a') and file.stem not in A:
            before[file.name]=z.read(name).decode('utf8')
if variant.startswith('a'):
    # Only the grip offset is part of A. Keep the original pose and
    # geometry selection when measuring the chamber in isolation.
    rig=before['suit-rig.mjs']
    rig=rig.replace('const offset=mesh.material.userData.liningOffset={value:vector()}','const offset=mesh.material.userData.liningOffset={value:vector()}\n const palmShift=mesh.userData.palmShift=vector()')
    rig=rig.replace('return offset.value.clone().multiplyScalar(sleeveShift)','return palmShift.copy(offset.value).multiplyScalar(sleeveShift)')
    assert rig.count('palmShift')==3
    before['suit-rig.mjs']=rig
if variant=='nofoot':
    before['trial-suit.mjs']=Path('src/trial-suit.mjs').read_text(encoding='utf8').replace('farBoots:false','farBoots:true')
if variant=='pair':
    # Only this temporary build prepares all three choices simultaneously.
    s=Path('src/trial-suit.mjs').read_text(encoding='utf8')
    s=s.replace('farBoots:false','farBoots:options.farBoots??false').replace('let close,lit','let close,lit,choices')
    s=s.replace('stock.set(person,closeSkin(options,coarse))','stock.set(person,[closeSkin({...options,farBoots:true},coarse),closeSkin({...options,farBoots:false},coarse)])')
    s=s.replace('close=stock.get(person)','choices=[coarse,...stock.get(person)]; close=choices[2]')
    s=s.replace('return [close]','return choices').replace('mesh.geometry=body.headset&&close||coarse','mesh.geometry=body.headset&&choices?.[globalThis.detailCut??2]||coarse')
    s=s.replace('body.caster=mesh','body.caster=mesh;globalThis.activeIndex=mesh.geometry.index.count')
    assert 'detailCut' in s and 'return choices' in s
    before['trial-suit.mjs']=s
if 'soft' in variant:
    before['visit-picture.mjs']=Path('src/visit-picture.mjs').read_text(encoding='utf8').replace('const lightLock=true','const lightLock=false').replace('return seated||','return !lightLock||seated||')
patch="""plugins:[{name:'p6',setup(bundle){
 const map=CHANGES
 bundle.onLoad({filter:/\\.mjs$/},({path})=>{
  const item=map[path.split(/[\\\\/]/).at(-1)]
  if(item)return {contents:item,loader:'js'}
 })
}}],""".replace('CHANGES',json.dumps(before))
code=code.replace("entryPoints:['src/game.mjs'],define,", "entryPoints:['src/game.mjs'],define,"+patch)
code=code.replace("(qa?'qa':'LunarRobotFactorySimulator')",json.dumps('qa-p6'+variant))
print(variant,sorted(before),flush=True)
if variant=='baseline':
    code=code.replace("write('play/'+\"qa-p6baseline\"+'.html',page)","console.log('Original normal page',Buffer.byteLength(page))")
    assert 'Original normal page' in code
subprocess.run(['node','--input-type=module','-']+([] if variant=='baseline' else ['--qa']),input=code.encode('utf8'),check=True)

