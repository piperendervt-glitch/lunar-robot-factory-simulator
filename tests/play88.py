"""Records a visit with a pretend headset in a real browser, on the page's own
server, and checks what is on the disk. After node build.mjs --qa:

python tests/play88.py moves   walks in all four ways, enters a building, changes
                               the day, then plays the record again: every
                               picture must stand where it stood
python tests/play88.py vlog    same route, no microphone access, no sound file
python tests/play88.py replay FILE   only the second half of that, with the
                               moves.jsonl of an earlier visit
python tests/play88.py voice   clicks sounded at known moments must be found in
                               voice.wav at those moments, although the server
                               is shut down and started again meanwhile

A real headset, its microphone and the delay of its cable are not covered.
"""
import json, os, socket, subprocess, sys, tempfile, time, wave
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
mode = sys.argv[1]
motion = mode in ('vlog', 'replay')
out = root / ('logs/play88-vlog' if mode == 'vlog' else 'logs/play88')
out.mkdir(parents=True, exist_ok=True)
temp = Path(tempfile.mkdtemp())
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = s.getsockname()[1]

def serve():
    p = subprocess.Popen(['node', 'serve-vr.mjs', str(port), '--no-open', '--visit',
                          '--vlog' if motion else '--record', '--qa'], cwd=root,
                         env={**os.environ, 'LUNAR_RECORD_DIR': str(temp / 'r')}, stdout=subprocess.PIPE)
    p.stdout.readline()
    return p

# Beeps of 30 ms switched by the page's own clock, over a faint hiss.
BEEPS = """window.beeps=[];navigator.mediaDevices.getUserMedia=async c=>{(window.asked??=[]).push(c)
 const a=window.beeper=new AudioContext({sampleRate:48000}),d=a.createMediaStreamDestination(),o=a.createOscillator(),g=a.createGain()
 const b=a.createBuffer(1,48000,48000),x=b.getChannelData(0);for(let i=0;i<48000;i++)x[i]=.0003*(Math.random()*2-1)
 const n=a.createBufferSource();n.buffer=b;n.loop=true;n.connect(d);n.start()
 o.frequency.value=1000;g.gain.value=0;o.connect(g).connect(d);o.start();await a.resume()
 setInterval(()=>{g.gain.value=.3;beeps.push(performance.now());setTimeout(()=>{g.gain.value=0},30)},1370)
 return d.stream}"""
READY = '()=>lab.trial.entered&&lab.trial.ready'
# Pictures by hand: dt chosen, everything else as in the headset.
HAND = """async()=>{const H=fakeHeadset;H.manual=true;while(!H.step)await new Promise(r=>setTimeout(r,5))
 H.hands();H.clock=performance.now();window.P={yaw:0,pitch:0,x:0,y:0,z:0};H.pose=()=>P
 window.go=(dt=.05)=>{H.clock+=1000*dt;const f=H.step;H.step=null;f()}
 window.run=async(sec,each=()=>{},dt=.05)=>{for(let i=0;i<Math.round(sec/dt);i++){each(i*dt);go(dt);if(i%10===0)await new Promise(r=>setTimeout(r,0))}}
 window.src=i=>H.session.inputSources[i]
 window.press=async(i,b)=>{src(i).gamepad.buttons[b].pressed=true;await run(.15);src(i).gamepad.buttons[b].pressed=false;await run(.15)}
 window.until=async(ok,most=60)=>{for(let t=0;t<most;t+=.1){if(ok())return true;await run(.1);await new Promise(r=>setTimeout(r,15))}return false}}"""
