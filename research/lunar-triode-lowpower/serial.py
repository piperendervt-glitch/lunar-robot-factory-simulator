"""Gate count and timing comparisons using the unmodified reference CPU."""
import csv
import sys
from collections import Counter, defaultdict
from math import log, isclose, sin
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = ROOT.parent / "lunar-triode"
if str(BASE) not in sys.path:
    sys.path.append(str(BASE))
import cpu
import logic
import tube


def table(tag, names, rows):
    with (ROOT / f"serial_{tag}.csv").open("w", encoding="utf-8", newline="") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(names.split())
        out.writerows(rows)


def synthesize(words, full=False):
    """Rotate A on ADDI or in full mode on every instruction."""
    pc = [f"P{i}" for i in range(len(words))]
    acc, hold = [[f"{s}{i}" for i in range(4)] for s in ("A", "O")]
    net = cpu.Circuit(pc + acc + hold + ["C", "T0", "T1"])
    neg = {0: 1, 1: 0}
    for q in net.state:
        neg[q], neg["n"+q] = "n"+q, q
    memo = {}

    def inv(a):
        if a not in neg:
            y = net.add(f"g{len(net.nodes)}", group, a)
            neg[y], neg[a] = a, y
        return neg[a]

    def nor(a, b):
        if 1 in (a, b) or neg.get(a) == b:
            return 0
        if a == 0:
            return inv(b)
        if b == 0 or a == b:
            return inv(a)
        pins = tuple(sorted((a, b)))
        if pins not in memo:
            memo[pins] = net.add(f"g{len(net.nodes)}", group, *pins)
        return memo[pins]

    def either(*pins):
        if not pins:
            return 0
        if len(pins) == 1:
            return pins[0]
        i = len(pins)//2
        return inv(nor(either(*pins[:i]), either(*pins[i:])))

    def both(a, b):
        return nor(inv(a), inv(b))

    def xor(a, b):
        return nor(nor(a, b), both(a, b))

    def select(s, a, b):
        return a if a == b else either(both(s, a), both(inv(s), b))

    group = "rom"
    on = defaultdict(list)
    for p, (op, arg) in zip(pc, words):
        on[op].append(p)
    add, read, shift, write = [either(*on[x]) for x in ("ADDI", "IN", "SHL", "OUT")]
    keep = either(*on["JNZ"], write)
    nz = either(*acc) if on["JNZ"] else 0
    # Gray sequence T1,T0 = 00 01 11 10.
    group = "phase"
    last = both("T1", "nT0")
    nxt = ({"T0": "nT1", "T1": "T0"} if full
           else {"T0": both(add, "nT1"), "T1": both(add, "T0")})
    more = both(add, inv(last))
    jumps = defaultdict(list)
    group = "rom"
    for i, (op, arg) in enumerate(words):
        after = (i+1) % len(words)
        if op == "ADDI" and not full:
            jumps[i].append(both(pc[i], inv(last)))
            jumps[after].append(both(pc[i], last))
        elif op == "JNZ":
            jumps[arg].append(both(pc[i], nz))
            jumps[after].append(both(pc[i], inv(nz)))
        else:
            jumps[arg if op == "OUT" else after].append(pc[i])
    for i,p in enumerate(pc):
        target = either(*jumps[i])
        nxt[p] = select(last, target, p) if full else target
    # Unused constant inputs are folded exactly as on the original wired ROM.
    b = []
    for j in range(4):
        ones = [pc[i] for i, (op, arg) in enumerate(words) if op == "ADDI" and arg >> j & 1]
        b.append(1 if ones and len(ones) == len(on["ADDI"]) else either(*ones))
    bit = select("T1", select("T0", b[2], b[3]), select("T0", b[1], b[0]))
    group = "adder"
    mix = xor("A0", bit)
    result = xor(mix, "C")
    carry = either(both("A0", bit), both("C", mix))
    nxt["C"] = both(more, carry)
    if full:
        nxt["C"] = either(nxt["C"], both(both(shift, inv(last)), "A0"))
    # Zero immediates can make C hardwired zero. Implement that resettable
    # flip-flop as D = C AND NOT RESET to avoid a free constant supply.
    if nxt["C"] == 0:
        nxt["C"] = "C"
    group = "select"
    if full:
        read_bit = select("T1", select("T0", "X2", "X3"), select("T0", "X1", "X0"))
        top = either(both(add, result), both(read, read_bit), both(shift, "C"),
                     both(keep, "A0"))
        strobe = both(write, last)
    for i, (a, o) in enumerate(zip(acc, hold)):
        if full:
            nxt[a] = acc[i+1] if i<3 else top
            # On OUT the fourth rotation restores the parallel word.
            nxt[o] = select(strobe, acc[(i+1)%4], o)
        else:
            nxt[a] = either(both(add, acc[i+1] if i < 3 else result), both(read, f"X{i}"),
                            both(shift, acc[i-1] if i else 0), both(keep, a))
            nxt[o] = select(write, a, o)
    group = "reset"
    for q in net.state:
        d = either("RESET", nxt[q]) if q == "P0" else both(inv("RESET"), nxt[q])
        assert not isinstance(d, int)
        for out, clk, data, ndata in [("m"+q, "MH", d, inv(d)),
                                       (q, "SH", "m"+q, "nm"+q)]:
            tag = "ff_"+q[0]
            net.add("s"+out, tag, clk, ndata)
            net.add("r"+out, tag, clk, data)
            net.add(out, tag, "r"+out, "n"+out)
            net.add("n"+out, tag, "s"+out, out)
    for i, q in enumerate(hold):
        net.add(cpu.OUTPUTS[i], "output", "n"+q)
    # Remove unused combinational terms, then buffer real loads, FO <= 4.
    stack = list(cpu.OUTPUTS) + list(net.state)
    live = set(cpu.INPUTS)
    while stack:
        n = stack.pop()
        if n not in live:
            live.add(n)
            stack.extend(net.nodes[n].pins)
    net.nodes = {k: g for k, g in net.nodes.items() if k in live}
    net.limit_loads()
    return cpu.Circuit.read(net.dump())


