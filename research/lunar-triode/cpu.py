"""Four-bit wired-program controller. Nothing outside this directory is needed.

generate() emits a NOR/INV netlist, then reads and clocks that exact circuit.
check() includes a second set of re-wired adder programs for exhaustive tests.
"""
from __future__ import annotations

import csv
from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import cache
from heapq import heappop, heappush
from math import cos, sin, log
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAX_LOAD = 4
OSCILLATOR_S = 0.0135074  # reference design case only
PROGRAM = """# One word per line, zero-based addresses. OUT commits and jumps.
ADDI 3
ADDI -1
JNZ 1
IN
SHL
OUT 3
"""
PID_PROGRAM = """# One sampled PID calculation. I_prev=3, e_prev=1 are fixed here.
IN
SHL
SHL
ADDI 3
ADDI -1
OUT 0
"""
INPUTS = ("MH", "SH", "RESET", "X0", "X1", "X2", "X3")
OUTPUTS = ("Y0", "Y1", "Y2", "Y3")
Word = tuple[str, int | None]
Signal = str | int


def assemble(source: str) -> list[Word]:
    words = []
    for line in source.splitlines():
        parts = line.split("#", 1)[0].split()
        if not parts:
            continue
        op = parts[0]
        if op not in ("ADDI", "IN", "OUT", "JNZ", "SHL"):
            raise ValueError(op)
        if len(parts) != (1 if op in ("IN", "SHL") else 2):
            raise ValueError(line)
        words.append((op, int(parts[1]) if len(parts) == 2 else None))
    if not words:
        raise ValueError("empty ROM")
    for op, k in words:
        if op == "ADDI" and not -8 <= k <= 7:
            raise ValueError(k)
        if op in ("JNZ", "OUT") and not 0 <= k < len(words):
            raise ValueError(k)
    return words


@dataclass(frozen=True)
class Gate:
    group: str
    pins: tuple[str, ...]


class Circuit:
    def __init__(self, state):
        self.state = tuple(state)
        self.nodes: dict[str, Gate] = {}

    def add(self, name, group, *pins):
        if name in self.nodes or name in INPUTS:
            raise ValueError("multiple drivers for " + name)
        self.nodes[name] = Gate(group, pins)
        return name

    def loads(self):
        out = defaultdict(list)
        for name, gate in self.nodes.items():
            for i, pin in enumerate(gate.pins):
                out[pin].append((name, i))
        for pin in OUTPUTS:
            out[pin].append(("external", 0))
        return out

    def limit_loads(self):
        # Leave the cross-coupled NOR connection itself unbuffered. Every
        # other branch of an overloaded signal gets an even-depth INV tree.
        protected = {}
        for bit in self.state:
            for prefix in ("m", ""):
                q = prefix + bit
                protected[q] = "n" + q
                protected["n" + q] = q

        def distribute(wire, targets, depth, tag):
            if depth == 0:
                for dest, i in targets:
                    gate = self.nodes[dest]
                    pins = list(gate.pins)
                    pins[i] = wire
                    self.nodes[dest] = Gate(gate.group, tuple(pins))
                return
            cap = MAX_LOAD ** depth
            for start in range(0, len(targets), cap):
                child = self.add("b" + str(len(self.nodes)), tag, wire)
                distribute(child, targets[start:start + cap], depth - 1, tag)

        for wire, targets in self.loads().items():
            if len(targets) <= MAX_LOAD:
                continue
            other = [t for t in targets if t[0] != protected.get(wire)]
            room = MAX_LOAD - (len(targets) - len(other))
            depth = 2
            while room * MAX_LOAD ** depth < len(other):
                depth += 2
            tag = "clock" if wire in ("MH", "SH") else "buffer"
            distribute(wire, other, depth, tag)

    def dump(self):
        rows = ["# group output INV|NOR2 input [input]  (simultaneous unit delays)",
                "INPUT " + " ".join(INPUTS), "OUTPUT " + " ".join(OUTPUTS),
                "STATE " + " ".join(self.state)]
        for name, gate in self.nodes.items():
            op = "INV" if len(gate.pins) == 1 else "NOR2"
            rows.append(" ".join((gate.group, name, op) + gate.pins))
        return "\n".join(rows) + "\n"

    @classmethod
    def read(cls, source):
        lines = [x.split() for x in source.splitlines() if x and not x.startswith("#")]
        assert lines[0] == ["INPUT", *INPUTS] and lines[1] == ["OUTPUT", *OUTPUTS]
        assert lines[2][0] == "STATE"
        circuit = cls(lines[2][1:])
        for group, name, op, *pins in lines[3:]:
            assert len(pins) == {"INV": 1, "NOR2": 2}[op]
            circuit.add(name, group, *pins)
        loads = circuit.loads()
        assert set(loads) <= set(circuit.nodes) | set(INPUTS)
        assert max(map(len, loads.values())) <= MAX_LOAD
        return circuit


