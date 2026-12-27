"""Compile trace.cpp, panels.cpp and escape.cpp with C++17 optimizations.
Each command computes one independent stage or band.
python tools/lock-bake/bake.py <trace executable> <work directory> <0..4>
After stage 0, run for each of the four bands of direct panel irradiance:
python tools/lock-bake/bake.py <panels executable> <work directory> panels-<0..3>
Run pack.py once after all stages and bands are complete.
"""
from pathlib import Path
import subprocess, sys, zlib

exe, work, part = Path(sys.argv[1]).resolve(), Path(sys.argv[2]), sys.argv[3]
if part.startswith('panels-'):
    first=300*int(part[7:])
    if first not in range(0,1200,300):raise ValueError('Use a band from 0 to 3')
    subprocess.run([exe,work/'room0.bin',work/'lights0.txt',str(first),str(first+300),
                    work/f'panels{first}.bin'],check=True)
    sys.exit()
stage=int(part)
if not 0 <= stage <= 4:
    raise ValueError('Use a stage from 0 to 4')
work.mkdir(exist_ok=True, parents=True)
# Keep all files independent so stages may also be run in parallel.
mesh, lights = work/f'room{stage}.bin', work/f'lights{stage}.txt'
for name, dest in [('export', mesh), ('sources', lights)]:
    subprocess.run(['node', Path(__file__).with_name(name+'.mjs'), dest], check=True)
count = 450000 if stage else 900000
result = subprocess.check_output([exe, mesh, lights, str(stage), str(count), work/f'stage{stage}.bin'])
(work/f'energy{stage}.txt').write_bytes(result)
print('stage input absorbed escaped residual', result.decode('ascii').strip())
if stage == 0:
    binary = work/'escape.bin'
    subprocess.run([exe.with_name('escape'+exe.suffix), mesh, binary], check=True)
    Path('src/tex/lock-escape.bin').write_bytes(zlib.compress(binary.read_bytes(), 9))
