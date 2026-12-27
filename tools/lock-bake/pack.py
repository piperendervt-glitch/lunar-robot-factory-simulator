"""python tools/lock-bake/pack.py <stage-directory> src/tex/lock.bin
For each stage k save trace's output as stage{k}.bin and stdout as energy{k}.txt.
Run panels for each of the four bands after stage 0 (see bake.py).
"""
from pathlib import Path
import hashlib,json,sys,zlib
import numpy as np
from scipy.ndimage import gaussian_filter

# A floor and an unrolled barrel above a tiled 6-face irradiance grid.
# Filter the two charts separately so no light crosses their shared seam.
def atlas(file, indoor=False):
    raw=np.fromfile(file,dtype='<f4')
    if not np.isfinite(raw).all() or raw.min()<0: raise ValueError(file)
    top=600*512*3
    image=np.zeros((712,512,3),dtype='f')
    flat=raw[:top].reshape(600,512,3)
    end=top+6*13*16*40*3
    if indoor:
        # Remove exactly the first-hit estimate. The more precise
        # receiver integral replaces it in a separate direct-light map.
        direct=raw[end:].reshape(600,512,3)
        flat-=direct.sum(axis=2,keepdims=True)
        if flat.min()<-.001:raise ValueError('Negative indirect light')
        np.maximum(flat,0,out=flat)
    for j,k in [(0,432),(432,600)]:
        image[j:k]=gaussian_filter(flat[j:k],(1.65,1.65,0))
    field=raw[top:end].reshape(6,13,16,40,3)
    for z in range(13):
        x,y=240*(z%2),600+16*(z//2)
        image[y:y+16,x:x+240]=np.concatenate(field[:,z],axis=1)
    return (image,direct) if indoor else image

def panels(base,forward):
    # Preserve the narrow penumbra across each tube while filtering
    # individual shadow samples. Never filter through the chart seam.
    direct=np.concatenate([np.fromfile(base/f'panels{j}.bin','<f4').reshape(300,1024,3)
                           for j in range(0,1200,300)])
    if not np.isfinite(direct).all() or direct.min()<0:raise ValueError('Invalid direct light')
    audit=[]
    for j,k,area in [(0,432,20*4.4*3.881),(432,600,20*6.4)]:
        sub=direct[2*j:2*k]
        sub[:]=gaussian_filter(sub,(.6,.6,0))
        # Independent forward and reverse flux estimates for each chart.
        a=area*forward[j:k].mean(axis=(0,1),dtype='f8')
        b=area*sub.mean(axis=(0,1),dtype='f8')
        if np.any(abs(a-b)>.02*a):raise ValueError(('Direct flux discrepancy',a,b))
        audit.append(dict(forward=a.tolist(),reverse=b.tolist()))
    return direct,audit

def encode(image):
    # 1/14 stop for green, chroma differences in 1/24 stops. Delta
    # coding after splitting planes gives long runs on neutral surfaces.
    l=np.log2(1+image*4)
    g=l[:,:,1]
    c=[14*g,128+24*(l[:,:,0]-g),128+24*(l[:,:,2]-g)]
    a=np.rint(c).clip(0,255).astype('u1')
    a[:,:,1:]=np.diff(a,axis=2)
    return a.tobytes()

base=Path(sys.argv[1])
lamps,forward=atlas(base/'stage0.bin',True)
direct,charts=panels(base,forward)
data=bytearray(encode(lamps))
for k in range(1,5):
    data.extend(encode(lamps+atlas(base/f'stage{k}.bin')))
payload=zlib.compress(data,9)
# White direct-only irradiance (one channel per pair, 0.75 lux per code).
step=.75
if direct.max()>255*step:raise ValueError('Direct map would clip')
q=np.rint(direct/step).astype('u1')
q[:,1:]=np.diff(q,axis=1)
panel=zlib.compress(q.transpose(2,0,1).tobytes(),9)
# Bind each measured flux balance to the compressed map it accompanied.
# Only the binary is embedded in the page.
audit={'sha256':hashlib.sha256(payload).hexdigest(),
       'directSHA256':hashlib.sha256(panel).hexdigest(),'charts':charts,'lumens':[]}
for k in range(5):
    raw=(base/f'energy{k}.txt').read_bytes()
    line=raw.decode('utf-16' if raw.startswith(b'\xff\xfe') else 'utf-8-sig')
    stage,source,absorbed,escaped,_=map(float,line.split())
    if stage!=k or source<=0 or abs(source-absorbed-escaped)>.02*source:
        raise ValueError(f'Flux balance failed at stage {k}')
    audit['lumens'].append(dict(source=source,absorbed=absorbed,escaped=escaped))
out=Path(sys.argv[2])
out.write_bytes(payload)
out.with_name(out.stem+'-direct.bin').write_bytes(panel)
out.with_suffix('.json').write_text(json.dumps(audit,indent=2)+'\n',encoding='utf-8')
print('raw, compressed and direct-only bytes',len(data),len(payload),len(panel))
total=lamps[:600,:,1]+direct.sum(axis=2).reshape(600,2,512,2).mean(axis=(1,3))
print('closed wall and deck lux',np.percentile(total,[1,10,50,90,99,100]))
