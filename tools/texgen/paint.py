"""Ask the image model to paint surface detail over an exported view. This is the only step that
sends images to an outside service and costs money. Every call is written to logs/texgen/costs.json.

    python -B tools/texgen/paint.py rover right [more "object direction" pairs ...]   # paint
    python -B tools/texgen/paint.py --ledger                                          # calls and cost so far

The connection and its credential belong to the local studio provider; this script never reads a key.
"""
import contextlib, datetime, hashlib, json, os, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'logs' / 'texgen'
STUDIO = Path(r'C:\dev\partwise-3d-studio\tools\studio')
MODEL = 'gemini-nano-banana-3'
LEDGER = OUT / 'costs.json'

WHAT = {
    'rover': 'a small six-wheeled robotic lunar regolith-hauling rover',
    'builder': 'a rail-mounted robotic carriage with a space manipulator arm',
    'frame': 'a 1 m structural frame cube made of sintered lunar regolith, dark grey basalt-like ceramic with a slightly glassy, layered, granular surface',
    'lander-closed': 'a horizontal robotic lunar cargo lander with its fairing closed',
    'lander-open': 'a horizontal robotic lunar cargo lander with its cargo doors opened into radiator panels',
    'supply': 'a small robotic lunar cargo lander',
}
SIDE = {'front': 'front', 'back': 'rear', 'left': 'left side', 'right': 'right side', 'top': 'top'}


def prompt(obj, side):
    return (
        f'Three reference images of {WHAT[obj]}, orthographic {SIDE[side]} view, all with identical framing. '
        'Image 1: depth map (near is dark). Image 2: shaded clay render that shows the exact shape. '
        'Image 3: current flat colours of each part.\n'
        'Paint ONE new image: the same object in the same orthographic view as a photorealistic albedo texture of real flight hardware. '
        'Hard rules: keep every silhouette, edge, hole, part position and proportion exactly aligned with image 2, pixel for pixel. '
        'Same framing and scale, no perspective, no rotation, no added, moved or removed parts. Keep the base colour of each part from image 3.\n'
        'Add only surface detail: gold Kapton multilayer insulation with wrinkles, quilting and tape seams where image 3 is gold or bronze; '
        'white beta cloth and white thermal paint with panel seams where it is white; bare and anodised machined aluminium, fasteners, rivets, '
        'weld lines, cable clips, connector caps, small stencilled inspection marks and arrows; black radiator and optical surfaces; '
        'rubber-free metal wheel treads. No brand names, no flags, no readable words.\n'
        'Lighting: perfectly flat and even like an albedo map. No cast shadows, no specular highlights, no dust or dirt, no ground, no sky. '
        'Background: one uniform pure magenta colour (#FF00FF) everywhere outside the object. Square image.'
    )


def usd(inputs, outputs):
    # Provisional rates from the studio cost table: input 1.50, image output 30 USD per million tokens.
    return round(inputs * 1.5e-6 + outputs * 30e-6, 4)


def rows():
    return json.loads(LEDGER.read_text(encoding='utf-8')) if LEDGER.exists() else []


def save(r):
    tmp = LEDGER.with_suffix('.tmp'); tmp.write_text(json.dumps(r, indent=1), encoding='utf-8'); tmp.replace(LEDGER)


def provider():
    sys.dont_write_bytecode = True
    os.environ['STUDIO_STATE'] = str(OUT / 'studio')
    sys.path.insert(0, str(STUDIO))
    import providers
    return providers


def main(argv):
    if argv == ['--ledger']:
        r = rows()
        print(len(r), 'calls,', sum(x['status'] == 'ok' for x in r), 'ok, about USD',
              round(sum(x.get('usd', x['planned_usd']) for x in r), 3))
        return 0
    pairs = list(zip(argv[::2], argv[1::2]))
    assert pairs and len(argv) % 2 == 0, 'give "object direction" pairs'
    p = provider()
    conn = {'id': 'gemini', 'kind': 'gemini_api', 'image_model': MODEL}
    for obj, side in pairs:
        folder = OUT / obj / side
        refs = [folder / n for n in ('depth.png', 'white.png', 'color.png')]
        assert all(f.is_file() for f in refs), f'missing export for {obj} {side}'
        text = prompt(obj, side)
        r = rows()
        row = {'call': len(r) + 1, 'object': obj, 'side': side, 'model': MODEL, 'status': 'reserved',
               'time_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'prompt_sha256': hashlib.sha256(text.encode()).hexdigest(), 'planned_usd': usd(3400, 2000)}
        r.append(row); save(r)
        work = folder / f'attempt-{row["call"]:03}'; work.mkdir(exist_ok=True)
        image = folder / 'generated.png'
        try:
            with open(os.devnull, 'w') as null, contextlib.redirect_stdout(null), contextlib.redirect_stderr(null):
                result = p._gemini_image(conn, text, [str(f) for f in refs], image, work) or {}
            u = result.get('usage', {}) if isinstance(result, dict) else {}
            nums = {k: v for k, v in u.items() if isinstance(v, (int, float))}
            if nums:
                row['usage'] = nums
            row['status'] = 'ok'
        except Exception as e:
            row['status'] = 'failed'; row['error'] = type(e).__name__
        save(r)
        print(obj, side, row['status'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
