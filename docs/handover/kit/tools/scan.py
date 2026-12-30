"""Scan files or folders for characters that cannot be seen, and for strings that must stay out of a public repository.
python scan.py [--words <file>] <path> [<path> ...]

Invisible characters: format and private-use characters, variation selectors, zero-width fillers, control
characters other than tab and line ends, and a byte order mark anywhere but at the very start.
Private strings: a few general shapes are built in (a home folder in a path, an e-mail address, a machine name).
Personal words (names, handles, other projects) are NOT written here: put one per line in a file that git
ignores and pass it with --words. Without --words the file private/scan-words.txt is used when it exists,
looked for in the current folder and then in every folder above it.
"""
import re, sys, unicodedata
from pathlib import Path
FILLERS = {0x115F, 0x1160, 0x3164, 0xFFA0, 0x00AD, 0x180E, 0x034F, 0x061C}
SHAPES = [('home folder', re.compile(r'[A-Za-z]:[\\/]+Users[\\/]', re.I)), ('home folder', re.compile(r'/(?:home|Users)/[A-Za-z0-9_.-]+/')),
          ('e-mail', re.compile(r'[A-Za-z0-9_.+-]+@(?!users\.noreply\.github\.com|anthropic\.com)[A-Za-z0-9-]+\.[A-Za-z]{2,}')),
          ('machine name', re.compile(r'DESKTOP-[A-Z0-9]{5,}')), ('chat id', re.compile(r'\b(?:cmsg|session|chan)_0[0-9A-Za-z]{10,}'))]
TEXT = {'.md', '.py', '.sh', '.js', '.mjs', '.txt', '.json', '.cmd', '.ps1', '.css', '.html', '.c', '.h', '.cpp', '.yml', '.yaml', ''}
def bad(c, first):
    o = ord(c)
    if c in '\t\n\r': return False
    if o == 0xFEFF: return not first
    if o in FILLERS: return True
    if 0xFE00 <= o <= 0xFE0F or 0xE0100 <= o <= 0xE01EF or 0xE0000 <= o <= 0xE007F: return True
    return unicodedata.category(c) in ('Cf', 'Co', 'Cn', 'Cc', 'Cs', 'Zl', 'Zp')
def words(args):
    if '--words' in args:
        i = args.index('--words'); f = Path(args[i + 1]); del args[i:i + 2]
    else:
        f = next((d / 'private/scan-words.txt' for d in [Path.cwd(), *Path.cwd().parents] if (d / 'private/scan-words.txt').exists()), None)
    if not f or not f.exists():
        print('no word list: only the built-in shapes are looked for'); return []
    return [w.strip() for w in f.read_text(encoding='utf8').splitlines() if w.strip() and not w.startswith('#')]
args = sys.argv[1:]; WORDS = words(args)
files = marks = private = 0
for a in args:
    p = Path(a)
    for x in ([p] if p.is_file() else sorted(q for q in p.rglob('*') if q.is_file() and q.suffix.lower() in TEXT)):
        try: t = x.read_text(encoding='utf8')
        except UnicodeDecodeError: print('NOT UTF-8', x); marks += 1; continue
        files += 1
        hits = [(i, c) for i, c in enumerate(t) if bad(c, i == 0)]
        if hits:
            marks += len(hits); print('INVISIBLE', x, len(hits), [(t.count('\n', 0, i) + 1, 'U+%04X' % ord(c)) for i, c in hits[:6]])
        low = t.lower()
        for w in WORDS:
            if w.lower() in low: private += 1; print('PRIVATE', x, 'word', WORDS.index(w) + 1, 'x', low.count(w.lower()))
        for name, shape in SHAPES:
            m = shape.findall(t)
            if m: private += 1; print('PRIVATE', x, name, len(m), m[:2])
        if '\r' in t: print('CR', x, t.count('\r'))
print('files', files, 'invisible', marks, 'private', private)
sys.exit(1 if marks or private else 0)
