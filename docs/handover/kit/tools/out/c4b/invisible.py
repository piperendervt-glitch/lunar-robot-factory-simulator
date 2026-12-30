"""Scan the files git reports as changed or new in the worktree for characters that cannot be seen.
python out/c4b/invisible.py [extra files...]"""
import subprocess, sys, unicodedata
from pathlib import Path
W = Path('C:/dev/lunar-robot-factory-simulator/logs/photoperf/work')
names = [l[3:].strip().strip('"') for l in subprocess.check_output(['git', 'status', '--porcelain'], cwd=W, encoding='utf8').splitlines()]
names += sys.argv[1:]
FILLERS = {0x115F, 0x1160, 0x3164, 0xFFA0, 0x00AD, 0x180E, 0x034F, 0x061C}
def bad(c, first):
    o = ord(c)
    if c in '\t\n\r': return False
    if o == 0xFEFF: return not first
    if o in FILLERS: return True
    if 0xFE00 <= o <= 0xFE0F or 0xE0100 <= o <= 0xE01EF or 0xE0000 <= o <= 0xE007F: return True
    return unicodedata.category(c) in ('Cf', 'Co', 'Cn', 'Cc', 'Cs', 'Zl', 'Zp')
total = files = 0
for n in names:
    f = W / n
    if f.is_dir():
        fs = [x for x in f.rglob('*') if x.is_file()]
    else:
        fs = [f]
    for x in fs:
        try: t = x.read_text(encoding='utf8')
        except UnicodeDecodeError: print('NOT UTF-8', x); total += 1; continue
        files += 1
        hits = [(i, c) for i, c in enumerate(t) if bad(c, i == 0)]
        if hits:
            total += len(hits)
            print(x.relative_to(W), len(hits), [(t.count('\n', 0, i) + 1, 'U+%04X' % ord(c)) for i, c in hits[:8]])
print('files', files, 'marks', total)