def synthesize(words: list[Word]) -> Circuit:
    """Compile a physical jumper pattern. The emulator never sees opcodes."""
    pc = ["P" + str(i) for i in range(len(words))]
    acc = ["A" + str(i) for i in range(4)]
    hold = ["O" + str(i) for i in range(4)]
    net = Circuit(pc + acc + hold)
    neg = {0: 1, 1: 0}
    for q in net.state:
        neg[q], neg["n" + q] = "n" + q, q
    shared = {}
    group = "rom"

    def inv(x):
        if x not in neg:
            y = net.add("g" + str(len(net.nodes)), group, x)
            neg[x], neg[y] = y, x
        return neg[x]

    def nor(a, b):
        if 1 in (a, b) or neg.get(a) == b:
            return 0
        if a == 0:
            return inv(b)
        if b == 0 or a == b:
            return inv(a)
        pair = tuple(sorted((a, b)))
        if pair not in shared:
            shared[pair] = net.add("g" + str(len(net.nodes)), group, *pair)
        return shared[pair]

    def any_of(*xs):
        if not xs:
            return 0
        if len(xs) == 1:
            return xs[0]
        k = len(xs) // 2
        return inv(nor(any_of(*xs[:k]), any_of(*xs[k:])))

    def both(a, b):
        return nor(inv(a), inv(b))

    def xor(a, b):
        return nor(nor(a, b), both(a, b))

    on = defaultdict(list)
    jumps = defaultdict(list)
    nz = any_of(*acc) if any(op == "JNZ" for op, _ in words) else 0
    for i, (op, arg) in enumerate(words):
        on[op].append(pc[i])
        fall = (i + 1) % len(words)
        if op == "JNZ":
            jumps[arg].append(both(pc[i], nz))
            jumps[fall].append(both(pc[i], inv(nz)))
        else:
            jumps[arg if op == "OUT" else fall].append(pc[i])
    nxt: dict[str, Signal] = {p: any_of(*jumps[i]) for i, p in enumerate(pc)}
    ena = {op: any_of(*on[op]) for op in ("ADDI", "IN", "SHL", "OUT")}
    keep = any_of(*on["JNZ"], *on["OUT"])
    b = []
    for bit in range(4):
        ones = [pc[i] for i, (op, v) in enumerate(words)
                if op == "ADDI" and (v >> bit) & 1]
        # ADDI is the only instruction that consumes this operand.
        b.append(1 if ones and len(ones) == len(on["ADDI"]) else any_of(*ones))
    group = "adder"
    sums = []
    carry = 0
    for i, (a, bit) in enumerate(zip(acc, b)):
        mix = xor(a, bit)
        sums.append(xor(mix, carry))
        if i != 3:
            carry = any_of(both(a, bit), both(carry, mix))
    group = "select"
    for i, (a, o) in enumerate(zip(acc, hold)):
        nxt[a] = any_of(both(keep, a), both(ena["ADDI"], sums[i]),
                        both(ena["IN"], f"X{i}"),
                        both(ena["SHL"], acc[i-1] if i else 0))
        nxt[o] = any_of(both(ena["OUT"], a), both(inv(ena["OUT"]), o))
    group = "reset"
    for q in net.state:
        d = (any_of("RESET", nxt[q]) if q == "P0" else both(inv("RESET"), nxt[q]))
        if isinstance(d, int):
            raise ValueError("unreachable ROM address or constant output " + q)
        nd = inv(d)
        for out, clk, data, ndata in [("m" + q, "MH", d, nd),
                                      (q, "SH", "m" + q, "nm" + q)]:
            # Both clocks idle high. These four gates form one level latch.
            name = "ff_" + q[0]
            net.add("s" + out, name, clk, ndata)
            net.add("r" + out, name, clk, data)
            net.add(out, name, "r" + out, "n" + out)
            net.add("n" + out, name, "s" + out, out)
    for i, q in enumerate(hold):
        net.add(OUTPUTS[i], "output", "n" + q)
    # A constant or complementary operand can make an intermediate unused.
    # Trace the real wires backwards before placing the distribution trees.
    pending = list(OUTPUTS) + list(net.state)
    live = set(INPUTS)
    while pending:
        wire = pending.pop()
        if wire not in live:
            live.add(wire)
            pending.extend(net.nodes[wire].pins)
    net.nodes = {name: g for name, g in net.nodes.items() if name in live}
    net.limit_loads()
    return net