class Serial(cpu.Machine):
    """Use the original three-valued gate delays, observe extra phase bits."""
    def __init__(self, net):
        super().__init__(net, timed=True)
        self.pc = [q for q in net.state if q.startswith("P")]

    def tick(self, x=0, reset=0):
        a, b, c, d = self.slots
        for m, s, t in ((1,1,d-1), (0,1,a), (1,1,b), (1,0,c), (1,1,1)):
            self.advance(m, s, reset, x, t)
        v = self.values
        assert all(v[i]+v[j] == 1 for i,j in self.pairs)

        def word(label, width=4):
            return sum(v[self.ids[label+str(i)]] << i for i in range(width))

        assert word("Y") == word("O")
        active = [i for i, q in enumerate(self.pc) if v[self.ids[q]]]
        assert len(active) == 1
        return active[0], word("A"), word("Y"), word("T", 2), v[self.ids["C"]]

    def reset(self):
        assert self.tick(reset=1) == (0, 0, 0, 0, 0)

    def instruction(self, x=0, trace=None):
        for j in range(4):
            pc, a, y, phase, carry = self.tick(x)
            if trace is not None:
                trace.append((len(trace)+1, x, pc, a, cpu.signed(y), phase, carry))
            if phase == 0:
                assert carry == 0 and j in (0, 3)
                return pc, a, y
            assert phase == (1,3,2)[j]
        raise AssertionError("phase counter failed to return to zero")


def boot(net, trace=None, mixed=False):
    if mixed:
        m = Mixed(net)
        assert m.cycle(0, 1) == (0, 0, 0)
    else:
        m = Serial(net)
        m.reset()
    for pc, a in [(1,3), (2,2), (1,2), (2,1), (1,1), (2,0), (3,0)]:
        assert (m.cycle(0) if mixed else m.instruction(trace=trace)) == (pc, a, 0)
    return m


