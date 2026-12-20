# Subtitle files for the promo, from the spoken lines and times build.py wrote (logs/promo/work/cues.json).
# usage: python tools/promo/subtitles.py
# Writes .srt for both languages, and .vtt files that sit above the captions drawn in the picture
# (for the build that has English captions in the picture).
import json, pathlib, textwrap
ROOT = pathlib.Path(__file__).resolve().parents[2]; P = ROOT / 'logs/promo'; OUT = P / 'youtube'; OUT.mkdir(parents=True, exist_ok=True)
cues = json.loads((P / 'work/cues.json').read_text(encoding='utf-8'))
ja = json.loads((pathlib.Path(__file__).with_name('subtitles.ja.json')).read_text(encoding='utf-8'))
def stamp(t, sep):
    ms = round(t * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}'
def english(text):   # two balanced lines at most
    if len(text) <= 44: return text
    lines = textwrap.wrap(text, width=(len(text) + 1) // 2 + 6)
    return '\n'.join(lines) if len(lines) <= 2 else '\n'.join(textwrap.wrap(text, width=48))
rows = {'en': [], 'ja': []}
for i, (a, b, text) in enumerate(cues):
    end = min(b, cues[i + 1][0] - 0.04) if i + 1 < len(cues) else b   # never overlap the next line
    rows['en'].append((a, end, english(text)))
    rows['ja'].append((a, end, ja[text]))                              # a missing translation stops here
for lang, r in rows.items():
    (OUT / f'subtitles.{lang}.srt').write_text(''.join(f'{n}\n{stamp(a, ",")} --> {stamp(b, ",")}\n{t}\n\n' for n, (a, b, t) in enumerate(r, 1)), encoding='utf-8', newline='\n')
    # the captions in the picture start 77 % down; put two-line subtitles just above them
    (OUT / f'subtitles.{lang}.above-captions.vtt').write_text('WEBVTT\n\n' + ''.join(
        f'{stamp(a, ".")} --> {stamp(b, ".")} line:{63 if chr(10) in t else 69}% position:50% align:center\n{t}\n\n' for a, b, t in r), encoding='utf-8', newline='\n')
    print(lang, len(r), 'cues, longest line', max(len(l) for _, _, t in r for l in t.split('\n')), 'characters; shortest cue %.2f s' % min(b - a for a, b, _ in r))