def timing(net):
    """Conservative gate count, cutting only at the two physical latch banks."""
    sources = set(INPUTS)
    for bit in net.state:
        sources.update([bit, "n"+bit, "m"+bit, "nm"+bit])

    @cache
    def path(name):
        if name in sources:
            return (name,)
        return max((path(p) for p in net.nodes[name].pins), key=len) + (name,)

    def longest(prefix, index):
        return max((path(net.nodes[side + prefix + bit].pins[index])
                    for side in ("s", "r") for bit in net.state), key=len)

    mclk, sclk = longest("m", 0), longest("", 0)
    sms, ssm = longest("", 1), longest("m", 1)
    assert mclk[0] == "MH" and sclk[0] == "SH"
    # clock to S/R, then the two cross-coupled gates. When closing,
    # reserve clock-to-S/R + data propagation + one stage of setup.
    slots = (len(mclk) + 2, len(mclk) + len(sms),
             len(sclk) + 2, len(sclk) + len(ssm))
    return slots, ssm


class Machine:
    """Synchronous unit gate delay with a third value X=-1 at cold switch-on."""
    def __init__(self, net, *, timed=False):
        self.ids = {x:i for i, x in enumerate((*INPUTS, *net.nodes))}
        self.values = [-1] * len(self.ids)
        self.ops = [(self.ids[g.pins[0]], self.ids[g.pins[-1]])
                    for g in net.nodes.values()]
        self.q = net.state
        ff = [p + bit for bit in self.q for p in ("", "m")]
        self.rs = [(self.ids["r"+x], self.ids["s"+x]) for x in ff]
        self.pairs = [(self.ids[x], self.ids["n"+x]) for x in ff]
        self.slots = timing(net)[0] if timed else None

    def advance(self, mh, sh, reset, x, ticks=None):
        assert mh or sh
        inputs = [mh, sh, reset] + [(x >> i) & 1 for i in range(4)]
        old = self.values
        old[:len(inputs)] = inputs
        # NOR(1,X)=0, NOR(0,X)=NOR(X,X)=X. INV is NOR(a,a) logically.
        truth = ((1, 0, -1), (0, 0, 0), (-1, 0, -1))
        for tick in range(200 if ticks is None else ticks):
            new = inputs + [truth[old[i]][old[j]] for i, j in self.ops]
            assert all(new[r] != 1 or new[s] != 1 for r, s in self.rs)
            if new == old or tick + 1 == ticks:
                self.values = new
                return
            old = new
        raise AssertionError("no stable state")

    def cycle(self, x, reset=0):
        durations = [None] * 5  # full convergence for each change
        if self.slots:
            a, b, c, d = self.slots
            # Read buffered Y one tick into the final high-high window.
            durations = [d-1, a, b, c, 1]
        for (mh, sh), t in zip(((1, 1), (0, 1), (1, 1), (1, 0), (1, 1)), durations):
            self.advance(mh, sh, reset, x, t)
        v = self.values
        assert (self.slots and reset) or -1 not in v
        assert all(v[i] + v[j] == 1 for i, j in self.pairs)
        pc = [i for i in range(len(self.q) - 8) if v[self.ids[f"P{i}"]]]
        assert len(pc) == 1

        def read4(name):
            return sum(v[self.ids[name + str(i)]] << i for i in range(4))
        assert read4("O") == read4("Y")
        return pc[0], read4("A"), read4("Y")


def signed(a):
    return ((a + 8) % 16) - 8


