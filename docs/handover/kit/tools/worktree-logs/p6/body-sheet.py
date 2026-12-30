"""Side by side views of the two eyes, preserving original PNG files."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys
here=Path(__file__).parent
out=here/'body'
out.mkdir(exist_ok=True)
font=ImageFont.truetype('arial.ttf',17)
def group(name,labels,columns=4,w=386):
    rows=(len(labels)+columns-1)//columns
    h=int(w*1766/1651)
    img=Image.new('RGB',(w*columns,(h+29)*rows),'#202020')
    draw=ImageDraw.Draw(img)
    for i,(dataset,label,eye) in enumerate(labels):
        x=i%columns*w;y=i//columns*(h+29)
        file=here/('body-'+dataset)/f'{label}-{eye}.png'
        if file.exists():
            with Image.open(file) as pic:
                img.paste(pic.convert('RGB').resize((w-1,h),Image.Resampling.LANCZOS),(x,y+29))
            draw.text((x+8,y+4),f'{dataset}   {label}   {eye}',font=font,fill='white')
    img.save(out/(name+'.jpg'),quality=94)
sets=sys.argv[1:] or ['before','after']
for s in sets:
    keys=['hut','arm-1','elbow-1','forearm-1','hand-1','clear','arm1','elbow1','forearm1','hand1','settled']
    group('isolated-'+s,[(s,place+'-'+k,'L') for place,start in [('bridge','window'),('hall','turn')] for k in [start,*keys]],6,310)
    group('mist-'+s,[(s,k,'L') for k in ['outside-M1','outside-film','outside-clear','terminal','terminal-film']],5,325)
for place in ('lock','exit','moon','bridge','hall','home10','outside','cabin'):
    labels=['low','chest','face','palm','back','down']
    if place in ('lock','outside'):
        group('joints-'+place,[(s,place+'-'+k,eye) for k in ['reach','held','lost'] for eye in 'LR' for s in sets],2*len(sets))
    group('hands-'+place,[(s,place+'-'+k,eye) for k in labels for eye in 'LR' for s in sets],2*len(sets))
group('boarding',[(s,'board-'+k,eye) for k in ['before','after'] for eye in 'LR' for s in sets],2*len(sets))
group('turn',[(s,k,eye) for k in ['bridge-window','bridge-settled','hall-turn','hall-settled'] for eye in 'LR' for s in sets],2*len(sets))
if 'after' in sets:
    keys=['lock','exit','moon','cabin','bridge','hall','outside','home10']
    im=Image.new('RGB',(1280,1368))
    for i,(key,posture) in enumerate((k,t) for k in keys for t in ('chest','down')):
        with Image.open(here/'body-after'/f'{key}-{posture}-L.png') as src:
            im.paste(src.resize((320,342),Image.Resampling.LANCZOS),(320*(i%4),342*(i//4)))
    im.save(out/'inspection.png')
    def closeups(name,areas):
        details=Image.new('RGB',(662*len(sets),662*len(areas)))
        for j,s in enumerate(sets):
            for i,(key,x,y) in enumerate(areas):
                with Image.open(here/('body-'+s)/(key+'-L.png')) as src:
                    details.paste(src.crop((x,y,x+662,y+662)),(j*662,i*662))
        details.resize((420*len(sets),420*len(areas))).save(out/(name+'.jpg'),quality=96)
    closeups('details',[('cabin-face',989,382),('bridge-back',367,360),('lock-palm',369,350),('moon-face',989,382)])
    closeups('pads',[('cabin-chest',735,1104),('lock-chest',735,1104),('bridge-chest',80,850),('lock-chest',80,850)])
