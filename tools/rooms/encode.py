"""Light maps of a baked room as WebP. Called after bake.mjs: python tools/rooms/encode.py home"""
import sys,os
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2];tmp=Path(os.environ.get('ROOM_TMP') or root.parent/'out/rooms')
for name in sys.argv[1:]:
    a=Image.open(tmp/f'{name}-light.ppm');b=Image.open(tmp/f'{name}-aim.ppm').resize((1024,1024),Image.BOX)
    a.save(root/f'src/rooms/{name}-light.webp',quality=90,method=6);b.save(root/f'src/rooms/{name}-aim.webp',quality=88,method=5)
    c=Image.open(tmp/f'{name}-cove.pgm').resize((1024,1024),Image.BOX);c.save(root/f'src/rooms/{name}-cove.webp',quality=62,method=6)
    print(name,[(root/f'src/rooms/{name}-{k}.webp').stat().st_size//1000 for k in ('light','aim','cove')],'kB')