def exercise(net, full=False):
    trace = []
    m = boot(net, trace)
    assert len(trace) == (28 if full else 19)
    y = 0
    for x in (2, -3, 1, -1, -4, 3, -2, 0):
        assert m.instruction(x, trace) == (4, x%16, y)
        assert m.instruction(1, trace) == (5, 2*x%16, y)
        y = 2*x%16
        assert m.instruction(-1, trace) == (3, y, y)
    assert len(trace) == (124 if full else 43)
    return trace


def tracking(net, full=False, mixed=False):
    for t in (.2, (12 if full else 3)*cpu.OSCILLATOR_S):
        for y0, theta0 in ((2,0),(-3,0),(0,.05)):
            m = boot(net, mixed=mixed)
            instruction = m.cycle if mixed else m.instruction
            y, theta, cmd = y0, theta0, 0
            tail = []
            for i in range(round(20/t)):
                x = round(-y-40*sin(theta))
                assert -4 <= x <= 3
                assert instruction(x) == (4, x%16, cmd%16)
                assert instruction(x) == (5, 2*x%16, cmd%16)
                out = instruction(x)
                assert out == (3, 2*x%16, 2*x%16)
                y, theta = cpu.move(y, theta, cmd, t)
                cmd = cpu.signed(out[2])
                if i*t >= 15:
                    tail.append(abs(y))
            assert max(tail) < .5
            yield t, y0, theta0, max(tail)


def counts(net):
    c = Counter((g.group, len(g.pins)) for g in net.nodes.values())
    for label in sorted({g.group for g in net.nodes.values()}):
        i, n = c[label, 1], c[label, 2]
        yield label, i, n, i+2*n


def merged(program=None):
    """Fold only the four select trees. Each diode input has a dedicated driver."""
    n = (cpu.Circuit.read((BASE/"cpu_net.txt").read_text(encoding="utf-8"))
         if program is None else cpu.synthesize(cpu.assemble(program)))
    loads = n.loads()
    groups = 0
    for output, gate in list(n.nodes.items()):
        if gate.group != "select" or len(gate.pins) != 2:
            continue
        pins = []
        for src in gate.pins:
            g = n.nodes.get(src)
            inner = g.pins[0] if g and g.group == "select" and len(g.pins) == 1 else None
            if (inner in n.nodes and n.nodes[inner].group == "select" and
                    len(n.nodes[inner].pins) == 2 and len(loads[inner]) == len(loads[src]) == 1):
                pins.extend(n.nodes.pop(inner).pins)
                del n.nodes[src]
            else:
                pins.append(src)
        if len(pins) == 2:
            continue
        groups += 1
        for index, a in enumerate(pins):
            if len(loads[a]) > 1:
                # For alternate ROMs, isolate any tap shared with another gate.
                first = n.add(f"iso_{output}_{index}", "isolate", a)
                pins[index] = n.add("n"+first, "isolate", first)
        n.nodes[output] = cpu.Gate("diode_OR_INV", tuple(pins))
    loads = n.loads()
    assert groups == 4 and max(map(len, loads.values())) <= 4
    assert all(len(loads[a]) == 1 for g in n.nodes.values() if len(g.pins)>2 for a in g.pins)
    return n


class Mixed(cpu.Machine):
    """Original two-phase machine with ideal multi-input NOR at the four mixers."""
    def __init__(self, net):
        super().__init__(net, timed=True)
        self.mix = [(self.ids[k], [self.ids[a] for a in g.pins])
                    for k, g in net.nodes.items() if len(g.pins) > 2]

    def advance(self, mh, sh, reset, x, ticks):
        assert mh or sh
        inputs = [mh, sh, reset] + [(x >> i) & 1 for i in range(4)]
        self.values[:len(inputs)] = inputs
        truth = ((1,0,-1), (0,0,0), (-1,0,-1))
        for _ in range(ticks):
            old = self.values
            new = inputs + [truth[old[i]][old[j]] for i,j in self.ops]
            for out, pins in self.mix:
                states = [old[k] for k in pins]
                new[out] = 0 if 1 in states else (-1 if -1 in states else 1)
            assert all(new[r] != 1 or new[s] != 1 for r,s in self.rs)
            if new == old:
                break
            self.values = new


