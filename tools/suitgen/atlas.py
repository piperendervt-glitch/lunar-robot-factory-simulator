"""Sample Blender's cloth in material coordinates. Both maps are linear."""
from pathlib import Path
from io import BytesIO
import base64, json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, map_coordinates

base=Path(sys.argv[1])
target=Path(__file__).resolve().parents[2]/'src/suit-folds.mjs'
charts={}
# Leave gutters through mip 3. Both legs are solved independently.
for side,x in [(1,0),(-1,684)]:
    y=0
    for key,h in zip(('upper','fore','elbow','thigh','shin','knee','boot'),(382,218,220,438,320,258,212)):
        charts[key+str(side)]=[x+9,y+9,666,h-18,0]
        y+=h
    assert y==2048
charts['hut0']=[1377,10,373,1580,1]
charts['hips0']=[1768,10,271,1580,1]

data=np.zeros((2048,2048,4),np.uint8)
data[:]=[128,128,255,128]
vertices=0

def knee_facing(x,y,side,seed):
    # Work in mm on the hard-wearing twill. Match the bias of the two
    # stitched edges. Leave the back of the knee in the lighter shell.
    f=(x-155.25)/122
    cross=y-123.-side*4.2*f
    to_end=90.-abs(cross)
    to_side=122.-24.*np.minimum(1.,abs(cross)/90.)**8-abs(x-155.25)
    inset=np.minimum(to_side,to_end)
    mask=np.clip((inset-1.)/6.,0.,1.)
    rng=np.random.default_rng(seed)
    # Loops pass over two bundles, then under two. Displace each yarn
    # along the loaded cloth and stagger adjacent returns by one bundle.
    warp=(x+.064*cross+.65*np.sin(cross/32.))/2.74
    weft=(cross-.035*x+.53*np.sin(x/27.))/2.95
    over=.5+.49*np.sin(.5*np.pi*(warp-weft))
    ridges=over*np.cos(2*np.pi*warp)+(1.-over)*np.cos(2*np.pi*weft)
    z=.114*ridges+.067*(over-.5)
    for along,edge,phase in ((x,to_end,90.),(cross,to_side,-72.)):
        # Tension either side of the pad's rounded topstitch. Short
        # gathers run into the facing rather than around the whole leg.
        for i in range(12):
            start=phase+12*i+rng.uniform(-5,5)
            t=along-start+edge*rng.uniform(-.38,.38)
            z-=rng.uniform(.22,.86)*np.exp(-((edge-8)/rng.uniform(8,25))**2-(t/rng.uniform(1.7,4.1))**2)
    return mask*z,mask*.77*np.maximum(0.,-ridges)

def gathers(z,x,y,span,rng):
    # Feed excess along a seam. One bias direction per section
    # of fabric. The gathers die away in the taut middle of each panel.
    start=rng.uniform(2,9)
    sign=rng.choice([-1,1])
    phase=rng.uniform(0,2*np.pi)
    while start<span-4:
        slope=.27*np.sin(start/65.+phase)
        heavy=rng.random()<.21
        reach=rng.uniform(44,82) if heavy else rng.uniform(11,42)
        width=rng.uniform(2.2,4.4) if heavy else rng.uniform(1.4,3.1)
        scale=rng.uniform(.21,.43) if heavy else rng.uniform(.09,.31)
        distance=sign*x
        t=np.clip((distance+5)/(reach+5),0.,1.)
        fade=16*t*(1-t)**3
        offset=y-start-distance*(slope+.063*sign*t)
        f=offset/(.82+width*fade)
        dent=.49*np.exp(-.47*(f-1.54)**2)-np.exp(-1.12*f*f)
        if heavy:
            branch=np.clip((t-.24)/.63,0,1)
            daughter=offset-11*branch
            dent-=.59*np.sin(np.pi*branch)**2*np.exp(-(daughter/(.6+.56*width*fade))**2)
        z+=scale*width*fade*dent
        start+=rng.uniform(7,16)+(4 if heavy else 0)
        if rng.random()<.6:
            sign=-sign

