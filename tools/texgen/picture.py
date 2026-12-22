"""Paint the overview pictures of the seed factory guide. Like paint.py, this sends a prompt and one still of the game
to an outside service, costs money and logs every call in logs/texgen/costs.json. The pictures hold no text: the game
writes the labels over them in the chosen language.

    python -B tools/texgen/picture.py overview set stock       # logs/texgen/seed/<name>.png

This script never reads a key. The connection belongs to the local studio provider.
"""
import contextlib, datetime, hashlib, os, sys
from pathlib import Path
import paint

OUT = paint.OUT / 'seed'; STILL = OUT / 'still.png'   # any clear still of a base with several workshops
STYLE = (
    'Clean isometric 3D illustration for a game guide, soft matte materials, gentle key light from the upper left, crisp readable silhouettes, '
    'few objects, generous empty space. The ground is a smooth charcoal grey plane that fades into plain near-black at every edge. '
    'Palette: off-white and warm grey machines, slate blue-grey frames, amber yellow for everything that moves or matters, pale mint green for finished products. '
    'The attached still shows the kind of machines and the white lattice platforms of this world: borrow their character in simplified form. '
    'No text, no letters, no numbers, no logos, no flags, no people, no user interface, no border.')
SHOTS = {
    'overview': ('21:9',
        'Three small robot workshops stand in a row on white lattice platforms on the Moon, clearly separated by empty ground. Each workshop is a cluster of four or five compact machines with one robotic arm. '
        'In front of them, along the lower centre, one long open storage shelf is shared by all three: it holds neat rows of grey blocks, metal rods and pale green finished parts. '
        'Glowing amber dotted paths run on the ground from the shelf to each workshop and back. The left workshop is making a grey sand mould, the middle workshop is making metal bolts. '
        'The right workshop is still being completed: its arm lowers the last machine, and that machine is drawn as a glowing amber outline.'),
    'set': ('4:3',
        'Left half: twelve different compact machines laid out as a tidy set, three rows of four, each on its own small square base, unlit. '
        'Centre: one bold glowing amber arrow pointing right. Right half: the same machines standing close together on one white lattice platform as a working workshop, with a robotic arm in the middle and small amber lamps switched on.'),
    'stock': ('4:3',
        'One open shelf with exactly two large slots. The left slot holds a pale green finished block. The right slot is empty and marked by a glowing amber dotted outline of the same block. '
        'To the right a compact furnace with a robotic arm carries a new identical block towards the empty slot. One curved glowing amber arrow leads from the furnace to the empty slot.'),
}


def main(names):
    p = paint.provider(); send = p._request_image
    conn = {'id': 'gemini', 'kind': 'gemini_api', 'image_model': paint.MODEL}; OUT.mkdir(parents=True, exist_ok=True)
    for name in names:
        ratio, scene = SHOTS[name]; text = scene + '\n' + STYLE; log = paint.rows()

        def request(c, model, base, body, wd):
            body['generationConfig']['imageConfig']['aspectRatio'] = ratio
            return send(c, model, base, body, wd)
        p._request_image = request
        row = {'call': len(log) + 1, 'object': 'seed-guide', 'side': name, 'model': paint.MODEL, 'status': 'reserved',
               'time_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'prompt_sha256': hashlib.sha256(text.encode()).hexdigest(), 'planned_usd': paint.usd(1500, 2000)}
        log.append(row); paint.save(log); work = OUT / f'attempt-{row["call"]:03}'; work.mkdir(exist_ok=True)
        try:
            with open(os.devnull, 'w') as null, contextlib.redirect_stdout(null), contextlib.redirect_stderr(null):
                u = (p._gemini_image(conn, text, [str(STILL)], OUT / f'{name}-{row["call"]}.png', work) or {}).get('usage') or {}
            row['status'] = 'ok'; row['usage'] = {k: v for k, v in u.items() if isinstance(v, (int, float))}
        except Exception as e:
            row['status'] = 'failed'; row['error'] = type(e).__name__
        paint.save(log); print(name, row['call'], row['status'], row.get('error', ''))


if __name__ == '__main__': main(sys.argv[1:])
