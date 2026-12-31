"""Recover an interrupted, motion-only visit without editing the recording."""
import hashlib
import json
import math
from pathlib import Path
import tempfile
import time

from vlog_story import scan

# Allow the closing browser and outstanding disk writes time to finish.
QUIET = 10


def signature(path):
    s = path.stat()
    return s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns


def check(path, expected):
    if signature(path) != expected:
        raise ValueError('読み取り中に記録が変わりました。保存終了後に再実行してください。')


def number(n):
    return type(n) in (int, float) and math.isfinite(n)


def vector(v, size):
    return isinstance(v, list) and len(v) == size and all(map(number, v))


def hand(h):
    # Source absent, source untracked, or a full six-element handOf record.
    return h == 0 or (isinstance(h, list) and len(h) == 6 and
                      (h[0] == 0 or vector(h[0], 7)) and h[1] in (0, 1) and
                      all(type(n) is int and n >= 0 for n in h[2:4]) and
                      isinstance(h[4], list) and all(v is None or number(v) for v in h[4]) and
                      (h[5] == 0 or isinstance(h[5], list) and all(map(number, h[5]))))


def prefix(src, header):
    # An event belongs to its following frame. Orphan events have no picture
    # and must not affect the reconstructed replay.
    first = last = None
    kept = 0
    offset = len(header)
    newline = b''
    for line, raw in enumerate(src, 2):
        offset += len(raw)
        try:
            row = json.loads(raw)
        except (json.JSONDecodeError, UnicodeDecodeError):
            if not raw.endswith(b'\n'):
                break  # Only an incomplete final write may be dropped.
            raise ValueError(f'記録の途中に読み取れない行があります（{line} 行目）。') from None
        if not isinstance(row, list) or len(row) < 2 or not number(row[1]):
            raise ValueError(f'不正な記録です（{line} 行目）。')
        if row[0] == 'e' and len(row) == 4 and isinstance(row[2], str) and row[2] != 'end':
            continue
        if row[0] == 'e' and len(row) == 4 and row[2] == 'end' and not raw.endswith(b'\n'):
            break
        if (row[0] != 'f' or len(row) != 7 or not number(row[2]) or not vector(row[3], 7)
                or not hand(row[4]) or not hand(row[5]) or not vector(row[6], 10)
                or last is not None and row[1] < last):
            raise ValueError(f'音声・破損・予期しない行を含むため復元できません（{line} 行目）。')
        last = row[1]
        if first is None:
            first = last
        kept = offset
        newline = b'' if raw.endswith(b'\n') else b'\n'
    if first is None or last <= first:
        raise ValueError('復元には、時刻の異なる完全なコマが 2 つ以上必要です。')
    end = json.dumps(['e', last, 'end', None], separators=(',', ':')).encode() + b'\n'
    return kept, newline + end


def recover(source, store):
    """Return a visit directory suitable for the strict scanner and film renderer."""
    path = source / 'moves.jsonl'
    state = signature(path)
    with path.open('rb') as src:
        header = src.readline()
        head = json.loads(header)
        if (not header.endswith(b'\n') or not isinstance(head, dict) or head.get('v') != 1
                or head.get('visit') != 'tour' or head.get('vlog') is not True or head.get('voice') is not None):
            raise ValueError('start-vr-trial.cmd で記録した音声なしの見学を指定してください。')
        # Fast path. The normal strict reader still validates the entire take.
        src.seek(max(len(header), state[2] - 1024))
        tail = src.read()
        if tail.endswith(b'\n') and b'\n' in tail[:-1]:
            last = json.loads(tail[:-1].rsplit(b'\n', 1)[-1])
            if isinstance(last, list) and len(last) == 4 and last[0] == 'e' and last[2] == 'end':
                check(path, state)
                return source
        if time.time_ns() - state[3] < QUIET * 10**9:
            raise ValueError(f'書き込み直後です。VR を終了して最後の保存から {QUIET} 秒以上待ってください。')
        src.seek(len(header))
        kept, end = prefix(src, header)
        check(path, state)
        store = Path(store).resolve()
        if store == source.resolve() or source.resolve() in store.parents:
            raise ValueError('復元先は元の記録フォルダーと分けてください。')
        store.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=store) as temp:
            stage = Path(temp) / 'visit'
            stage.mkdir()
            copy = stage / 'moves.jsonl'
            src.seek(0)
            with copy.open('xb') as out:
                left = kept
                while left:
                    chunk = src.read(min(left, 1 << 20))
                    if not chunk:
                        raise ValueError('復元中に記録が短くなりました。')
                    out.write(chunk)
                    left -= len(chunk)
                out.write(end)
            info = scan(copy)
            check(path, state)
            # A later, longer version must never overwrite a snapshot in use.
            target = store / info['digest'] / source.name
            target.parent.mkdir(parents=True, exist_ok=True)
            output = target / copy.name
            if output.exists():
                with output.open('rb') as old:
                    if hashlib.file_digest(old, 'sha256').hexdigest() != info['digest']:
                        raise ValueError('以前の復元コピーに変更があります。上書きしません。')
            else:
                stage.rename(target)  # Atomic directory publication, no partial copy visible.
            check(path, state)
    print(f"終了印なし。最後の完全なコマまで {info['frames']} コマを復元しました。"
          f"末尾の未確定分 {state[2]-kept} バイトを除外。元の記録は変更していません。")
    print('復元先', output)
    return target
