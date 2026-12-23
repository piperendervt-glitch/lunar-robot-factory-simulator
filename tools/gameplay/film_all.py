# Films every scene in both languages, a few at a time, longest first. What is already filmed is skipped, so it can
# be stopped and started again. Settings after "--" go to play.py.
#
#   python tools/gameplay/film_all.py --jobs 2 -- --size 3840 --views 3 --samples 6 --grid .36 --jpeg
#
# One job takes about 8 GB of memory. A second one starts only where there is room for it, and is put back in the
# queue when memory runs short. Windows is kept from going to sleep until all is filmed.
import argparse, pathlib, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parents[1] / 'logs/gameplay'
SCENES = ['first', 'ryugu', 'base', 'seed', 'night']      # longest first
FINE = {'night': ['--views', '4', '--samples', '12', '--grid', '.5']}      # small lamps in the dark need more rays
NEED, LOW = 10, 1.5      # GB free to start another job, and to let the youngest one go


def room():
    """Free memory in GB."""
    if sys.platform != 'win32': return next(int(x.split()[1]) for x in open('/proc/meminfo') if x.startswith('MemAvailable')) / 1048576
    import ctypes
    class Status(ctypes.Structure): _fields_ = [('length', ctypes.c_ulong), ('load', ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ('total', 'free', 'pageTotal', 'pageFree', 'virtualTotal', 'virtualFree', 'extended')]
    s = Status(); s.length = ctypes.sizeof(s); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(s)); return s.free / 2 ** 30


def end(p):
    if sys.platform == 'win32': subprocess.run(['taskkill', '/F', '/T', '/PID', str(p.pid)], capture_output=True)
    else: p.kill()
    p.wait()


split = sys.argv.index('--') if '--' in sys.argv else len(sys.argv)
ap = argparse.ArgumentParser(); ap.add_argument('--jobs', type=int, default=2); ap.add_argument('--langs', default='ja,en'); ap.add_argument('--scenes', default=','.join(SCENES)); a = ap.parse_args(sys.argv[1:split])
todo = [(s, l, 0) for s in a.scenes.split(',') for l in a.langs.split(',') if not (OUT / l / f'{s}.json').exists()]; live = []; began = time.time(); wait = 0
say = lambda *x: print(time.strftime('%H:%M:%S'), *x, flush=True)
if sys.platform == 'win32': import ctypes; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
say(len(todo), 'to film,', f'{room():.1f} GB free')
while todo or live:
    if todo and len(live) < a.jobs and (not live or time.time() > wait and room() > NEED):
        s, l, tries = todo.pop(0); (OUT / l).mkdir(parents=True, exist_ok=True); log = open(OUT / l / f'{s}.log', 'a', encoding='utf-8')
        live.append((s, l, tries, subprocess.Popen([sys.executable, '-X', 'utf8', str(HERE / 'play.py'), 'film', s, '--lang', l, *sys.argv[split + 1:], *FINE.get(s, [])], cwd=HERE.parents[1], stdout=log, stderr=log, stdin=subprocess.DEVNULL)))
        say('start', s, l, f'{room():.1f} GB free'); wait = time.time() + 180      # its memory grows for a while
    time.sleep(2)
    if len(live) > 1 and room() < LOW: s, l, tries, p = live.pop(); say('memory is short, later:', s, l); end(p); todo.insert(0, (s, l, tries)); wait = time.time() + 1800
    for j in live[:]:
        s, l, tries, p = j
        if p.poll() is None: continue
        live.remove(j); done = (OUT / l / f'{s}.json').exists(); say('done' if done else 'FAILED', s, l)
        if not done and tries < 1: todo.insert(0, (s, l, tries + 1))
say('all finished after %.1f h' % ((time.time() - began) / 3600))