def release(z,distance,level,run,drop,width,depth,bow):
    # A long return picks up the slack where a seam changes direction.
    # Its two lips share one centreline up to the fork.
    t=np.clip((distance+8.)/(run+8.),0.,1.)
    strength=np.sin(np.pi*t)**2
    centre=level-drop*t-bow*np.sin(np.pi*t)
    r=width*np.sqrt(strength)+.82
    f=centre/r
    z+=depth*strength*(.59*np.exp(-.41*(f-1.65)**2)-np.exp(-1.18*f*f))
    branch=np.clip((t-.35)/.59,0,1)
    split=(centre+6.2*width*branch**1.58)/(.81*r)
    z+=.47*depth*np.sin(np.pi*branch)**2*(.51*np.exp(-.6*(split-1.4)**2)-np.exp(-split**2))

def bake(name,box):
    global vertices
    x,y,w,h,turn=box
    d=np.load(base/(name+'.npz'))
    width,length=d['size']
    p=d['p']
    vertices+=p.size//3
    z=p[:,:,2]
    ny,nx=z.shape
    # Reject sub-cell chatter. Sample through the actual (slightly
    # displaced) fitted lattice, so the normal follows the short turns
    # round the gathered edge. The solve stays single-valued here.
    yy,xx=np.mgrid[0:ny,0:nx]
    yu=yy-p[:,:,1]*(ny-1)/length
    xu=xx-p[:,:,0]*(nx-1)/width
    z=map_coordinates(z,[yy+yu,xx+xu],order=3,mode='nearest')
    filtered=blur(z,.94)
    stock=d['pressed']
    # Near the terminator tiny compression oscillations in a taut panel
    # can turn into a regular fringe. Keep long folds and their forks.
    ridge=blur(np.minimum(1,abs(stock)*1.35),2.1)
    z=filtered*(.31+.53*ridge)+.24*blur(stock,.53)
    if name.startswith(('elbow','upper','fore','knee','thigh','shin')):
        # Preserve the low undulations between opposing loads. Keep
        # the solver's short wavelength ringing out of the normal map.
        z+=.44*(1.-ridge)*blur(filtered,1.24)
    z-=.25*blur(z,7)
    if name.startswith('upper'):
        # Over the shoulder the facing takes some tension. Reduce the
        # angle of the folds nearest the dark edge of the armpit.
        z*=1-.69*np.exp(-((xx/(nx-1)-.265)/.134)**4-((yy/(ny-1)-.67)/.165)**4)
    if name.startswith('knee'):
        # The uppermost crease opens as the fabric runs out round the
        # kneecap. Avoid a pair of equally deep rolls behind the knee.
        z*=1-.66*np.exp(-((xx/(nx-1)-.73)/.154)**4-((yy/(ny-1)-.823)/.073)**2)
    if name.startswith(('hut','hips')):
        # Keep the placket and seat taut between the two bias seams.
        # The central panel otherwise shows the bias of the solver grid.
        z*=1-.62*np.exp(-((np.linspace(0,1,nx)-.25)/.104)**6)
        if name.startswith('hut'):
            z*=1-.82*np.exp(-((xx/(nx-1)-.25)/.235)**6-((yy/(ny-1)-.774)/.212)**4)
    dy,dx=(h,w) if not turn else (w,h)
    v,u=np.mgrid[0:dy,0:dx]
    around=u/(dx-1)
    if name.endswith('-1'):
        around=(.5-around)%1
    # Ease the lining beneath each high return. Use the difference
    # between the initial and fitted grain directions for the offset.
    if name.startswith(('upper','knee','elbow','fore','shin')):
        dyarn=blur(yu,1.2)-blur(yu,6)
        dxarn=blur(xu,1.2)-blur(xu,6)
        z=map_coordinates(z,[yy+3.3*dyarn,xx+3.3*dxarn],order=3,mode='nearest')
    z=map_coordinates(z,[v*(ny-1)/(dy-1),around*(nx-1)],order=3)
    # Small rolled edges from sewing tension on the return. Blend the
    # two stock edges where they meet on the outside of the limb.
    seam=np.minimum(around,1.-around)*(dx-1)
    t=np.clip(seam/19,0,1)
    t=t*t*(3.-2.*t)
    z=t*z+(1-t)*.5*(z+z[:,::-1])
    end=np.clip(np.minimum(v,dy-1-v)/29,0,1)
    z*=end*end*(3.-2.*end)
    # Redistribute the slope towards the narrow lips and keep the broad
    # slopes quiet. Heights in mm, not sRGB brightness.
    z+=.43*(z-blur(z,1.94))
    row_mm=v*length/(dy-1)
    def arc(line):
        return ((around-line+.5)%1.-.5)*width
    if name.startswith('hips'):
        # The right hip stretches over the leg crown without a seam.
        # Ease the pressed-in puckers, then restore the two belt pulls.
        z*=1-.94*np.exp(-((around-.15)/.072)**4)
        release(z,arc(13/84),row_mm-131,124,-24,4.1,1.29,8)
        release(z,-arc(29/84),row_mm-90,90,-17,3.1,.97,-5)
        # The fly is stretched laterally. Below each end of the
        # waistband let a little surplus fall towards the leg opening.
        release(z,arc(13/84),row_mm-207,139,-21,6.2,2.22,11)
        release(z,-arc(29/84),row_mm-179,98,-28,5.2,1.28,6)
        release(z,-arc(29/84),row_mm-201,78,-24,3.7,1.15,8)
    if name.startswith('hut'):
        # Resolve the lips of the broad displaced courses in tailor().
        # In the flat pattern the shoulder tapes are at +/-105 mm,
        # the panel corners at +/-64 mm and the neck point on row 41.
        # Stretch between these catches, pinching a shorter overlapping
        # return at the neck and opening into a fork at the shoulder.
        chest=-arc(.25)
        release(z,114-chest,row_mm-344,137,-22,5.8,2.16,-3.6)
        release(z,109+chest,341-row_mm,103,14,4.2,2.7,2.2)
        release(z,chest+6,row_mm-345,67,-6,3.6,2.24,-1.5)
        release(z,64-chest,row_mm-297,46,15,3.3,1.39,-1)
        release(z,65+chest,row_mm-299,82,18,4.1,2.37,1.4)
        release(z,105-chest,row_mm-319,48,-19,4.6,1.29,3)
        # The webbing also draws up each edge at the hose anchors.
        release(z,arc(12/76),row_mm-48,94,-16,5.8,1.91,4)
        release(z,-arc(26/76),row_mm-70,101,-7,4.6,1.35,-6)
    if name.startswith('thigh'):
        release(z,arc(2/48),row_mm-190,163,23,5.3,2.08,-9)
    if name.startswith('knee'):
        release(z,-arc(2/48),row_mm-137,169,-45,6.2,2.31,8)
    if name.startswith('upper'):
        bias=8 if name.endswith('-1') else 0
        release(z,arc(3/48),row_mm-234+bias,109,-35,5.8,1.37,-3)
        release(z,arc(3/48),row_mm-193-bias,69,-6,3.6,.97,3)
        release(z,arc(.939),row_mm-88+bias,89,-27,5.4,1.83,7)
        # Sharpen only where the cap is stretched over the upper arm.
        free=np.exp(-((around-.165)/.103)**4)
        z+=.89*free*(z-blur(z,3.65))
        # The long crease below the sleeve join loses tension over
        # the rounded biceps, opening into a shallower double return.
        crown=np.exp(-((around-.152)/.066)**4-((row_mm-99.)/16.)**2)
        z-=crown*(.36*z+.42*(z-blur(z,3)))
        # The top panel is held in the set-in seam, while the sleeve
        # below it has extra ease. A rolled allowance supports the edge.
        fold_height=row_mm-length*23/48.
        turnback=.75+.21*np.sin(around*31+bias)
        z+=turnback*(.8*np.exp(-((fold_height-5)/4.1)**2)-.34*np.exp(-((fold_height+2)/2.35)**2))
        z+=.63*np.exp(-((fold_height+7)/7.4)**2)
        # Slack on the outer arm flows into the elbow, on the same
        # bias as the lower armhole darts. Keep the outside taut.
        release(z,arc(.024),row_mm-134+bias,121,-19,5.9,1.98,3)
        release(z,arc(.036),row_mm-103+bias,89,-19,4.7,.86,5)
    # Thread tension leaves a narrow valley on either side of the
    # folded seam. Match seam locations after reflecting the left cut.
    contact=0
    sewing=np.random.default_rng(718+list(charts).index(name))
    for line in d['lines']:
        # The front darts were released. Leave the rear seams intact.
        if name.startswith('hips') and round(line*84) in (13,29):
            continue
        if name.endswith('-1'):
            line=(.5-line)%1
        delta=((u/(dx-1)-line+.5)%1-.5)*width
        distance=np.abs(delta)
        stay=np.exp(-((distance-1.6)/1.5)**2)
        z-=.15*stay
        contact=np.maximum(contact,stay*np.clip(np.minimum(v,dy-1-v)/32,0,1))
        if name.startswith(('thigh','shin','knee','hut','hips')):
            window=distance[0,:]<85
            part=z[:,window]
            gathers(part,delta[:1,window],v[:,:1]*length/(dy-1),length,sewing)
            z[:,window]=part
    if name.startswith('upper'):
        # Radial gathers at the cap. The distance along the seam is
        # measured on the arch, rather than on a vertical thread.
        X=((around+1/48+.5)%1.-.5)*48/5
        Y=(v/(dy-1)-23/48)*48/14
        dist=(np.hypot(X,Y)-1.)*(width*5/48)
        along=np.arctan2(Y,X)*87.
        cap=np.zeros_like(z)
        gathers(cap,dist,along,87*np.pi,sewing)
        stay=np.exp(-(dist/1.9)**2)*np.clip(Y*12,0,1)
        z+=.81*cap*np.clip((Y+.04)*7,0,1)-.58*stay
        z+=1.25*np.exp(-((dist-5)/4.5)**2)*np.clip(Y*12,0,1)
        contact=np.maximum(contact,stay)
    # Feed the seam allowance up against the binding on the yoke or
    # hem. Short, unequal puckers start normal to the stitch direction.
    if name.startswith(('upper','fore','shin','hut')):
        row={'upper':23/48,'fore':.081,'hut':.102,'shin':.033}[name.rstrip('-01')]
        rng=np.random.default_rng(519+list(charts).index(name))
        phase=rng.uniform(0,2*np.pi)
        start=rng.uniform(1,8)
        while start<width:
            offset=((u[0,:]/(dx-1)-start/width+.5)%1.-.5)*width
            window=abs(offset)<22
            d=(v[:,:1]/(dy-1)-row)*length
            angle=.29*np.sin(phase+2*np.pi*4*start/width)+rng.uniform(-.047,.047)
            offset=offset[window]+d*angle
            ripple=np.exp(-(offset/rng.uniform(1.2,3.1))**2)
            ripple*=np.exp(-((d-rng.uniform(-6,7))/rng.uniform(6,18))**2)
            size=rng.uniform(.11,.93)
            if name.startswith(('hut','upper')):
                size*=.48+.33*np.sin(start*.087+phase)
            z[:,window]-=ripple*size
            if name.startswith('upper') and rng.random()<.29:
                # Feed the short upper allowance into the sleeve seam.
                # Vary the number of stitches sharing each small pull.
                f=(offset+.063*d+rng.uniform(-1.8,1.8))/rng.uniform(1.25,2.25)
                pull=np.exp(-((d-rng.uniform(4,9))/rng.uniform(4,13))**2)
                z[:,window]+=rng.uniform(.11,.49)*pull*(.5*np.exp(-.64*(f-.95)**2)-np.exp(-f*f))
            start+=rng.uniform(6.,18.5)
        contact=np.maximum(contact,.78*np.exp(-((v*length/(dy-1)-row*length+6)/2.1)**2))
    if name.startswith('knee'):
        facing,pile=knee_facing(u*width/(dx-1),v*length/(dy-1),
                               -1 if name.endswith('-1') else 1,528+list(charts).index(name))
        z+=facing
        contact=np.maximum(contact,pile)
    if name.startswith(('upper','fore','elbow','thigh','knee','shin','hips')):
        # Bias stretch varies with the pressure on the layer underneath.
        # Bend whole bundles together to preserve the fork topology.
        stretch=np.sin(around*6*np.pi+row_mm/51.)+np.cos(around*16*np.pi-row_mm/25.)
        scale=np.clip(np.abs(z)*.4,0,1.)
        z=map_coordinates(z,[v+(2.6*stretch+1.7*blur(scale,4))*end,u],order=3,mode='nearest')
    if turn:
        z=z.T
        contact=contact.T
    sy=length/(h-1) if not turn else width/(h-1)
    sx=width/(w-1) if not turn else length/(w-1)
    b,a=np.gradient(z,sy,sx)
    norm=np.sqrt(1+a*a+b*b)
    # Visibility to the highest opposing edge on each of eight azimuths.
    # Subtract the local tangent so a sloping plane never stains.
    ao=0
    for i,j in [(0,1),(1,0),(1,1),(-1,1),(0,-1),(-1,0),(-1,-1),(1,-1)]:
        horizon=0
        for r in (2,4,8,15):
            dist=np.hypot(i*sy,j*sx)*r
            slope=(np.roll(z,(-i*r,-j*r),axis=(0,1))-z)/dist
            lift=(slope-(b*i*sy+a*j*sx)*r/dist)/(norm*np.sqrt(1+slope*slope))
            horizon=np.maximum(horizon,lift)
        ao+=horizon/8
    # Only the small residual occlusion is baked into the colour. The
    # two tangent slopes drive the actual shading under the scene sun.
    shade=np.minimum(18,63*ao+9*contact)
    values=np.stack([128-124*a/norm,128-124*b/norm,255-shade,128+24*z],-1)
    data[y-8:y+h+8,x-8:x+w+8]=np.pad(np.clip(values,0,255).round().astype('uint8'),((8,8),(8,8),(0,0)),'edge')

