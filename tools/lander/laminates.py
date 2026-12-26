"""Offline metric relief for the L27. No reference pixels or scene light."""
from pathlib import Path
import base64
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter as blur
from scipy.spatial import Delaunay

cv2.setNumThreads(2)
rng = np.random.default_rng(85127)
U = rng.uniform

def noise(x, r):
    a = blur(rng.standard_normal(x.shape).astype('f'), r, mode='wrap')
    return a / a.std()

def lining(j, i):
    # Preserve the original crown, binder and engine boot, including
    # the stream position for the unchanged gold laminate.
    # uv intervals on each of the four panels, in metres
    width = (4.257, 2.457)[j % 2]
    bottom = (.31, 1.03, 1.87, 2.61)[i % 4]
    height = (.72, .84, .74, .82)[i % 4]
    w,h = 448,112
    y,x = np.mgrid[0:height:h*1j,0:width:w*1j].astype('f')
    X = x + noise(x, (3,7))*.004
    Y = y + noise(x, (5,4))*.004
    margin = np.minimum(y, height-y)
    corner = np.minimum(x, width-x)
    hems = np.exp(-margin/.073)
    turn = np.exp(-corner/.24)
    draw = np.maximum(hems, turn)
    # Give the strip slack at the turned edges. Draw gathers away
    # from distinct pins and keep most of the central surface in tension.
    z = .0022*noise(x, (9,18))+.00057*noise(x, (3,6))
    def wrinkle(px,py,angle,length,scale,amp):
        m=length+scale*3
        view=np.s_[max(0,int((py-m)*h/height)):max(0,int((py+m)*h/height)+1),
                   max(0,int((px-m)*w/width)):max(0,int((px+m)*w/width)+1)]
        dx,dy=X[view]-px,Y[view]-py
        along=(dx*np.cos(angle)+dy*np.sin(angle))/length
        bend=U(-1.7,1.7)*along**2+.31*np.sin(along*9)
        off=(dy*np.cos(angle)-dx*np.sin(angle))/scale+bend
        z[view]+=amp*(np.exp(-off**2)-.54*np.exp(-(off-1.43)**2))*np.exp(-3.1*(along-.24)**2)
    for a in range(int(width*16)):
        x0=U(0,width)
        t=rng.choice([-1,1])
        y0=height*(t<0)+t*U(.003,.07)
        if a<6:
            x0=(.32,width-.32)[a%2]
        for b in range(rng.integers(2,6)):
            theta=U(.03,.71 if a%3 else 1.08)
            if U()<.5:theta=np.pi-theta
            wrinkle(x0,y0,theta*t,U(.085,.36),U(.007,.024),U(-.004,.0056))
    for a in range(33):
        px=U(0,.29)
        if a%2:px=width-px
        wrinkle(px,U(0,height),U(-.79,.79),U(.08,.31),U(.006,.022),U(-.005,.005))
    if j==(3 if i>=4 else 1) or j%2==0:
        for a in range(26):
            if j%2:
                px=width*(.52+.24*rng.choice([-1,1]))
                if bottom>2.62:continue
            else:px=width*(.16 if j==0 else .84)
            wrinkle(px,U(0,height),U(-3,3),U(.087,.25),U(.008,.017),U(-.003,.004))
    # A few fine folds run parallel to the binding before dying out.
    for a in range(29):
        wrinkle(U(0,width),(0,height)[a%2]+(-1)**a*U(.016,.095),U(-.21,.21),U(.1,.43),U(.008,.018),U(-.006,.006))
    z+=.00088*noise(x,(1.25,3.4))*(draw+.14)+.00043*noise(x,(1.1,1.3))*(draw+.12)
    zy,zx=np.gradient(z,height/(h-1),width/(w-1))
    occlusion=95*np.maximum(0,blur(z,2)-z)+27*np.maximum(0,blur(z,6)-z)
    return np.stack([128-184*zx,128-184*zy,248-200*occlusion-16*hems-7*turn],-1)

