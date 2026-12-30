"""The shuttle visit with a pretend headset in a real browser. After
node build.mjs --qa:   python tests/arrival96.py
Rides down, walks through bridge and hall, out of the lock and back in, and
through the tube to a home, across to another, then to both greenhouse types.
Reposition at distant junctions and operate the actual rails with A. Pictures of the left eye
go to logs/arrival96. A real headset is not covered."""
import base64, json, os, re, time
from pathlib import Path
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
 ('home-rear', """
   window.enterRoom=async(room,id)=>{
     await press(1,4)
     if(!T.pass||T.pass.out||T.pass.way.air(.7)!==1)throw Error('unpressurised '+room)
     if(!await until(()=>!T.pass&&T.inside?.door.room===room,18))
       throw Error('room '+JSON.stringify([room,id,at(),T.inside?.door.room,T.u.frame.prompt]))
     if(id&&T.inside.door.stop!==id)throw Error('wrong stop '+T.inside.door.stop)
     await run(.25)
   }
   window.stand=async pose=>{T.walk.put(T.u,pose);await run(.35)}
   window.rear=async()=>stand({x:0,y:10.5,z:0,yaw:Math.PI/2})
   window.hall=async()=>enterRoom('arrival-passage')
   window.nearPort=async id=>{
     const d=T.inside.scene.door(id),exit=T.inside.scene.exits.find(e=>e.id===id)
     const a=exit.rails[0],b=exit.rails[1],yaw=Math.atan2((a[1]+b[1])/2-d.y,(a[0]+b[0])/2-d.x)
     await stand({...d,yaw,x:d.x+.3*Math.cos(yaw),y:d.y+.3*Math.sin(yaw)})
   }
   window.front=at()
   // Walk under the landing from inside HOME, before pressing A.
   // Starting at the grips would skip the collision at y=8.1.
   await stand({x:0,y:5.6,z:0,yaw:Math.PI/2})
   src(0).gamepad.axes[3]=-1
   if(!await until(()=>T.walk.e.y>=10.5,12))throw Error('HOME aisle blocked '+at())
   src(0).gamepad.axes[3]=0
   await run(.35)
 """),
 ('passage', "await hall();await stand({...T.inside.scene.door('H10'),yaw:Math.PI})"),
 ('to-eleven', """
   const goal=T.inside.scene.door('H11'),stick=src(0).gamepad.axes
   stick[3]=-1
   for(let k=0;k<230&&T.walk.e.x>goal.x+.25;k++){
     go(.1)
     if(k%10===0)await new Promise(r=>setTimeout(r))
   }
   stick[3]=0
   await run(.3)
   if(far([goal.x,goal.y])>.6)throw Error('passage walk '+JSON.stringify([goal,at()]))
   await stand({...T.walk.e,yaw:Math.PI/2})
 """),
 ('eleven', "await enterRoom('home','H11')"),
 ('to-crop', "await rear();await hall();await nearPort('G4')"),
 ('crop', "await enterRoom('crop','G4')"),
 ('to-glass', "await stand({x:0,y:-18.95,z:0,yaw:-Math.PI/2});await hall();await nearPort('G9')"),
 ('glass', "await enterRoom('dome','G9')"),
 ('glass-rail', """
   const [x,y]=T.inside.exits.find(e=>e.to).rails[0]
   await stand({x,y:y+.62,z:T.walk.e.z,yaw:-Math.PI/2})
 """),
 ('to-office', """
   window.transferRoom=async(room,pressurised)=>{
     await press(1,4)
     if(!T.pass||T.pass.way.air(6)!==+pressurised)throw Error('lift air '+room)
     if(!await until(()=>!T.pass&&(T.inside?.door.room??null)===room,20))throw Error('lift '+JSON.stringify([room,T.inside?.door.room,at()]))
     await run(.4)
   }
   await hall();await nearPort('B1')
 """),
 ('office', "await enterRoom('office','B1')"),
 ('office-window', "await stand({...T.walk.e,yaw:0})"),
 ('office-floor', """
   const [a,b]=T.inside.scene.exits[1].rails
   await stand({x:(a[0]+b[0])/2,y:a[1]-.7,z:T.walk.e.z,yaw:Math.PI/2})
   await transferRoom(null,false)
 """),
 ('office-lift', """
   const {x,y,z}=T.walk.e
   await stand({x:x-.47,y,z,yaw:Math.PI})
   await transferRoom('office',true)
 """),
 ('to-kiln', """
   const [a,b]=T.inside.scene.exits[0].rails
   await stand({x:(a[0]+b[0])/2,y:a[1]+.7,z:T.walk.e.z,yaw:-Math.PI/2})
   await hall();await nearPort('B2')
 """),
 ('kiln', "await transferRoom('kiln',false);await stand({...T.walk.e,yaw:Math.PI})"),
 ('kiln-return', """
   const [a,b]=T.inside.scene.exits[0].rails
   await stand({x:(a[0]+b[0])/2,y:a[1]-.8,z:T.walk.e.z,yaw:Math.PI/2})
   await transferRoom('arrival-passage',true)
 """),
 ('to-ten', "await nearPort('H10')"),
 ('ten', "await enterRoom('home','H10');await stand({x:front[0],y:front[1],z:0,yaw:Math.PI/2})"),
 ('moon', "{const g=T.inside.scene.room.grip;T.walk.put(T.u,{x:g[0]-.6,y:T.walk.e.y,z:T.walk.e.z});await run(.3);await press(1,4);if(!await until(()=>!T.inside&&!T.pass))throw Error('home door');seen.push('moon')}"),
]
errors, began = [], time.time()

