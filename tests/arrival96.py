"""The shuttle visit with a pretend headset in a real browser. After
node build.mjs --qa:   python tests/arrival96.py
Rides down, walks through bridge and hall, out of the lock and back in, and
through the tube to a home, all with stick and grips. Pictures of the left eye
go to logs/arrival96. A real headset is not covered."""
import base64, io, json, os, re, sys, time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
out = root / 'logs/arrival96'
out.mkdir(parents=True, exist_ok=True)
hand = re.search(r'HAND = """(.*?)"""', (root / 'tests/play88.py').read_text(encoding='utf8'), re.S)[1]
STEPS = [
 ('seat', "await until(()=>T.trial.ready);await run(1)"),
 ('lean', "P.yaw=.5;P.z=-.2;P.x=.1;await run(.5)"),
 ('lap', "P.yaw=0;P.z=P.x=0;P.pitch=-.9;await run(.5)"),
 ('low', "P.pitch=-.1;for(let i=0;i<440;i++){go(.25);if(i%20===0)await new Promise(r=>setTimeout(r))}await run(.3)"),
 ('dust', "await until(()=>T.trial.frame.arrival.t>118.6)"),
 ('down', "await run(4)"),
 ('bridge', "if(!await until(()=>T.trial.stage==='foot'&&!T.pass))throw Error('bridge');P.pitch=0;await run(.5);seen.push(T.inside.door.room)"),
 ('sleeve', "{const a=at();src(0).gamepad.axes[3]=-1;src(0).gamepad.buttons[0].pressed=true;await run(12);src(0).gamepad.buttons[0].pressed=false;src(0).gamepad.axes[3]=0;await run(.3);const f=far(a);seen.push(f);if(!(f>15))throw Error('walked '+f)}"),
 ('hall', "room(0,47,0);await run(.4)"),
 ('out', "room(6.6,59.4,-Math.PI/2);await run(.3);await press(1,4);if(!await until(()=>!T.inside&&!T.pass))throw Error('lock');await run(.3);seen.push('out')"),
 ('sign', "{const o=T.arrivalDoor.out;T.walk.put(T.u,{x:o.x-.8*Math.cos(o.yaw),y:o.y-.8*Math.sin(o.yaw),z:o.z,yaw:o.yaw+Math.PI});await run(.4)}"),
 ('in', "await press(1,4);if(!await until(()=>T.inside&&!T.pass))throw Error('back in');await run(.3);seen.push(T.inside.door.room)"),
 ('tube', "room(0,76.6,0);await run(.3)"),
 ('home', "await run(2,()=>{src(0).gamepad.axes[3]=-1});src(0).gamepad.axes[3]=0;await press(1,4);if(!await until(()=>T.inside?.door.room==='home'&&!T.pass))throw Error('home '+JSON.stringify([at(),T.inside?.door.room,T.pass&&T.pass.t,T.jobs().length,T.u.frame.prompt]));await run(.3);seen.push(T.inside.door.room)"),
 ('moon', "{const g=T.inside.scene.room.grip;T.walk.put(T.u,{x:g[0]-.6,y:T.walk.e.y,z:T.walk.e.z});await run(.3);await press(1,4);if(!await until(()=>!T.inside&&!T.pass))throw Error('home door');seen.push('moon')}"),
]
errors, began = [], time.time()

# Identify actual decoded buffers by the embedded bytes. Sound events alone
# do not catch two independent sources playing the same latch or hatch.
audio = root / 'src/audio'
clips = [audio / 'contact.ogg', *(audio / 'trial' / (name + '.ogg')
    for name in ('shuttle-touchdown', 'doors', 'hatch'))]
