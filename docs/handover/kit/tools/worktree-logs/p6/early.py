"""Trial build. Keep the compiler batch limit and all rendering unchanged."""
from pathlib import Path
import subprocess
snippet="""  const weight=o=>o.material?.userData?.head?5:
   o.geometry?.attributes.lockChart&&o.material?.isMeshStandardMaterial?6:
   o.isInstancedMesh"""
js=Path('build.mjs').read_text(encoding='utf8').replace("(qa?'qa':'LunarRobotFactorySimulator')",'"qa-p6early"')
import json
source=Path('src/prepare-view.mjs').read_text(encoding='utf8')
if 'const xr=renderer.xr?.isPresenting' in source:
    source=source[:source.index('  // Submit the long pressure-shell')]+ '  const weight=o=>o.isInstancedMesh'+source.split('   o.isInstancedMesh',1)[1]
patched=source.replace("  const weight=o=>o.isInstancedMesh",snippet)
assert snippet in patched
js=js.replace("entryPoints:['src/game.mjs'],define,", """entryPoints:['src/game.mjs'],define,plugins:[{name:'order',setup(b){
 b.onLoad({filter:/[\\\\/]prepare-view\\.mjs$/},()=>({loader:'js',contents:"""+json.dumps(patched)+"""}))
}}],""")
subprocess.run(['node','--input-type=module','-','--qa'],input=js.encode('utf8'),check=True)

