# contact sheet of a take: python tools/promo/sheet.py <take dir> <from_s> <to_s> <step_s> [cols]
# Shows the frame that was on screen at each time (the same rule build.py uses).
import json,sys,bisect
from PIL import Image, ImageDraw
d=sys.argv[1]; a=float(sys.argv[2]); b=float(sys.argv[3]); st=float(sys.argv[4]); cols=int(sys.argv[5]) if len(sys.argv)>5 else 4
j=json.load(open(d+'/frames.json')); t=j['t']; t0=t[0]
tiles=[]; s=a
while s<=min(b,t[-1]-t0):
    i=max(0,bisect.bisect_right(t,t0+s)-1)
    im=Image.open(f'{d}/f{i:06d}.jpg').convert('RGB').resize((640,360)); ImageDraw.Draw(im).text((8,6),'%.1fs'%s,fill=(255,230,80)); tiles.append(im); s+=st
rows=(len(tiles)+cols-1)//cols
sh=Image.new('RGB',(640*cols,360*rows))
for k,im in enumerate(tiles): sh.paste(im,((k%cols)*640,(k//cols)*360))
sh.save(d+'/sheet.jpg',quality=82); print('tiles',len(tiles))