for key,box in charts.items():
    bake(key,box)

# Flat thermal cover below the torso charts. Match the measured courses
# of the shaped hatch. Use a millimetre per texel, +Z across and -X down.
cover=[1389,1634,643,381]
def blanket():
    x,y,w,h=cover
    v,u=np.mgrid[:h,:w]
    X=190.-v
    Z=u-299.
    rng=np.random.default_rng(621)
    z=np.zeros_like(X)
    # Draw the two sides into the central placket and side seams.
    for s in (-1,1):
        side=s*X
        join=side-22
        border=160-side
        flap=np.clip((150-np.abs(Z))*.1,0.,1.)
        a=np.zeros_like(X)
        gathers(a,join,Z+145,290,rng)
        z+=.83*a*flap
        b=np.zeros_like(X)
        gathers(b,border,Z+225,519,rng)
        z+=.77*b
        z+=flap*(.68*np.exp(-((join-3)/2.9)**2)-.27*np.exp(-(join/1.6)**2))
        # Each clip compresses both sides of one overlap. Set the extra
        # length of the upper cowl into the curved horizontal seam.
        for t,end,cx in ((1,156,124),(-1,158,134)):
            delta=side-cx
            for sign in (-1,1):
                d=(Z*t-end)*sign
                release(z,d,delta+rng.uniform(-8,5),rng.uniform(56,93),
                        -rng.uniform(17,37),rng.uniform(3.8,5.8),rng.uniform(1.45,2.6),s*3)
    for level in (-225,-158,156,294):
        a=np.zeros_like(X)
        gathers(a,Z-level,X+162,324,rng)
        z+=.42*a
    # Fade to the free rolled edges. The overlapping lips themselves
    # and the bigger bulges are the actual closed surface.
    z*=np.clip((190-np.abs(X))/18,0,1)*np.clip((304-Z)/13,0,1)
    z=blur(z,.89)
    b,a=np.gradient(z)
    norm=np.sqrt(1+a*a+b*b)
    shade=np.minimum(16,np.maximum(0,blur(z,3)-z)*22)
    values=np.stack([128-124*a/norm,128-124*b/norm,255-shade,128+24*z],-1)
    data[y-8:y+h+8,x-8:x+w+8]=np.pad(np.clip(values,0,255).round().astype('uint8'),((8,8),(8,8),(0,0)),'edge')
