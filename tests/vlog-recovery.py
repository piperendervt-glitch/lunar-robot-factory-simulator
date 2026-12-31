"""Interrupted visit, replay identity and write races, with synthetic logs only."""
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile
import time
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import vlog
import vlog_recovery as recovery
from vlog_story import scan


def reject(check):
    try:
        check()
    except ValueError:
        return
    raise AssertionError('expected a rejection')


def line(row):
    return (json.dumps(row, separators=(',', ':'))+'\n').encode()


header = dict(v=1, visit='tour', vlog=True, voice=None)
pose = [0, 0, 0, 0, 0, 0, 1]
hand = [pose, 0, 0, 0, [None, 0, 0, 0, 0, 0], [0]*4]


def frame(t):
    return line(['f', t, .015, pose, hand, 0, [0]*10])


original = line(header) + frame(50) + line(['e', 120, 'press', 'visor']) + frame(250)
end = line(['e', 250, 'end', None])
with tempfile.TemporaryDirectory() as tmp, redirect_stdout(io.StringIO()) as text:
    root = Path(tmp).resolve()
    source = root / 'recordings' / '20261231-093700'
    source.mkdir(parents=True)
    path = source / 'moves.jsonl'
    store = root / 'logs' / 'vlog-recovered'

    def write(data):
        path.write_bytes(data)
        old = time.time() - recovery.QUIET - 5
        os.utime(path, (old, old))

    def recover():
        return recovery.recover(source, store)

    path.write_bytes(original + end)
    assert recover() == source and not store.exists()
    # The real headset writes tracking-resumed without a fourth field.
    resumed = line(header) + frame(50) + line(['e', 240, 'tracking-resumed']) + frame(250)
    write(resumed + end)
    assert scan(path)['frames'] == 2 and recover() == source
    missing = line(header) + frame(50) + line(['e', 240, 'press']) + frame(250)
    write(missing + end)
    reject(lambda: scan(path))
    path.write_bytes(original)
    reject(recover)
    assert not store.exists()
    for bad in [missing, original+line(['a', 10, 11]), line(dict(header, voice={'rate': 48000}))+frame(50)+frame(250),
                line(header)+frame(1), original+b'broken\n'+frame(260), original+end+frame(300),
                original+frame(240), original+line(['f', 260, .01, pose, hand, 0, [0]])]:
        write(bad)
        reject(recover)
        assert path.read_bytes() == bad and not store.exists()

    # Simulate an in-progress append between the prefix check and publication.
    def append_during_scan(copy):
        with path.open('ab') as f:
            f.write(frame(500))
        return scan(copy)

    write(original)
    with patch.object(recovery, 'scan', append_during_scan):
        reject(recover)
    assert not list(store.rglob('moves.jsonl'))

    for data in (original, original.rstrip(), original+line(['e', 260, 'press', 'return'])+b'["f",30',
                 original+b'["e",300,"label","\xe3', original+end[:-1]):
        write(data)
        before = path.stat().st_mtime_ns
        reject(lambda: scan(path))
        recovered = recover()
        assert recovered.name == source.name and recovered.is_relative_to(store)
        snapshot = recovered/'moves.jsonl'
        assert snapshot.read_bytes() == original+end
        assert scan(snapshot)['frames'] == 2 and scan(snapshot)['seconds'] == .2
        assert path.read_bytes() == data and path.stat().st_mtime_ns == before
    assert len(list(store.rglob('moves.jsonl'))) == 1
    write(resumed)
    assert (recover()/'moves.jsonl').read_bytes() == resumed + end
    write(original)
    with patch.object(vlog, 'ROOT', root):
        with patch.object(sys, 'argv', ['vlog.py', 'info']):
            vlog.main()
            assert str(root / 'logs' / 'vlog' / source.name) in text.getvalue()
        with patch.object(sys, 'argv', ['vlog_tail.py']):
            runpy.run_module('vlog_tail', run_name='__main__')
            assert 'press visor' in text.getvalue()
    write(original + frame(500))
    assert recover() != recovered and snapshot.read_bytes() == original+end
    snapshot.write_bytes(b'changed')
    write(original)
    reject(recover)
    assert snapshot.read_bytes() == b'changed'
print('PASS interrupted Vlog recovery, timing, CLI identity, no overwrite, invalid data and write protection')
