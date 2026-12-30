"""Smoke test of the real game page through the real start path (no QA hooks).
Starts serve-vr.mjs of the work tree on a spare port without opening Chrome, loads #visit and #arrival in
headless Chrome with the pretend headset, presses the entry button, waits, and reports page errors, console
errors and how many headset frames were drawn. GPU work: never while a timing runs.
python smoke.py [seconds to wait after the press, default 50]"""
import subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, 'C:/dev/lunar-robot-factory-simulator/logs/photoperf')
import pp
W = Path('C:/dev/lunar-robot-factory-simulator/logs/photoperf/work')
OUT = Path('C:/dev/lunar-robot-factory-simulator/logs/photoperf/out/c4c/look')
PORT = 8187
wait = float(sys.argv[1]) if len(sys.argv) > 1 else 50
result = {}
for flag, tag in (('--visit', '#visit'), ('--arrival', '#arrival')):
    srv = subprocess.Popen(['node', 'serve-vr.mjs', str(PORT), flag, '--no-open'], cwd=W, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, text=True, encoding='utf8')
    try:
        first = srv.stdout.readline().strip()
        errors = []
        with sync_playwright() as pw:
            b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
            p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); p.set_default_timeout(180000)
            p.on('console', lambda m: errors.append('console: ' + m.text[:240]) if m.type == 'error' else None)
            p.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)[:300]))
            p.add_init_script('window.fakeLayers=true'); p.add_init_script(path=str(W / 'tests/fake-headset.js'))
            p.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
            p.goto(f'http://127.0.0.1:{PORT}/{tag}', wait_until='commit')
            button = p.locator('[data-key="trial:vr"]')
            button.wait_for(); p.wait_for_timeout(1500)
            label = button.inner_text()
            qa = p.evaluate('()=>typeof lab')
            if tag == '#visit':
                # The settings dialog on a second page, so that the entry path below stays untouched.
                q = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); q.set_default_timeout(60000)
                q.add_init_script('window.fakeLayers=true'); q.add_init_script(path=str(W / 'tests/fake-headset.js'))
                q.goto(f'http://127.0.0.1:{PORT}/{tag}', wait_until='commit')
                q.locator('[data-key="trial:vr"]').wait_for(); q.wait_for_timeout(1000)
                try:
                    q.get_by_text('VR の詳細設定').first.click(); q.wait_for_timeout(800)
                    q.screenshot(path=str(OUT / 'smoke-settings.jpg'), type='jpeg', quality=85)
                    result['settings'] = [t for t in ('ヘッドセットの砂ぼこり', '映画の色調', '室内でヘルメットを外す') if q.get_by_text(t).count()]
                except Exception as e:
                    result['settings'] = 'failed: ' + str(e)[:200]
                q.close()
            button.click()
            p.wait_for_timeout(wait * 1000)
            a = p.evaluate('()=>fakeHeadset.frames')
            p.wait_for_timeout(5000)
            c = p.evaluate('()=>fakeHeadset.frames')
            shot = OUT / f'smoke{tag.replace("#", "-")}.jpg'
            p.screenshot(path=str(shot), type='jpeg', quality=80)
            result[tag] = dict(server=first, button=label, lab=qa, framesAtWait=a, framesIn5s=c - a, errors=errors[:12], shot=str(shot))
            b.close()
    finally:
        srv.terminate()
        try: srv.wait(10)
        except Exception: srv.kill()
print(json.dumps(result, ensure_ascii=False, indent=1))
