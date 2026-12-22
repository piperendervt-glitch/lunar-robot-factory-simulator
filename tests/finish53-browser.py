"""Offline Chrome comparisons against logs/tex53/qa51.html. Run from the repo root.

timing    Full stage 51 and cumulative feature costs on the photo49 cameras.
presets   Pixel, draw and timing checks on the lower presets and desktop VR.
fallback  Compare the 2D maps after requesting photoreal without WebGL.
probe     Ultra to photoreal preparation, program links and active samplers.
debug     Material IDs, press/hatch/paint overlay, slow pans and grazing sun.
"""
import argparse
import base64
import json
import math
import runpy
import statistics
from pathlib import Path
from unittest.mock import patch

from playwright.sync_api import sync_playwright


prior = runpy.run_path('tests/material51.py')
views = prior['views']
root = Path('logs/tex53')
builds = [('before', root / 'qa51.html'), ('after', prior['qa'])]
stages = [(6, 'stock'), (7, 'press'), (8, 'joints'), (9, 'hatches'), (5, 'marks')]


def save(name, data):
    (root / (name + '.json')).write_text(json.dumps(data, indent=2), encoding='utf8')


def setup(page, scene):
    if scene in ('base', 'base-close'):
        page.evaluate('s=>{window.photo49Landed=s}', (prior['root'] / 'landed40.json').read_text(encoding='utf8'))
    views['setup'](page, scene)
    page.evaluate('()=>{window.initial=JSON.stringify(lab.w)}')


def exact(name):
    result = prior['difference'](*(root / f'{name}-{label}.png' for label, _ in builds))
    print(name, 'changed pixels', result['changedPixels'], 'max', result['maxChannelDelta'], flush=True)
    assert not result['changedPixels'], name
    return result


def timing(page, baseline, rows, scene, presets):
    setup(page, scene)
    sequence = [(5, 'before')] if baseline else stages
    if presets:
        sequence = [(None, k) for k in ('low', 'medium', 'high', 'ultra', 'vr')]
    # Measure the same five 12-draw bursts as 51, in three passes for the
    # feature table. Reverse the second pass to reduce warm-up/order bias.
    label = 'before' if baseline else 'after'
    samples = {}
    order = sequence if presets else sequence + sequence[::-1] + sequence
    for stage, name in order:
        page.evaluate("""async ([stage,level])=>{
            lab.quality(level,{})
            if(stage!==null)lab.manufacture({debug:0,stage})
            await lab.prepareView()
        }""", [stage, name if presets else 'photoreal'])
        views['refresh'](page, scene)
        result = page.evaluate(prior['measure'])
        prior['unchanged'](page)
        samples.setdefault(name, []).append(result)
        if presets:
            prior['capture'](page, root / f'{name}-{label}.png', page.evaluate('lab.u.az'))
    previous = None
    for stage, name in sequence:
        camera, feature = (name, label) if presets else (scene, name)
        runs = samples[name]
        assert all(r[k] == runs[0][k] for r in runs for k in ('size', 'calls', 'triangles'))
        rows[camera + '/' + feature] = row = dict(runs[0])
        row['passesMs'] = [statistics.median(r['burst']) for r in runs]
        for field in ('burst', 'interval'):
            row[field] = [s for r in runs for s in r[field]]
        first = rows[camera + '/before']
        assert row['size'] == (first['size'] if presets else [2208, 1242]), row['size']
        assert all(row[k] == first[k] for k in ('calls', 'triangles')), 'draw count changed'
        row['burstMs'] = ms = statistics.median(row['burst'])
        row['intervalMs'] = statistics.median(row['interval'])
        row['p95Ms'] = sorted(row['interval'])[math.ceil(.95 * len(row['interval'])) - 1]
        row['vsBeforeMs'] = ms - first['burstMs']
        row['incrementMs'] = ms - previous if previous is not None else row['vsBeforeMs']
        if presets:
            if not baseline:
                row['pixels'] = exact(name)
        else:
            previous = ms
        print(camera, feature, 'burst %.3f (%+.3f) interval %.2f p95 %.2f' %
              (ms, row['incrementMs'], row['intervalMs'], row['p95Ms']),
              row['calls'], row['triangles'], row['size'], 'vs 51 %+.3f' % row['vsBeforeMs'], flush=True)
        save('presets53' if presets else 'timing53', rows)


