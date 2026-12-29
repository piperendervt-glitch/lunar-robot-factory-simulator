"""Masters the takes of the trial at the projected base into src/audio/trial.
python tools/audiogen/trial/master.py    needs ffmpeg and numpy; run from the repository root.
Voices pass the same suit radio as mission control. Loops join on themselves."""
import subprocess,sys,pathlib,numpy as np
from concurrent.futures import ThreadPoolExecutor
G=pathlib.Path('logs/audio-trial');O=pathlib.Path('src/audio/trial');SR=44100
amp=lambda d:10**(d/20);db=lambda v:20*np.log10(max(float(v),1e-9))
def load(p,af=None):
 r=subprocess.run(['ffmpeg','-v','error','-i',str(p),*(['-af',af] if af else []),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
 return np.frombuffer(r,np.float32).astype(float)
def save(x,p,q):
 p.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libvorbis','-ar','32000' if q<3 else str(SR),'-q:a',str(q),str(p)],input=np.clip(x,-1,1).astype(np.float32).tobytes(),check=True)
def aw(x):
 X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);f2=f*f
 a=12194**2*f2*f2/((f2+20.6**2)*np.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2)+1e-9)*10**.1
 return np.sqrt((np.abs(X*a)**2).sum()*2)/len(x)
def loud(x):
 k=int(.1*SR);e=np.array([np.sqrt((x[i:i+k]**2).mean()) for i in range(0,len(x)-k,k)]);return e>e.max()*.06
def fit(x,target,peak=-3):
 g=amp(target)/aw(x);return x*min(g,amp(peak)/np.abs(x).max())
def voice(p):
 x=load(p,'highpass=f=320,lowpass=f=3600,acompressor=threshold=-22dB:ratio=3:attack=5:release=120:makeup=3dB')
 on=np.nonzero(np.abs(x)>np.abs(x).max()*.02)[0];x=x[max(0,on[0]-2000):on[-1]+6000].copy()
 n=1200;x[:n]*=np.linspace(0,1,n);x[-5000:]*=np.linspace(1,0,5000)
 k=int(.1*SR);m=np.repeat(loud(x),k);y=x[:len(m)][m]
 x=x*min(amp(-23.5)/aw(y),amp(-2)/np.abs(x).max());save(x,O/p.parent.name/(p.stem+'.ogg'),2);return p.parent.name+'/'+p.stem,len(x)/SR,db(np.abs(x).max()),db(aw(y))
def loop(name,target,af=None):
 x=load(G/'fx'/(name+'.mp3'),af);x=x[int(.15*SR):len(x)-int(.15*SR)];c=int(1.2*SR);t=np.linspace(0,1,c)
 y=x[c:].copy();y[-c:]=y[-c:]*np.cos(t*np.pi/2)+x[:c]*np.sin(t*np.pi/2)
 y=fit(y,target);save(y,O/(name+'.ogg'),4);r=np.array([db(np.sqrt((y[i:i+SR]**2).mean())) for i in range(0,len(y)-SR+1,SR)])
 return name,len(y)/SR,db(np.abs(y).max()),db(aw(y)),'range %.1f dB'%(r.max()-r.min())
def shot(name,target,af=None,end=.15):
 x=load(G/'fx'/(name+'.mp3'),af);on=np.nonzero(np.abs(x)>np.abs(x).max()*.006)[0];x=x[max(0,on[0]-150):on[-1]+1500].copy()
 n=int(end*SR);x[-n:]*=np.linspace(1,0,n)**2
 y=fit(x,target,-4);save(y,O/(name+'.ogg'),4);return name,len(y)/SR,db(np.abs(y).max()),db(aw(y))
body='lowpass=f=900,lowpass=f=1400'
jobs=[lambda:loop('lock',-25),lambda:loop('ride',-34,'highpass=f=35,lowpass=f=700'),lambda:loop('home',-41),lambda:loop('control',-39),lambda:loop('works',-29),lambda:loop('dome',-37),
 lambda:shot('vent',-24,end=2.5),lambda:shot('fill',-26,end=.8),lambda:shot('doors',-33,'lowpass=f=420',.8),lambda:shot('grab',-31,body),lambda:shot('sit',-31,body),lambda:shot('belt',-31,'lowpass=f=1800'),lambda:shot('hatch',-27),
 lambda:shot('helmet-off',-29),lambda:shot('helmet-dock',-31,'lowpass=f=5200'),lambda:shot('helmet-on',-29)]
# Names on the command line master only those takes, `voices` only the words
# that lie in the folder of raw takes.
words='voices' in sys.argv or len(sys.argv)<2
if len(sys.argv)>1:jobs=[j for j in jobs if any("'"+n+"'" in repr(j.__code__.co_consts) for n in sys.argv[1:])]
with ThreadPoolExecutor(6) as ex:
 for r in [*ex.map(voice,[] if not words else sorted((G/'ja').glob('*.mp3'))+sorted((G/'en').glob('*.mp3'))),*ex.map(lambda f:f(),jobs)]:print(*[round(v,1) if isinstance(v,float) else v for v in r])