class SkewMachine(Machine):
    """Inertial-delay cross-check. Units of 0.1 us. No analog feedback model."""
    def __init__(self, net):
        super().__init__(net, timed=True)
        self.next = defaultdict(set)
        for dest, pins in enumerate(self.ops, len(INPUTS)):
            for src in pins:
                self.next[src].add(dest)
        self.t = 0
        self.events = []
        self.pending = {}

    def advance(self, mh, sh, reset, x, ticks):
        assert mh or sh
        end = self.t + 500 * ticks   # reserve 50 us / stage
        inputs = [mh, sh, reset] + [(x >> i) & 1 for i in range(4)]
        edits = dict(enumerate(inputs))
        v = self.values
        while True:
            affected = set()
            for pin, new in edits.items():
                if v[pin] != new:
                    v[pin] = new
                    affected.update(self.next[pin])
            assert all(v[r] != 1 or v[s] != 1 for r, s in self.rs)
            for dest in affected:
                a, b = self.ops[dest - len(INPUTS)]
                out = ((1, 0, -1), (0, 0, 0), (-1, 0, -1))[v[a]][v[b]]
                if out == v[dest]:
                    self.pending.pop(dest, None)  # pulse shorter than delay
                elif dest not in self.pending or self.pending[dest][1] != out:
                    due = self.t + (13 if out == 0 else 190)
                    self.pending[dest] = (due, out)
                    heappush(self.events, (due, dest, out))
            if not self.events or self.events[0][0] > end:
                self.t = end
                return
            self.t = self.events[0][0]
            edits = {}
            while self.events and self.events[0][0] == self.t:
                due, pin, val = heappop(self.events)
                if self.pending.get(pin) == (due, val):
                    edits[pin] = val
                    del self.pending[pin]


def exercise(net, *, timed=False, skew=False):
    """The expected states are independent checks, never simulator inputs."""
    m = SkewMachine(net) if skew else Machine(net, timed=timed)
    assert m.cycle(0, 1) == (0, 0, 0)
    rows = [(0, "RESET", 0, 0, 0, 0)]
    for pc, op, newpc, acc in [
        (0, "ADDI 3", 1, 3), (1, "ADDI -1", 2, 2), (2, "JNZ 1", 1, 2),
        (1, "ADDI -1", 2, 1), (2, "JNZ 1", 1, 1),
        (1, "ADDI -1", 2, 0), (2, "JNZ 1", 3, 0)
    ]:
        assert rows[-1][3] == pc
        actual = m.cycle(0)
        assert actual == (newpc, acc, 0)
        rows.append((len(rows), op, 0, *actual))
    last = 0
    for error in (2, -3, 1, -1, -4, 3, -2, 0):
        for op, x, exp in [("IN", error, (4, error, last)),
                           ("SHL", 1, (5, 2 * error, last)),
                           ("OUT 3", -1, (3, 2 * error, 2 * error))]:
            p, a, y = m.cycle(x)
            result = p, signed(a), signed(y)
            assert result == exp
            rows.append((len(rows), op, x, *result))
        last = 2 * error
    return rows


def pid_step(net):
    """Only one time step per run. State from the preceding step is wired in."""
    rows = []
    for e in (-2, -1, 0, 1):
        p_term = 2 * e
        i_term = 3 + e
        d_term = e - 1
        target = p_term + i_term + d_term
        m = Machine(net, timed=True)
        skew = SkewMachine(net)
        assert m.cycle(0, 1) == skew.cycle(0, 1) == (0, 0, 0)
        for i, a in enumerate([e, 2*e, 4*e, 4*e+3, target, target]):
            x = e if i == 0 else 0
            result = m.cycle(x)
            assert result == skew.cycle(x)
            pc, acc, out = result
            assert pc == (i+1) % 6 and signed(acc) == a
            assert signed(out) == (target if i == 5 else 0)
            rows.append((e, p_term, i_term, d_term, target, i, pc, signed(acc), signed(out)))
    return rows


def move(y, heading, cmd, period):
    """Exact constant-turn motion on a plane over one update interval."""
    omega = 0.01 * cmd
    end_heading = heading + period * omega
    dy = (20 * (cos(heading) - cos(end_heading)) / omega
          if omega else 20 * period * sin(heading))
    return y + dy, end_heading


def tracking(net):
    """A synthetic guide and two ideal wheel-speed servos close the loop."""
    rows = []
    for period in (0.2, 3 * OSCILLATOR_S):
        for y0, heading0 in [(2.0, 0.0), (-3.0, 0.0), (0.0, 0.05)]:
            m = Machine(net, timed=True)
            m.cycle(0, 1)
            for _ in range(7):
                pc, _, cmd = m.cycle(0)
            assert (pc, cmd) == (3, 0)
            y, heading = y0, heading0
            tail = []
            for i in range(round(20 / period)):
                start = i * period
                raw = round(-y - 40 * sin(heading))
                error = min(3, max(-4, raw))
                assert error == raw   # these particular runs never clip
                # IN, SHL, OUT. The actuators still hold the PRIOR word
                # during the full three-clock transaction.
                assert m.cycle(error)[2] == cmd % 16
                assert m.cycle(error)[2] == cmd % 16
                new = signed(m.cycle(error)[2])
                assert new == 2 * error
                y, heading = move(y, heading, cmd, period)
                if start >= 15:
                    tail.append(abs(y))
                rows.append((f"{period:.7f}", y0, heading0, f"{start+period:.7f}",
                             error, cmd, f"{y:.6f}", f"{heading:.6f}", new))
                cmd = new
            assert max(tail) < 0.5
    return rows


