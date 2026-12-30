"""M1's arrival96 operation sequence. Reuse the initial tab and include
texture-unit warnings in the success criteria. Run after the QA build."""
from pathlib import Path
import tempfile
from entry_landing import ROOT, baseline

print('initial GPU', baseline(), flush=True)
source = ROOT/'tests/arrival96.py'
with tempfile.TemporaryDirectory() as profile:
    script = source.read_text(encoding='utf8')
    script = script.replace("out = root / 'logs/arrival96'", "out = root / 'logs/p6/arrival96'")
    script = script.replace("str(out / 'profile')", repr(profile))
    script = script.replace('p = b.new_page()', 'p = b.pages[0] if b.pages else b.new_page()')
    result = dict(__name__='__main__', __file__=str(source))
    exec(compile(script,str(source),'exec'),result)
    assert not result['errors'], result['errors'][:5]
