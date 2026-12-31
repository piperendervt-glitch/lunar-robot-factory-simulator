"""Production guided visit, motion only. Close the tab directly, without either B press."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from vlog_recovery import recover, QUIET
from vlog_story import scan


def pictures(p):
    with p.open('rb') as f:
        return sum(line.startswith(b'["f",') and line.endswith(b'\n') for line in f)


launcher = (root/'start-vr-trial.cmd').read_text('utf8')
assert [s for s in launcher.splitlines() if s.startswith('node ')] == [
    'node serve-vr.mjs 8087 --visit --vlog']
(root/'logs').mkdir(exist_ok=True)
with TemporaryDirectory(dir=root/'logs', prefix='vlog-interrupt-') as tmp:
    temp = Path(tmp)
    recordings = temp/'recordings'
    proc = subprocess.Popen(['node','serve-vr.mjs','0','--visit','--vlog','--no-open'],
                            cwd=root, env={**os.environ, 'LUNAR_RECORD_DIR':str(recordings)},
                            stdout=subprocess.PIPE)
    try:
        url = ''
        for row in proc.stdout:
            if b'http://127.0.0.1:' in row:
                url = row.split()[-1].decode()
                break
        assert url.endswith('/#visit'), url
        with sync_playwright() as engine:
            browser = engine.chromium.launch(channel='chrome', headless=True,
                args=['--mute-audio','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
            page = browser.new_page(locale='ja-JP')
            page.set_default_timeout(180000)
            page.add_init_script((root/'tests/fake-headset.js').read_text('utf8')+
                """
                Object.assign(fakeHeadset,{width:360,height:360,rate:24})
                window.openedMic=false
                Object.defineProperty(navigator,'mediaDevices',{get(){
                  window.openedMic=true
                  throw Error('The Vlog accessed the microphone')
                }})
                """)
            resp = page.goto(url)
            assert resp.headers['permissions-policy']=='microphone=()'
            page.locator('.playRecord[data-vlog]').wait_for()
            assert '入' in page.locator('[data-key="trial:record"]').inner_text()
            page.locator('[data-key="trial:vr"]').click()
            deadline = time.monotonic()+180
            saved = None
            while time.monotonic()<deadline:
                saved = next(recordings.glob('*/moves.jsonl'),None)
                if saved and pictures(saved)>=30:
                    break
                page.wait_for_timeout(250)
            assert saved and pictures(saved)>=30, 'No tracked pictures on disk'
            initial = pictures(saved)
            page.wait_for_timeout(1200)
            assert pictures(saved)>initial
            assert not page.evaluate('()=>window.openedMic')
            # Do not call the game's shutdown handler.
            page.close(run_before_unload=False)
            browser.close()
            print('Interrupted a live recording after',initial,'confirmed pictures',flush=True)
    finally:
        proc.terminate()
        proc.wait(timeout=15)
    raw = saved.read_bytes()
    assert json.loads(raw.splitlines()[0])['vlog']
    assert not (saved.parent/'voice.wav').exists()
    assert b'"end",' not in raw
    time.sleep(max(0, QUIET+.1-(time.time()-saved.stat().st_mtime)))
    restored = recover(saved.parent,temp/'recovered')
    result = scan(restored/'moves.jsonl')
    assert result['frames']==pictures(saved)>=initial
    assert saved.read_bytes()==raw
    print('PASS tab closed mid-visit, no microphone, preserved all',result['frames'],'written poses')
