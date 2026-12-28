"""Run the production preflight forecast in a fresh, offline Chrome profile."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as sw:
 b=sw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':1090,'height':670})
 errors=[]
 p.set_default_timeout(60000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.context.set_offline(True)
 p.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
 p.locator('[data-key="homePage:more"]').click()
 p.locator('[data-key="planFlight"]').click()
 def click(id):p.locator('#planner [data-key="'+id+'"]').first.click()
 def tab(id):p.locator('[data-winter="'+id+'"]').first.click()
 click('preset:power')
 for level in ['intro','standard','realistic']:
  click('level:'+level)
  click('winter')
  assert p.locator('dialog #winterDesk').is_visible(),errors
  tab('tab:map')
  assert p.locator('#winterDesk canvas').is_visible()
  tab('tab:plant')
  assert p.locator('[data-winter=tower]').is_disabled(),errors
  tab('tab:forecast')
  if level=='realistic':
   tab('annual')
   p.wait_for_selector('#winterDesk .winterPlot',timeout=150000)
   assert p.locator('#winterDesk tbody tr').count()==1
   assert p.evaluate("localStorage.getItem('lrfs40.world')===null")
  p.locator('dialog.winterSheet > div:first-child button').click()
  p.wait_for_selector('dialog.winterSheet',state='detached')
  print(level,'ok',flush=True)
 assert not errors,errors
 b.close()
