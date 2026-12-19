"""Verify standard wired programs with the measured phase budget and cold tubes."""
from collections import Counter
from math import sin, floor
from heapq import heappush, heappop
from csv import DictReader
from random import Random

from study import DESIGNS, A, B, C, BASE, ROOT, cpu, osc, write, save
import electrical as el


def verified_net(program, dest):
    net = cpu.synthesize(cpu.assemble(program))
    path = ROOT/dest
    save(dest, net.dump())
    assert path.read_bytes().decode().splitlines() == (BASE/dest).read_text(encoding="utf-8").splitlines()
    return cpu.Circuit.read(path.read_text(encoding="utf-8"))


def idle(net):
    # Only for the stock six-word production circuit, starting with PC=3.
    assert net.dump() == (BASE/"cpu_net.txt").read_text(encoding="utf-8")
    return set(("g0 g1 g2 g3 g4 g5 g8 g12 g51 g67 g83 b244 "
                "g98 g108 g118 nP0 nP1 nP2 nmP0 nmP1 nmP2").split()) | {
        name for name,g in net.nodes.items() if g.group == "adder"}


def machine(d, net):
    """Leave any spare phase time in place, truncate transition regions."""
    count = tuple(floor(w/el.stages(d)[1]) for w in el.ring(d)[1])
    m = cpu.Machine(net,timed=True)
    assert all(a>=b for a,b in zip(count,m.slots)), (d,count,m.slots)
    m.slots = count
    return m


def disable(m, names):
    # Physical open circuit: an all-cold parallel group pulls up regardless
    # of its inputs. A NOR fed by RESET=0 on both pins is constant high.
    assert m.values[m.ids["RESET"]] == 0 and m.values[m.ids["P3"]] == 1
    for name in names:
        m.ops[m.ids[name]-len(cpu.INPUTS)] = (m.ids["RESET"],)*2


def boot(d, net, cold):
    m = machine(d,net)
    assert m.cycle(0,1) == (0,0,0)
    for result in [(1,3,0),(2,2,0),(1,2,0),(2,1,0),(1,1,0),(2,0,0),(3,0,0)]:
        assert m.cycle(0) == result
    disable(m,cold)
    return m


def track(d, net, period, cold):
    for y0, a0 in ((2.,0.),(-3.,0.),(0.,.05)):
        m = boot(d,net,cold)
        y, theta, held = y0, a0, 0
        tail = []
        for i in range(round(20/period)):
            x = round(-y-40*sin(theta))
            assert -4 <= x <= 3
            assert m.cycle(x) == (4,x%16,held%16)
            assert m.cycle(x) == (5,(2*x)%16,held%16)
            pc,acc,bits = m.cycle(x)
            assert (pc,acc,bits) == (3,(2*x)%16,(2*x)%16)
            y,theta = cpu.move(y,theta,held,period)
            if i*period >= 15.:
                tail.append(abs(y))
            yield d.key,period,y0,a0,(i+1)*period,x,held,y,theta,cpu.signed(bits)
            held = cpu.signed(bits)
        assert max(tail)<.5, (period,max(tail))


