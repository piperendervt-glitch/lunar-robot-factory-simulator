"""Exercise the strip, approval, construction, failure and recovery through actual controls."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

out = Path('logs/mapping100/resume')
out.mkdir(parents=True, exist_ok=True)
target = Path(sys.argv[1] if len(sys.argv)>1 else 'play/qa.html').resolve()
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--disable-background-networking','--ignore-gpu-blocklist'])
 page=b.new_page(offline=True,locale='ja-JP',viewport={'width':1440,'height':900})
 errors=[]
 page.set_default_timeout(60000)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("""localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')""")
 page.goto(target.as_uri()+'?manual&easy',timeout=90000)
 ev=page.evaluate
 desk=page.locator('#groundDesk')
 def key(token):
  page.locator(f'[data-key="{token}"]:visible').first.click()
 def section(name='gmGrid'):
  d=desk.locator(f'[data-section={name}]')
  if not d.evaluate('e=>e.open'):
   d.locator('summary').click()
  return d
 def action(value):
  desk.locator(f'[data-map="works:{value}"]').click()
 def tick(n):
  ev("""end=>{while(lab.w.t<end-.01){
    const t=lab.w.t
    lab.run(Math.min(end-t,300))
    if(lab.w.t<=t)throw Error('Clock stopped')
   }}""",ev('lab.w.t')+n)
  page.wait_for_function('()=>{lab.run(0);return lab.shown.t===lab.w.t}')
  assert not errors,errors
 def shot(label):
  page.screenshot(path=out/(label+'.png'))
  print('captured',label,flush=True)
  assert not errors,errors
 def model(label):
  key('surveyView:feed:'+feed)
  assert ev('lab.u.surveyFocus')=='feed:'+feed
  ev('lab.render()')
  page.wait_for_timeout(400)
  ev('lab.render()')
  shot(label)
  ev("lab.cmd('detail:groundMap');lab.run(0)")
  section()
 try:
  ev("lab.quality('high',{});lab.home()")
  key('homePage:visit')
  key('startBase:survey')
  desk.wait_for()
  section('gmBuild')
  action('assemble')
  tick(1802)
  assert ev('lab.w.mapping.stock.some(c=>c.local===3)')
  section()
  action('strip:demo')
  tick(1800)
  area=str(ev('lab.w.mapping.areas.at(-1).id'))
  assert ev('lab.w.mapping.areas.at(-1).t>0')
  section().scroll_into_view_if_needed()
  shot('01-survey')
  action('feed:'+area+':poles')
  tick(3500)
  feed=str(ev('lab.w.mapping.feeds[0].id'))
  assert ev('lab.w.mapping.feeds[0].posts.length===1')
  model('02-install')
  tick(4100)
  assert ev('lab.w.mapping.feeds[0].net>0')
  model('03-live')
  action('cut:'+feed+':1')
  tick(90)
  assert ev("lab.w.mapping.tenders[0].job?.kind==='line'")
  section().locator('[data-map="works:monitor:'+feed+'"]').scroll_into_view_if_needed()
  shot('04-dispatched')
  tick(250)
  model('05-service')
  tick(1250)
  assert ev('lab.w.mapping.feeds[0].repairs===1&&lab.w.mapping.feeds[0].net>0')
  action('beam:'+str(ev('lab.w.mapping.worms[0].id')))
  tick(5)
  print('beam',ev('lab.w.mapping.laser'),flush=True)
  assert ev('lab.w.mapping.laser.on&&lab.w.mapping.laser.net>0')
  section().locator('[data-map="works:beam:0"]').scroll_into_view_if_needed()
  shot('06-restored')
  action('beam:0')
  tick(5)  # The light-time delay also applies to the stop command.
  assert ev('!lab.w.mapping.laser.on&&!lab.w.mapping.laser.net')
  print('PASS',section().inner_text(),flush=True)
 except Exception:
  print('errors',errors,flush=True)
  page.screenshot(path=out/'test-failure.png')
  raise
 finally:
  b.close()