def plot_tracking(rows):
    """Side-by-side plot, with the same time and displacement scales."""
    paths = defaultdict(list)
    for interval, y0, theta0, t, _, _, y, _, _ in rows:
        key = (interval, y0, theta0)
        if not paths[key]:
            paths[key].append((0, y0))
        paths[key].append((float(t), float(y)))
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1020 460">',
           '<title>Three straight guide tracking trials per control rate</title>',
           '<rect width="1020" height="460" fill="#fff"/>',
           '<g font-family="Segoe UI,Arial,sans-serif" fill="#142D43" font-size="15">',
           '<text x="24" y="33" font-size="22" font-weight="600">Lateral error (mm)</text>']
    colors = ["#0C7869", "#AC4115", "#3A64BC"]
    for j, p in enumerate(dict.fromkeys(r[0] for r in rows)):
        left = 56 + 499 * j
        svg.append(f'<text x="{left}" y="72" font-size="18">Update rate {1/float(p):.3f} Hz</text>')
        svg.append(f'<rect x="{left}" y="201" width="420" height="42" fill="#ECF4FA"/>')
        for dy in range(-3, 4):
            v = 222 - dy*42
            shade = "#8092AA" if not dy else "#DCE3E8"
            svg.append(f'<path d="M{left} {v}h420" stroke="{shade}"/>')
            svg.append(f'<text x="{left-12}" y="{v+5}" text-anchor="end">{dy}</text>')
        for t in range(0, 21, 5):
            u = left + t*21
            svg.append(f'<path d="M{u} 96v252" stroke="#DCE3E8"/>')
            svg.append(f'<text x="{u}" y="371" text-anchor="middle">{t}</text>')
        svg.append(f'<text x="{left+210}" y="397" text-anchor="middle">time (s)</text>')
        for k, ((interval, y0, theta0), pts) in enumerate(paths.items()):
            if interval != p:
                continue
            color = colors[k % 3]
            xy = " ".join(f"{left+t*21:.2f},{222-y*42:.2f}" for t, y in pts)
            svg.append(f'<polyline points="{xy}" fill="none" stroke="{color}" stroke-width="2.5"/>')
            if not j:
                x = 175 + k*245
                svg.append(f'<path d="M{x} 431h32" stroke="{color}" stroke-width="3"/>')
                svg.append(f'<text x="{x+42}" y="436">{y0:g} mm, {theta0:g} rad</text>')
    (HERE / "cpu_tracking.svg").write_text("\n".join(svg + ["</g></svg>"]) + "\n", encoding="utf-8")


def table(filename, header, rows):
    with (HERE / filename).open("w", newline="", encoding="utf-8") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(header.split())
        out.writerows(rows)


def generate():
    if not __debug__:
        raise RuntimeError("do not disable assertions")
    prog = HERE / "cpu_program.txt"
    prog.write_text(PROGRAM, encoding="utf-8")
    words = assemble(prog.read_text(encoding="utf-8"))
    path = HERE / "cpu_net.txt"
    path.write_text(synthesize(words).dump(), encoding="utf-8")
    net = Circuit.read(path.read_text(encoding="utf-8"))
    rows = exercise(net)
    assert rows == exercise(net, timed=True) == exercise(net, skew=True)
    table("cpu_trace.csv", "cycle instruction X_signed PC_after A_signed Y_signed", rows)
    pidprog = HERE / "cpu_pid_program.txt"
    pidprog.write_text(PID_PROGRAM, encoding="utf-8")
    pidpath = HERE / "cpu_pid_net.txt"
    pidpath.write_text(synthesize(assemble(pidprog.read_text(encoding="utf-8"))).dump(),
                       encoding="utf-8")
    pidnet = Circuit.read(pidpath.read_text(encoding="utf-8"))
    table("cpu_pid_trace.csv", "error P I D target PC_before PC_after A_signed Y_signed",
          pid_step(pidnet))
    trials = tracking(net)
    plot_tracking(trials)
    table("cpu_tracking.csv",
          "period_s y0_mm theta0_rad t_end_s error_start cmd_held y_end_mm theta_end_rad cmd_next",
          trials)
    count = Counter((g.group, len(g.pins)) for g in net.nodes.values())
    parts = []
    for tag in sorted({g.group for g in net.nodes.values()}):
        a, b = count[tag, 1], count[tag, 2]
        parts.append((tag, a, b, a+b, a+2*b))
    inv, nor, gates, tubes = [sum(x) for x in list(zip(*parts))[1:]]
    table("cpu_parts.csv", "group INV NOR2 gates tubes", parts + [("total", inv, nor, gates, tubes)])
    slots, critical = timing(net)
    table("cpu_timing.csv", "phase MH SH stages",
          zip(("M_open", "M_hold", "S_open", "S_hold"), (0,1,1,1), (1,1,0,1), slots))
    loads = net.loads()
    table("cpu_loads.csv", "wire fanout drives",
          [(wire, len(loads[wire]), " ".join(p for p, i in loads[wire]))
           for wire in (*INPUTS, *net.nodes)])
    return dict(tubes=tubes, inv=inv, nor2=nor, gates=gates,
                ff=len(net.state), fanout=max(map(len, loads.values())),
                cpi=1, control_clocks=3, startup_clocks=8, stages=len(critical)-1,
                slots=slots, cycle_stages=sum(slots), equal_stages=4*max(slots))


