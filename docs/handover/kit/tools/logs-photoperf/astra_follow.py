"""Send a follow-up brief into the Astra session that did a job, so it keeps what it learnt.
usage: python astra_follow.py <work tree> <name> <follow-up.md> <tag> [--hours 2]
Takes the last session id from <work tree>/logs/<name>.log and resumes that session with the text of
the follow-up file as the prompt. Appends to the same log. The final words go to
logs/<name>-<tag>.report.md and how it ended to logs/<name>-<tag>.status.json (done, stalled or timeout).
A stall is resumed with the short "continue" prompt, the same way tools/astra.py does."""
import argparse, json, re, sys, time
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('tree'); ap.add_argument('name'); ap.add_argument('brief'); ap.add_argument('tag')
ap.add_argument('--hours', type=float, default=2); ap.add_argument('--idle', type=float, default=20)
ap.add_argument('--retries', type=int, default=3)
a = ap.parse_args()
root = Path(a.tree).resolve()
sys.path.insert(0, str(root / 'tools'))
import astra
astra.ROOT = root
logs = root / 'logs'
log = logs / f'{a.name}.log'
report, status = logs / f'{a.name}-{a.tag}.report.md', logs / f'{a.name}-{a.tag}.status.json'
for f in (report, status):
    f.unlink(missing_ok=True)
prompt = Path(a.brief).read_text(encoding='utf-8')
deadline = time.time() + a.hours * 3600
base = ['-m', astra.MODEL, '-c', 'sandbox_mode="workspace-write"']   # `exec resume` has no -s
result, tries = 'stalled', 0
while result == 'stalled' and tries <= a.retries:
    found = re.findall(r'session id: ([0-9a-f-]{36})', log.read_text(encoding='utf-8', errors='replace'))
    if not found:
        print('no session id in', log); break
    with open(log, 'ab') as out:
        out.write(f'\n===== follow-up {a.tag} {tries} =====\n'.encode())
    result = astra.attempt(['resume', *base, found[-1]], prompt if tries == 0 else astra.CONTINUE, log, report, a.idle, deadline)
    tries += 1
status.write_text(json.dumps({'result': result, 'resumes': tries, 'report': report.exists()}), encoding='utf-8')
print(result, 'resumes', tries)
sys.exit({'done': 0, 'stalled': 3, 'timeout': 4}[result])
