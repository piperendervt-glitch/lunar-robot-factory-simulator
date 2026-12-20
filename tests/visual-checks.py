"""Read the fixed Edge 1280×720 PNGs from visual-shots.py. Requires Pillow."""
from pathlib import Path
from statistics import mean
from PIL import Image

def green(name, x, y, width, height):
    # Compare display samples, not scene radiance. All boxes are in the
    # original PNG, measured from the upper left. No resizing or filtering.
    with Image.open(Path('logs/visual17')/(name+'.png')) as image:
        assert image.size == (1280, 720)
        rgb = image.load()
        return [rgb[i,j][1] for i in range(x,x+width) for j in range(y,y+height)]

# Soil immediately above the mast shadow, and a patch well off-axis.
# Require the local change to exceed a global change in exposure.
peak, side = [], []
for angle in [0, 30]:
    key = 'backscatter-'+str(angle)
    peak.append(mean(green(key,600,278,80,28)))
    side.append(mean(green(key,222,300,60,30)))
assert peak[0]>peak[1] and peak[0]/peak[1]>side[0]/side[1]
print('Shadow-adjacent and off-axis at 0 and 30 degrees',peak,side)

pad, edge = [], []
for enabled in ['false','true']:
    pad.append(mean(green('contact-'+enabled,557,636,70,10)))
    # The far part of the reactor shadow contains both umbra (<50)
    # and lit ground (>=110). Count transition pixels between them.
    region = green('remote-'+enabled,105,416,220,28)
    assert min(region)<50 and max(region)>=110
    edge.append(sum(50<=g<110 for g in region))
assert pad[1]<pad[0] and edge[1]>edge[0]
print('Contact, then penumbra pixels, off/on',pad,edge)