# Units for the diode combiner are V, microampere, megohm, pF, microsecond.
LOAD = 240.
DIV = .381
GAP = .9
S = 1.
CONTACT = 4.5 - 2.1
REQ = 1/(1/.64 + 4/16)
OPEN = REQ * (100/.64 - 4*50/16)


def diode_case(cap=10., gap=GAP, contact=CONTACT, dt=.05):
    k, limit = 1e6*tube.child(1., gap, S), S*tube.rd(1260)

    def diode(v, u):
        return min(limit, k*max(0., v-u-contact)**1.5)

    def grid(u):
        return DIV*(u+50) - 50

    # The driver remains terminated with four dummy branches. Single high input.
    left, right = -50., OPEN
    for _ in range(55):
        u = (left+right)/2
        i = (u+50)/LOAD
        if diode(OPEN-REQ*i, u) > i:
            left = u
        else:
            right = u
    h, vdc = u, OPEN-REQ*i
    # Worst low threshold. For u >= 57-contact every settled diode is off.
    fall = LOAD*cap*log((80.5-contact+50)/(57-contact+50))
    # Conservative initial values. The driving NOR switches completely off.
    # One active diode, all inactive inputs can only add current to U.
    v, u = 0., -50.
    rise = 0.
    while grid(u) < logic.grid(77.) and rise < 3000:
        j = diode(v, u)
        v, u = (v + dt*((OPEN-v)/REQ-j)/28.9, u + dt*(j-(u+50)/LOAD)/cap)
        rise += dt
    # Check against the original effective grid acceptance endpoints.
    low_grid = grid(57-contact)
    high_grid = grid(h)
    peak_grid = grid(80.5-contact)
    ok = (low_grid <= logic.worst_case()[0] and high_grid >= logic.grid(77.)
          and peak_grid <= 0 and rise < 3000)
    return (cap, gap, contact, k, i, vdc, h, low_grid, high_grid, peak_grid,
            rise, fall, ok)


def corners(tol):
    """Extra bin for drivers, ±0.5 V contact spread, 0.5 V forward-drop budget."""
    low_ratio = DIV*(1-tol)/(1+(1-2*DIV)*tol)
    high_ratio = DIV*(1+tol)/(1-(1-2*DIV)*tol)
    gl = (57-1.9+49.95)*high_ratio - 49.95
    gh = (78.5-2.9-.5+50.05)*low_ratio - 50.05
    peak = (80.5-1.9+49.95)*high_ratio - 49.95
    extra = 130.55/(LOAD*(1-tol))
    gl0, gh0, off, _ = logic.worst_case()
    per_tube = off*1e6 - extra/2
    drop = (extra/(1e6*tube.child(1., 1., S)))**(2/3)
    ok = gl <= gl0 and gh >= gh0 and peak < 0 and per_tube > 0 and drop < .5
    return tol, low_ratio, high_ratio, gl, gh, peak, extra, per_tube, drop, ok


def watts(heated, gates, mixers=0):
    # Same 2 W dynamic reserve and conversion efficiency as the standard panel.
    extra = mixers*150*130.5/LOAD*1e-6
    return (heated*tube.heat()[-1]+gates*.017+2+extra)/.9


def comparison(n, full_net, d):
    donors = [g for g in d.nodes.values() if len(g.pins) > 2]
    count = len(donors)
    plates = sum(len(g.pins) for g in donors)
    triodes = 19 + sum(1 if len(g.pins)>2 else len(g.pins) for g in d.nodes.values())
    gates = 17 + len(d.nodes)
    cases = [
        ("standard", 475, 284, 0, 0),
        ("serial_adder", 19+sum(r[-1] for r in counts(n)), 17+len(n.nodes), 0, 0),
        ("serial_full", 19+sum(r[-1] for r in counts(full_net)), 17+len(full_net.nodes), 0, 0),
        ("all_NOR2_separate", 475-189, 284, 378, 378),
        ("all_NOR2_shared", 475-189, 284, 378, 189),
        ("wide_NOR_only", triodes-count+plates, gates, 0, 0),
        ("wide_OR_separate", triodes, gates, plates, plates),
        ("wide_OR_shared", triodes, gates, plates, count),
    ]
    for key, t, g, p, h in cases:
        w = watts(t+h, g, 189 if key.startswith("all") else count if p else 0)
        yield key, t, g, p, h, t+h, w, watts(475,284)-w