def foil(n=512):
    # A 1.68 m roll. Triangulate the same height field across the
    # periodic cut. A facet carries one slope up to its sharp crease.
    y,x=np.mgrid[:n,:n]/n
    pts=np.column_stack([x.ravel(),y.ravel()])
    def fold(count,stretch):
        p=U(size=(count,2))
        z=rng.normal(size=count)
        cloud=np.concatenate([p+[i,j] for i in (-1,0,1) for j in (-1,0,1)])
        mesh=Delaunay(cloud*stretch)
        face=mesh.find_simplex(pts*stretch)
        h=z[mesh.simplices%count]
        slopes=np.einsum('ij,ijk->ik',h[:,:2]-h[:,2:],mesh.transform[:,:2,:])*stretch
        g=slopes[face].reshape(n,n,2)/np.sqrt(count)
        return np.tanh(g*.75)
    primary=fold(830,[.68,1.51])
    folds=fold(3270,[1.25,.8])
    fine=fold(12000,[.83,1.23])
    fac=.40*primary+.255*folds+.085*fine
    edge=np.abs(blur(fac,(1,1,0),mode='wrap')-fac).sum(2)
    return np.dstack([128+147*fac,180-153*edge+18*noise(x,(6,5))])


def copper():
    from io import BytesIO
    from PIL import Image

    # One bay, including the 8/144 margin above and below the beam.
    # The cable clips and the lamp feet pull a few near neighbours
    # towards each pin. The rest of the foil buckles independently.
    rng = np.random.default_rng(85115)
    size = np.array([3.254,.475])
    stretch = np.array([.8,1.35])
    pts = rng.uniform(-.05,size+.05,(302,2))
    pts = np.vstack([pts,[[-.06,-.06],[-.06,.52],[3.31,-.06],[3.31,.52]]])
    clips = []
    for x,y in [(-1.455,.448),(-.768,.354),(-.57,.374),(-.354,.33),(.354,.33),(1.181,.448)]:
        pin = np.array([x+size[0]*.5,y])
        pts = pts[np.linalg.norm((pts-pin)*stretch,axis=1)>.111]
        n = rng.integers(3,6)
        rays = np.linspace(-1.14,1.14,n) + rng.uniform(-.2,.2) + rng.uniform(-.16,.16,n)
        offsets = np.column_stack([np.sin(rays),-np.cos(rays)])*rng.uniform(.058,.084,(n,1))
        clips.append(np.vstack([pin,pin+offsets/stretch]))
    i = len(pts)
    pts = np.vstack([pts,*clips])
    mesh = Delaunay(pts*stretch)
    start,adjacent = mesh.vertex_neighbor_vertices
    z = rng.uniform(-.009,.009,len(pts))
    for clip in clips:
        neighbours = adjacent[start[i]:start[i+1]]
        assert 3 <= np.sum(pts[neighbours,1]<pts[i,1]) <= 5
        n = len(clip)-1
        z[i] = 0
        z[i+1:i+1+n] = rng.uniform(.006,.011,n)*(-1)**np.arange(n)
        i += len(clip)

    # Solve one gradient per plane before rasterising. A crease has
    # two constant slopes, even when it crosses a row at a shallow angle.
    heights = z[mesh.simplices]
    g = np.einsum('ij,ijk->ik',heights[:,:2]-heights[:,2:],mesh.transform[:,:2,:])*stretch
    g /= np.sqrt(1+np.sum(g*g,axis=1,keepdims=True)/.43**2)
    moments = np.column_stack([128-127*g,255*np.sum(g*g,axis=1)]).round().astype('uint8')
    w,h = 2048,288
    y,x = np.mgrid[:h,:w]
    samples = (np.stack([x,h-1-y],-1)+.5)*size/[w,h]
    face = mesh.find_simplex(samples*stretch)
    assert face.min()>=0
    image = Image.fromarray(moments[face]).quantize(256,dither=Image.Dither.NONE)
    buf = BytesIO()
    image.save(buf,format='PNG',optimize=True)
    return buf.getvalue()

