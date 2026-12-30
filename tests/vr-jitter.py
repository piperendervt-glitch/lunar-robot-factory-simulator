"""Run after node build.mjs --qa. Compare the printed rows between builds.
python -B tests/vr-jitter.py [--page play/qa.html] [--exterior 72|85|100]
    --saved <directory> instead reads matching lossless stereo frame sequences.
The three windows use matching world regions, accounting for the asymmetric
eye frusta. This is a motion proxy, not a headset or a perceived quality score.
"""
import argparse
import base64
import json
import os
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# Horizontal shift is the difference between the two off-centre projections.
SHOTS = {
    'far':  (0, -.39, (.25, .365, .477, .474)),
    'west': (1.02, -.04, (.253, .322, .50, .441)),
    'ride': (.75, -.07, (.26, .345, .533, .45)),
}


def region(source, rect, eye):
    x1, y1, x2, y2 = rect
    with Image.open(source) as image:
        w, h = image.size
        assert (w, h) == (1651, 1766)
        box = (int(w*(x1-.243*eye)), int(h*y1), int(w*(x2-.243*eye)), int(h*y2))
        return np.asarray(image.crop(box).convert('L'), dtype=np.float32)


def metrics(samples):
    d = np.stack(samples)
    assert len(d) == 14 and d.std() > 1
    steps = np.diff(d, axis=0)
    rev = np.abs(np.diff(steps, axis=0))
    peaks = (steps[:-1] >= 12) & (steps[1:] <= -12)
    dips = (steps[:-1] <= -12) & (steps[1:] >= 12)
    gradient = (np.abs(np.diff(d, axis=1)).mean() + np.abs(np.diff(d, axis=2)).mean())*.5
    return dict(extreme=int((rev >= 60).sum()), above24=int((rev >= 24).sum()),
                reversals=int((peaks | dips).sum()),
                gradient=round(float(gradient), 5), mean=round(float(d.mean()), 5))


def report(name, frames):
    for eye, samples in zip('LR', frames):
        print(name, eye, json.dumps(metrics(samples)), flush=True)


def capture(page, name, exterior):
    yaw, pitch, rect = SHOTS[name]
    state = page.evaluate('a=>{J.pose(a);return J.status()}', [yaw, pitch])
    scale = 1 if name == 'far' or exterior is None else exterior / 100
    expected = [round(1651 * scale), round(1766 * scale), 4]
    assert state['target'] == expected and state['gl'] == 0, state
    frames = [[], []]
    for k in range(14):
        page.evaluate('a=>{J.head(...a);J.step(0)}', [yaw+.00021*k, pitch])
        for i in range(2):
            raw = page.evaluate('i=>S.picture(i)', i).split(',')[1]
            frames[i].append(region(BytesIO(base64.b64decode(raw)), rect, i))
    assert page.evaluate('()=>J.status().gl') == 0
    report(name, frames)


def run(browser, file, route, exterior):
    errors = []
    page = browser.new_page(viewport={'width': 1240, 'height': 920}, locale='ja-JP')
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:600]) if m.type == 'error' else None)
    page.set_default_timeout(180000)
    fake = (ROOT/'tests/fake-headset.js').read_text('utf8')
    page.add_init_script('window.fakeLayers=true;\n'+fake+
                         '\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0});')
    page.goto(file.resolve().as_uri()+'#'+route, wait_until='commit')
    button = page.locator('[data-key="trial:vr"]')
    button.wait_for()
    if exterior is not None:
        more = page.locator('[data-key="trial:more"]')
        more.click()
        page.locator(f'[data-key="vrWalk:exterior:{exterior}"]').click()
        more.click()
    page.evaluate('()=>lab.trial.follow({dt:0,due:()=>true})')
    button.click()
    page.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
    journey = (ROOT/'docs/handover/kit/tools/worktree-logs/p6/journey.js').read_text('utf8')
    page.evaluate(journey.replace('window.J={', 'window.J={step,head,'), True)
    if route == 'arrival':
        page.evaluate('async()=>{await J.flight(68)}')
        capture(page, 'far', exterior)
        page.evaluate("""async()=>{
            await J.dock(); await J.local(0,76.6); await J.pass(J.exit("tube"),"home")
            await J.pass(T.inside.door,null); await J.run(.45)
            J.pose([0,-.67]); J.head(0,-.67); J.step(0)
        }""")
        capture(page, 'west', exterior)
    else:
        page.evaluate("""async()=>{
            T.u.helmet.guide=null; await J.run(.7); await J.open(); await J.board(0)
            T.quiet(50-J.F.run); await J.neutral()
            J.pose([1.4,-.29]); J.head(1.4,-.29); J.step(0)
            T.quiet(155-J.F.run); await J.neutral()
        }""")
        capture(page, 'ride', exterior)
    assert not errors, errors[:2]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--page', type=Path, default=ROOT/'play/qa.html')
    inputs.add_argument('--saved', type=Path)
    parser.add_argument('--exterior', type=int, choices=(72, 85, 100),
                        help='Select a saved outdoor resolution. Otherwise verify the fresh 100%% default.')
    args = parser.parse_args()
    if args.saved:
        for name, (_, _, rect) in SHOTS.items():
            report(name, [[region(args.saved/f'{name}-{k:02}-{eye}.png', rect, i)
                           for k in range(14)] for i, eye in enumerate('LR')])
    else:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            for route in ('arrival', 'visit'):
                b = pw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
                                       args=['--enable-webgl', '--ignore-gpu-blocklist',
                                             '--enable-gpu', '--mute-audio'], headless=True)
                try:
                    run(b, args.page, route, args.exterior)
                finally:
                    b.close()