def check():
    net = Circuit.read(synthesize(assemble(PROGRAM)).dump())
    assert len(exercise(net)) == 32
    assert exercise(net) == exercise(net, timed=True) == exercise(net, skew=True)
    assert timing(net)[0] == (5, 4, 5, 21)
    loads = net.loads()
    assert all(name in loads for name in net.nodes)
    assert sum(len(g.pins) for g in net.nodes.values()) == 456
    assert [len(loads[name]) for name in INPUTS] == [2, 2, 1, 1, 1, 1, 1]
    assert Counter(map(len, loads.values())) == {1:167, 2:62, 3:11, 4:34}
    pid = Circuit.read(synthesize(assemble(PID_PROGRAM)).dump())
    assert [row[-1] for row in pid_step(pid)[5::6]] == [-6, -2, 2, 6]
    assert Counter(len(g.pins) for g in pid.nodes.values()) == {1:67, 2:179}
    # Independent rounded examples in cpu.md. First result after 11 clocks.
    for f, rate, mm, first_ms in [(15, 5, 4, 733), (50, 16.67, 1.2, 220),
                                  (1/OSCILLATOR_S, 24.68, 0.810, 149)]:
        assert round(f/3, 2) == rate and round(60/f, 3) == mm
        assert round(11000/f) == first_ms
    for y, speeds in [(-8, (32, 8)), (0, (20, 20)), (6, (11, 29))]:
        assert (20 - 1.5*y, 20 + 1.5*y) == speeds
    for ms, rc_ms, length_m in [(5, 47.5, 25), (10, 94.9, 50), (13.5, 128.1, 67.5)]:
        assert round(-ms/log(0.9), 1) == rc_ms
        assert 5 * ms == length_m
    for y, theta, cmd, y1, theta1 in ((2, 0, 0, 2, 0),
                                     (-3, 0, 6, -2.976000288, 0.012),
                                     (0, .05, -4, .183934626, .042)):
        u, v = move(y, theta, cmd, .2)
        assert abs(u - y1) < 1e-9 and abs(v-theta1) < 1e-12
    fixed = Circuit.read(synthesize(assemble("IN\nSHL\nOUT 0")).dump())
    assert sum(len(g.pins) for g in fixed.nodes.values()) == 302
    m = Machine(fixed, timed=True)
    m.cycle(0, 1)
    for x in range(-4, 4):
        m.cycle(x)
        m.cycle(0)
        assert m.cycle(0) == (0, (2*x) % 16, (2*x) % 16)
    # All 16 x 16 sums, including wrap, tested by patching 16 physical ROMs.
    for k in range(-8, 8):
        alt = synthesize(assemble(f"IN\nADDI {k}\nOUT 0"))
        m = Machine(Circuit.read(alt.dump()), timed=True)
        assert m.cycle(0, 1) == (0, 0, 0)
        for x in range(-8, 8):
            assert m.cycle(x)[1] == x % 16
            assert m.cycle(0)[1] == (x + k) % 16
            assert m.cycle(0) == (0, (x + k) % 16, (x + k) % 16)
        assert m.cycle(-3, 1) == (0, 0, 0)


if __name__ == "__main__":
    print(generate())
    check()
    print("CPU checks passed")
