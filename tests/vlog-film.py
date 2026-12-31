"""Check camera/mixer isolation and cache keys, without Chrome or a headset."""
import json
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import film


def run(folder, name, *flags, mix=True):
    args = ['film.py', str(folder), str(folder / (name + '.mp4')), '--ffmpeg', sys.executable,
            '--start', '0.5', '--end', '1.0', *flags]
    with patch.object(sys, 'argv', args), patch.object(film, 'capture') as capture, \
            patch.object(film, 'microphone', side_effect=AssertionError('Microphone read')), \
            patch.object(film, 'encode') as encode:
        capture.return_value = dict(eventMismatch=None, off=0, sound={'effectsOnly': mix})
        film.main()
        _, settings, target, _ = capture.call_args.args
        assert settings['vlog'] and not settings['hud'] and not settings['fog'] and not settings['helmet']
        assert settings['position'] == settings['rotation'] == 0
        assert settings['start'] == .5 and settings['count'] == 15
        assert encode.call_args.args[-1] == ([target/'game.f32'] if settings['game'] else [])


(film.ROOT / 'logs').mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=film.ROOT / 'logs') as tmp:
    folder = Path(tmp)
    # There is a voice track and a valid anchor in an older take.
    # Neither can be read into this mix. No clock.json is needed.
    (folder/'voice.wav').write_bytes(b'must never be opened')
    moves = folder/'moves.jsonl'
    sample = '\n["a",0,8000]\n["f",8000]\n["f",9300]\n'
    moves.write_text('{"v":1}' + sample, encoding='utf8')
    run(folder, 'first', '--vlog')
    run(folder, 'silent', '--vlog', '--no-game')
    try:
        run(folder, 'bad', '--vlog', mix=False)
        raise AssertionError('Unverified audio was accepted')
    except RuntimeError as e:
        assert 'effects-only' in str(e)
    stamp = folder/'first.frames'/'settings.json'
    old = json.loads(stamp.read_text(encoding='utf8'))
    del old['vlog']
    stamp.write_text(json.dumps(old), encoding='utf8')
    try:
        run(folder, 'first', '--vlog')
        raise AssertionError('Legacy cache was accepted')
    except ValueError as e:
        assert 'output name' in str(e)
    moves.write_text('{"v":1,"vlog":true,"voice":null}' + sample, encoding='utf8')
    run(folder, 'motion', '--helmet')
print('PASS Vlog camera flags, audio isolation, clip range and checkpoint separation')
