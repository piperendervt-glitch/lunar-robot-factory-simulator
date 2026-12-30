from PIL import Image,ImageChops
from pathlib import Path
import json,sys
p=Path(__file__).resolve().parent
def results(folder,f,other='new'):
    details=[]
    for img in sorted((p/(folder+'main')).glob('*.png')):
        k=img.stem
        b=p/(folder+other)/img.name
        if not b.exists():continue
        a=Image.open(img).convert('RGB')
        z=Image.open(b).convert('RGB')
        rgb=ImageChops.difference(a,z).split()
        dif=ImageChops.lighter(ImageChops.lighter(*rgb[:2]),rgb[2])
        n=a.width*a.height-dif.histogram()[0]
        print(f'| {folder}{k} | [{a.width} × {a.height}]({img.parent.name}/{img.name}) | [比較後]({b.parent.name}/{b.name}) | {n:,} | {dif.getextrema()[1]} |',file=f)
        details.append((k,n,dif.getextrema()[1]))
    print(folder,details)
with (p/'flat.md').open('w',encoding='utf8') as f:
    print('# 通常の画面での比較\n\n左右の列の PNG は出発点と P6。同じ設定で WebGL の RGB を描画直後に読み、一つでも成分の違う画素を数えた。screen は M1 の静止試験。screen の clear は続けて同じ回数描いた対照で、チリの描画はもともと両版にない。\n',file=f)
    if (p/'steady-main').exists():
        print('steady は呼吸の変化を止めて描画履歴を捨て、同じ高設定へ戻した比較。8 は 8 コマ後、末尾なしは 32 コマ後、clear は測光を合わせて 32 コマ、centre は時間方向に合成する前の中心の標本。[撮影](screen.py)と[履歴の対照](screen_fixed.py)。\n',file=f)
    print('| 名前 | 出発点 | P6 | 差のある画素 | 最大成分差 |\n|---|---|---|---:|---:|',file=f)
    for folder in ['screen-','steady-','fixed-']:
        if (p/(folder+'main')).exists():results(folder,f)
    if (p/'screen-main2').exists():
        print('\n## 出発点同士\n\n同じ qa-m51.html を別々に起動したときの差。\n\n| 名前 | 出発点 | 再撮影 | 差のある画素 | 最大成分差 |\n|---|---|---|---:|---:|',file=f)
        results('screen-',f,'main2')
