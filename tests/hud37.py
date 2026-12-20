"""Exercise the controls and the local voice in Chrome. Optional project shot runner."""
import base64, json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

folder = Path('logs/rover38/hud')
env = dict(os.environ, PW_CHANNEL='chrome', PYTHONIOENCODING='utf-8')
subprocess.run(['node', 'tests/hud37.mjs', '--shots'], check=True, env=env)
url = Path(os.getenv('QA_HTML','play/qa.html')).resolve().as_uri() + '?manual'
takes = (Path('src/audio/voice', name+'.ogg') for name in ('battery-01','battery-any'))
take = next((path for path in takes if path.is_file()), None)
if take:
    data = 'data:audio/ogg;base64,' + base64.b64encode(take.read_bytes()).decode()
    # Only count playback of the actual take. Pass the URL to Chrome unchanged.
    monitor = """{
        const Native=window.Audio, target=""" + json.dumps(data) + """;
        window.batteryMedia=[]
        window.Audio=function(src){
            const player=new Native(src)
            if(src===target)for(const event of ['playing','ended','error']){
                player.addEventListener(event,()=>batteryMedia.push({
                    event, volume:player.volume, muted:player.muted,
                    at:player.currentTime, duration:player.duration
                }))
            }
            return player
        }
    }"""
