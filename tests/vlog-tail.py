"""Synthetic Quest log. No files, API, microphone or rendering."""
import io
import json
import sys
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from vlog_tail import tail, report, suggestion

header = dict(v=1, visit='tour', vlog=True, voice=None)


def event(name, data=None):
    # The callback clock is deliberately unrelated to the XR pose timestamps.
    return ['e', 100, name, data]


def frame(sec, left=0, right=0, x=0, squeeze=0):
    def hand(mask):
        return [1, 0, mask, 32, [0, squeeze, 0, 0, 0, 0], [0, 0, 0, 0]] if mask is not None else 0
    return ['f', 4000 + round(1000 * sec), .02, [], hand(left), hand(right), [0]*5+[x, 0, 1]]


def read(rows, seconds=60):
    data = ''.join(json.dumps(r)+'\n' for r in rows).encode()
    with patch.object(Path, 'open', return_value=io.BytesIO(data)) as op:
        result = tail('moves.jsonl', seconds)
        op.assert_called_once_with('rb')
        return result


# Last return is logged without a pose. The one just before it has both sources.
start = [header, frame(0), frame(1, right=1), frame(2), frame(5)]
keys = [event('press', 'rise'), frame(6, left=16), frame(6.2), frame(7, right=16), frame(7.2)]
end = [event('press', 'return'), frame(8, right=32), frame(8.2), event('press', 'return'), event('end')]
rows = start + keys + end
result = read(rows)
assert suggestion(result) == (6., 5.75)
with redirect_stdout(io.StringIO()) as text:
    report(result)
assert all(s in text.getvalue() for s in ['+右トリガー', '+X', '−X', '+A', '+B', '--end 5.750'])
assert suggestion(read(rows, 2.2)) is None  # Burst starts exactly on the left boundary.
assert suggestion(read(start + end)) is None
assert suggestion(read(start + keys + end[:-2] + [event('end')])) is None
for stop in [frame(7.4, x=1.5), event('door-in', 'home'), event('trial', {'type': 'grab'}),
             event('day'), event('tracking-resumed'), ['e', 105, 'tracking-resumed']]:
    assert suggestion(read(start + keys + [stop] + end)) is None
# No synthetic button transition for a touch, a reconnect, or a held button.
frames = read([header, frame(0), frame(1, right=None), frame(2, right=32),
               frame(3, right=32), frame(4, squeeze=.65), event('end')])
assert not any(f[2] or f[3] for f in frames[:-1])
assert frames[-1][2] == {'左グリップ', '右グリップ'}
for bad in [rows[:-1], [dict(header, vlog=False)] + rows[1:], [header, frame(1), frame(0), event('end')]]:
    try:
        read(bad)
    except ValueError:
        continue
    raise AssertionError('invalid input accepted')
print('PASS Vlog tail timing, trigger and grip edges, tracking gaps, mixed burst and conservative exclusions')
