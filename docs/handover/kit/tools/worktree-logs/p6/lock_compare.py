"""Place real headset frames alongside each other and measure 8-bit luminance."""
from PIL import Image,ImageDraw
import numpy as np
import sys,json
from pathlib import Path
here=Path(__file__).parent
pre,post=sys.argv[1:3]
out=here/('compare-'+post)
out.mkdir(exist_ok=True)
rows=[]
names=['entry','centre','car','inner','outer','reverse']
labels=['入口','中央','車の横','内扉','外扉','屋外から']
for index,name in enumerate(names):
    sheet=Image.new('RGB',(1410,535*4),(19,23,28))
    for opened in range(2):
        for eye in range(2):
            i=2*opened+eye
            key=name+str(opened)
            for matte in [True,False]:
                file=key+('-matte' if matte else '')+'-'+'LR'[eye]+'.png'
                a,b=[Image.open(here/p/file).convert('RGB') for p in [pre,post]]
                rgb=np.asarray(b).astype('f')-np.asarray(a)
                delta=np.abs(rgb[:,:,0]*.2126+rgb[:,:,1]*.7152+rgb[:,:,2]*.0722)
                y,x=np.unravel_index(np.argmax(delta),delta.shape)
                rows.append(dict(place=labels[index],opened=opened,eye='LR'[eye],matte=matte,
                                 mean=round(float(delta.mean()),5),max=round(float(delta.max()),3),
                                 maxRGB=int(np.abs(rgb).max()),count=int((delta>6).sum()),x=int(x),y=int(y),
                                 q9999=round(float(np.quantile(delta,.9999)),3)))
                if not matte:
                    for j,im in enumerate([a,b,Image.fromarray(np.clip(abs(rgb)*10,0,255).astype('u1'))]):
                        s=470
                        sheet.paste(im.resize((s,503),Image.Resampling.LANCZOS),(s*j,i*535+30))
                        ImageDraw.Draw(sheet).text((s*j+11,i*535+4),
                          name+' / '+['closed','open'][opened]+' / '+'LR'[eye]+' / '+[pre,post,'abs. difference x10'][j],font_size=17)
                if matte and delta.max()>6:
                    def tile(x,y):
                        box=(max(0,min(a.width-200,x-100)),max(0,min(a.height-200,y-100)))
                        return [q.crop((*box,box[0]+200,box[1]+200)) for q in [a,b,Image.fromarray(np.clip(abs(rgb)*6,0,255).astype('u1'))]]
                    image=Image.new('RGB',(600,200))
                    for j,q in enumerate(tile(x,y)):image.paste(q,(200*j,0))
                    image.save(out/file)
    sheet.save(out/(name+'.jpg'),quality=95)
(out/'stats.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf8')
with (out/'diff.md').open('w',encoding='utf8') as f:
    print('| 場所 | 扉 | 眼 | 光沢を外した平均 | 最大 | 6超の画素 | 最大の座標 | 通常平均 | 通常最大 |',file=f)
    print('|---|---|---|---:|---:|---:|---|---:|---:|',file=f)
    for a,b in zip(rows[::2],rows[1::2]):
        print('|',a['place'],'|','閉開'[a['opened']],'|',a['eye'],'|',a['mean'],'|',a['max'],'|',a['count'],'|',str(a['x'])+','+str(a['y']),'|',b['mean'],'|',b['max'],'|',file=f)
print((out/'diff.md').read_text(encoding='utf8'))

