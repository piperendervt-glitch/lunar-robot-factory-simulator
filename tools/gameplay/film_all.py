# Films every scene in both languages, a few at a time, longest first. What is already filmed is skipped, so it can
# be stopped and started again. Settings after "--" go to play.py.
#
#   python tools/gameplay/film_all.py --jobs 2 -- --size 3840 --views 3 --samples 6 --grid .36
import argparse, pathlib, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parents[1] / 'logs/gameplay'
SCENES = ['first', 'ryugu', 'base', 'seed', 'night']      # longest first
split = sys.argv.index('--') if '--' in sys.argv else len(sys.argv)
ap = argparse.ArgumentParser(); ap.add_argument('--jobs', type=int, default=2); ap.add_argument('--langs', default='ja,en'); ap.add_argument('--scenes', default=','.join(SCENES)); a = ap.parse_args(sys.argv[1:split])
todo = [(s, l, 0) for s in a.scenes.split(',') for l in a.langs.split(',') if not (OUT / l / f'{s}.json').exists()]; live = []; began = time.time()
say = lambda *x: print(time.strftime('%H:%M:%S'), *x, flush=True)
while todo or live:
    while todo and len(live) < a.jobs:
        s, l, tries = todo.pop(0); (OUT / l).mkdir(parents=True, exist_ok=True); log = open(OUT / l / f'{s}.log', 'a', encoding='utf-8')
        live.append((s, l, tries, subprocess.Popen([sys.executable, '-X', 'utf8', str(HERE / 'play.py'), 'film', s, '--lang', l, *sys.argv[split + 1:]], cwd=HERE.parents[1], stdout=log, stderr=log, stdin=subprocess.DEVNULL))); say('start', s, l); time.sleep(20)
    time.sleep(2)
    for j in live[:]:
        s, l, tries, p = j
        if p.poll() is None: continue
        live.remove(j); done = (OUT / l / f'{s}.json').exists(); say('done' if done else 'FAILED', s, l)
        if not done and tries < 1: todo.insert(0, (s, l, tries + 1))
say('all finished after %.1f h' % ((time.time() - began) / 3600))
