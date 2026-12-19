"""Small dependency-free vector drawings for the study."""
from study import DESIGNS, BASELINE, B, C, save, tube
from math import log10
from html import escape
import electrical as el

INK,TEAL,RED,GOLD,FAINT = "#142C43","#087A71","#A93E26","#D7872F","#DFE9EE"


class Sheet:
    def __init__(self,title,height):
        self.lines = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 {height}">',
                      f"<title>{escape(title)}</title>",
                      '<rect width="100%" height="100%" fill="#fff"/>',
                      '<g font-family="Yu Gothic,Meiryo,sans-serif">']
        self.label(34,44,title,24,bold=True)

    def label(self,x,y,text,size=16,color=INK,anchor="start",bold=False):
        weight = 700 if bold else 400
        self.lines.append(f'<text x="{x}" y="{y}" fill="{color}" text-anchor="{anchor}" '
                          f'font-weight="{weight}" font-size="{size}">{escape(str(text))}</text>')

    def box(self,x,y,w,h,color):
        self.lines.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}"/>')

    def line(self,pts,color,w=2,dash="none"):
        data = " ".join(f"{x:.2f},{y:.2f}" for x,y in pts)
        self.lines.append(f'<polyline points="{data}" fill="none" stroke="{color}" '
                          f'stroke-width="{w}" stroke-dasharray="{dash}"/>')

    def finish(self,name):
        save(name,"\n".join(self.lines+["</g></svg>"])+"\n")


def draw(rows):
    pic = Sheet("走行中の基地電力　｜　同じ 390 K で比較",407)
    watts = [BASELINE["input_W"]]+[row["input_W"] for row in rows]
    for i,(name,p) in enumerate(zip(["標準版","A　単面 CaO","B　両面 CaO","C　両面 Ba 添加"],watts)):
        y = 105+i*65
        pic.label(36,y+5,name,18,bold=True)
        pic.box(237,y-17,650,30,"#F1F5F6")
        pic.box(237,y-17,p*650/watts[0],30,INK if not i else TEAL)
        pic.label(1032,y+5,f"{p:,.1f} W",20,INK,"end",True)
    pic.label(36,367,"ヒーター、信号回路、過渡用の枠、変換損失を含む。全管予熱と外部機器は別。")
    pic.finish("power.svg")
    pic = Sheet("共通陰極の断面　｜　B・C の双三極管",525)
    for x,side in [(245,"左"),(835,"右")]:
        pic.box(x-12,106,24,286,INK)
        pic.label(x,93,side+"の陽極","17",INK,"middle")
    for x in (433,647):
        for y in range(137,398,76):
            pic.box(x-7,y-7,14,14,TEAL)
        pic.label(x,107,"格子",17,TEAL,"middle")
    for x,c,w in [(476,GOLD,16),(492,INK,16),(508,FAINT,24),(532,RED,16),
                  (548,FAINT,24),(572,INK,16),(588,GOLD,16)]:
        pic.box(x,159,w,182,c)
    for y in [136,108,364,392]:
        pic.box(476,y-5,128,10,"#768799")
    for x,sign in ((476,-1),(604,1)):
        for y in (175,251,327):
            end = x+sign*197
            pic.line([(x,y),(end,y)],RED)
            pic.line([(end-sign*10,y-5),(end,y),(end-sign*10,y+5)],RED)
    pic.label(540,87,"Fe 遮熱板",16,INK,"middle")
    pic.label(38,218,"放出面は外向き",17)
    pic.label(38,248,"電流を別々に制御",17)
    pic.label(891,218,"中央は発熱線",17,RED)
    pic.label(891,248,"白青は絶縁層",17)
    pic.label(891,278,"黄は放出層",17)
    pic.label(350,430,"2.50 mm",17,INK,"middle")
    pic.label(453,430,"0.55",17,TEAL,"middle")
    pic.label(540,430,"1.60",17,RED,"middle")
    pic.label(627,430,"0.55",17,TEAL,"middle")
    pic.label(730,430,"2.50 mm",17,INK,"middle")
    pic.label(38,482,"模式図。赤矢印は電子の進む方向。支持帯と共通電位に結ぶ Ti 板の端の接続は省略。")
    pic.finish("dual.svg")
    pic = Sheet("温度と放出電流　｜　2.0 × 1.2 mm の片面",485)
    def x(t):
        return 115+2*(t-800)
    def y(amps):
        return 400-45*(log10(amps)+3)
    for t in range(800,1251,50):
        pic.line([(x(t),85),(x(t),400)],FAINT)
        pic.label(x(t),425,str(t),15,anchor="middle")
    for n in range(-3,5):
        h = y(10**n)
        pic.line([(115,h),(1015,h)],FAINT)
        pic.label(100,h+6,f"{10**n:g}",15,anchor="end")
    for d,color in [(B,TEAL),(C,RED)]:
        pts = [(x(t),y(2.04*tube.rd(t,d.phi))) for t in range(800,1251)]
        pic.line([(xx,yy) for xx,yy in pts if 85<=yy<=400], color,3)
        pic.box(x(d.temp)-5,y(el.dc(d)[0])-5,10,10,color)
    line = y(el.dc(B)[2])
    pic.line([(115,line),(1015,line)],INK,1.8,"6 5")
    pic.label(480,line-12,"必要量 4.70 µA",16)
    pic.label(38,82,"µA",16)
    pic.label(320,112,"C　仮定 1.60 eV",18,RED)
    pic.label(810,375,"B　仮定 2.10 eV",18,TEAL)
    pic.label(540,463,"陰極温度（K）　■ は設計点",17,anchor="middle")
    pic.finish("emission.svg")