blanket()

def jpeg(array,quality):
    b=BytesIO()
    Image.fromarray(array).save(b,format='JPEG',quality=quality,subsampling=0,optimize=True)
    return base64.b64encode(b.getvalue()).decode('ascii')

def encode(q):
    source={'charts':charts,'chartsBack':cover,'relief':jpeg(data[:,:,:3],q),'height':jpeg(data[:,:,3],q-5)}
    return '// Generated by tools/suitgen/atlas.py\n'+''.join('export const '+name+'='+json.dumps(val,separators=(',',':'))+'\n' for name,val in source.items())
for quality in range(96,71,-2):
    result=encode(quality)
    if len(result)+target.with_name('suit-cloth-data.mjs').stat().st_size<=4000000:
        break
else:
    raise ValueError('atlas exceeds data budget')
print(vertices,'nodes',quality,'JPEG',len(result),'bytes')
if '--compare' in sys.argv:
    ref=Path(sys.argv[sys.argv.index('--compare')+1])
    for key in charts:
        delta=np.abs(np.load(base/(key+'.npz'))['p']-np.load(ref/(key+'.npz'))['p'])
        print(key,'mm rms',float(np.sqrt((delta**2).mean())),'max',float(delta.max()))
        assert np.sqrt((delta**2).mean())<.12
elif '--check' in sys.argv:
    assert target.read_text(encoding='utf8')==result
else:
    target.write_bytes(result.encode('ascii'))
