"""Print the assembly guide after generating the drawings in logs/chassis."""
from pathlib import Path
from markdown_it import MarkdownIt
from playwright.sync_api import sync_playwright
import os,re
root=Path(__file__).resolve().parents[2]
out=root/'logs'
md=MarkdownIt().enable('table')
txt=(root/'docs/rover-bench.md').read_text(encoding='utf8')
sections=re.split(r'\n(?=## )',txt)
assert len(sections)==7, 'Review pagination before printing the guide'
sheet="""<!doctype html><html lang="ja"><meta charset="utf-8"><title>小型4輪ローバー　試作01</title>
<style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#e3ebef;color:#192f42;font:11pt/1.68 "Meiryo",sans-serif}
section{position:relative;width:210mm;height:296.8mm;padding:13mm 15mm 17mm;margin:0 auto;background:#fff;break-after:page}
section:last-child{break-after:auto}header,footer{display:flex;justify-content:space-between;align-items:center;color:#136c67;letter-spacing:.1em;font:bold 9pt/1.4 "Meiryo",sans-serif}
header{border-top:1.4mm solid #17374a;padding:3mm 0 3.5mm}header em{font-style:normal;color:#b45519}
footer{position:absolute;bottom:8mm;left:15mm;right:15mm;border-top:1px solid #aac4cb;padding-top:2.5mm;color:#53737e;letter-spacing:.02em}
h1,h2{line-height:1.2;margin:2mm 0 5mm;color:#113347}h1{font-size:25pt}h2{font-size:20pt}
p{margin:0 0 3mm}strong{color:#a44208}ol{margin:3mm 0;padding-left:7mm}li{margin-bottom:2.7mm}li::marker{font-weight:bold;color:#136c67}
table{width:100%;border-collapse:collapse;font-size:10.2pt;line-height:1.55;margin:4mm 0 5mm}th{text-align:left;background:#1b4152;color:white}
td,th{vertical-align:top;padding:2.15mm 2.6mm;border-bottom:1px solid #d2e0e2}
tr:nth-child(odd) td{background:#eff5f4}td:first-child{font-weight:bold;color:#175755;min-width:32mm}
td:nth-child(2){min-width:17mm}a{color:#046862}code{font-family:Consolas,monospace;color:#164e5a;font-size:10pt}pre{padding:3mm;background:#e9f3f5;line-height:1.45;margin:3mm 0 5mm}
img{display:block;width:100%;object-fit:contain;height:125mm;margin:0 auto 4mm}.p0 img{background:#e6e6e6;height:119mm}.p3 img{height:135mm}
.p2 img{height:134mm}.p4 table{font-size:10pt}.p4 td,.p4 th{padding:1.7mm 2.4mm}.p4 td:first-child{min-width:47mm}
.p6 td:first-child{min-width:36mm}.p6 td:last-child{min-width:26mm}
.x{padding:0;overflow:hidden}.x svg{display:block;width:210mm;height:297mm}
</style><body>"""
for i,sec in enumerate(sections):
    html=md.render(sec)
    if i in (0,2,3):
        name={0:'Assembly',2:'Mounting',3:'Exploded'}[i]
        end='</h1>' if i==0 else '</h2>'
        html=html.replace(end,end+f'<img src="chassis/{name}.png">')
    sheet+=f'<section class="p{i}"><main><header><span>LUNAR ROBOT FACTORY　 /　 ROVER 01</span><em>台上試験用　・　試作設計</em></header>{html}</main><footer><span>2027.01　 /　 取付寸法・停止時間は現物で確認</span><span>0{i+1}　/　09</span></footer></section>'
for name in ['01-Base','02-Deck']:
    sheet+='<section class="x">'+(out/f'chassis/{name}-A4.svg').read_text(encoding='utf8')+'</section>'
path=out/'guide.html';path.write_text(sheet+'</body></html>',encoding='utf8')
with sync_playwright() as p:
    b=p.chromium.launch(channel=os.environ.get('PW_CHANNEL','chrome'),args=['--disable-gpu'])
    page=b.new_page()
    page.goto(path.as_uri())
    page.emulate_media(media='print')
    page.evaluate('document.fonts.ready')
    sizes=page.evaluate('''()=>[...document.querySelectorAll('main')].map(m=>{
    const gap=()=>m.nextSibling.getBoundingClientRect().y-m.getBoundingClientRect().bottom
    let scale=1
    while(gap()<12&&scale>.8){scale-=.01;m.style.zoom=scale}
    return [Math.floor(gap()),scale,m.scrollWidth-m.clientWidth]})''')
    print('Remaining space, zoom, overflow:',sizes)
    assert all(a>0 and c<=1 for a,s,c in sizes)
    assert page.evaluate('Array.from(document.images).every(i=>i.naturalWidth>0)')
    page.pdf(path=str(out/'Rover01-Guide.pdf'),print_background=True,prefer_css_page_size=True)
    b.close()
