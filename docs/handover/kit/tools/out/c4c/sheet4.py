"""Checkpoint 4 stills, left eye of the pretend headset (1651 x 1766 an eye).
python sheet4.py [out=out/c4c/photoreal-check4-pictures.jpg] [only=comma separated row numbers]
Before = the page of checkpoint 3 (work/logs/c3b), after = the final page (work/logs/c4c).
The lattice row uses my pictures of the lattice state (work/logs/p7c/before), the dust row the two dust levels."""
import sys
sys.path.insert(0, 'C:/dev/lunar-robot-factory-simulator/logs/photoperf')
from sheet import sheet
R = 'C:/dev/lunar-robot-factory-simulator/logs/photoperf/'
C3, FIN, LAT, FINE = R + 'work/logs/c3b/', R + 'work/logs/c4c/', R + 'work/logs/p7c/before/', R + 'work/logs/c4c/vr-fine-tour/'
out = sys.argv[1] if len(sys.argv) > 1 else R + 'out/c4c/photoreal-check4-pictures.jpg'
only = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else None
P = '前（3 回目の確認の時）　'
A = '後（8 番と影の直し）　'
rows = [
    (C3 + 'vr-tour/leg0-50', FIN + 'vr-tour/leg0-50', (0, 380, 1651, 1240), P + '乗り始め', A + '建物の長い影に、地面も車も人も入る'),
    (C3 + 'vr-tour/leave0', FIN + 'vr-tour/leave0', (0, 860, 1651, 1720), P + '見晴らし台の足元', A + '段々の帯が、ぼけた影に'),
    (C3 + 'vr-arrival/bridge-window', FIN + 'vr-arrival/bridge-window', (200, 380, 1300, 1000), P + '通路の窓', A + '遠い物の影ほど縁がぼける'),
    (C3 + 'vr-arrival/cabin-mid', FIN + 'vr-arrival/cabin-mid', (180, 480, 1280, 1000), P + '降下の途中', A + '連絡艇の影が地面に落ちる'),
    (LAT + 'vr-tour/stop', FIN + 'vr-tour/stop', (0, 480, 1100, 1000), '12 時にお見せした格子模様（見晴らし台の左奥）', '直した後'),
    (FIN + 'vr-tour/leg0-50', FINE + 'leg0-50', (500, 380, 1651, 1040), '砂ぼこり「軽い」（初めの設定）', '砂ぼこり「細かい」（VR の詳細設定で選べます）'),
]
cells = []
for i, (b, a, box, lb, la) in enumerate(rows, 1):
    if only and i not in only: continue
    cells.append((b + '-L.png', box, lb))
    cells.append((a + '-L.png', box, la))
sheet(cells, 2, 1500, out, bar=54, quality=86)
