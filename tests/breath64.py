"""Breath in the helmet with a pretend microphone, in a real browser.
After node build.mjs --qa:
python tests/breath64.py [--soft] [--html play/qa.html]

The microphone plays a sound file of breath made here (1.6 s out, 2.4 s
quiet). Checks the card, the meter, the sound that comes out, the film on the
visor, a refused microphone, and that the microphone is let go of at the end.
A real headset, its own noise filter and its delay are not covered.
"""
import argparse, math, os, random, struct, tempfile, wave
from pathlib import Path
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('--html', default='play/qa.html')
args.add_argument('--soft', action='store_true')
args.add_argument('--out', default='logs/breath64')
opt = args.parse_args()
out = Path(opt.out)
out.mkdir(parents=True, exist_ok=True)

rate, rng, low, data = 48000, random.Random(4), 0, bytearray()
for n in range(4 * rate):
    t = n / rate
    low += (rng.uniform(-1, 1) - low) * .08
    a = math.sin(math.pi * t / 1.6) if t < 1.6 else 0
    data += struct.pack('<h', int(32767 * (.35 * a * low + .0004 * rng.uniform(-1, 1))))
sound = Path(tempfile.mkdtemp()) / 'breath.wav'
with wave.open(str(sound), 'wb') as f:
    f.setnchannels(1), f.setsampwidth(2), f.setframerate(rate)
    f.writeframes(bytes(data))

# Listen to what goes to the speakers, and keep the streams that were opened.
TAP = """(()=>{const connect=AudioNode.prototype.connect;window.streams=[];window.asked=[]
 AudioNode.prototype.connect=function(to,...a){
  if(to instanceof AudioDestinationNode&&this instanceof AudioWorkletNode){
   const m=window.tap=this.context.createAnalyser();m.fftSize=2048;connect.call(this,m)}
  return connect.call(this,to,...a)}
 const open=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
 navigator.mediaDevices.getUserMedia=async c=>{asked.push(c);if(window.refuse)throw new DOMException('no','NotAllowedError');const s=await open(c);streams.push(s);return s}})()"""
# For some seconds: loudest output, highest meter, thickest film.
WATCH = """async secs=>{const end=performance.now()+1000*secs,b=new Float32Array(2048),r={rms:0,quiet:1,meter:0,film:0,flow:0}
 let drawn=0;const count=()=>{if(++drawn<6)requestAnimationFrame(count)};count()
 while(performance.now()<end||drawn<6){
  if(window.tap){tap.getFloatTimeDomainData(b);const v=Math.sqrt(b.reduce((s,x)=>s+x*x,0)/b.length);r.rms=Math.max(r.rms,v);r.quiet=Math.min(r.quiet,v)}
  r.meter=Math.max(r.meter,document.getElementById('breathLevel')?.value||0)
  r.flow=Math.max(r.flow,lab.u.helmet?.breath?.flow||0)
  if(window.helmetAir)r.film=Math.max(r.film,...helmetAir.film.mass)
  await new Promise(r=>setTimeout(r,20))}
 return r}"""
CLICK = "k=>document.querySelector(`[data-key=\"${k}\"]`).click()"

with sync_playwright() as sw:
    b = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), args=[
        '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader' if opt.soft else '--enable-gpu',
        '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={sound}'])
    page = b.new_page(viewport=dict(width=360, height=300), locale='ja-JP')
    page.set_default_timeout(170000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' or m.text.startswith('Breath') else None)
    page.add_init_script(TAP)
    page.goto(Path(opt.html).resolve().as_uri() + '#moonwalk')
    page.locator('.vrCard').wait_for()
    assert page.evaluate('()=>!asked.length'), 'the microphone is asked for only when it is chosen'
    page.locator('[data-key="vrDemo:more"]').click()
    page.locator('[data-key="breath:mic"]').click()
    page.wait_for_function("()=>document.getElementById('breathHeard')?.textContent==='息が聞こえています。'")
    audio = page.evaluate('()=>asked[0].audio')
    assert [audio[k] for k in ('echoCancellation', 'noiseSuppression', 'autoGainControl')] == [False] * 3
    page.wait_for_function("()=>document.getElementById('breathLevel').value>.5")
    card = page.evaluate(WATCH, 5)
    page.screenshot(path=str(out / 'card.png'))
    assert card['rms'] < 1e-4, ('nothing is played yet', card)
    page.evaluate(CLICK, 'vrDemo:more')
    page.evaluate(CLICK, 'vrDemo:flat')
    # With slow pictures the sound can be looked at only between two of them.
    walk = page.evaluate(WATCH, 40 if opt.soft else 10)
    page.screenshot(path=str(out / 'walk.png'))
    assert walk['flow'] > .4 and walk['rms'] > .005 and walk['quiet'] < 1e-3, walk
    # Software 3D draws less than one picture a second, too few for a full film.
    assert walk['film'] > (.01 if opt.soft else .1), walk
    # Automatic breath: the microphone is released, the sound goes on.
    page.evaluate(CLICK, 'breath:next')
    assert page.evaluate("()=>streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
    auto = page.evaluate(WATCH, 40 if opt.soft else 8)
    assert auto['flow'] > .3 and auto['rms'] > .002, auto
    assert not errors, errors[:4]
    # The button walks through microphone, automatic, none.
    page.evaluate('()=>{window.refuse=true}')
    page.evaluate(CLICK, 'breath:next')
    page.evaluate(CLICK, 'breath:next')
    page.wait_for_function("()=>asked.length===2&&document.querySelector('[data-key=\"breath:next\"]')?.textContent.includes('自動')")
    page.evaluate('()=>{window.refuse=false}')
    page.evaluate(CLICK, 'breath:next')
    page.evaluate(CLICK, 'breath:next')
    page.wait_for_function("()=>streams.at(-1).getTracks()[0].readyState==='live'")
    page.evaluate(CLICK, 'resetCam')
    page.wait_for_function("()=>streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
    assert len(errors) == 1 and 'NotAllowedError' in errors[0], errors
    b.close()
print('PASS 64 · microphone to helmet', {k: round(v, 3) for k, v in walk.items()}, 'automatic', round(auto['rms'], 3))
