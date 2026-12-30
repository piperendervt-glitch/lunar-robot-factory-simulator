"""Display-referred Y' on registered parts. Coordinates use the 1651x1766 left eye."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont

here=Path(__file__).parent
out=here/'body'
out.mkdir(exist_ok=True)
font=ImageFont.truetype('arial.ttf',16)
sets=sys.argv[1:] or ['before','after']
boxes={'knob':(945,1018,1007,1058),'dial':(1055,1052,1115,1070),
       'case':(940,1135,1270,1151),'seal':(940,1230,1270,1290),
       'sleeve':(540,700,650,820),'cloth':(920,1410,1250,1530)}
table=['|Set|Position|Pass|EV|'+'|'.join(boxes)+'|Tips|',
       '|---|---|---|---|'+'---|'*(len(boxes)+1)]
def luminance(im,box,mask=None):
    y=np.asarray(im.crop(box).convert('RGB'),dtype=np.float32)@np.array([.2126,.7152,.0722])
    if mask is not None:
        y=y[mask]
    return f'{y.mean():.2f}' if y.size else '—'
images=[]
for s in sets:
    folder=here/('body-'+s)
    if not (folder/'tour.json').exists():continue
    stats=json.loads((folder/'tour.json').read_text(encoding='utf8'))
    files=folder/'arrival.json'
    if files.exists():
        stats.update(json.loads(files.read_text(encoding='utf8')))
        def read(k):
            with Image.open(folder/(k+'-L.png')) as im:
                return np.array(im.crop((842,922,1582,1650)).convert('RGB'),float)@np.array([.2126,.7152,.0722])
        for a,b in [('outside-M1','outside-film'),('outside-M1','outside-clear'),('terminal','terminal-film')]:
            q,r=read(a),read(b)
            print(s,a,b,'mean Y',q.mean(),r.mean(),'mean absolute delta',np.abs(q-r).mean())
    for place in ('lock','exit','moon','outside','home10','bridge','hall','cabin'):
        if place+'-down' not in stats:continue
        def file(k):return folder/(place+'-'+k+'-L.png')
        tip=(640,340,890,600)
        mask=None
        if file('probe10').exists():
            r,g,b=np.asarray(Image.open(file('probe10')).crop(tip).convert('RGB'),dtype=float).transpose(2,0,1)
            mask=(g>r+35)&(g>b+25)
        print(s,place,'tip pixels',mask.sum() if mask is not None else 0)
        for key in ['down','snap',*[f'probe{i}' for i in range(1,10)],'probe11']:
            f=file(key)
            if not f.exists():continue
            with Image.open(f) as im:
                row=[s,place,key,'%.3f'%stats[place+'-'+key]['ev']]
                region=boxes
                if place in ('outside','home10','moon'):
                    region=dict(boxes,knob=(962,1001,1008,1022),dial=(1056,1041,1108,1053))
                row.extend(luminance(im,box) for box in region.values())
                row.append(luminance(im,tip,mask) if mask is not None else '—')
                table.append('|'+'|'.join(row)+'|')
                if key=='down':images.append((s+'   '+place,im.crop((765,970,1400,1400))))
print('\n'.join(table))
(out/'values.md').write_text('\n'.join(table)+'\n',encoding='utf8')
if images:
    atlas=Image.new('RGB',(635*len(sets),460*8),'#202020')
    draw=ImageDraw.Draw(atlas)
    for label,im in images:
        s,place=label.split()
        x,y=sets.index(s)*635,['lock','exit','moon','outside','home10','bridge','hall','cabin'].index(place)*460
        draw.text((x+7,y+5),label,font=font)
        atlas.paste(im,(x,y+26))
    atlas.crop((0,0,atlas.width,460*3)).save(out/'console.png')
    atlas.crop((0,460*3,atlas.width,460*8)).save(out/'console-arrival.png')
