"""Wait until none of this study's measuring programs has run for 20 s."""
import time, psutil
def busy():
    for p in psutil.process_iter(['name', 'cmdline']):
        c = p.info['cmdline'] or []
        if p.info['name'] == 'python.exe' and any(a.endswith(('trial.py', 'parts.py', 'waitquiet.py', 'scenes.py')) for a in c): return True
    return False
calm = 0
while calm < 4:
    calm = 0 if busy() else calm + 1
    time.sleep(5)
print('free', flush=True)