def cooling(d, net):
    """Disable one physical package per instruction at skewed times.

    For A, one side of a two-input gate can continue conducting.
    These are threshold-crossing tests, not a thermal transient solution.
    """
    tag = "BC" if d.double else "A"
    with (ROOT/("packages_"+tag+".csv")).open(encoding="utf-8") as fp:
        packages = [(row["face_1"],row["face_2"]) for row in DictReader(fp)
                    if row["cold"]=="1"]
    # Distinguish the two individual sockets in an A NOR.
    seen = Counter()
    groups = []
    for package in packages:
        group = []
        for gate in filter(bool,package):
            index = seen[gate]
            seen[gate] += 1
            group.append((gate,index))
        groups.append(group)
    assert set(seen)==idle(net)
    assert all(n==len(net.nodes[gate].pins) for gate,n in seen.items())
    for run in range(8):
        order = list(range(len(groups)))
        if run==1:
            order.reverse()
        elif run>1:
            Random(750+run).shuffle(order)
        m = boot(d,net,())
        held = x = 0
        for tick in range(3*((len(groups)+2)//3)+24):
            if tick<len(groups):
                for gate,index in groups[order[tick]]:
                    j = m.ids[gate]-len(cpu.INPUTS)
                    a,b = m.ops[j]
                    zero = m.ids["RESET"]
                    if len(net.nodes[gate].pins)==1:
                        m.ops[j] = (zero,zero)
                    else:
                        m.ops[j] = (a,zero) if index else (zero,b)
            if tick%3==0:
                x = (tick//3+run)%8 - 4
                assert m.cycle(x)==(4,x%16,held)
            elif tick%3==1:
                assert m.cycle(~x)==(5,(2*x)%16,held)
            else:
                held = (2*x)%16
                assert m.cycle(~x)==(3,held,held)
        yield d.key,run,len(groups),tick+1,(tick+1)//3,True


class Edges(cpu.SkewMachine):
    """Reference inertial algorithm, in ns. Unequal rise and fall from the cell."""
    def __init__(self, d, net):
        super().__init__(net)
        self.slow, self.fast = [round(us*1000) for us in el.wave(d)]
        self.budget = round(el.stages(d)[1]*1000)
        self.slots = machine(d, net).slots
        self.disabled = set()

    def advance(self, mh, sh, reset, x, ticks):
        assert mh or sh
        end = self.t + self.budget*ticks
        edits = dict(enumerate([mh,sh,reset]+[(x >> i)&1 for i in range(4)]))
        v = self.values
        while True:
            affected = set()
            for pin,new in edits.items():
                if v[pin] != new:
                    v[pin] = new
                    affected.update(self.next[pin])
            assert all(v[r]!=1 or v[s]!=1 for r,s in self.rs)
            for dest in affected | self.disabled:
                a,b = self.ops[dest-len(cpu.INPUTS)]
                out = 1 if dest in self.disabled else ((1,0,-1),(0,0,0),(-1,0,-1))[v[a]][v[b]]
                if v[dest] == out:
                    self.pending.pop(dest,None)
                elif dest not in self.pending or self.pending[dest][1] != out:
                    due = self.t+(self.fast if out==0 else self.slow)
                    self.pending[dest] = (due,out)
                    heappush(self.events,(due,dest,out))
            if not self.events or self.events[0][0]>end:
                self.t = end
                return
            self.t = self.events[0][0]
            edits = {}
            while self.events and self.events[0][0]==self.t:
                due,pin,val = heappop(self.events)
                if self.pending.get(pin)==(due,val):
                    edits[pin]=val
                    del self.pending[pin]


def run(d, main, pid, cold):
    count = 0
    for k in range(-8,8):
        net = cpu.Circuit.read(cpu.synthesize(cpu.assemble(f"IN\nADDI {k}\nOUT 0")).dump())
        m = machine(d,net)
        assert m.cycle(0,1) == (0,0,0)
        for x in range(-8,8):
            assert m.cycle(x)[1] == x%16
            assert m.cycle(0)[1] == (x+k)%16
            assert m.cycle(0) == (0,(x+k)%16,(x+k)%16)
            count += 1
    trace = []
    m = machine(d,main)
    skew = Edges(d,main)
    for i,op,x,pc,a,y in cpu.exercise(main,timed=True):
        p2,a2,y2 = m.cycle(x,int(i==0))
        assert (p2,a2,y2) == skew.cycle(x,int(i==0))
        assert (pc,a,y) == (p2,cpu.signed(a2),cpu.signed(y2))
        trace.append((d.key,i,op,x,p2,cpu.signed(a2),cpu.signed(y2),int(i>7)))
        if i == 7:
            disable(m,cold)
            skew.disabled = {skew.ids[name] for name in cold}
    # Include every adjacent pair of 4-bit sensor words including overflow.
    m = boot(d,main,cold)
    for first in range(-8,8):
        for second in range(-8,8):
            for x in (first,second):
                m.cycle(x)
                m.cycle(~x)
                assert m.cycle(~x) == (3,(2*x)%16,(2*x)%16)
    pids = []
    for x in (-2,-1,0,1):
        m = machine(d,pid)
        skew = Edges(d,pid)
        assert m.cycle(0,1) == skew.cycle(0,1) == (0,0,0)
        expected = 2*x+(3+x)+(x-1)
        for i,a in enumerate([x,2*x,4*x,4*x+3,expected,expected]):
            pc,acc,y = m.cycle(x if not i else 0)
            assert (pc,acc,y) == skew.cycle(x if not i else 0)
            assert pc == (i+1)%6 and cpu.signed(acc) == a
            assert cpu.signed(y) == (expected if i==5 else 0)
            pids.append((d.key,x,i,pc,cpu.signed(acc),cpu.signed(y),expected))
    seconds = 3e-6*el.ring(d)[0]
    runs = list(track(d,main,seconds,cold))
    tail = max(abs(y) for _,p,_,_,end,_,_,y,*_ in runs if end-p >= 15.)
    # 24.68 Hz is a logical replay only; do not imply that the hardware
    # can meet the original clock's shorter windows.
    for period in (.2,3*cpu.OSCILLATOR_S):
        runs.extend(track(d,main,period,cold))
    return count,trace,pids,runs,tail


def layout(net,cold,paired):
    """Use scaled standard board sites. Place independent INV pairs together."""
    with (BASE/"layout.csv").open(encoding="utf-8") as f:
        site = {r["gate"]:(int(r["col"]),int(r["row"])) for r in DictReader(f)}
    gates = {name:g.pins for name,g in net.nodes.items()}
    for name,ins in osc.NODES:
        gates[name] = tuple(osc.NODES[i][0] for i in ins)
    paths = {name:[] for name in gates}
    for name,pins in gates.items():
        for p in pins:
            if p in paths:
                paths[p].append(name)
    pitch = .040 if paired else .050
    def dist(a,b):
        return sum(abs(x-y) for x,y in zip(site[a],site[b]))
    packages = []
    for off in (False,True):
        inv = []
        for name,pins in gates.items():
            if (name in cold) != off:
                continue
            if not paired:
                packages.extend([(name,)]*len(pins))
            elif len(pins)==2:
                packages.append((name,name))
            else:
                inv.append(name)
        while len(inv)>1:
            _,a,b = min((dist(a,b),a,b) for i,a in enumerate(inv) for b in inv[i+1:])
            inv.remove(a)
            inv.remove(b)
            # Both anodes independent. Keep either center, favoring fewer routes.
            def cost(n):
                return sum(dist(n,i) for j in (a,b) for i in (*gates[j], *paths[j]) if i in site)
            shared = site[min((a,b),key=cost)]
            site[a] = site[b] = shared
            packages.append((a,b))
        packages.extend((x,) for x in inv)
    assert sum(map(len,packages)) == 475
    tag = "BC" if paired else "A"
    write("packages_"+tag+".csv","id col row face_1 face_2 cold",
          ((i,*site[pkg[0]],pkg[0],pkg[1] if len(pkg)>1 else "",int(pkg[0] in cold))
           for i,pkg in enumerate(packages)))
    lengths = {name:pitch*sum(dist(name,i) for i in dests) for name,dests in paths.items()}
    write("routing_"+tag+".csv","gate col row internal_m pF",
          ((name,*site[name],l,l*10.50003217) for name,l in lengths.items()))
    return Counter((len(pkg),pkg[0] in cold) for pkg in packages),sum(lengths.values()),max(lengths.values())


def generate():
    main = verified_net(cpu.PROGRAM,"cpu_net.txt")
    pid = verified_net(cpu.PID_PROGRAM,"cpu_pid_net.txt")
    cold = idle(main)
    groups = Counter((g.group,len(g.pins),int(name in cold)) for name,g in main.nodes.items())
    groups.update(("osc",len(pins),0) for name,pins in osc.NODES)
    write("parts.csv","group pins cold gates triodes",((*k,v,k[1]*v) for k,v in sorted(groups.items())))
    layouts = {paired: layout(main,cold,paired) for paired in (False,True)}
    write("cooling.csv","case order packages instructions outputs match",
          (row for d in DESIGNS for row in cooling(d,main)))
    trials, logs, pids, runs = [], [], [], []
    for d in DESIGNS:
        count,trace,steps,samples,worst = run(d,main,pid,cold)
        slots = cpu.timing(main)[0]
        margin = min(w/n/el.stages(d)[1] for w,n in zip(el.ring(d)[1],slots))
        trials.append((d.key,count,len(trace),len(steps),9,worst,margin,*machine(d,main).slots))
        logs.extend(trace)
        pids.extend(steps)
        runs.extend(samples)
    write("trials.csv","case sums loop_rows pid_rows drives tail_mm timing_ratio M gap1 S gap2", trials)
    write("trace.csv","case cycle op X PC A Y cold",logs)
    write("pid.csv","case X step PC A Y target",pids)
    write("tracking.csv","case period_s y0 theta0 end_s X prior_Y y_mm theta Y",runs)
    return layouts
