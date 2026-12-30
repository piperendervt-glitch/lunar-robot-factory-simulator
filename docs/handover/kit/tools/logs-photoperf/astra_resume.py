"""Continue an Astra job that was stopped half way: by the orchestrator (for a headset test, say), by the
hard time limit, or by a restart of the PC. (The `run` of tools/astra.py would start it afresh.)
usage: python astra_resume.py <work tree> <name> [--hours 4] [--reason "<why it stopped>"] [--note "<extra words>"]
Takes the last session id from <work tree>/logs/<name>.log and resumes that session with a "continue"
prompt, watching for stalls the same way tools/astra.py does. Appends to the same log; the report and
the status file get the same names as a normal run. With no session id in the log it changes nothing and
exits with 2: write a new brief for the rest then, under another name.
--reason is told to the builder as the cause of the stop; say the real one. --note is added at the end
(what was being measured, a time by which to stop cleanly, and so on)."""
import argparse, json, re, sys, time
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('tree'); ap.add_argument('name')
ap.add_argument('--hours', type=float, default=4); ap.add_argument('--idle', type=float, default=20)
ap.add_argument('--retries', type=int, default=3); ap.add_argument('--note', default='')
ap.add_argument('--reason', default='進行役が止めたか、時間の上限に達したか、PC が再起動したため')
a = ap.parse_args()
root = Path(a.tree).resolve()
sys.path.insert(0, str(root / 'tools'))
import astra
astra.ROOT = root
logs = root / 'logs'
log, report, status = logs / f'{a.name}.log', logs / f'{a.name}.report.md', logs / f'{a.name}.status.json'
if not re.findall(r'session id: ([0-9a-f-]{36})', log.read_text(encoding='utf-8', errors='replace') if log.exists() else ''):
    print('no session id in', log, '- nothing changed'); sys.exit(2)
status.unlink(missing_ok=True)
prompt = (a.reason + '、前回の作業は途中で止まりました。動かしていたブラウザーや試験は全部終わっています'
          '（その時に途中だった測定は、最後まで取れていないので、結果を使わないでください）。'
          '作業ツリーの現状を確認し、依頼の残りを続けてください。終わったら依頼書どおりの最終報告を書いてください。'
          'git の操作はしないこと。' + a.note)
deadline = time.time() + a.hours * 3600
base = ['-m', astra.MODEL, '-c', 'sandbox_mode="workspace-write"']   # `exec resume` has no -s
result, tries = 'stalled', 0
while result == 'stalled' and tries <= a.retries:
    found = re.findall(r'session id: ([0-9a-f-]{36})', log.read_text(encoding='utf-8', errors='replace'))
    if not found:
        print('no session id in', log); break
    with open(log, 'ab') as out:
        out.write(f'\n===== resume {tries} ({time.strftime("%Y-%m-%d %H:%M")}) =====\n'.encode())
    result = astra.attempt(['resume', *base, found[-1]], prompt if tries == 0 else astra.CONTINUE, log, report, a.idle, deadline)
    tries += 1
status.write_text(json.dumps({'result': result, 'resumes': tries, 'report': report.exists()}), encoding='utf-8')
print(result, 'resumes', tries)
sys.exit({'done': 0, 'stalled': 3, 'timeout': 4}[result])
