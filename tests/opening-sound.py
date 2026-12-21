"""The first flight in the built game, in real time: which sound plays at which moment.

Run python tests/opening-sound.py from the repo root after node build.mjs. It takes about two minutes.
The page's own decoder and mixer stay in place. The test only notes what the game starts and stops.
"""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

game = Path("play/LunarRobotFactorySimulator.html").resolve()
audio = Path("src/audio")
# A clip is known by the head of its Ogg stream, which carries a serial number of its own.
names = {base64.b64encode(path.read_bytes()[:72]).decode(): path.stem for path in sorted(audio.rglob('*.ogg'))}
effects = [path.stem for path in audio.glob('*.ogg')]
assert len({base64.b64encode((audio/(name+'.ogg')).read_bytes()[:72]) for name in effects}) == len(effects)

init = """(()=>{
 const names="""+json.dumps(names)+""", Native=window.Audio
 const log=[], live=new Set(), elements=[], contexts=[]
 window.heard={log,live,elements,contexts}
 const Context=window.AudioContext
 window.AudioContext=function(...a){const c=new Context(...a);contexts.push(c);return c}
 window.AudioContext.prototype=Context.prototype
 const note=(ev,id,more)=>log.push({t:performance.now(),ev,id,...more})
 window.Audio=function(src){
  const a=new Native(src), id=names[src.split(',')[1].slice(0,96)]
  elements.push({id,a})
  a.addEventListener('playing',()=>note('element',id,{level:a.volume,loop:a.loop}))
  a.addEventListener('error',()=>{throw Error('audio error '+id)})
  return a
 }
 window.Audio.prototype=Native.prototype
 const tags=new WeakMap(), params=new WeakMap()
 const decode=AudioContext.prototype.decodeAudioData
 AudioContext.prototype.decodeAudioData=function(buffer,...rest){
  const id=names[btoa(String.fromCharCode(...new Uint8Array(buffer).subarray(0,72)))]
  return decode.call(this,buffer,...rest).then(decoded=>(tags.set(decoded,id),decoded))
 }
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(to,...rest){
  if(this instanceof AudioBufferSourceNode&&to.gain)params.set(to.gain,tags.get(this.buffer))
  return connect.call(this,to,...rest)
 }
 const start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop
 AudioBufferSourceNode.prototype.start=function(...a){
  const id=tags.get(this.buffer)
  live.add(this);note('loop',id,{loop:this.loop,seconds:this.buffer.duration})
  this.addEventListener('ended',()=>live.delete(this))
  return start.apply(this,a)
 }
 AudioBufferSourceNode.prototype.stop=function(when){
  note('stop',tags.get(this.buffer),{fade:when-this.context.currentTime})
  return stop.call(this,when)
 }
 const target=AudioParam.prototype.setTargetAtTime
 AudioParam.prototype.setTargetAtTime=function(value,...rest){
  if(params.has(this))note('level',params.get(this),{level:value})
  return target.call(this,value,...rest)
 }
})()"""

with sync_playwright() as pw:
    errors = []
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport={'width': 1280, 'height': 720})
    page.set_default_timeout(30000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
    page.add_init_script(init)
    page.goto(game.as_uri())
    page.wait_for_selector('#home')
    page.locator('#hud [data-key="liftoff"]:visible').first.click()
    page.wait_for_selector('#briefing', timeout=150000)
    # Stay on the purpose screen across several mixer updates.
    page.wait_for_timeout(1500)
    log = page.evaluate('heard.log')
    still = page.evaluate("""({loops:heard.live.size,contexts:heard.contexts.map(c=>c.state),
      elements:heard.elements.filter(v=>!v.a.paused&&!v.a.ended).map(v=>v.id)})""")
    browser.close()

Path('logs').mkdir(exist_ok=True)
Path('logs/opening-sound.json').write_text(json.dumps(log, ensure_ascii=False), encoding='utf8')
assert not errors, errors
start = min(e['t'] for e in log)
for e in log:
    e['t'] = round((e['t'] - start) / 1000, 2)
loops = [e for e in log if e['ev'] == 'loop']
stops = [e for e in log if e['ev'] == 'stop']
plays = [e for e in log if e['ev'] == 'element']
flight = ('separation', 'fairing', 'release', 'attitude', 'gear', 'touchdown', 'received')
order = [e['id'] for e in plays if e['id'] in flight]
print('loops', [(e['id'], e['t']) for e in loops])
print('single sounds', [(e['id'], e['t']) for e in plays if e['id'] in flight])

# Every burn is heard through the structure. Only the first one, in air, has a roar.
assert {e['id'] for e in loops} == {'engine', 'roar'}, loops
assert all(e['loop'] and e['seconds'] > 3.5 for e in loops), loops
burns = [e for e in loops if e['id'] == 'engine']
roars = [e for e in loops if e['id'] == 'roar']
assert len(burns) >= 5 and len(roars) == 1, (burns, roars)
assert abs(roars[0]['t'] - burns[0]['t']) < .3, (roars, burns[0])
# The roar is at the effects setting on the pad and only falls while the vehicle climbs.
levels = [e['level'] for e in log if e['ev'] == 'level' and e['id'] == 'roar']
assert abs(levels[0] - .65) < .01 and levels[-1] == 0, levels
assert all(b <= a + 1e-9 for a, b in zip(levels, levels[1:])), levels
assert sorted(set(levels))[1] < .65 * .01, levels
separation = next(e['t'] for e in plays if e['id'] == 'separation')
roar_end = next(e['t'] for e in stops if e['id'] == 'roar')
assert roars[0]['t'] + 8 < roar_end < separation, (roars, roar_end, separation)
# A burn ends over a short fade, never by a cut.
assert stops and all(.2 < e['fade'] < .5 for e in stops), stops
assert len([e for e in stops if e['id'] == 'engine']) == len(burns)
# Each event of the flight has its own recording, in the order of the flight.
assert order == ['separation', 'fairing', 'release', 'attitude', 'attitude', 'attitude',
                 'gear', 'touchdown', 'received'], order
assert all(e['level'] == .65 for e in plays if e['id'] in flight)
# The pads meet the ground as the landing engine stops. The console confirms it afterwards.
contact = [e['t'] for e in stops if e['id'] == 'engine'][-1]
touchdown, received = (next(e['t'] for e in plays if e['id'] == name) for name in ('touchdown', 'received'))
assert abs(touchdown - contact) < .25 and touchdown < received < touchdown + .6, (contact, touchdown, received)
# No sound of the rover or of the control desk stands in for the rocket.
others = {e['id'] for e in plays} - set(flight)
assert all(name in ('flight', 'title', 'select') or name.startswith('opening-') for name in others), others
# On the purpose screen only the score is left. The one audio graph was allowed
# to run by the first click, under the browser's normal autoplay rule.
assert still == {'loops': 0, 'contexts': ['running'], 'elements': ['flight']}, still
print('PASS first flight: burn and roar loops, roar fading with the air, nine single sounds in order, silence at the purpose screen')
