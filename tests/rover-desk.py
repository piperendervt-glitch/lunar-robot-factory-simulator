"""The page "Real rover" of the Earth test yard in a browser: driving over a delay,
tests, and their way back into the calculation. Needs `node build.mjs --qa`.
Arguments: ja, en, phone or linked; none runs all. PW_CHANNEL=chrome, SHOTS=folder."""
import os,sys,json,pathlib,subprocess,tempfile,time,re
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
shots=os.environ.get('SHOTS')
cases={'ja':('ja',1440,810,False),'en':('en',1100,680,False),'phone':('ja',390,780,True),'linked':('ja',1280,720,False)}
def visit(pw,case,address):
    lang,w,h,touch=cases[case]
    b=pw.chromium.launch(channel=os.environ.get('PW_CHANNEL'),args=['--use-angle=d3d11','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,accept_downloads=True,locale='ja-JP' if lang=='ja' else 'en-US')
    p=c.new_page();bad=[]
    p.on('pageerror',lambda e:bad.append(str(e)));p.on('console',lambda m:bad.append(m.text) if m.type=='error' else None)
    p.add_init_script("""localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')""")
    p.goto(address);p.wait_for_function('window.lab')
    if not address.endswith('#testyard'):
        p.evaluate('lab.home()')
        if p.evaluate('document.documentElement.lang')!=lang:p.evaluate("lab.cmd('lang')")
        p.locator('[data-key="homePage:more"]').click()
        p.locator('[data-key=testyard]').click()
    p.wait_for_function('globalThis.yardLab',timeout=60000);p.wait_for_function("document.getElementById('loading').hidden")
    def shot(n):
        if shots:p.screenshot(path=f'{shots}/rover-{case}-{n}.jpg',type='jpeg',quality=85)
    def do(k):p.evaluate('k=>yardLab.act(k)',k)
    def pick(k,v):p.evaluate("([k,v])=>{const n=document.querySelector(`[data-real=${k}]`);n.value=v;n.dispatchEvent(new Event(n.type==='range'?'input':'change',{bubbles:true}))}",[k,v])
    def side():
        if p.evaluate("document.querySelector('.eySide').hidden"):do('panel')
    side();do('tab:real');p.wait_for_timeout(400);shot('open');assert not p.locator('.eyTop [data-ey="real:stop"]').is_visible()
    over=p.evaluate("(()=>{const n=document.querySelector('[data-page=real]');return n.scrollWidth-n.clientWidth})()");assert over<=0,over
    cut=p.evaluate("[...document.querySelectorAll('.eyTabs button,[data-page=real] button')].filter(n=>n.offsetParent&&n.scrollWidth>n.clientWidth+1).map(n=>n.textContent)");assert not cut,cut
    return b,p,bad,shot,do,pick,side
def practice(pw,case):
    b,p,bad,shot,do,pick,side=visit(pw,case,(root/'play'/'qa.html').as_uri()+'?manual')
    assert p.evaluate("document.querySelector('[data-ey=\"real:linked\"]').disabled")
    do('real:practice');pick('trip',.8);p.wait_for_timeout(1500);assert p.evaluate('yardLab.desk.op.latest.state')=='ready'
    # The stop is there with the settings shut, too.
    do('panel');assert p.locator('.eyTop [data-ey="real:stop"]').is_visible();shot('drive');side()
    if case!='phone':
        p.locator('canvas.eyView').focus();p.keyboard.down('w');p.wait_for_timeout(350)
        # Moving on the screen before the rover has even heard of it.
        q=p.evaluate('[yardLab.desk.puppet.pos[0],yardLab.desk.faint.pos[0]]');assert q[0]>.02 and abs(q[1])<.005,q
        p.wait_for_timeout(2400);shot('ahead');q=p.evaluate('[yardLab.desk.puppet.pos[0],yardLab.desk.faint.pos[0],yardLab.desk.far.real.truth.pos[0]]');assert q[0]-q[1]>.3,q
        p.keyboard.press('Space');p.keyboard.up('w');p.wait_for_timeout(1800);assert p.evaluate("yardLab.desk.op.latest.why")=='order';shot('stopped')
        do('real:stop');p.wait_for_timeout(1200);assert p.evaluate('yardLab.desk.op.latest.state')=='ready'
    # The far side of the link never leaks: the driver's side holds reports only.
    assert p.evaluate("!('slip' in yardLab.desk.op.latest)&&!('pos' in yardLab.desk.op.latest)")
    p.evaluate('yardLab.freeze()')
    for programme,slope in [('straight',0),('turn',0),('even',8),('calm',0),('hook',0)]:
        pick('ground','sand');pick('programme',programme);pick('slope',slope);n=p.evaluate('yardLab.desk.runs.length');do('real:run')
        p.evaluate('yardLab.pass(9)');assert p.evaluate('yardLab.desk.runs.length')==n+1,(programme,p.evaluate('yardLab.desk.op.status(0)'))
    use=p.evaluate('yardLab.desk.runs.map(r=>r.use)');assert use==['fit','fit','check','fit','fit'],use
    for i in (2,4):do(f'real:use.{i}')
    shot('tests');assert p.evaluate("document.querySelector('[data-ey=\"real:apply\"]').disabled")
    t=time.time();do('real:fit');p.wait_for_function('!yardLab.desk.busy',timeout=120000);r=p.evaluate('yardLab.desk.result');print(case,f'values found in {time.time()-t:.1f} s',{q['key']:round(q['factor'],2) for q in r['found'] if q['clear']},'check',r['check'])
    assert r['good'] and abs(r['factors']['rover']['rpm']-.9)<.05 and abs(r['factors']['ground']['sand']['stiff']-.6)<.2
    p.evaluate("document.querySelector('[data-real-found]').scrollIntoView()");shot('found')
    over=p.evaluate("(()=>{const n=document.querySelector('[data-page=real]');return n.scrollWidth-n.clientWidth})()");assert over<=0,over
    with p.expect_download() as got:do('real:save.0')
    text=pathlib.Path(got.value.path()).read_text(encoding='utf-8-sig');assert text.startswith('# rover-test') and 'kind=standin' in text
    p.locator('[data-real-file]').set_input_files([{'name':'again.csv','mimeType':'text/csv','buffer':text.encode()},{'name':'other.csv','mimeType':'text/csv','buffer':b'a,b\n1,2\n'}])
    p.wait_for_function('yardLab.desk.runs.length===6');assert 'other.csv' in p.evaluate("document.querySelector('[data-real-say]').textContent")
    do('real:drop.5');do('real:fit');p.wait_for_function('!yardLab.desk.busy',timeout=120000);do('real:apply');do('real:practice')
    used=p.evaluate('[yardLab.used.rpm,yardLab.env.tuned.sand.stiff,yardLab.tuned.kind]');assert abs(used[0]-180)<10 and used[2]=='standin',used
    # It outlives the page, rests for another rover, and can be taken back.
    p.evaluate('yardLab.leave()');p.locator('[data-key=testyard]').click();p.wait_for_function('globalThis.yardLab',timeout=60000);assert p.evaluate('yardLab.used.rpm')==used[0]
    p.evaluate("()=>{const s=document.querySelector('[data-set=\"p.mass\"]');s.value=4;s.dispatchEvent(new Event('input',{bubbles:true}))}");assert p.evaluate('yardLab.used.rpm===200&&!yardLab.env.tuned')
    p.evaluate("()=>{const s=document.querySelector('[data-set=\"p.mass\"]');s.value=2.5;s.dispatchEvent(new Event('input',{bubbles:true}))}");assert p.evaluate('yardLab.used.rpm')==used[0]
    side();do('tab:real');shot('applied');do('real:undo');assert p.evaluate('yardLab.used.rpm===200&&!yardLab.env.tuned')
    assert not bad,bad[:3];b.close()
def linked(pw):
    with tempfile.TemporaryDirectory() as d:
        key=os.path.join(d,'key.txt');web,udp=8197,47897
        desk=subprocess.Popen(['node','serve-vr.mjs',str(web),'--rover','--qa','--no-open','--rover-port',str(udp),'--rover-key',key],cwd=root,stdout=subprocess.PIPE,text=True)
        rover=None
        try:
            for _ in range(2):print(desk.stdout.readline().strip())
            rover=subprocess.Popen(['node','rover/rover.mjs','--standin','--desk',f'127.0.0.1:{udp}','--key',key],cwd=root,stdout=subprocess.DEVNULL)
            b,p,bad,shot,do,pick,side=visit(pw,'linked',f'http://127.0.0.1:{web}/#testyard')
            assert not p.evaluate("document.querySelector('[data-ey=\"real:linked\"]').disabled")
            do('real:linked');p.wait_for_function("yardLab.desk.op.latest?.state==='ready'",timeout=15000)
            p.locator('canvas.eyView').focus();p.keyboard.down('w');p.wait_for_timeout(1500);p.keyboard.up('w');p.wait_for_timeout(700);x=p.evaluate('yardLab.desk.op.latest.odo[0]');assert x>.5,x;shot('driven');assert p.evaluate('yardLab.desk.op.status(performance.now()/1000).lost')<.05
            # A page that hangs for longer than 0.4 s sends nothing, so the rover stops. Letting go starts it again.
            p.keyboard.down('w');p.wait_for_timeout(500);p.evaluate('()=>{const t=performance.now();while(performance.now()-t<900);}');p.wait_for_timeout(200)
            assert p.evaluate('yardLab.desk.op.latest.why')=='link';p.keyboard.up('w');p.wait_for_function("yardLab.desk.op.latest.state==='ready'",timeout=5000)
            pick('programme','calm');do('real:run');p.wait_for_function('yardLab.desk.runs.length===1',timeout=15000)
            r=p.evaluate('({kind:yardLab.desk.runs[0].rec.kind,n:yardLab.desk.runs[0].rec.rows.length,d:yardLab.desk.runs[0].rec.hand.distance})');print('linked',r);assert r['kind']=='measured' and r['n']>150 and r['d'] is None
            rover.kill();p.wait_for_timeout(1800);assert p.evaluate("!yardLab.desk.op.status(performance.now()/1000).live");shot('silent')
            assert not bad,bad[:3];b.close()
        finally:
            if rover:rover.kill()
            desk.kill()
wanted=sys.argv[1:] or list(cases)
with sync_playwright() as pw:
    for case in wanted:
        linked(pw) if case=='linked' else practice(pw,case);print(case,'ok')
