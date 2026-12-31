"""Inspect the end of a Quest visit. Recover to a separate copy only when necessary."""
import argparse
from collections import deque
import json
from math import dist, isfinite
from pathlib import Path
import sys

from vlog import ROOT, choose
from vlog_recovery import recover
from vlog_story import event_fields

# src/vr-buttons.mjs. A touch alone is not a press. The grip uses its analog value.
BUTTONS = (('左トリガー', '左グリップ', '左パッド', '左スティック', 'X', 'Y'),
           ('右トリガー', '右グリップ', '右パッド', '右スティック', 'A', 'B'))
ACTIONS = {'visor': 'A', 'rise': 'X', 'sample': 'Y', 'return': 'B'}
# The double-B timeout in trial-desk is 3 s. The other thresholds are editing heuristics.
DOUBLE = 3.0


def held(hand, side):
    mask = hand[2]
    if len(hand[4]) > 1 and hand[4][1] is not None:
        mask = (mask & ~2) | (2 if hand[4][1] >= .6 else 0)
    names = BUTTONS[side]
    return {names[i] if i < len(names) else ('左' if side == 0 else '右') + str(i)
            for i in range(mask.bit_length()) if mask & (1 << i)}


def tail(path, seconds=60):
    """Keep only the requested tail. Time matches the replay's first tracked picture."""
    frames, pending = deque(), []
    last = [None, None]
    begin = now = None
    with Path(path).open('rb') as src:
        h = json.loads(src.readline())
        if h.get('v') != 1 or h.get('visit') != 'tour' or h.get('vlog') is not True or h.get('voice') is not None:
            raise ValueError('マイクなしの Vlog 見学記録を指定してください。')
        ended = False
        for row in src:
            if ended or not row.endswith(b'\n'):
                raise ValueError('記録末尾が不完全です。')
            item = json.loads(row)
            if item[0] == 'e':
                _, name, data = event_fields(item)
                if name == 'end':
                    ended = True
                elif name in ('press', 'door-in', 'door-out', 'room', 'room-failed', 'day', 'trial',
                              'recenter', 'tracking-resumed', 'headset', 'reset'):
                    pending.append((name, data.get('type') if name == 'trial' else data))
                continue
            if item[0] != 'f':
                raise ValueError('動き以外の記録が含まれています。')
            _, stamp, _, _, left, right, world = item
            if begin is None:
                begin = stamp
            t = (stamp - begin) / 1000
            if not isfinite(t) or now is not None and t < now:
                raise ValueError('時刻が不正です。')
            now = t
            downs, ups = set(), set()
            for side, hand in enumerate((left, right)):
                buttons = held(hand, side) if hand and hand[5] != 0 else None
                if buttons is not None and last[side] is not None:
                    downs.update(buttons - last[side])
                    ups.update(last[side] - buttons)
                last[side] = buttons
            # The action is marked before its picture. The second B can instead
            # end the session immediately, with no final picture at all.
            frames.append((t, world[5:8], downs, ups, pending))
            pending = []
            while frames[0][0] < t - seconds:
                frames.popleft()
    if not ended or not now:
        raise ValueError('記録が終了していません。')
    if pending:
        frames.append((now, frames[-1][1], set(), set(), pending))
    return list(frames)


def presses(frame):
    # Log raw edges and game actions separately. During foot locomotion the
    # trigger action need not have the same timing as the physical trigger.
    return frame[2] | {ACTIONS[data] for name, data in frame[4]
                       if name == 'press' and data in ACTIONS}


def suggestion(frames):
    """Only propose an uninterrupted, stationary mixed burst ending in a double B."""
    keys = [(f[0], down) for f in frames if (down := presses(f))]
    if len(keys) < 3 or 'B' not in keys[-1][1] or frames[-1][0] - keys[-1][0] > DOUBLE:
        return None
    back = [t for t, down in keys if 'B' in down]
    if len(back) < 2 or back[-1] - back[-2] > DOUBLE:
        return None
    i = len(keys) - 1
    while i and keys[i][0] - keys[i-1][0] <= DOUBLE:
        i -= 1
    start = keys[i][0]
    if start - frames[0][0] < .5 or not any(k & {'A', 'X', 'Y'} for _, k in keys[i:]):
        return None
    # Avoid removing meaningful actions, a tracking interruption or a walk.
    anchor = None
    for t, feet, _, _, events in frames:
        if t < start - .25:
            continue
        if len(feet) != 3 or any(name != 'press' and (name, data) != ('trial', 'say')
                                 for name, data in events):
            return None
        if anchor is None:
            anchor = feet
        if dist(anchor, feet) > .5:
            return None
    return start, start - .25


def report(frames):
    print(f'先頭からの秒数  {frames[0][0]:.3f} ～ {frames[-1][0]:.3f}    押下 +  解放 −  移動は前の表示行からの足元の変位')
    ref = frames[0][1]
    for t, feet, down, up, events in frames:
        move = dist(ref, feet) if len(feet) == len(ref) == 3 else None
        if not down and not up and not events and (move is None or move < 1):
            continue
        displacement = f'{move:6.2f} m' if move is not None else '       ?'
        labels = ['+' + key for key in sorted(down)] + ['−' + key for key in sorted(up)]
        labels += [name + ' ' + str(data) for name, data in events]
        print(f'{t:10.3f}   {displacement}   {"  ".join(labels)}')
        ref = feet
    cut = suggestion(frames)
    if cut:
        print(f'終了前の連続操作候補 {cut[0]:.3f} 秒。映像で確認する終了位置の候補は --end {cut[1]:.3f} です。')
    else:
        print('終了操作の範囲を特定できません。操作一覧と映像を確認してください。')
    print('確認のみ。元の記録と動画は変更していません。')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Vlog の末尾のボタン操作と行動を確認する')
    parser.add_argument('--take', help='記録名、フォルダー、または moves.jsonl のパス。省略時は最新の Vlog')
    parser.add_argument('--seconds', type=float, default=60., help='末尾から何秒を表示するか')
    args = parser.parse_args()
    if not isfinite(args.seconds) or args.seconds <= 0:
        parser.error('表示する秒数は正の数を指定してください。')
    try:
        folder = choose(args.take, ROOT / 'recordings')
        folder = recover(folder, ROOT / 'logs' / 'vlog-recovered')
        print('記録', folder.name)
        report(tail(folder / 'moves.jsonl', args.seconds))
    except (OSError, ValueError, IndexError, TypeError, AttributeError, KeyError) as exc:
        sys.exit(str(exc))
