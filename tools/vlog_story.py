"""An after-the-fact Japanese conversation, timed from the visit's own events.
No text in a recording is ever copied into a TTS prompt. A cue only selects
a local exchange. Times here are editing choices, in seconds on the movie.
"""
from bisect import bisect_right
import hashlib
import json
import math

# The second speaker knows the traveller well. She is on the other end
# of the link, so she sees the view but cannot touch things in the room.
SCENES = {
    'opening': ('P 今日さ、私が黙ってても、切らないでね。',
                'N うん。私も今、みかんむいてるし。',
                'P もう二個目？',
                'N ……三個目。'),
    'out': ('P ……あ、開いた。ちょっと、どきどきする。',
            'N うん。私まで息止めてた。',
            'P そっちは、普通に吸っててよ。'),
    'ride': ('N ねえ、私とドライブするの、いつぶり？',
             'P あの、海のほう行ったときじゃない？',
             'N ああ。駐車場で二人とも寝た日だ。'),
    'tour-slope': ('P 靴の中に砂入った気がする。',
                   'N そこまで来て？',
                   'P うん。家から連れてきたかも。'),
    'tour-works': ('P ここ、朝いちばんに鍵開ける人、ちょっと楽しそう。',
                   'N あんた昔から、誰もいない学校とか好きだったよね。'),
    'tour-rail': ('N 踏切の音、そっち聞こえる？',
                  'P あ、今、頭の中で鳴った。'),
    'tour-diggers': ('P 私、こういうの、ずっと見ちゃう。',
                     'N 知ってる。駅前の工事、終わったとき寂しがってたもん。'),
    'tour-hall': ('N ここで声出したら、すごい響きそうだね。',
                  'P ね。……って、そっちにしか聞こえないか。',
                  'N うん。独り占め。'),
    'tour-domes': ('P あ、緑。……急にサンドイッチ食べたい。',
                   'N レタス、ばりばりのやつ？',
                   'P そう。食べると、後ろから全部出るやつ。'),
    'tour-terraces': ('N 月に来ても、坂道ばっかだねえ。',
                      'P 実家のほうが、まだきついよ。'),
    'tour-first': ('P 一人でここ来たら、私、何日もつかな。',
                   'N 一日目の夜、絶対電話かけてくる。',
                   'P 今もう、かけてるしね。'),
    'tour-wheels': ('P ね、車輪ひとつ、いくらぐらいすると思う？',
                    'N ベランダに置くのはやめてね。',
                    'P まだ何も言ってない。'),
    'tour-hill': ('P 上まで行ったら、ちょっと黙って見てよ。',
                  'N うん。……私も、手ぇ止めた。'),
    'loop': ('P もうちょっとだけ、付き合ってくれる？',
             'N そのつもりで、お茶いれ直したよ。'),
    'tour-driver': ('N そっちから、なんか送ってよ。',
                    'P 何がいい？',
                    'N えー……石。文鎮にするから、平たいの。'),
    'tour-homes': ('P 住むなら、端っこの部屋がいいな。',
                   'N 朝、玄関まで遠くて、ぜったい後悔するよ。'),
    'tour-tanks': ('N あのオレンジ、うちのお弁当箱と同じ色。',
                   'P まだ使ってるの？',
                   'N うん。ふた、ちょっと閉まんないけど。'),
    'tour-pads': ('P 誰か迎えに来てくれるのって、なんかいいよね。',
                  'N 帰ってくる日、ちゃんと空けてるよ。'),
    'tour-lander': ('P こっちで見送る側になるの、ちょっと変な感じ。',
                    'N 私、そっち側で手、振りたいなあ。'),
    'tour-sun': ('N 夕方みたいな光だね。',
                 'P ね。帰りにスーパー寄んなきゃ、って一瞬思った。'),
    'tour-control': ('P あそこの窓から私のこと、見えてんのかな。',
                     'N あ、今ちょっと、背筋伸ばしたでしょ。'),
    'tour-earth': ('P ねえ。そっち、今、窓の外どんな感じ？',
                   'N 洗濯物。あと、隣の猫。',
                   'P ……そっちもちょっと見たいな。'),
    'tour-road': ('N ちょっと眠くなってきた。',
                  'P 車の揺れ、そっちにまで行くの？'),
    'tour-print': ('P 壁の模様、ワッフルみたい。',
                   'N さっきから、お腹すいてるでしょ。'),
    'home': ('P なんだろ。ここ入ったら、靴脱ぎたくなった。',
             'N ただいまって、言っていいよ。',
             'P ……ただいま。',
             'N おかえり。'),
    'office': ('P こういう部屋ってさ、誰の席か、コップで分かるよね。',
               'N あんたの、持つとこ欠けた、青いやつね。'),
    'control': ('P ここで夜勤だったら、窓の前から動かないかも。',
                'N 私なら、あそこに椅子ずるずる持ってく。',
                'P 一緒に怒られよっか。'),
    'works': ('P あのさ、私の声、変じゃない？',
              'N いつも通り。眠いときの、ちょっと小さい声。'),
    'dome': ('P ……あ、ここ、好き。',
             'N 急に声ちっちゃくなったね。',
             'P なんか、図書館に入ったときみたいな。',
             'N じゃ、私も小さい声にする。'),
    'crop': ('N そういえば、うちのバジル、また芽が出たよ。',
             'P えっ、あの、もう棒だけだったやつ？',
             'N そう。写真、あとで送る。'),
    'closing': ('P じゃ、そろそろ切るね。',
                'N うん。……あ、待って。今日の晩ごはん、決めた？',
                'P まだ。……このまま話そっか。'),
}
ROOMS = {'home', 'dome', 'crop', 'control', 'works', 'office'}


