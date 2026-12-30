"""Wait until the rest of the PC is quiet (all cores under the limit twice in a row), at most the given minutes. Exit 0 either way; prints what it saw."""
import sys, time, psutil
limit = float(sys.argv[1]) if len(sys.argv) > 1 else 40
minutes = float(sys.argv[2]) if len(sys.argv) > 2 else 30
t0 = time.time(); calm = 0
while time.time() - t0 < minutes * 60:
    v = psutil.cpu_percent(interval=4)
    calm = calm + 1 if v < limit else 0
    if calm >= 2: print(f'quiet after {time.time()-t0:.0f} s ({v} %)', flush=True); break
else:
    print(f'never quiet in {minutes} min, going on', flush=True)