WALK = """async()=>{const T=lab.trial,seen=[],hand0=[0,1].map(i=>({...src(i).gripSpace.pose}))
 const at=()=>[T.walk.e.x,T.walk.e.y],far=a=>+Math.hypot(T.walk.e.x-a[0],T.walk.e.y-a[1]).toFixed(2)
 if(!await until(()=>T.trial.stage==='foot'))throw Error('lock')
 for(let k=0;k<4;k++){
  const a=at(),m=T.vrOptions.mode,p={...P},stick=src(0).gamepad.axes
  if(m==='stick')await run(4,t=>{stick[3]=-1;P.yaw=p.yaw+.3*Math.sin(t)})
  if(m==='room')await run(4,t=>{P.z=p.z-.35*t;P.y=p.y+.02*Math.sin(9*t)})
  if(m==='arms')await run(4,t=>[0,1].forEach(i=>{src(i).gripSpace.pose.z=hand0[i].z+(i?1:-1)*.22*Math.sin(6*t)}))
  if(m==='feet')await run(6,t=>[0,1].forEach(i=>{const g=src(i);g.gamepad.buttons[0].pressed=true
   const q=(t/1.5+i*.5)%1;g.gripSpace.pose.z=hand0[i].z-.18*Math.sin(2*Math.PI*q);g.gripSpace.pose.y=hand0[i].y+.10*Math.max(0,Math.cos(2*Math.PI*q))}))
  stick[3]=0;for(const i of [0,1]){src(i).gamepad.buttons[0].pressed=false;Object.assign(src(i).gripSpace.pose,hand0[i])}
  await run(.6);seen.push([m,far(a)]);await press(0,3)
 }
 // Two snap turns, the visor, then a door of home 6, a look round and out.
 for(const x of [1,0,1,0]){src(1).gamepad.axes[2]=x;await run(.2)}
 const door=T.doors.find(d=>d.name[0]==='Home 6'),r=door.out,spot={x:r.x,y:r.y+1,z:r.z,yaw:r.yaw}
 T.log.mark('test-put',spot);T.walk.put(T.u,spot);await run(.5)
 await press(1,4);if(!await until(()=>T.inside&&!T.pass))throw Error('door '+JSON.stringify(T.pass&&{t:T.pass.t}))
 const a=at();await run(2,()=>{src(0).gamepad.axes[3]=-.8});src(0).gamepad.axes[3]=0;seen.push(['home',far(a)])
 const back=T.inside.door.back?.[0]||T.inside.scene.room.grip
 const q={x:back[0]-.6,y:a[1],z:T.walk.e.z};T.log.mark('test-put',q);T.walk.put(T.u,q);await run(.3)
 await press(1,4);if(!await until(()=>!T.inside&&!T.pass))throw Error('out '+back+at())
 // Another day: open the board, one month on, go.
 await press(0,5);await run(.2);src(0).gamepad.axes[2]=-1;await run(.1);src(0).gamepad.axes[2]=0;await run(.1);src(0).gamepad.axes[3]=-1;await run(.1);src(0).gamepad.axes[3]=0
 await press(1,4);await until(()=>lab.trial.u.frame.fade>=1,3);await until(()=>!lab.trial.jobs().length&&!(lab.trial.u.frame.fade>0),90)
 await run(1,()=>{src(0).gamepad.axes[3]=-1});src(0).gamepad.axes[3]=0
 return {seen,at:at()}}"""

def files():
    d = next((temp / 'r').iterdir())
    return d, (d / 'moves.jsonl').read_text(encoding='utf8')

began = time.time()
def replay(q, text):
    q.locator('[data-key="trial:record"]').click()
    q.add_script_tag(path=str(root / 'tests/play-replay.js'))
    q.evaluate('()=>{fakeHeadset.manual=true}')
    q.locator('[data-key="trial:vr"]').click()
    q.wait_for_function('()=>lab.trial.entered')
    r = q.evaluate('text=>replayVisit(text)', text)
    print('replayed', r, round(time.time() - began, 1), flush=True)
    assert r['frames'] == text.count('\n["f",') and r['off'] < 1e-3 and not r['eventMismatch'], r