def event_fields(item):
    # play-log.mjs deliberately writes the tracking marker without a payload.
    if len(item) == 3 and item[2] == 'tracking-resumed':
        return item[1], item[2], None
    if len(item) != 4 or not isinstance(item[2], str):
        raise ValueError('Invalid event in motion recording.')
    return item[1], item[2], item[3]


def scan(path):
    """Read one frame at a time. Never use a historic mic take by accident."""
    sha = hashlib.sha256()
    first = last = None
    frames = left = right = 0
    events, pending = [], []
    last_item = None
    with path.open('rb') as stream:
        header = stream.readline()
        sha.update(header)
        h = json.loads(header)
        if h.get('v') != 1 or h.get('visit') != 'tour' or h.get('vlog') is not True or h.get('voice') is not None:
            raise ValueError('Use the motion-only visit recorded with start-vr-trial.cmd.')
        for row in stream:
            sha.update(row)
            if not row.endswith(b'\n'):
                raise ValueError('Incomplete log. Wait until the recording is saved.')
            item = json.loads(row)
            last_item = item
            if item[0] == 'f':
                _, now, _, pose, lhand, rhand, _ = item
                if not math.isfinite(now) or (last is not None and now < last):
                    raise ValueError('Invalid clock in the recording.')
                if first is None:
                    first = now
                last = now
                # Events preceding a pose belong to that pose, just as in
                # readLog / replayVisit. A browser's callback clock can
                # differ from the runtime's predicted display timestamp.
                events.extend((now,key,data) for key,data in pending)
                pending.clear()
                frames += 1
                left += int(bool(lhand and lhand[0]))
                right += int(bool(rhand and rhand[0]))
            elif item[0] == 'e':
                now, key, data = event_fields(item)
                if key in ('trial', 'room', 'door-in', 'door-out', 'day', 'room-failed'):
                    pending.append((key, data))
            else:
                raise ValueError('Unexpected data in the motion-only recording.')
    if frames < 2 or last <= first or last_item[0] != 'e' or last_item[2] != 'end':
        raise ValueError('No completed take. Leave VR with B twice and wait for the saved message.')
    return dict(seconds=(last-first)/1000, frames=frames, left=left, right=right,
                digest=sha.hexdigest(), events=[((t-first)/1000,k,d) for t,k,d in events])


def duration(text, role):
    # Leave room for pauses. The final edit measures the actual decoded MP3.
    return max(1.0, .35 + len(text) / (5.0 if role == 'player' else 5.7))


def script(take, start, length):
    """Scene cuts are hard limits. Do not fill the quiet between landmarks."""
    stops = [length - .35]
    ideas = []
    if start == 0:
        ideas.append((1.35, 'opening'))
    for at, code, data in take['events']:
        t = at - start
        if not 0 <= t < length:
            continue
        if code in ('door-in', 'door-out', 'day', 'room-failed'):
            stops.append(t - .25)
        elif code == 'room' and data in ROOMS:
            ideas.append((t+4.6, data))
        elif code == 'trial':
            kind = data.get('type')
            if kind in ('grab','release'):
                stops.append(t - .25)
            elif kind == 'out':
                ideas.append((t+1.5,'out'))
            elif kind == 'depart':
                ideas.append((t+1.4,'ride' if data.get('leg') == 0 else 'loop'))
            elif kind == 'say' and data.get('id') in SCENES:
                ideas.append((t+.65,data['id']))
    if length > 42 and start+length >= take['seconds']-.04:
        ideas.append((length-17,'closing'))
    stops.sort()
    lines, seen = [], set()
    next_slot = 0
    for t, key in sorted(ideas):
        if key in seen or t < next_slot or t >= stops[-1]:
            continue
        # A brief visit can end before the door has finished opening.
        if key in ROOMS and bisect_right(stops,t-4.6) != bisect_right(stops,t):
            continue
        until = min(stops[bisect_right(stops,t)], t+24)
        block = []
        at = t
        for i, turn in enumerate(SCENES[key]):
            role = 'player' if turn[0]=='P' else 'navigator'
            text = turn[2:]
            block.append(dict(id=f'{key}-{i+1:02}', group=key, role=role, text=text,
                              at=round(at,3), until=round(until,3)))
            at += duration(text,role) + (.48 if role=='player' else .40)
        if at > until:
            continue
        seen.add(key)
        lines.extend(block)
        next_slot = at + (5 if key=='opening' else 10)
    if not lines and length >= 6:
        lines=[dict(id='short-01',group='short',role='player',text='ね、見えてる？',at=.65,until=round(length-.25,3)),
               dict(id='short-02',group='short',role='navigator',text='うん。見えてるよ。',at=2.9,until=round(length-.25,3))]
    for j,line in enumerate(lines[:-1]):
        if lines[j+1]['group'] != line['group']:
            line['until'] = min(line['until'], round(lines[j+1]['at']-.4,3))
    return dict(version=1, record=take['digest'], start=start, seconds=length, lines=lines)
