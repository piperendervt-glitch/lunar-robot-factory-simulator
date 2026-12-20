"""File-only WebGL and gallery checks. Run after hardware-worlds and the two shoots."""
import json, os, runpy
from pathlib import Path
from playwright.sync_api import sync_playwright

fixture=runpy.run_path(str(Path(__file__).with_name('hardware-shots.py')))
root, scenes, setup=(fixture[k] for k in ['root','scenes','setup'])

with sync_playwright() as sw:
    b=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=b.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.wait_for_function("()=>performance.getEntriesByName('surface images ready').length>0")
    for name in ['base','rover','reactor','builder','supply','stone']:
        state=json.loads((root/(scenes[name][0]+'.json')).read_bytes())
        page.evaluate("""w=>{
           lab.cmd('close')
           for(const k of Object.keys(lab.w))delete lab.w[k]
           Object.assign(lab.w,w);lab.cmd('m:base');lab.render(9)
        }""",state)
        page.evaluate(setup(name))
        data=page.evaluate("""()=>{
          const gl=document.querySelector('#surface').getContext('webgl2')
          const before=JSON.stringify(lab.w)
          const counts=[]
          for(const q of ['ultra','low','medium','vr','high','low','ultra']){
            lab.cmd('gPreset:'+q);lab.adapt(40)
            lab.u.graphics.cap=0
            // Flush the one-triangle, asynchronous exposure sample. At
            // zero dt the following frame never incurs another meter pass.
            lab.benchmark(0)
            const sample=lab.benchmark(0)
            if(gl.getError()||sample.skip||lab.u.graphics.level!==q) throw Error('quality '+q)
            if(before!==JSON.stringify(lab.w))throw Error('world changed '+q)
            counts.push(sample.triangles)
          }
          return counts
        }""")
        assert data[0]>data[1] and data[1]==data[5] and data[0]==data[6], (name,data)
        assert not errors, errors[:2]
        print('PASS',name,data,flush=True)

    page.goto((root/'compare.html').resolve().as_uri()+'?view=mesh')
    page.wait_for_function("()=>document.getElementById('status').hidden")
    assert page.locator('#new').get_attribute('src')=='after-mesh.png'
    assert page.locator('#index option').count()==len(scenes)
    page.locator('#next').click()
    assert page.locator('#old').get_attribute('src')=='before-lens.png'
    page.locator('[data-cut="100"]').click()
    assert page.locator('#drag').input_value()=='100'
    page.locator('[data-cut="50"]').click()
    for width in [1280,390,320]:
        page.set_viewport_size(dict(width=width,height=800))
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'), width
    page.set_viewport_size(dict(width=1280,height=890))
    page.screenshot(path=str(root/'gallery.png'))
    for name in scenes:
        for prefix in ['before','after']:
            path=root/(prefix+'-'+name+'.png')
            with path.open('rb') as image:
                assert image.read(24)[16:24]==b'\x00\x00\x05\x00\x00\x00\x02\xd0',path
    assert not errors,errors[:3]
    print('PASS local gallery and',len(scenes)*2,'captures')
    b.close()