# Identify actual decoded buffers by the embedded bytes. Sound events alone
# do not catch two independent sources playing the same latch or hatch.
audio = root / 'src/audio'
clips = [audio / 'contact.ogg', *(audio / 'trial' / (name + '.ogg')
    for name in ('shuttle-rumble', 'shuttle-touchdown', 'shuttle-strut', 'doors', 'hatch'))]
clips.extend((audio / 'trial/ja').glob('shuttle-*.ogg'))
by_data = {base64.b64encode(c.read_bytes()).decode(): c.stem for c in clips}
listen = """(() => {
 const tracks=window.arrivalTracks=[], ids=new WeakMap(), clips=BY_DATA
 const starts=window.arrivalStarts={}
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
   if(ids.has(this.buffer)){
     const id=ids.get(this.buffer)
     tracks.push(id)
     starts[id]={loop:this.loop,when:args[0]??this.context.currentTime}
   }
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
    diag=bool(os.getenv('XR_REPORT'))
    p.goto((root / 'play/qa.html').as_uri() + ('?xrdiag=1' if diag else '')+'#arrival')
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
            # Inspect every rendered pixel including alpha while moving head and hand.
            checked=p.evaluate("""async()=>{
              const {gl,layer:{framebuffer,w,h}}=fakeHeadset
              const bytes=new Uint8Array(w*h*8),words=new Uint32Array(bytes.buffer)
              const initial={...P},hand=src(0).gripSpace.pose,rest={...hand}
              let count=0
              for(let i=0;i<160&&T.pass&&T.pass.t<5.35;i++){
                P.yaw=.4*Math.sin(i*.07); P.pitch=.3*Math.cos(i*.09)
                hand.y=rest.y+.36+.24*Math.sin(i*.15)
                go(.04)
                if(T.pass?.t>=.5){
                  if(T.u.frame.fade!==1)throw Error('Unexpected open visor '+T.pass.t)
                  const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
                  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer)
                  gl.readPixels(0,0,2*w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
                  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
                  for(let k=0;k<words.length;k++)if(words[k]!==0xff000000)
                    throw Error('Visor RGBA at '+[T.pass.t,k%(2*w),Math.floor(k/(2*w)),words[k].toString(16)])
                  count++
                }
                if(i%8===0)await new Promise(r=>setTimeout(r,1))
              }
              Object.assign(P,initial);Object.assign(hand,rest)
              return count
            }""")
            assert checked>=120,checked
            print('Opaque stereo frames checked',checked)
        p.evaluate('async()=>{' + js + '}')
        if name == 'bridge':
            tracks=p.evaluate('()=>arrivalTracks')
            effects=['shuttle-rumble','shuttle-touchdown','shuttle-strut','contact','doors','hatch']
            assert [t for t in tracks if t in effects]==effects,tracks
            assert len(tracks)==len(set(tracks))==8,tracks
            pa=[t for t in tracks if t not in effects]
            assert pa[0].startswith(('月面基地行き','shuttle-start')),tracks
            assert pa[1].startswith(('第三発着場','shuttle-landed')),tracks
            assert tracks.index('shuttle-strut')<tracks.index(pa[1])<tracks.index('contact'),tracks
            starts=p.evaluate('()=>arrivalStarts')
            assert [k for k in effects if starts[k]['loop']]==['shuttle-rumble'],starts
            delta=starts['shuttle-strut']['when']-starts['shuttle-touchdown']['when']
            assert .079<=delta<=.10,delta
            print('PASS stereo blackout, two announcements, six mechanical cues including one rumble loop')
        (out / (name + '.png')).write_bytes(base64.b64decode(p.evaluate('()=>fakeHeadset.picture(0)').split(',')[1]))
        print(name, round(time.time() - began, 1), flush=True)
    seen = p.evaluate('()=>seen')
    if diag:
        with p.expect_download(timeout=5000) as download:
            p.locator('#xrDiagnosticSave').evaluate('button=>button.click()')
        target=out/'vr-diagnostics.json'
        download.value.save_as(target)
        report=json.loads(target.read_text(encoding='utf8'))
        assert report['events'] and any(v['scene'] and v['left'] and v['right'] for v in report['segments'])
        print('PASS optional XR diagnostics download')
    b.close()
print(seen)
assert [x for x in seen if isinstance(x, str)] == ['bridge', 'out', 'bridge', 'home', 'moon'], seen
kinds = {e[:80] for e in errors}
print('errors', len(errors), kinds)
assert not [e for e in errors if 'texture units' not in e], errors[:5]
