"""Desktop and file: portions of the single browser run in debug66.py."""
import base64
import gzip
import json
import math
import os
from pathlib import Path
import subprocess


def desktop(page, folder):
    panel = page.locator('#debugPanel')
    text = panel.locator('textarea[name=text]')
    rows = panel.locator('article[data-id]')

    def button(key):
        return panel.locator(f'[data-debug="{key}"]')

    def show_list():
        if not button('all').is_visible():
            button('list').click()
        button('all').wait_for()

    def add():
        if button('all').is_visible():
            button('close').click()
        button('vr').wait_for()
        canvas = page.locator('#surface')
        rect = canvas.bounding_box()
        canvas.click(position=dict(x=.68 * rect['width'], y=.70 * rect['height']))
        text.wait_for()

    def commit(control, method):
        with page.expect_response(lambda r: r.request.method == method and '/debug/tags' in r.url) as pending:
            control.click()
        assert pending.value.ok, pending.value.status
        return pending.value.json()

    # A real v40 save small enough for an unpacked localStorage slot.
    key = 'lrfs40.world'
    ordinary = subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {init} from './src/sim.mjs';console.log(JSON.stringify(init({tier:'heavy',items:{}})))"
    ], encoding='utf-8').strip()
    page.evaluate('([k,s])=>localStorage.setItem(k,s)', [key, ordinary])
    add()
    message = '地面が光る\nWASD と日本語 <入力>'
    text.fill('地面が光る')
    text.press('Enter')
    text.press_sequentially('WASD ')
    page.keyboard.insert_text('と日本語 <入力>')
    assert text.input_value() == message
    panel.locator('select[name=category]').select_option('motion')
    panel.locator('select[name=priority]').select_option('urgent')
    tag = commit(button('save'), 'POST')
    panel.locator('output').filter(has_text='PC に保存しました').first.wait_for()
    assert tag['text'] == message and tag['category'] == 'motion' and tag['priority'] == 'urgent'
    assert tag['status'] == 'open' and tag['camera']['vr'] is False
    path = folder / f"{tag['id']:04d}"
    assert json.loads((path / 'tag.json').read_text(encoding='utf-8')) == tag
    world = gzip.decompress((path / 'world.json.gz').read_bytes())
    suit = json.loads(world)['crew']['eva']
    image = (path / 'view.jpg').read_bytes()
    assert image.startswith(b'\xff\xd8') and image.endswith(b'\xff\xd9')
    show_list()
    row = panel.locator(f'article[data-id="{tag["id"]}"]')
    row.wait_for()
    row.locator('img').evaluate('img=>img.decode()')
    for s in ['地面が光る', '<入力>', '動き', '急ぎ', '未対応', tag['target']['name']['ja']]:
        assert s in row.inner_text(), row.inner_text()
    row.locator('[data-debug=edit]').click()
    assert text.input_value() == message
    memo = '照明を調整した'
    text.fill('月面の反射が強い')
    panel.locator('[name=note]').fill(memo)
    edited = commit(button('save'), 'PUT')
    text.wait_for(state='hidden')
    assert edited['text'] == '月面の反射が強い' and edited['note'] == memo
    assert edited['created'] == tag['created'] and edited['updated'] > tag['updated']
    show_list()
    button('open').click()
    done = commit(row.locator('[data-debug=done]'), 'PUT')
    assert done['status'] == 'done'
    row.wait_for(state='hidden')
    button('all').click()
    row.wait_for()
    assert '対応済み' in row.inner_text() and memo in row.inner_text()
    assert (path / 'view.jpg').read_bytes() == image
    assert gzip.decompress((path / 'world.json.gz').read_bytes()) == world

    # Move away, then recover the original position and heading via the UI.
    button('close').click()
    page.keyboard.down('w')
    try:
        page.wait_for_function('([x,y])=>Math.hypot(lab.w.crew.eva.x-x,lab.w.crew.eva.y-y)>.15',
                               arg=[suit['x'], suit['y']])
    finally:
        page.keyboard.up('w')
    show_list()
    if not row.is_visible():
        button('all').click()
    # A warp approaches the placard in the running world. The adjacent
    # replay action below must still open the originally recorded copy.
    page.evaluate('()=>{window.liveDebugWorld=lab.w}')
    assert '記録時' in row.locator('[data-debug=go]').inner_text()
    assert '今の世界' in row.locator('[data-debug=warp]').inner_text()
    row.locator('[data-debug=warp]').click()
    page.wait_for_function('()=>!lab.u.helmet.debug.blocked')
    assert page.evaluate("""([x,y])=>{
      const e=lab.w.crew.eva
      return lab.w===liveDebugWorld&&Math.hypot(e.x-x,e.y-y)<=12.001&&
        Math.cos(lab.u.az-Math.atan2(e.x-x,y-e.y))>.99999
    }""", tag['position'])
    show_list()

    page.evaluate('()=>{window.previousDebugWorld=lab.w}')
    row.locator('[data-debug=go]').click()
    page.wait_for_function('()=>lab.w!==previousDebugWorld&&lab.w?.crew?.eva?.unlimited&&lab.u.helmet')
    actual = page.evaluate('()=>{const {x,y,z}=lab.w.crew.eva;return [x,y,z,lab.u.az,lab.u.alt]}')
    assert math.dist(actual[:3], [suit[k] for k in 'xyz']) < 1e-5
    a, b = actual[3:]
    facing = [-math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), -math.sin(b)]
    assert math.dist(facing, tag['camera']['direction']) < 1e-5
    show_list()
    if not row.is_visible():
        button('all').click()
    page.once('dialog', lambda dialog: dialog.dismiss())
    row.locator('[data-debug=remove]').click()
    assert row.is_visible() and path.is_dir()
    page.once('dialog', lambda dialog: dialog.accept())
    commit(row.locator('[data-debug=remove]'), 'DELETE')
    row.wait_for(state='hidden')
    assert not path.exists()
    button('close').click()
    # Simulate a stopped loopback server without sending the write. A real
    # online event must flush this browser's durable outbox exactly once.
    add()
    text.fill('接続が戻った時に再送')
    page.evaluate("""()=>{
      window.connectedFetch=window.fetch
      window.fetch=(url,opts)=>url==='/debug/tags'&&opts?.method==='POST'?
       Promise.reject(new TypeError('offline')):connectedFetch(url,opts)
    }""")
    button('save').click()
    text.wait_for(state='hidden')
    panel.locator('output').filter(has_text='ブラウザの中だけ').wait_for()
    with page.expect_response(lambda r: r.request.method=='POST' and '/debug/tags' in r.url) as response:
        page.evaluate("()=>{window.fetch=connectedFetch;window.dispatchEvent(new Event('online'))}")
    assert response.value.ok
    uploaded = response.value.json()
    assert uploaded['text'] == '接続が戻った時に再送'
    panel.locator('output').filter(has_text='PC に保存しました').wait_for()
    subprocess.run(['node', 'tools/debug-report.mjs', 'done', str(uploaded['id']), '応答を確認した'],
                   env=dict(os.environ, LUNAR_DEBUG_DIR=str(folder)), check=True)
    page.evaluate("()=>{lab.cmd('store');lab.cmd('save');window.dispatchEvent(new Event('blur'))}")
    page.reload()
    assert page.evaluate('k=>localStorage.getItem(k)', key) == ordinary
    show_list()
    button('all').click()
    panel.locator('article').filter(has_text='応答を確認した').wait_for()
    assert rows.count() == 1 and '対応済み' in rows.inner_text()
    button('close').click()
    panel.locator('select[name=start]').select_option('saved')
    button('start').click()
    button('vr').wait_for()
    assert page.evaluate('()=>!lab.w.crew.people.length&&!lab.w.rovers.length&&lab.w.crew.eva.unlimited')
    show_list()
    button('all').click()
    rows.wait_for()
    assert not rows.locator('[data-debug=warp]').count()
    button('close').click()
    button('speed').click()
    assert page.evaluate('()=>lab.w.crew.eva.speed') == 3
    button('exit').click()
    assert page.evaluate('k=>localStorage.getItem(k)', key) == ordinary

    # The directly opened release has no server. Reopen it before export
    # so the record has to survive in IndexedDB. Read the local blob URL
    # before the browser's default save action, without a download dialog.
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri() + '#debug')
    panel.locator('input[type=file]').set_input_files(dict(
        name='empty.json.gz', mimeType='application/gzip', buffer=gzip.compress(ordinary.encode())))
    button('start').click()
    add()
    panel.locator('select[name=category]').select_option('sound')
    button('save').click()
    text.wait_for(state='hidden')
    panel.locator('output').filter(has_text='ブラウザの中だけ').first.wait_for()
    page.reload()
    show_list()
    rows.wait_for()
    assert '音' in rows.inner_text()
    page.evaluate("""()=>{
      const click=HTMLAnchorElement.prototype.click
      HTMLAnchorElement.prototype.click=function(){
        if(!this.download||!this.href.startsWith('blob:'))return click.call(this)
        HTMLAnchorElement.prototype.click=click
        window.localExport=fetch(this.href).then(r=>r.json())
      }
    }""")
    button('export').click()
    page.wait_for_function('()=>!!window.localExport')
    archive = page.evaluate('()=>window.localExport')
    assert archive['version'] == 1
    [entry] = archive['reports']
    assert entry['tag']['start'] == 'empty.json.gz' and entry['tag']['category'] == 'sound' and not entry['tag']['text']
    assert base64.b64decode(entry['view']).startswith(b'\xff\xd8')
    assert json.loads(gzip.decompress(base64.b64decode(entry['world'])))['v'] == 40
    # Reusing a filename for a different save cannot make a stale sign
    # eligible for a live warp. An identical starting copy still matches.
    button('close').click()
    for offset in (0, 100):
        data = json.loads(ordinary)
        data['t'] += offset
        panel.locator('input[type=file]').set_input_files(dict(
            name='empty.json.gz', mimeType='application/gzip', buffer=gzip.compress(json.dumps(data).encode())))
        button('start').click()
        button('vr').wait_for()
        show_list()
        rows.wait_for()
        assert rows.locator('[data-debug=warp]').count() == int(offset == 0)
        button('close').click()
        button('choose').click()
    print('PASS 66 · desktop, same place, protected mission, IndexedDB and export', flush=True)
