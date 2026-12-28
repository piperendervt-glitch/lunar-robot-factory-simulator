"""look.py room out [name=x,y,z,tx,ty,tz[,fov] ...]  Pictures of one room."""
import sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
room,out,*views=sys.argv[1:]
root=Path(__file__).resolve().parents[2]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--ignore-gpu-blocklist'])
 p=b.new_page(viewport=dict(width=1280,height=720))
 p.on('pageerror',lambda e:print('ERR',str(e)[:1500]));seen=set()
 def log(m):
  if m.type in('error','warning') and m.text[:80] not in seen:seen.add(m.text[:80]);print(m.type,m.text[:1500])
 p.on('console',log)
 t=time.time();p.goto((root/f'play/room-{room}.html').as_uri());print('ready',p.evaluate('n=>start(n)',room),round(time.time()-t,1))
 for v in views:
  n,c=v.split('=');print(n,p.evaluate('c=>look(c)',[float(k) for k in c.split(',')]));p.screenshot(path=f'{out}-{n}.png')
 b.close()