def tension(width, height, w, h, panel=None):
    # Units in metres. The hem, plate and socket positions follow the
    # unwrapped surfaces in cargo-lander-pod and cargo-lander-tanks.
    y,x = np.mgrid[0:height:h*1j,0:width:w*1j].astype('f')
    X = x + .004*noise(x,(2,3))
    Y = y + .0038*noise(x,(2,2))
    z = np.zeros_like(x)

    def ridge(px,py,angle,length,scale=1,branch=False):
        c,s = np.cos(angle),np.sin(angle)
        r = U(.008,.016)
        a,b = abs(c)*length*.5+4*r,abs(s)*length*.5+4*r
        view = np.s_[max(0,int((py-b)*h/height)):max(0,int((py+b)*h/height)+1),
                     max(0,int((px-a)*w/width)):max(0,int((px+a)*w/width)+1)]
        dx,dy = X[view]-px,Y[view]-py
        t = (c*dx+s*dy)*2/length
        d = (c*dy-s*dx)/r + U(-1.2,1.2)*t*t + U(-.31,.31)*np.sin(5*t)
        profile = np.exp(-d*d) - .16*np.exp(-.67*(abs(d)-1.97)**2)
        z[view] += scale*U(.0026,.0054)*profile*np.maximum(0,1-t*t)**.84
        if branch:
            a = angle + rng.choice([-1,1])*U(.38,1.08)
            l = U(.11,.25)
            ridge(px+.33*l*np.cos(a),py+.33*l*np.sin(a),a,l,scale*.76)

    if panel is None:
        # x follows the meridian, y is arc length from the closure.
        # Short darts on both sides of the lap. No field on the barrel.
        for j in range(94):
            side = (-1)**j
            angle = side*U(.42,1.38)*rng.choice([-1,1])
            length = U(.12,.39)
            ridge(U(.12,width-.12),height*.5+side*(.02+.32*length*abs(np.sin(angle))),
                  angle,length,1,j%5==0)
        for side in (-1,1):
            for j in range(61):
                length = U(.14,.44)
                ridge(width*.5+side*(2.02-length*.27),U(.14,height-.14),
                      U(-.68,.68),length,1.1,j%6==0)
    else:
        col,row = panel
        pod,k = divmod(row,4)
        bottom = (.31,1.03,1.87,2.61)[k]
        for j in range(int(47*width)):
            px,py = U(0,width),U(0,height)
            if j%5 < 2:
                py = U(.046,.18)
                if j%2: py = height-py
            elif j%5==2:
                px = U(.06,.52)
                if j%2: px = width-px
            angle = U(-.25,.25) if j%4 else rng.choice([-1,1])*U(.40,1.04)
            ridge(px,py,angle,U(.10,.47 if j%4==0 else .29),1,j%8==0)

        # On each outward face the cover traps the blanket around
        # its perimeter. Run small fans out from the restraining edge.
        def opening(cx,cz,hw,hh):
            for side in (-1,1):
                for py in np.arange(cz-hh,cz+hh,.071):
                    if 0 < py-bottom < height:
                        ridge(cx+side*(hw+.086),py-bottom,U(-.73,.73),U(.20,.39),1,True)
                py = cz+side*(hh+.07)-bottom
                if 0 < py < height:
                    for px in np.arange(cx-hw,cx+hw,.105):
                        ridge(px,py+U(-.06,.06),U(-.56,.56),U(.12,.29))
        if col==(3 if pod else 1):
            opening(width*.5+.05,1.68,.598,.964)
        if col==(0 if pod else 2):
            opening(width*.5+(-.854 if pod else .854),2.72,.447,.346)
        edge = np.minimum(y,height-y)
        turn = np.minimum(x,width-x)
        z += .00039*noise(x,(1.1,2.2))*(.22+.78*np.maximum(np.exp(-edge/.16),np.exp(-turn/.34)))
        z += .0014*noise(x,(7,13))*np.maximum(np.exp(-edge/.086),np.exp(-turn/.21))

    zy,zx = np.gradient(z,height/(h-1),width/(w-1))
    # Remove long waves from the cross-fold response only. Keep both
    # slopes intact for the actual normal under oblique illumination.
    r = (.012*h/height,.012*w/width)
    if panel is None:
        profile = 245*(zy-.85*blur(zy,r))  # transverse slope at the lap
    else:
        profile = 44000*(z-blur(z,r))       # local height, 44 steps/mm
    return np.stack([128-147*zx,128-147*zy,128-profile],-1)


