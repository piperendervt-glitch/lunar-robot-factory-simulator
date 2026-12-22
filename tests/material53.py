"""Measure fixed-camera captures, offline, from the project root.

python tests/material53.py --preview --no-sheets machines machine-near
python tests/material53.py --crops

Left to right, or in array order, the frames are before 51, after 51,
and after 53. The preview can use a previous off frame for tuning. The
full check always requires the actual new off frames and ultra captures.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageStat


prior = Path('logs/tex51')
out = Path('logs/tex53')
limits = {
    # (x, y, w, h), minimum detail, minimum mean absolute toggle difference
    'rover': ((500, 250, 800, 450), 12.5, 9),
    'lander-near': ((800, 150, 800, 450), 13, 10),
    'base': ((560, 315, 800, 450), None, 4),
    'machines': ((400, 250, 800, 450), 10, 6),
    'machine-near': ((300, 200, 800, 700), 6.3, 5),
}


def load(path):
    with Image.open(path) as im:
        if im.size != (1920, 1080):
            raise ValueError(f'{path} size {im.size}')
        return im.convert('RGB')


def sheet(images, path):
    w, h = images[0].size
    strip = Image.new('RGB', (w * 3 + 16, h), (20, 20, 20))
    for i, im in enumerate(images):
        strip.paste(im, (i * (w + 8), 0))
    strip.save(path, compress_level=2)


# Same floating-point luma and four-neighbour Laplacian as mine/diff.py.
def luma(im):
    return np.asarray(im, float) @ [.2126, .7152, .0722]


def detail(im):
    y = luma(im)
    return float(np.abs(y[1:-1, 1:-1] * 4 - y[:-2, 1:-1] - y[2:, 1:-1]
                        - y[1:-1, :-2] - y[1:-1, 2:]).mean())


def toggle(im, path):
    off = load(path)
    delta = ImageChops.difference(im.convert('L'), off.convert('L'))
    return dict(off=path.as_posix(), pillowL=ImageStat.Stat(delta).mean[0],
                diffPy=float(np.abs(luma(im) - luma(off)).mean()))


def exact(a, b):
    delta = np.asarray(ImageChops.difference(load(a), load(b)))
    return dict(changedPixels=int(delta.any(axis=2).sum()), maxChannelDelta=int(delta.max()))


def values(numbers):
    return ' '.join(f'{n:7.3f}' if n is not None else '      -' for n in numbers)


def compare(args, key, suffix, file, failures):
    dirs = [prior / ('before' + suffix), prior / ('after' + suffix), out / ('after' + suffix)]
    frames = [load(d / file) for d in dirs]
    if not args.no_sheets:
        sheet(frames, out / f'compare-{key}.png')
    means = [ImageStat.Stat(im).mean for im in frames]
    pct = [100 * (b / a - 1) for a, b in zip(means[0], means[2])]
    row = dict(rgb=means, rgbPctVsBefore=pct)
    if max(map(abs, pct)) > 3:
        failures.append(f'{key} RGB drift > 3%')

    if key in limits:
        crop, minimum, threshold = limits[key]
        x, y, w, h = crop
        crops = [im.crop((x, y, x+w, y+h)) for im in frames]
        if args.crops:
            sheet(crops, out / f'crop-{key}.png')
        row['crop'] = crop
        row['detail'] = [detail(im) for im in crops]
        if minimum and row['detail'][2] < minimum:
            failures.append(f'{key} detail < {minimum}')
    else:
        threshold = None

    off = [d.with_name(d.name + '-nofinish') / file for d in dirs]
    if not suffix:
        off[:2] = [out / d / file for d in ('before-nofinish', 'stage51-nofinish')]
    if args.preview and not off[2].exists():
        fallback = next((p for p in reversed(off[:2]) if p.exists()), None)
        if fallback:
            print(f'{key} preview only, reusing {fallback} for 53')
            off[2] = fallback
    toggles = [toggle(im, path) if path.exists() else None for im, path in zip(frames, off)]
    row['toggle'] = toggles
    if threshold:
        if toggles[2]:
            for measure in ('pillowL', 'diffPy'):
                if toggles[2][measure] < threshold:
                    failures.append(f'{key} {measure} < {threshold}')
        elif not args.preview:
            failures.append(f'missing {off[2]}')
    print(f'{key:16}', values(row.get('detail', [None]*3)), '|',
          values(t and t['pillowL'] for t in toggles), '|',
          values(t and t['diffPy'] for t in toggles), '|', values(pct), flush=True)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true', help='Allow missing captures, print failures without exiting 1')
    parser.add_argument('--no-sheets', action='store_true', help='Skip the full-resolution strips')
    parser.add_argument('--crops', action='store_true', help='Also write 1:1 strips of the five main crops')
    parser.add_argument('views', nargs='*', help='Optional view names, e.g. rover advanced-rover machines')
    args = parser.parse_args()
    out.mkdir(exist_ok=True)
    rows, checks, failures = {}, {}, []
    views = {}
    for suffix in ('0', ''):
        cameras = json.loads((prior / f'mine/views{suffix}.json').read_text(encoding='utf8'))
        for name in cameras:
            views['advanced-' + name if name in views else name] = (suffix, name + '.png')
    unknown = set(args.views) - views.keys()
    if unknown:
        parser.error(f'Unknown views {unknown}')
    print('view             detail (old / 51 / 53)  | Pillow L toggle         | diff.py toggle          | RGB % vs old')
    for key in args.views or views:
        suffix, file = views[key]
        path = out / ('after' + suffix) / file
        if path.exists():
            rows[key] = compare(args, key, suffix, file, failures)
        elif not args.preview:
            failures.append(f'missing {path}')
        for mode in ('ultra', 'nofinish'):
            # The pre-51 capture set included only three advanced ultra views.
            if not suffix and key not in ('machines', 'machine-near') and not (mode == 'ultra' and key == 'advanced-rover'):
                continue
            label = suffix + '-' + mode
            reference = out if label == '-nofinish' else prior
            a, b = reference / ('before' + label) / file, out / ('after' + label) / file
            if a.exists() and b.exists():
                check = checks[key + '/' + mode] = exact(a, b)
                if check['changedPixels']:
                    failures.append(f'{key} {mode} expected identical RGB, got {check}')
            elif not args.preview:
                failures.append(f'missing {b if a.exists() else a}')
    if checks:
        print('Exact comparisons', len(checks), 'changed pixels', sum(r['changedPixels'] for r in checks.values()))
    if not rows:
        failures.append('No captures to compare')
    data = dict(order=['before51', 'after51', 'after53'], views=rows, exact=checks, failures=failures)
    name = 'preview53' if args.preview or args.views else 'diff53'
    (out / f'{name}.json').write_text(json.dumps(data, indent=2), encoding='utf8')
    if failures:
        print(*failures, sep='\n')
        if not args.preview:
            raise SystemExit(1)


if __name__ == '__main__':
    main()
