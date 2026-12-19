"""Render the recorded states with the standard offline Edge harness."""
import json
import subprocess
import sys

steps = [
    dict(world='landing', js="lab.cmd('lang');lab.cmd('watchCrew');lab.render()", shot='arrival'),
    dict(world='settled', js="lab.cmd('people')", shot='people'),
    dict(js="lab.cmd('safety')", shot='safety'),
    dict(js="lab.cmd('residents:shelter:45');lab.run(140);lab.cmd('walk:45');lab.u.az=0;lab.u.alt=.205;lab.u.fov=92;lab.cmd('clean');lab.render()", shot='inside'),
    dict(js="lab.cmd('clean')"),
    dict(world='outside', js="lab.cmd('suits')", shot='suit'),
    dict(js="lab.cmd('helmet');lab.render();lab.cmd('clean');lab.render()", shot='eva'),
    dict(js="lab.cmd('comfort:stereo');lab.render()", shot='stereo'),
    dict(js="lab.cmd('comfort:stereo');lab.cmd('clean');lab.render()", shot='eva-controls'),
    dict(world='service', js="lab.cmd('helmet');lab.cmd('suit:inspect');lab.run(1);lab.u.az=-1.73;lab.u.alt=.58;lab.render();lab.cmd('clean');lab.render()", shot='tool'),
    dict(js="lab.cmd('clean')"),
    dict(world='signs', js="lab.run(130);lab.cmd('safety')", shot='warning'),
    dict(world='report', js="lab.run(130);lab.cmd('inquiry')", shot='inquiry'),
    dict(js="lab.cmd('brief')", shot='brief'),
]
subprocess.run([sys.executable,'tests/shot.py','logs/crew28',json.dumps(steps)],check=True)