server = serve()
errors = []
with sync_playwright() as sw:
    # The profile keeps the compiled shaders, which take longest.
    b = sw.chromium.launch_persistent_context(str(out / ('profile-' + mode)), headless=True, viewport=dict(width=900, height=900), locale='ja-JP',
        channel=os.getenv('PW_CHANNEL', 'chrome'), args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu',
        '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    def page(*scripts, head=None):
        p = b.pages[0] if b.pages else b.new_page()
        p.set_default_timeout(90000)
        p.on('pageerror', lambda e: errors.append(str(e)[:600]))
        p.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' and 'ERR_CONNECTION_REFUSED' not in m.text or m.text.startswith('Microphone') else None)
        p.add_init_script((root / 'tests/fake-headset.js').read_text(encoding='utf8') +
                          '\nlocalStorage.clear();fakeHeadset.width=320;fakeHeadset.height=340')
        if motion:
            p.add_init_script("""window.micAccess=[];
                for(const k of ['getUserMedia','enumerateDevices'])
                 navigator.mediaDevices[k]=async()=>{micAccess.push(k);throw Error('Vlog opened microphone')};
                """)
        for s in scripts:
            p.add_init_script(s)
        if head:
            p.add_init_script('window.filmDay=' + json.dumps(head.get('utc')))
        route = 'arrival' if head and head.get('visit') == 'arrival' else 'visit'
        response = p.goto(f'http://127.0.0.1:{port}/#{route}')
        if motion:
            assert response.headers.get('permissions-policy') == 'microphone=()'
        p.locator('.playRecord').wait_for()
        return p
    try:
        if mode == 'replay':
            text = Path(sys.argv[2]).read_text(encoding='utf8')
            replay(page(head=json.loads(text.splitlines()[0])), text)
            raise SystemExit
        p = page(*([BEEPS] if mode == 'voice' else []))
        if motion:
            p.locator('.playRecord[data-vlog]').wait_for()
            assert p.locator('#recordHeard,#recordLevel,[data-key^="trial:record-mic:"]').count() == 0
            assert p.evaluate('()=>micAccess') == []
        else:
            p.wait_for_function("()=>document.getElementById('recordHeard')?.textContent==='マイクに音が届いています。'")
        p.screenshot(path=str(out / f'card-{mode}.png'))
        if mode == 'voice':
            audio = p.evaluate('()=>asked[0].audio')
            assert [audio[k] for k in ('echoCancellation', 'noiseSuppression', 'autoGainControl', 'voiceIsolation')] == [False] * 4
            p.evaluate('()=>{fakeHeadset.rate=36}')
        p.locator('[data-key="trial:vr"]').click()
        if mode == 'voice':
            # The sign shown meanwhile says what the microphone does, and changes.
            for heard in ('false', 'true', 'false'):
                p.wait_for_timeout(400)
                p.evaluate('()=>{lab.trial.log.mic.state.heard=%s}' % heard)
        p.wait_for_function(READY)
        print('entered', round(time.time() - began, 1), flush=True)
        if mode in ('moves', 'vlog'):
            p.evaluate(HAND)
            walked = p.evaluate(WALK)
            print('walked', walked, round(time.time() - began, 1), flush=True)
            assert all(d > .5 for _, d in walked['seen']), walked
        else:
            p.wait_for_timeout(5000)
            server.kill(), server.wait()
            p.wait_for_timeout(4000)
            held = p.evaluate('()=>lab.trial.u.helmet.breath')
            server = serve()
            p.wait_for_timeout(5000)
            beeps = p.evaluate('()=>beeps')
            assert held is not None
        p.evaluate('()=>{fakeHeadset.manual=false;fakeHeadset.session.end();if(fakeHeadset.step)fakeHeadset.step()}')
        p.wait_for_function("()=>[...document.querySelectorAll('output.rideHelp')].some(o=>o.textContent.startsWith('記録を保存しました'))")
        p.screenshot(path=str(out / f'saved-{mode}.png'))
        d, text = files()
        lines = [json.loads(x) for x in text.splitlines()]
        assert lines[0]['v'] == 1 and lines[-1][2] == 'end', lines[-1]
        if motion:
            assert p.evaluate('()=>micAccess') == []
            assert lines[0]['vlog'] and lines[0]['voice'] is None
            assert [f.name for f in d.iterdir()] == ['moves.jsonl']
            assert all(x[0] != 'a' and not (x[0] == 'e' and x[2].startswith('mic')) for x in lines[1:])
            frames = [x for x in lines[1:] if x[0] == 'f']
            assert any(len(x[3]) == 7 and x[4] and x[5] and x[4][0] and x[5][0] for x in frames)
            assert any(x[i] and x[i][2] for x in frames for i in (4, 5))
        else:
            with wave.open(str(d / 'voice.wav')) as w:
                assert (w.getframerate(), w.getsampwidth(), w.getnchannels()) == (48000, 3, 1)
                sound, seconds = w.readframes(w.getnframes()), w.getnframes() / 48000
        if mode in ('moves', 'vlog'):
            # Alone in the browser, so that its share of the GPU is its own.
            (out / 'moves.jsonl').write_text(text, encoding='utf8')
            p.reload()
            p.locator('.playRecord').wait_for()
            replay(p, text)
            if motion:
                assert p.evaluate('()=>micAccess') == []
            assert len(list((temp / 'r').iterdir())) == 1, 'a visit with recording off leaves nothing'
        else:
            v = [int.from_bytes(sound[i:i + 3], 'little', signed=True) for i in range(0, len(sound), 3 * 11)]  # 11: never in step with the beep
            on, quiet = [], 99
            for i, x in enumerate(v):
                if abs(x) > 400000:
                    if quiet > 900: on.append(i * 11)
                    quiet = 0
                else: quiet += 1
            (temp / 'm.jsonl').write_text(text, encoding='utf8')
            late = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"""
              import {{readFileSync}} from 'node:fs';import {{readLog,clockOf}} from './src/play-lines.mjs'
              const c=clockOf(readLog(readFileSync({json.dumps(str(temp / 'm.jsonl'))},'utf8')).anchors)
              console.log(JSON.stringify({{at:{on}.map(c.at),lost:c.lost,latest:c.latest}}))"""], cwd=root))
            off = [min((t - k for k in beeps if t - k > -100), default=999) for t in late['at']]
            print('beeps', len(on), 'late by ms', [round(x) for x in off], 'lost', round(late['lost']), 'latest', round(late['latest']), 'seconds', round(seconds, 1))
            assert len(on) >= .9 * seconds / 1.37 - 2 and -5 <= min(off) and max(off) < 60, off
            assert seconds > 14, seconds
        assert not errors, errors[:4]
        print('PASS 88', mode, len(text) // 1024, 'KB', round(time.time() - began, 1), 's')
    except Exception:
        print('errors', errors[:5])
        raise
    finally:
        b.close()
        server.kill()