def generate():
    nets = []
    for full, prefix in ((False, ""), (True, "full_")):
        path = ROOT/f"serial_{prefix}net.txt"
        path.write_text(synthesize(cpu.assemble(cpu.PROGRAM), full).dump(), encoding="utf-8")
        n = cpu.Circuit.read(path.read_text(encoding="utf-8"))
        nets.append(n)
        table(prefix+"trace", "tick X PC A_unsigned Y_signed T_gray C", exercise(n, full))
        table(prefix+"parts", "group INV NOR2 tubes", counts(n))
        table(prefix+"tracking", "dt_s y0_mm theta0_rad max_abs_tail_mm", tracking(n, full))
    d = merged()
    table("diode_tracking", "dt_s y0_mm theta0_rad max_abs_tail_mm", tracking(d, mixed=True))
    table("mixers", "output N anodes",
          [(k, len(g.pins), " ".join(g.pins)) for k,g in d.nodes.items() if len(g.pins)>2])
    table("power", "design triodes gates diode_plates diode_heaters total_heaters W saved_W",
          comparison(*nets, d))
    table("diode", "C_pF gap_mm contact_V K_uA I_uA driver_V U_V gL_V gH_V gMax_V "
          "rise_us fall_us nominal_DC_ok",
          (diode_case(c, a, delta) for c in (5,10,20,40)
           for a in (.8,.9,1.) for delta in (1.9,2.4,2.9)))
    table("corners", "divider_tol min_ratio max_ratio gl_max_V gh_min_V peak_V "
          "extra_uA off_max_uA max_drop_V dc_bin_possible",
          (corners(tol) for tol in (.005,.01,.02)))


def arithmetic(full=False, mixed=False):
    def wire(program):
        if mixed:
            m = Mixed(merged(program))
            assert m.cycle(0, 1) == (0,0,0)
            return m.cycle
        m = Serial(synthesize(cpu.assemble(program), full))
        m.reset()
        return m.instruction

    for k in range(-8,8):
        tick = wire(f"IN\nADDI {k}\nOUT 0")
        for x in range(-8,8):
            assert tick(x)[1] == x%16
            assert tick(0)[0:2] == (2,(x+k)%16)
            assert tick(0) == (0,(x+k)%16,(x+k)%16)
    for x in (-2,-1,0,1):
        tick = wire(cpu.PID_PROGRAM)
        for j,a in enumerate((x,2*x,4*x,4*x+3,4*x+2,4*x+2)):
            assert tick(x) == ((j+1)%6,a%16,a%16 if j==5 else 0)


def check_serial(full):
    n = synthesize(cpu.assemble(cpu.PROGRAM), full)
    assert cpu.timing(n)[0] == (5,4,5,21 if full else 19)
    assert (len(n.nodes),sum(r[-1] for r in counts(n))) == ((302,523) if full else (314,533))
    assert [r[3] for r in exercise(n, full)[:4]] == [8,12,6,3]
    arithmetic(full)
    return n


def check():
    n = check_serial(False)
    full_net = check_serial(True)
    d = merged()
    assert [row[5] for row in comparison(n,full_net,d)] == [475,552,542,664,475,461,465,454]
    assert isclose(watts(552,331),3550.7494,abs_tol=.0001)
    arithmetic(mixed=True)
    m = Mixed(d)
    for _,op,x,p,a,y in cpu.exercise(cpu.synthesize(cpu.assemble(cpu.PROGRAM)), timed=True):
        assert m.cycle(x, int(op == "RESET")) == (p,a%16,y%16)
    coarse = diode_case()
    assert coarse[-1] and abs(coarse[-3]-diode_case(dt=.025)[-3]) < .2
    assert max(coarse[-3:-1]) + 21*71.33 < 2517.4
    assert corners(.01)[-1] and not corners(.02)[-1]
