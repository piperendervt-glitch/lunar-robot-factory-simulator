"""Offline ground survey through the title, the desk and the rover's map."""
import os
import sys
import time
from pathlib import Path


def limit_cpu():
 # Set these before Playwright starts its driver and the browser.
 if os.name == 'nt':
  import ctypes as c
  kernel = c.WinDLL('kernel32', use_last_error=True)
  process = c.c_void_p(-1)
  mask = c.c_size_t(sum(1 << i for i in range(max(0, os.cpu_count()-4), os.cpu_count())))
  if not kernel.SetProcessAffinityMask(process, mask) or not kernel.SetPriorityClass(process, 0x4000):
   raise c.WinError(c.get_last_error())
 else:
  os.sched_setaffinity(0, sorted(os.sched_getaffinity(0))[-4:])
  os.nice(5)


limit_cpu()
from playwright.sync_api import sync_playwright

flags = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-networking']
start = time.monotonic()


def survey(page, lang, width, height, play=False):
 tag = f'{lang}-{width}'
 out = Path('logs/mapping100/play' if play else 'logs/mapping100/ui')
 out.mkdir(parents=True, exist_ok=True)
 errors = []
 page.on('pageerror', lambda e: errors.append(str(e)))
 page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
 page.set_default_timeout(45000)
 page.add_init_script("""localStorage.setItem('lrfs40.graphics','{"level":"low","preset":"low"}')
 localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')""")
 page.goto(Path('play/qa.html').resolve().as_uri()+'?manual&easy', timeout=90000)
 ev = page.evaluate
 desk = page.locator('#groundDesk')
 canvas = desk.locator('canvas')
 field = lambda key: desk.locator(f'[name="{key}"]')
 press = lambda key: page.locator(f'[data-key="{key}"]:visible').first.click()
 click = lambda key: desk.locator(f'[data-map="{key}"]').click()

 def shot(name):
  page.wait_for_timeout(140)
  page.screenshot(path=out/f'{tag}-{name}.png')
  assert not errors, (tag, name, errors)
  if not desk.is_visible():
   return
  bad = desk.evaluate("""desk=>{
   const m=desk.closest('.modal'),b=m.getBoundingClientRect(),bad=[]
   if(b.left<0||b.right>innerWidth+1||m.scrollWidth>m.clientWidth+1)bad.push('window')
   for(const el of m.querySelectorAll('.windowHead button,#groundDesk *:not(svg *)')){
    if(el.closest('details:not([open])')&&el.tagName!=='SUMMARY')continue
    const r=el.getBoundingClientRect()
    if(!r.width)continue
    if(r.left<b.left-1||r.right>b.right+1||el.scrollWidth>el.clientWidth+2)
     bad.push(el.outerHTML.slice(0,100))
   }
   for(const el of desk.querySelectorAll('button,input,select,summary')){
    if(el.closest('details:not([open])')&&el.tagName!=='SUMMARY')continue
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    if(!r.width||y<=b.top+5||y>=b.bottom-5)continue
    const top=document.elementFromPoint(x,y)
    if(top&&!el.contains(top))bad.push([el.outerHTML.slice(0,60),top.outerHTML.slice(0,60)])
   }
   return bad
  }""")
  assert not bad, (name,bad)
  assert not ev("(/undefined|NaN/).test(document.querySelector('#groundDesk').innerText)")
  if lang == 'en':
   assert not ev("(/[ぁ-んァ-ヶ一-龠]/).test(document.querySelector('#groundDesk').innerText)")

 def spot(x,y,hover=False):
  pos = canvas.evaluate("""(c,[x,y])=>{
   const v=lab.u.groundDraft.view,scale=Math.min(c.clientWidth,c.clientHeight)/v.span
   return {x:c.clientWidth/2+(x-v.x)*scale,y:c.clientHeight/2-(y-v.y)*scale}
  }""",[x,y])
  if hover:
   canvas.hover(position=pos)
  elif width<500:
   canvas.tap(position=pos)
  else:
   canvas.click(position=pos)

 def tick(seconds):
  end = ev('lab.w.t') + seconds
  ev("""end=>{while(lab.w.t<end-.01){
   const t=lab.w.t
   lab.run(Math.min(end-t,300))
   if(lab.w.t<=t)throw Error('The clock stopped')
  }}""",end)
  if ev("lab.modal==='groundMap'"):
   page.wait_for_function("()=>{lab.run(0);return lab.shown.t===lab.w.t}")

 def top():
  desk.evaluate("e=>e.closest('.modal').scrollTop=0")

 def model(key, name, pick=False):
  press('surveyView:'+key)
  ev("lab.render()")
  assert ev('lab.u.surveyFocus') == key
  assert ev('!lab.modal')
  shot(name)
  if pick:
   x,y,visible=ev("""()=>{const t=lab.w.mapping.worms[0]
    return lab.projection.ground(t.x,t.y,.19)}""")
   assert visible
   page.mouse.move(x,y)
   page.wait_for_function("()=>lab.u.hover?.kind==='mapping'")
   assert ev('lab.u.hover.id') == key
   page.mouse.click(x,y)
   desk.wait_for()
   assert desk.locator('[data-section=gmUnit1].gmSelected').count()==1
  else:
   ev("lab.cmd('detail:groundMap');lab.run(0)")
  top()

 try:
  ev("lab.quality('low',{});lab.home()")
  ev("localStorage.setItem('lrfs40.world','untouched')")
  shot('01-title')
  press('homePage:visit')
  shot('02-visit')
  press('startBase:survey')
  desk.wait_for()
  assert ev("lab.w.mapping.worms.length===3&&lab.w.mapping.pillars.length===4&&!!lab.w.terrain.rough")
  assert ev("document.querySelector('#modal').dataset.face==='detail'")
  assert ev("lab.w.mapping.tenders.length===1&&lab.w.mapping.stock.length===5")
  shot('03-desk')
  press('easy:face:easy')
  assert not desk.locator('input,select').count()
  shot('04-simple')
  press('easy:face:detail')
  spot(16,1)
  spot(25,6)
  assert desk.locator('#gmStep .red').count() == 1
  shot('05-small')
  spot(16,1)
  spot(36,31,True)
  shot('06-corner')
  spot(36,31)
  assert ev('lab.u.groundDraft.area') == dict(x0=16,y0=1,x1=36,y1=31)
  field('n').select_option('2')
  field('n').select_option('3')
  shot('07-plan')
  click('send')
  press('speed:1000')
  ev('lab.run(0)')
  assert ev('lab.speed') == 1000
  tick(300)
  assert ev('lab.w.mapping.areas[0].lanes.length') == 3
  field('car').select_option('5')
  click('break')
  assert ev("lab.w.mapping.worms[0].cars[5].fault&&lab.w.mapping.worms[0].phase==='repair'")
  shot('08-repair')
  if play:
   tick(110)
   model('worm:1','08a-reconnecting',True)
   tick(190)
  else:
   tick(300)
  assert ev("lab.w.mapping.worms[0].cars.length===9&&lab.w.mapping.worms[0].phase==='survey'")
  shot('09-resume')
  tick(300)
  assert ev('lab.w.mapping.areas[0].t>0')
  top()
  shot('10-survey')
  click('choose')
  assert ev('lab.u.groundDraft.posts.length') >= 2
  shot('11-sites')
  spot(26,41)
  assert desk.locator('#gmStep .red').count()
  i = ev("lab.u.groundDraft.posts.findIndex(p=>p.x===16&&p.y===1)")
  assert i>=0, ev('lab.u.groundDraft.posts')
  desk.locator(f'[data-map="site:{i}"]').press('Enter')
  top()
  shot('12-choice')
  click('post')
  if play:
   tick(50)
   assert ev("lab.w.mapping.pillars[0].phase==='post'")
   model('pillar:4','12a-move')
   assert ev("lab.w.mapping.tenders[0].job?.kind==='attach'")
   model('tender:8','12b-attach')
   tick(50)
   assert ev("lab.w.mapping.pillars[0].phase==='raise'")
   model('pillar:4','12c-raise')
   tick(200)
  else:
   tick(300)
  assert ev("lab.w.mapping.pillars[0].phase==='watch'"), ev('lab.w.mapping.pillars[0]')
  spot(25,15,True)
  shot('13-watch')
  if play:
   model('pillar:4','13a-tower')
   tick(110)
   assert ev("lab.w.mapping.tenders[0].job?.kind==='pick'")
   model('tender:8','13b-recover')
   tick(490)
   assert ev("lab.w.mapping.tenders[0].job?.kind==='fix'")
   model('tender:8','13c-repair')
   tick(2100)
  else:
   tick(2700)
  assert ev("lab.w.mapping.worms[0].cars.length===10&&!lab.w.mapping.left.length&&lab.w.mapping.tenders[0].phase==='idle'")
  press('close')
  # Aim across the centre of the measured squares. A narrow cut between
  # two rows leaves both samples intact. Let the service robot park first.
  ev("lab.cmd('rover:0');lab.run(0);lab.atlas.draw(lab.w);lab.atlas.focus({x:4,y:-4},12)")
  page.wait_for_timeout(400)
  page.locator('.atlasPlot canvas').click(button='right')
  tick(2)
  assert ev("lab.w.rovers[0].fieldTask?.kind==='dig'"), ev('[lab.u.mode,lab.w.history.slice(-3)]')
  shot('14-dig')
  tick(3600)
  assert ev('lab.w.rovers[0].load>0&&lab.w.mapping.news.some(n=>n.by===4&&n.max<0)'), ev('[lab.w.rovers[0].load,lab.w.mapping.news]')
  ev("lab.cmd('detail:groundMap');lab.run(0)")
  assert desk.locator('#gmTrial li.done').count()==4
  cam = ev('[lab.u.az,lab.u.alt,lab.u.dist]')
  click('news:0')
  assert cam==ev('[lab.u.az,lab.u.alt,lab.u.dist]')
  shot('15-change')
  desk.locator('#gmNews').scroll_into_view_if_needed()
  shot('16-news')
  desk.locator('[data-section=gmArt] summary').click()
  for i,fig in enumerate(desk.locator('figure').all()):
   fig.scroll_into_view_if_needed()
   shot('17-art-'+str(i+1))
  press('close')
  ev("lab.cmd('easy')")
  press('easy:open:groundMap')
  assert not desk.locator('input,select').count()
  press('easy:face:detail')
  ev("lab.cmd('textSize:130')")
  shot('18-large')
  desk.locator('[data-section=gmCoords] summary').press('Enter')
  for key,value in [('x0','50'),('y0','0'),('x1','110'),('y1','40')]:
   field(key).fill(value)
  before = ev('lab.u.groundDraft.view')
  tick(1)
  assert field('y1').input_value()=='40' and ev("document.activeElement.name==='y1'")
  assert before==ev('lab.u.groundDraft.view')
  assert ev("localStorage.getItem('lrfs40.world')==='untouched'")
  shot('19-keyboard')
  if play:
   for key,value in [('x0','55'),('y0','1'),('x1','98'),('y1','31')]:
    field(key).fill(value)
   click('send')
   tick(1800)
   assert ev("Object.keys(lab.w.mapping.rocks).length>0")
   click('fit')
   top()
   shot('20-rocks')
   model('worm:1','21-rough')
   press('close')
   ev("lab.cmd('menu')")
   press('title')
   press('discard:title')
   page.locator('#home').wait_for()
   assert ev("!lab.w&&localStorage.getItem('lrfs40.world')==='untouched'")
   shot('22-return')
  print(tag,'PASS',round(time.monotonic()-start,1),'s',flush=True)
 except Exception as err:
  print(tag,errors,repr(err),flush=True)
  try:
   print(ev("document.querySelector('#gmStep')?.innerText"),flush=True)
   page.screenshot(path=out/f'{tag}-failure.png')
  except Exception:
   pass
  raise


def run(play=False):
 cases=[('ja',1440,900),('en',390,844)] if play else [
  (lang,w,h) for lang in ('ja','en') for w,h in [(1440,810),(1024,768),(390,844)]]
 with sync_playwright() as sw:
  browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL','chrome'),args=flags)
  for lang,width,height in cases:
   if len(sys.argv)>1 and f'{lang}-{width}' not in sys.argv[1:]:
    continue
   page = browser.new_page(offline=True,locale='ja-JP' if lang=='ja' else 'en-US',
                           viewport=dict(width=width,height=height),has_touch=width<500)
   survey(page,lang,width,height,play)
   page.close()
  browser.close()


if __name__=='__main__':
 run()
