"""Offline Chrome measurements from the project root, one mode per run.

timing    Compare qa53.html, dust alone (QA 10), then dust and wear (QA 5).
probe     Measure the first Ultra -> Photoreal switch and count samplers.
presets   Check timing, draw counts and exact RGB on low through Ultra and VR.
static    Check exact RGB just after settling exposure, before any timing loop.
fallback  Check exact map pixels with WebGL disabled.
debug     Capture pans, coating and wear overlays, wheel rotation and wear steps.

Inputs are logs/tex52/qa53.html, play/qa.html and the stage 51 fixtures.
All results go under logs/tex52. The QA overrides only affect rendering.
"""
import argparse
import json
import runpy
from pathlib import Path
from unittest.mock import patch

from playwright.sync_api import sync_playwright


root = Path('logs/tex52')
stage53 = runpy.run_path('tests/finish53-browser.py')
stage51 = stage53['prior']
builds = [('before', root / 'qa53.html'), ('after', stage51['qa'])]


def save(name, data):
    (root / (name + '.json')).write_text(json.dumps(data, indent=2), encoding='utf8')


def pan(page, out, name, az):
    # Hold exposure after settling the normal view. Compare consecutive pans
    # separately from the exact return to the original azimuth.
    start = prev = out / f'{name}-normal.png'
    stage51['capture'](page, start, az)
    steps = []
    for step in (1, 2, 3, 4, 0):
        target = out / f'{name}-pan-{step}.png'
        stage51['capture'](page, target, az + .0005 * step)
        if step:
            steps.append(stage51['difference'](prev, target)['meanAbsLuma'])
        prev = target
    row = stage51['difference'](start, target)
    row['panMeanAbsLuma'] = steps
    print(name, 'return', row['changedPixels'], 'pixels, max', row['maxChannelDelta'],
          'steps', [round(x, 3) for x in steps], flush=True)
    return row


def debug(page, scene):
    out, wear = root / 'debug', root / 'wear'
    out.mkdir(exist_ok=True)
    wear.mkdir(exist_ok=True)
    stage53['setup'](page, scene)
    page.evaluate("async()=>{lab.quality('photoreal',{});await lab.prepareView()}")
    developed = scene == 'base'
    path = stage51['root'] / 'mine' / ('views.json' if developed else 'views0.json')
    poses = json.loads(path.read_text(encoding='utf8'))
    names = ('rover', 'wheel', 'leg', 'hopper', 'overview', 'machines') if developed else ('rover', 'lander-near')
    motion = {}

    def show(debug=0, spin=0, wear=-1):
        page.evaluate('options=>lab.manufacture(options)', dict(debug=debug, spin=spin, wear=wear, stage=5))

    for name in names:
        key = name if developed else name + '-initial'
        show()
        stage51['camera'](page, scene, poses[name])
        az = poses[name][1]
        motion[key] = pan(page, out, key, az)

        # capture() redraws at dt=0, checks WebGL errors and verifies the
        # complete v40 JSON after every frame, including the overrides.
        if developed:
            show(debug=6)
            coverage = stage51['capture'](page, out / f'{key}-coverage.png', az)
            show(debug=7)
            marks = stage51['capture'](page, out / f'{key}-wear.png', az)
            assert coverage != marks, f'{key} duplicate overlays'
            if name == 'wheel':
                # Compare the two angles in normal light and in the coverage
                # overlay. The unrotated pair comes from the captures above.
                show(spin=.55)
                turned = stage51['capture'](page, out / 'wheel-turned.png', az)
                assert turned != (out / 'wheel-normal.png').read_bytes(), 'wheel did not turn'
                show(debug=6, spin=.55)
                turned = stage51['capture'](page, out / 'wheel-turned-coverage.png', az)
                assert turned != coverage, 'wheel coverage did not turn'

        if name == ('machines' if developed else 'rover'):
            frames = set()
            for level in (0, .3, .7, 1):
                show(wear=level)
                frame = stage51['capture'](page, wear / f'{key}-{level}.png', az)
                assert frame not in frames, f'{key} duplicate wear frame at {level}'
                frames.add(frame)
    show()
    stage51['unchanged'](page)
    return motion


def static(pw):
    out = root / 'static'
    out.mkdir(exist_ok=True)
    levels = ('low', 'medium', 'high', 'ultra', 'vr')

    def shoot(page, scene):
        stage53['setup'](page, scene)
        for level in levels:
            page.evaluate('async l=>{lab.quality(l,{});await lab.prepareView()}', level)
            stage53['views']['refresh'](page, scene)
            stage51['capture'](page, out / f'{level}-{label}.png', page.evaluate('lab.u.az'))
            print(level, label, page.evaluate('lab.u.exposure.ev'), flush=True)
        stage51['unchanged'](page)

    run = stage51['run']
    with patch.dict(run.__globals__, debug=shoot):
        for label, path in builds:
            run(pw, 'debug', path, scene='rover')
    result = {}
    for name in levels:
        result[name] = row = stage51['difference'](*(out / f'{name}-{k}.png' for k, _ in builds))
        print(name, row['changedPixels'], row['maxChannelDelta'], flush=True)
    save('static/pixels', result)
    assert all(not row['changedPixels'] for row in result.values()), 'preset image changed'


def main(pw, args):
    if args.mode == 'static':
        return static(pw)
    if args.mode == 'debug':
        motion = {}
        run = stage51['run']
        with patch.dict(run.__globals__, debug=debug):
            for scene in ('day', 'base'):
                motion.update(run(pw, 'debug', stage51['qa'], scene=scene))
                save('motion52', motion)
        assert all(not r['changedPixels'] for r in motion.values()), 'pan did not return exactly'
        return

    # Reuse the complete stage 53 protocol, including the three passes,
    # reversed middle pass and one fresh Chrome instance per test scene.
    # Only change the compared builds, QA stages and output names.
    def report(*parts, **kwargs):
        print(*(p.replace('vs 51 ', 'vs 53 ') if isinstance(p, str) else p for p in parts), **kwargs)

    run = stage53['main']
    with patch.dict(run.__globals__, root=root, builds=builds,
                    stages=[(10, 'dust'), (5, 'wear')], print=report,
                    save=lambda name, rows: save(name.replace('53', '52'), rows)):
        run(pw, args)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['timing', 'probe', 'presets', 'static', 'fallback', 'debug'])
    args = parser.parse_args()
    root.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        main(pw, args)