def debug(page, scene, overlays_only=False):
    out = root / 'debug'
    out.mkdir(exist_ok=True)
    setup(page, scene)
    page.evaluate("async()=>{lab.quality('photoreal',{});await lab.prepareView()}")
    developed = scene == 'base'
    path = prior['root'] / 'mine' / ('views.json' if developed else 'views0.json')
    poses = json.loads(path.read_text(encoding='utf8'))
    motion = {}
    for name in (('machines', 'machine-near', 'lander') if developed else ('rover', 'lander-near', 'base')):
        prior['camera'](page, scene, poses[name])
        az = poses[name][1]
        if scene == 'low-sun':
            prior['capture'](page, out / f'{name}-low-sun.png', az)
            continue
        captures = set()
        for index, label in [(4, 'material'), (5, 'placement'), (0, 'normal')]:
            page.evaluate("""async debug=>{
                lab.manufacture({debug})
                await lab.prepareView()
                lab.adapt(40);lab.adapt(40)
            }""", index)
            file = out / f'{name}-{label}.png'
            pixels = prior['capture'](page, file, az)
            print(file, flush=True)
            assert pixels not in captures, 'duplicate QA view'
            captures.add(pixels)
        if overlays_only or name in ('lander','base'):
            continue
        # Hold exposure after the normal frame. Report the return error and
        # the four individual steps separately, excluding the jump back.
        start = prev = out / f'{name}-normal.png'
        steps = []
        for step in (1, 2, 3, 4, 0):
            target = out / f'{name}-pan-{step}.png'
            prior['capture'](page, target, az + .0005 * step)
            if step:
                steps.append(prior['difference'](prev, target)['meanAbsLuma'])
            prev = target
        motion[name] = row = prior['difference'](start, target)
        row['panMeanAbsLuma'] = steps
        print(name, 'return', row['changedPixels'], 'pixels, max', row['maxChannelDelta'],
              'steps', [round(x, 3) for x in steps], flush=True)
    return motion


def fallback(pw):
    # Exercise the actual map path, including the forced switch back to low.
    browser = pw.chromium.launch(channel='chrome', args=['--disable-webgl'])
    try:
        for label, path in builds:
            page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1920, height=1080))
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(path.resolve().as_uri() + '?manual')
            setup(page, 'rover')
            url = page.evaluate("""()=>{
                lab.quality('photoreal',{})
                lab.adapt(0)
                const surface=document.querySelector('#surface')
                if(!surface.getContext('2d')||lab.u.graphics.level!=='low')throw Error('No fallback map')
                if(lab.w.v!==40||JSON.stringify(lab.w)!==initial)throw Error('Save changed')
                const c=document.createElement('canvas')
                c.width=innerWidth;c.height=innerHeight
                c.getContext('2d').drawImage(surface,0,0,c.width,c.height)
                return c.toDataURL()
            }""")
            (root / f'fallback-{label}.png').write_bytes(base64.b64decode(url.split(',')[1]))
            assert not errors, errors
            page.close()
        save('fallback53', exact('fallback'))
    finally:
        browser.close()


def main(pw, args):
    mode = args.mode
    if mode == 'fallback':
        return fallback(pw)

    def run(*params, **options):
        # Reuse 51's offline browser, error checks, link hook and measurement
        # code. Install new callbacks only in the isolated runpy namespace.
        with patch.dict(prior['run'].__globals__, timing=timing,
                        debug=lambda page, scene: debug(page, scene, args.overlays_only)):
            return prior['run'](*params, **options)

    results = {}
    if mode == 'debug':
        scenes = ['base'] if args.developed_only else ['day', 'base', 'low-sun']
        if args.overlays_only and 'low-sun' in scenes:
            scenes.remove('low-sun')
        for scene in scenes:
            results.update(run(pw, mode, prior['qa'], scene=scene))
        if results:
            save('motion53-developed' if args.developed_only else 'motion53', results)
            assert all(not row['changedPixels'] for row in results.values()), 'pan did not return exactly'
        return
    for label, path in builds:
        if mode == 'probe':
            results[label] = row = run(pw, mode, path)
            print(label, {k: v for k, v in row.items() if k not in ('hardware', 'links')}, flush=True)
            save('probe53', results)
        else:
            for scene in (('rover',) if mode == 'presets' else ('rover', 'base-close')):
                run(pw, mode, path, results, scene)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['timing', 'presets', 'fallback', 'debug', 'probe'])
    parser.add_argument('--developed-only', action='store_true', help='debug only, equipment cameras')
    parser.add_argument('--overlays-only', action='store_true', help='debug only, omit pans and low sun')
    args = parser.parse_args()
    root.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        main(pw, args)
