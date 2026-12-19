"""Regenerates the synthetic, periodic regolith textures. Not a lunar DEM.

regolith.jpg  relative albedo with no baked lighting, so the moving Sun does all the shading
relief.jpg    tangent-space normal map of the same height field, +X east, +Y north

One tile covers 25.45 m (140 m / 5.5 repeats), about 2.5 cm per texel. Heights are in texels,
so the stored slopes are true slopes. Needs NumPy, SciPy and Pillow."""
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image
R=np.random.default_rng(20261219)
n=1024
def noise(m):
    return zoom(R.normal(size=(m,m)).astype('f'),n/m,order=1 if m>320 else 3,mode='grid-wrap',grid_mode=True)
# Fractal relief with roughly equal slope per octave, about 8 degrees RMS in total.
z=sum(noise(m)*s for m,s in ((10,1.2),(26,.5),(64,.25),(160,.12),(400,.06),(n,.035)))
# Bowl craters with raised rims. Most are old and shallow, a few are fresh and up to 23 % of the radius deep.
for j in range(1500):
    x,y=R.integers(0,n,2)
    r=1.2+R.random()**5*24
    m=int(np.ceil(r*1.66))
    a=np.arange(-m,m+1)
    d=np.hypot(a[:,None],a[None,:])/r
    z[np.ix_((a+y)%n,(a+x)%n)]+=R.uniform(.03,.2)**1.4*2.2*r*(.2*np.exp(-((d-1)*4)**2)-np.maximum(0,1-d*d)**1.6)
dx=(np.roll(z,-1,1)-np.roll(z,1,1))/2
dy=(np.roll(z,1,0)-np.roll(z,-1,0))/2  # image rows run north to south
l=np.sqrt(dx*dx+dy*dy+1)
rgb=np.stack([-dx/l,-dy/l,1/l],-1)*127.5+127.5
Image.fromarray(rgb.clip(0,255).astype('uint8')).save('src/relief.jpg',quality=92,optimize=True)
# Mature regolith is nearly uniform. Rims and fresh ejecta are a little brighter.
i=200*(1+.035*noise(12)+.03*noise(90)+.045*noise(n))*np.clip(1+(z-gaussian_filter(z,6,mode='wrap'))*.05,.86,1.16)
Image.fromarray(i.clip(0,255).astype('uint8')).save('src/regolith.jpg',quality=88,optimize=True)
print('slope rms deg',np.degrees(np.arctan(np.sqrt((dx*dx+dy*dy).mean()))))
