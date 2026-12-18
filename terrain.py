"""Optional regeneration of a synthetic, periodic lunar soil texture. Not a lunar DEM."""
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image
R=np.random.default_rng(20261219)
n=1792
def noise(m):
    return zoom(R.normal(size=(m,m)).astype('f'),n/m,order=1 if m>560 else 3,mode='grid-wrap',grid_mode=True)
z=sum(noise(m)*s for m,s in ((17,5),(45,2),(68,1),(170,.53),(315,.27),(622,.19),(1254,.18),(n,.09)))
for j in range(4700):
    x,y=R.integers(1,n,2)
    r=1.5+R.random()**6*27
    m=int(np.ceil(r*1.66))
    a=np.arange(-m,m+1)
    d=np.hypot(a[:,None],a[None,:])/r
    z[np.ix_((a+y)%n,(a+x)%n)]+=R.uniform(.06,.22)*r*(.24*np.exp(-((d-1)*6)**2)-np.maximum(0,1-d*d)**1.33)
dy,dx=np.gradient(z)
v=np.maximum(0,(.7+dx*.65+dy*.69)/np.sqrt(1.45*(1+dx**2+dy**2)))
i=(.93+.039*noise(45)+.046*noise(486)+.075*noise(n))*(69+97*v)*np.clip(1+(z-gaussian_filter(z,6))*.093,.64,1.15)
Image.fromarray(i.clip(0,255).astype('uint8')).save('src/regolith.jpg',quality=89,optimize=True)