point = """()=>{
 lab.cmd('pointForm')
 document.getElementById('to-x').value=0
 const y=document.getElementById('to-y')
 y.value=-12500
 y.dispatchEvent(new Event('input',{bubbles:true}))
}"""
atlas="""()=>{
 lab.atlas.focus({x:168,y:-244},100)
 lab.adapt()
 const c=document.querySelector('#mini canvas'),r=c.getBoundingClientRect()
 c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+r.width/2,clientY:r.top+r.height/2}))
}"""
if '--shots' in sys.argv:
    steps = [
        {'js': """()=>{lab.render(9);if(document.documentElement.lang!=='ja')lab.cmd('lang');lab.cmd('fleet')}"""},
        {'click':'#modal [data-section=rover0] > summary','shot':'fleet'},
        {'click':'#tabs [data-key="m:drive"]'},
        {'click':'#action [data-key=details35]','js':'lab.adapt()','shot':'instrument'},
        {'js':atlas,'wait':1800,'shot':'map'},
        {'js':'lab.atlas.toggle(false)'},
        {'js':point, 'wait':3200,'shot':'estimate'},
        {'world':'camera'},
        {'js':"""async()=>{
            lab.cmd('m:drive');lab.run(2)
            // Let the map explanation finish without advancing the rover.
            for(let i=0;i<160&&!document.querySelector('#transmission').textContent.includes('20%');i++){
                await new Promise(next=>setTimeout(next,150))
                lab.run(0)
            }
            lab.adapt()
            return [lab.w.t,lab.w.rovers[0].kwh,lab.w.history.at(-1)]
        }""",'shot':'low'},
        {'js':"""()=>{lab.cmd('fleet')}"""},
        {'click':'#modal [data-section=rover0] > summary','shot':'recovery'},
        {'js':"""()=>{lab.cmd('close');lab.cmd('lang');lab.adapt();lab.cmd('fleet')}"""},
        {'click':'#modal [data-section=rover0] > summary','shot':'fleet-en'}
    ]
    subprocess.run([sys.executable,'tests/shot.py',str(folder),json.dumps(steps)],check=True,env=env)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist'])
    for locale in ('ja-JP','en-US'):
        page=browser.new_page(locale=locale,offline=True,viewport={'width':1280,'height':720})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(12000)
        if take:
            page.add_init_script(monitor)
        page.add_init_script("""{
            window.calls=[]
            const say=speechSynthesis.speak.bind(speechSynthesis)
            speechSynthesis.speak=msg=>{
                calls.push([msg.text,msg.lang,msg.voice.localService])
                msg.addEventListener('start',()=>calls.push('start'))
                msg.addEventListener('end',()=>calls.push('end'))
                msg.addEventListener('error',e=>calls.push('error:'+e.error))
                say(msg)
            }
        }""")
        page.goto(url)
        page.wait_for_function('!!window.lab')
        page.evaluate('lab.render(9)')
        def click(key,scope='#tabs'):
            page.locator(f'{scope} [data-key="{key}"]:visible').first.click()
        def screen(key):
            assert page.evaluate('lab.modal')==key
            if key:
                assert page.locator('#modal .modal').evaluate("""e=>{
                    const tabs=document.getElementById('tabs')
                    return !tabs.closest('[inert]') && e.scrollWidth<=e.clientWidth+1 &&
                        e.getBoundingClientRect().bottom<=tabs.getBoundingClientRect().top
                }"""),key
        ja=locale.startswith('ja')
        for width,height in [(390,760),(844,390),(1280,720)]:
            page.set_viewport_size({'width':width,'height':height})
            click('power','#stats')
            screen('power')
            for k in ['production','fleet','earth','ops','fleet']:
                click(k)
                screen(k)
            page.locator('#modal [data-section=rover0] > summary').click()
            assert ('発電 ' if ja else 'Solar ') in page.locator('#modal').inner_text()
            for flag in (False,True):
                click('autoCharge:0','#modal')
                assert page.evaluate('lab.w.rovers[0].autoCharge') is flag
            click('m:drive')
            screen('')
        page.evaluate("()=>{lab.atlas.focus({x:168,y:-244},100);lab.adapt()}")
        page.locator('#mini .atlasPlot canvas').hover()
        expect(page.locator('#mini .atlasPlot output')).to_contain_text('往復できます' if ja else 'Enough for a round trip')
        page.keyboard.press('Escape')
        page.evaluate(point)
        expect(page.locator('#pointEstimate')).to_contain_text('片道分しかありません' if ja else 'Only enough charge for one way')
        assert not page.evaluate('lab.w.rovers[0].goal')
        click('point:xy','#modal')
        expect(page.locator('#toast')).to_contain_text('片道分しかありません' if ja else 'Only enough charge for one way')
        assert page.evaluate('lab.w.rovers[0].goal.y')==-12500
        page.evaluate("""w=>{
            const current=lab.w
            for(const k of Object.keys(current))delete current[k]
            Object.assign(current,w)
            lab.run(2)
        }""",json.loads((folder/'camera.json').read_text()))
        expect(page.locator('#toast')).to_contain_text('採掘ローバー 01 の電池が残り 20%' if ja else 'Mining rover 01 has 20%')
        page.wait_for_function("""()=>{lab.run(0);return document.querySelector('#transmission').textContent.includes('20%')}""",timeout=30000)
        caption = '採掘ローバー 01 の電池が残り 20% です。' if ja else 'Mining rover 01 has 20% battery remaining.'
        expect(page.locator('#transmission')).to_be_visible()
        expect(page.locator('#transmission')).to_contain_text(caption)
        voices=page.evaluate("""speechSynthesis.getVoices().filter(v=>v.localService&&/^(ja|en)/.test(v.lang)).map(v=>v.lang)""")
        if take:
            page.wait_for_function("batteryMedia.some(e=>e.event==='ended'||e.event==='error')")
            events=page.evaluate('batteryMedia')
            print(locale,caption,take.name,events,flush=True)
            assert [v['event'] for v in events]==['playing','ended'],events
            assert all(v['volume']>0 and not v['muted'] for v in events)
            assert events[-1]['at']==events[-1]['duration']>0
            assert page.evaluate('calls')==[]
        elif voices:
            page.wait_for_function("calls.length>1")
            assert page.evaluate("calls[0][2] && calls[0][0].includes('20%')")
            assert page.evaluate("calls[0][0].includes('01')")
            if locale in voices:
                assert page.evaluate("calls[0][1]")==locale
            if not page.evaluate("calls.includes('start')"):
                # Confirm the headless host cannot play a native utterance,
                # independently of the game's mixer and alert queue.
                assert page.evaluate("calls[1]")=='error:synthesis-failed'
                result=page.evaluate("""async()=>await new Promise(resolve=>{
                    const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang===calls[0][1])
                    const m=new SpeechSynthesisUtterance('01')
                    m.voice=voice;m.lang=voice.lang
                    m.onstart=()=>resolve('start')
                    m.onerror=e=>resolve(e.error)
                    speechSynthesis.speak(m)
                })""")
                assert result=='synthesis-failed',result
                print(locale,'Chrome local synthesis unavailable in standalone check')
        expect(page.locator('#transmission')).to_be_visible()
        click('fleet')
        page.locator('#modal [data-section=rover0] > summary').click()
        click('rescue:0:1:jump','#modal')
        assert page.evaluate("lab.w.maintenance.queue.some(j=>j.action==='jump'&&j.target==='rover0'&&j.actor==='rover1')")
        assert not errors,errors
        print(locale,'voices',voices,'speech',json.dumps(page.evaluate('calls')),flush=True)
        page.close()
    browser.close()
print('PASS bilingual tabs, automatic recharge, trip estimate, optional dispatch and battery report')
