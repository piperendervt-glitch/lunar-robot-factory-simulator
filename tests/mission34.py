"""Real-time production HTML. Observe native Chrome audio events and displayed frames."""
import base64
import json
import os
import statistics
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path("logs/34")
out.mkdir(exist_ok=True, parents=True)
game = Path("play/LunarRobotFactorySimulator.html").resolve()
audio = Path("src/audio")
text = {v['id']: v['text'] for v in json.loads((audio/'voice-script.json').read_text(encoding='utf8'))['lines']}
# Identify clips by the local Ogg stream header, never replace the decoder.
names = {base64.b64encode(path.read_bytes()[:72]).decode(): path.stem for path in audio.rglob('*.ogg')}
for name in text:
    path = audio/'voice'/(name+'.ogg')
    if path.exists():
        names[base64.b64encode(path.read_bytes()[:72]).decode()] = name
prefix = 'data:audio/ogg;base64,'
init = """(()=>{
 const Native=window.Audio, names="""+json.dumps(names)+"""
 const audio=[], played=[], frames=[], ended=[], loops=[], live=new Set()
 window.run34={audio,played,frames,ended,loops,live}
 // Steady effects play from decoded buffers. Note each start and what is still sounding.
 const tags=new WeakMap(), decode=AudioContext.prototype.decodeAudioData
 AudioContext.prototype.decodeAudioData=function(buffer,...rest){
  const id=names[btoa(String.fromCharCode(...new Uint8Array(buffer).subarray(0,72)))]
  return decode.call(this,buffer,...rest).then(decoded=>(tags.set(decoded,id),decoded))
 }
 const begin=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...a){
  const id=tags.get(this.buffer)
  loops.push(id);live.add(id)
  this.addEventListener('ended',()=>live.delete(id))
  return begin.apply(this,a)
 }
 window.Audio=function(src){
  const a=new Native(src),id=names[src.split(',')[1].slice(0,96)]
  audio.push({id,a})
  a.addEventListener('ended',()=>ended.push(id))
  a.addEventListener('playing',()=>{
   const active=audio.filter(v=>!v.a.paused)
   played.push({id,t:performance.now(),phase:document.querySelector('#phase')?.innerText,
    subtitle:document.querySelector('#subtitles')?.innerText,
    level:a.volume, music:active.find(v=>['surface','flight'].includes(v.id))?.a.volume,
    voices:active.filter(v=>/^(lesson|opening|event)-/.test(v.id)).map(v=>v.id)})
  })
  a.addEventListener('error',()=>{throw Error('audio error '+id)})
  return a
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-key=liftoff]'))run34.start=performance.now()
 },true)
 let submitted=false
 const gl=WebGL2RenderingContext.prototype, bind=gl.bindFramebuffer
 gl.bindFramebuffer=function(target,fb){
  if(this.canvas.id==='surface'&&!fb)submitted=true
  return bind.call(this,target,fb)
 }
 function paint(t){
  if(submitted){
   const scene=document.querySelector('#game')?.hidden?document.querySelector('#phase')?.innerText:'surface'
   if(scene&&run34.start)frames.push([t,scene])
   submitted=false
  }
  requestAnimationFrame(paint)
 }
 requestAnimationFrame(paint)
})()"""


def start(browser, path):
    page = browser.new_page(offline=True,locale='ja-JP',viewport={'width':1280,'height':720})
    page.set_default_timeout(30000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type=='error' else None)
    page.add_init_script(init)
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(path.as_uri())
    page.wait_for_selector('#home')
    return page


def press(key,scope='#hud'):
    page.locator(f'{scope} [data-key="{key}"]:visible').first.click()


def check(line,selector):
    expect(page.locator(selector)).to_contain_text(text[line],timeout=45000)
    page.wait_for_function('id=>run34.played.some(v=>v.id===id)',arg=line)
    print(line,page.locator(selector).inner_text(),flush=True)


def stats(values):
    return dict(n=len(values),mean=round(statistics.mean(values),2),median=round(statistics.median(values),2),
                p95=round(sorted(values)[int(.95*len(values))],2),max=round(max(values),2))


