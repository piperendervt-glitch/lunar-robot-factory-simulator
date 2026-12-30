"""Run a brief through Codex CLI and never wait forever.

    python tools/astra.py run   <brief.md> <name>      # logs/<name>.log, logs/<name>.report.md, logs/<name>.status.json
    python tools/astra.py watch <log> [--idle 20]      # exits 3 when the log stops growing

`run` starts the model, watches its output, and when nothing has been written for --idle minutes it
stops the process tree and resumes the same session with a short "continue" prompt. It gives up after
--retries resumes or --hours in total. It always exits, and the status file says how it ended:
done, stalled or timeout. The caller only has to wait for this script.
"""
import argparse, json, os, re, subprocess, sys, threading, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = 'gpt-6.3-astra'
CONTINUE = ('前回の作業は応答が途切れたため中断されました。作業ツリーの現状を確認し、依頼の残りを続けてください。'
            '終わったら依頼書どおりの最終報告を書いてください。git の操作はしないこと。')


def kill(p):
    if p.poll() is None:
        subprocess.run(['taskkill', '/PID', str(p.pid), '/T', '/F'], capture_output=True)


def attempt(args, prompt, log, report, idle, deadline):
    """Return 'done', 'stalled' or 'timeout'."""
    exe = 'codex.cmd' if os.name == 'nt' else 'codex'
    with open(log, 'ab') as out:
        p = subprocess.Popen([exe, 'exec', *args, '-o', str(report), '-'], stdin=subprocess.PIPE,
                             stdout=out, stderr=subprocess.STDOUT, cwd=ROOT)
        threading.Thread(target=lambda: (p.stdin.write(prompt.encode('utf-8')), p.stdin.close()), daemon=True).start()
        while True:
            try:
                p.wait(timeout=20)
                return 'done' if p.returncode == 0 and report.exists() and report.stat().st_size else 'stalled'
            except subprocess.TimeoutExpired:
                pass
            now = time.time()
            if now > deadline:
                kill(p); return 'timeout'
            if now - log.stat().st_mtime > idle * 60:
                kill(p); return 'stalled'


def run(a):
    logs = ROOT / 'logs'; logs.mkdir(exist_ok=True)
    log, report, status = logs / f'{a.name}.log', logs / f'{a.name}.report.md', logs / f'{a.name}.status.json'
    for f in (report, status):
        f.unlink(missing_ok=True)
    log.write_bytes(b'')
    deadline = time.time() + a.hours * 3600
    brief = Path(a.brief).read_text(encoding='utf-8')
    base = ['-m', MODEL]
    result, tries = attempt([*base, '-s', 'workspace-write', '-C', str(ROOT)], brief, log, report, a.idle, deadline), 0
    while result == 'stalled' and tries < a.retries:
        tries += 1
        found = re.findall(r'session id: ([0-9a-f-]{36})', log.read_text(encoding='utf-8', errors='replace'))
        if not found:
            break
        with open(log, 'ab') as out:
            out.write(f'\n===== resume {tries} =====\n'.encode())
        result = attempt(['resume', *base, '-c', 'sandbox_mode="workspace-write"', found[0]],
                         CONTINUE, log, report, a.idle, deadline)
    status.write_text(json.dumps({'result': result, 'resumes': tries, 'report': report.exists()}), encoding='utf-8')
    print(result, 'resumes', tries)
    return {'done': 0, 'stalled': 3, 'timeout': 4}[result]


def watch(a):
    log = Path(a.log)
    while time.time() - log.stat().st_mtime < a.idle * 60:
        time.sleep(30)
    print('stalled: no output for', a.idle, 'min')
    return 3


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    r = sub.add_parser('run'); r.add_argument('brief'); r.add_argument('name')
    r.add_argument('--idle', type=float, default=20); r.add_argument('--retries', type=int, default=3)
    r.add_argument('--hours', type=float, default=6)
    w = sub.add_parser('watch'); w.add_argument('log'); w.add_argument('--idle', type=float, default=20)
    a = ap.parse_args()
    sys.exit(run(a) if a.cmd == 'run' else watch(a))