def pack(name,p,q):
    bgr=p[::-1,:,::-1].clip(0,255).astype('uint8')
    buf=cv2.imencode('.jpg',bgr,[1,q,cv2.IMWRITE_JPEG_OPTIMIZE,1,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])[1]
    if name in ('panels','meridian'):
        # Check the decoded relief, including quantisation and ringing.
        rgb = cv2.imdecode(buf,cv2.IMREAD_COLOR)[::-1,:,::-1].astype('f')-128
        if name == 'panels':
            tiles = rgb[:,:,2].reshape(8,96,4,368)
            hem = tiles[:,4:20]
            centre = tiles[:,37:59,:,90:-90]
            assert hem.std() > 1.35*centre.std() > 0
            assert abs(hem.mean()) < 2 and abs(centre.mean()) < 2
        else:
            # Clear of the ports and at least 0.7 m off the lap.
            assert np.abs(rgb[100:300,128:384]).max() <= 1
            assert np.abs(rgb[-300:-100,128:384]).max() <= 1
            assert rgb[372:396,128:384].std() > 8
            assert min(rgb[:,20:56].std(),rgb[:,-56:-20].std()) > 5
    print(name,p.shape,len(buf))
    return 'export const '+name+'="data:image/jpeg;base64,'+base64.b64encode(buf).decode()+'"\n'


atlas = np.vstack([np.hstack([lining(j,i) for j in range(4)]) for i in range(8)])
gold = foil()
# Only a fraction of this atlas is sampled by the fittings. Keep whole
# 8x8 JPEG blocks including a margin for mip filtering.
y,x = np.ogrid[:896,:1792]
X = np.minimum(x,1791-x)
def inside(a,p,q):
    return (a>=p)&(a<q)
keep = (((x<944)&(y<160)) | ((x<872)&(y>=864)) | (inside(x,1312,1456)&(y<128))
        | (inside(X,336,480)&(y>=832)) | ((x>=1568)&(y<160)) | ((X<336)&inside(y,160,224))
        | (inside(X,120,336)&inside(y,224,384)) | (inside(X,64,288)&inside(y,480,672))
        | ((X<176)&(y>=672)))
atlas[~keep] = (128,128,248)
# Keep a separate stream for the cut stock. Regenerating the other
# laminates must not move a single wrinkle on the modules.
rng = np.random.default_rng(85239)
U = rng.uniform
panels = np.vstack([np.hstack([tension((4.257,2.457)[j%2],(.72,.84,.74,.82)[i%4],
                                      368,96,(j,i)) for j in range(4)]) for i in range(8)])
meridian = tension(4.32,6.6,512,768)
out = '// Tangent slopes and folded profiles. Regenerate with tools/lander/laminates.py.\n'
out += pack('blanket',atlas,73)+pack('laminate',gold,81)
out += pack('panels',panels,70)+pack('meridian',meridian,78)
out += 'export const apron="data:image/png;base64,'+base64.b64encode(copper()).decode()+'"\n'
root=Path(__file__).resolve().parents[2]
print('Module bytes',len(out))
(root/'src/cargo-lander-weave.mjs').write_text(out, encoding='ascii', newline='\n')