def results():
    data=page.evaluate("""()=>({frames:run34.frames,start:run34.start,played:run34.played,ended:run34.ended,loops:run34.loops,
        graphics:JSON.parse(localStorage['lrfs30.graphics']||'null')})""")
    (out/'playback.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
    voices=[v for v in data['played'] if v['id'].startswith(('lesson-','opening-','event-'))]
    for v in voices:
        assert v['voices']==[v['id']] and v['level']==.8,v
    assert any(v.get('music')==.45*.48 for v in voices)
    assert {v['id'] for v in data['played']} >= {'flight','surface','tip','assign','received'}
    assert set(data['loops']) >= {'engine','roar','traction','console'},data['loops']
    assert [v['id'] for v in voices]==[line for line in text if not line.startswith('event-')]+['event-teach'],voices
    frames=data['frames']
    for i,phase in enumerate(['夜間打ち上げ','点火','月遷移噴射','月に接近','降下軌道投入','格納庫を開放']):
        v=voices[i]
        assert v['id'] in data['ended'] and phase in v['phase'] and v['subtitle']==text[v['id']],v
        assert v['music']==.45*.48,v
    report={'browser':browser.version,'graphics':data['graphics'],
            'preparation':round((frames[0][0]-data['start'])/1000,3),
            'opening':[(v['id'],round((v['t']-frames[0][0])/1000,3),
                        round((v['t']-data['start'])/1000,3),v['phase']) for v in voices[:6]]}
    for key,surface in [('flight',False),('surface',True)]:
        report[key]=stats([b[0]-a[0] for a,b in zip(frames,frames[1:]) if (a[1]=='surface')==surface and (b[1]=='surface')==surface])
    (out/'frames.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(report,flush=True)


with sync_playwright() as pw:
    errors=[]
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=start(browser,game)
    press('liftoff')
    for n in range(1,7):
        check(f'opening-{n:02d}','#subtitles')
    page.wait_for_selector('#briefing')
    # Leave the purpose screen open across several HUD and mixer updates.
    # The flight music may continue, but the engine must stay off.
    page.wait_for_timeout(500)
    assert page.evaluate("""run34.audio.filter(v=>!v.a.paused).map(v=>v.id)""")==['flight']
    assert page.evaluate("""[...run34.live]""")==[]
    assert not page.evaluate("localStorage.getItem('lrfs30.world')")
    press('begin')
    for n in range(1,18):
        check(f'lesson-{n:02d}','#lesson .radioLine')
        if n==1:
            page.mouse.move(431,312)
            page.mouse.down()
            page.mouse.move(436,330,steps=4)
            page.mouse.up()
        elif n==2: press('inspect:rover:0','#markers')
        elif n==3: press('helm','#inspect')
        elif n in (4,6,8): press('point:'+{4:'A',6:'B',8:'H'}[n],'#markers')
        elif n in (5,7,9,10):
            expect(page.locator('#lesson h2')).to_contain_text({5:'下ろす',7:'上げる',9:'合わせる',10:'空ける'}[n],timeout=30000)
            press('tool:'+{5:'down',7:'up',9:'align',10:'dump'}[n])
        elif n==11: press('sieveOn')
        elif n==12: press('speed:1000')
        elif n==13: press('m:build')
        elif n==14: press('d:0')
        elif n==15:
            press('place')
            press('builderStart:0')
        elif n==16:
            press('power','#stats')
            assert page.locator('#modal .powerAdvanced').count()==0
            assert '焼結炉' in page.locator('#modal').inner_text()
            press('close')
        else:
            for _ in range(5):
                press('speed:1000')
                page.wait_for_function("""()=>document.querySelector('#lesson').hidden||
                  document.querySelector('#rates .sel')?.dataset.key==='speed:1'""", timeout=60000)
                if page.locator('#lesson').is_hidden(): break
    check('lesson-done','#transmission')
    check('event-teach','#transmission')
    results()
    press('notices')
    for line in ('lesson-done','event-teach'):
        expect(page.locator('.noticeRows')).to_contain_text(text[line])
    page.close()

    # Make a disposable copy in the workspace without the first lesson take.
    # The supplied asset and both built files stay intact.
    clip=prefix.encode()+base64.b64encode((audio/'voice/lesson-01.ogg').read_bytes())
    with tempfile.TemporaryDirectory(dir=out) as directory:
        missing=Path(directory).resolve()/'missing.html'
        data=game.read_bytes()
        assert clip in data
        missing.write_bytes(data.replace(clip,b''))
        page=start(browser,missing)
        press('liftoff')
        press('skip')
        expect(page.locator('#lesson .radioLine')).to_contain_text(text['lesson-01'])
        press('repeatVoice')
        assert not page.evaluate("run34.audio.some(s=>s.id==='lesson-01')")
        page.mouse.move(431,312)
        page.mouse.down()
        page.mouse.move(445,330,steps=4)
        page.mouse.up()
        check('lesson-02','#lesson .radioLine')
        page.close()
    assert not errors,errors
    print('PASS production flight, captions, 17 lessons, joint, unlock, notices and missing take')
    browser.close()