clips.extend((audio / 'trial/ja').glob('shuttle-*.ogg'))
by_data = {base64.b64encode(c.read_bytes()).decode(): c.stem for c in clips}
listen = """(() => {
 const tracks=window.arrivalTracks=[], ids=new WeakMap(), clips=BY_DATA
 const decode=AudioContext.prototype.decodeAudioData, start=AudioBufferSourceNode.prototype.start
 AudioContext.prototype.decodeAudioData=function(data,...args){
   let id
   if(data.byteLength<=MAX_SIZE){
     const bytes=new Uint8Array(data);let str=''
     for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
     id=clips[btoa(str)]
   }
   const result=decode.call(this,data,...args)
   if(id)result.then(b=>ids.set(b,id),()=>{})
   return result
 }
 AudioBufferSourceNode.prototype.start=function(...args){
   if(ids.has(this.buffer))tracks.push(ids.get(this.buffer))
   return start.apply(this,args)
 }
 // No microphone or online voice. Exercise the local-only PA route.
 Object.defineProperty(window,'speechSynthesis',{value:{
   getVoices:()=>[{lang:'ja-JP',localService:true}],cancel(){},
   speak(u){tracks.push(u.text);setTimeout(()=>u.onend?.(),0)}
 }})
 window.SpeechSynthesisUtterance=function(text){this.text=text}
})()""".replace('BY_DATA',json.dumps(by_data)).replace('MAX_SIZE',str(max(c.stat().st_size for c in clips)))
with sync_playwright() as sw:
    b = sw.chromium.launch_persistent_context(str(out / 'profile'), headless=True, viewport=dict(width=900, height=900), locale='ja-JP',
        channel=os.getenv('PW_CHANNEL', 'chrome'), args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    p = b.new_page()
    p.set_default_timeout(150000)
    p.on('pageerror', lambda e: errors.append(str(e)[:600]))
    p.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' or 'texture units' in m.text else None)
    p.add_init_script(path=str(root / 'tests/fake-headset.js'))
    p.add_init_script(listen)
    p.add_init_script('localStorage.clear();fakeHeadset.width=900;fakeHeadset.height=940')
    p.goto((root / 'play/qa.html').as_uri() + '#arrival')
    p.locator('[data-key="trial:vr"]').click()
    p.wait_for_function('()=>lab.trial.entered')
    print('entered', round(time.time() - began, 1), flush=True)
    p.evaluate(hand)
    p.evaluate("""()=>{const T=window.T=lab.trial;window.seen=[];window.at=()=>[T.walk.e.x,T.walk.e.y]
      window.far=a=>+Math.hypot(T.walk.e.x-a[0],T.walk.e.y-a[1]).toFixed(2)
      window.room=(x,y,a)=>{const s=T.inside.scene,[X,Y,Z]=s.out(x,y,0);T.walk.put(T.u,{x:X,y:Y,z:Z,yaw:s.door().yaw+a})}}""")
    for name, js in STEPS:
        if name == 'bridge':
            p.evaluate("""async()=>{if(!await until(()=>!!T.pass,12))throw Error('no docking')}""")
            for at in (.56, 1.4, 2.8, 4.28, 5.1):
                closed = p.evaluate("""async t=>{
                  for(let i=0;i<90&&T.pass&&T.pass.t<t;i++){
                    go(.025);if(i%10===0)await new Promise(r=>setTimeout(r,1))
                  }
                  return T.pass?.t>=t&&T.u.frame.fade===1
                }""",at)
                assert closed, at
                for eye in (0, 1):
                    shot=p.evaluate('(eye)=>fakeHeadset.picture(eye)',eye)
                    rgb=Image.open(io.BytesIO(base64.b64decode(shot.split(',')[1]))).convert('RGB')
                    assert rgb.getbbox() is None, (at,eye,rgb.getbbox())
        p.evaluate('async()=>{' + js + '}')
        if name == 'bridge':
            tracks=p.evaluate('()=>arrivalTracks')
            assert [t for t in tracks if t in ('shuttle-touchdown','contact','doors','hatch')]==[
                'shuttle-touchdown','contact','doors','hatch'],tracks
            assert len(tracks)==len(set(tracks))==6,tracks
            assert tracks[0].startswith(('月面基地行き','shuttle-start')),tracks
            assert tracks[2].startswith(('第三発着場','shuttle-landed')),tracks
            print('PASS stereo blackout, 2 distinct announcements, 4 individual mechanical cues')
        (out / (name + '.png')).write_bytes(base64.b64decode(p.evaluate('()=>fakeHeadset.picture(0)').split(',')[1]))
        print(name, round(time.time() - began, 1), flush=True)
    seen = p.evaluate('()=>seen')
    b.close()
print(seen)
assert [x for x in seen if isinstance(x, str)] == ['bridge', 'out', 'bridge', 'home', 'moon'], seen
kinds = {e[:80] for e in errors}
print('errors', len(errors), kinds)
assert not [e for e in errors if 'texture units' not in e], errors[:5]
