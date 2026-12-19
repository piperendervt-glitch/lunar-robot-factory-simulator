"""Side study: magnetic substitutions into the reference controller, at 15 Hz.

The reference modules are read only. Neither their generate functions nor
their writers are called. Millimetre dimensions are converted at the boundary.
"""
from __future__ import annotations

import csv
import importlib.util
import sys
from dataclasses import dataclass
from functools import lru_cache
from math import pi, sqrt, log, ceil, isclose, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent


def reference(name):
    path = HERE.parent / "lunar-triode" / (name + ".py")
    spec = importlib.util.spec_from_file_location("_mag_" + name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


cpu, tube = reference("cpu"), reference("tube")
MU0 = 4e-7 * pi
RHO_FE = 1.5e-7
RHO_AL = 4e-8
DB = 1.6                            # T, bistable rectangular loop
F = 15.                             # instructions / s
LAM = .2e-3
L = pi * .050                       # mean magnetic paths / m
LA = pi * .024
A = 32e-6                           # effective Fe areas / m²
AA = 12.8e-6
N = 1600
NS = 1450
PULSE = .013                        # guaranteed portion of each clock window
TRIODE = tube.Tube()
VGRID = .375 * (92 / 1.16) - 31.25   # unloaded logic H, FO4 terminated


def wire(turns, turn_mm, diameter_mm):
    length = turns * turn_mm * 1e-3
    section = pi * (diameter_mm * .5e-3)**2
    return length, RHO_AL * length / section, length * section * 2700


def eddy(lam=LAM, rho=RHO_FE):
    return lam**2 / (12 * rho)


def table(name, header, rows):
    with (HERE / ("magnet_" + name + ".csv")).open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(header.split())
        for row in rows:
            writer.writerow([format(x, ".10g") if isinstance(x, float) else x for x in row])


@dataclass(frozen=True)
class Pulse:
    rate: float
    current: float
    duration: float
    sense: float
    joule: float
    hysteresis: float
    eddy: float

    @property
    def valid(self):
        return self.duration <= PULSE and -2.375 <= self.sense - 11 < 0


@lru_cache(None)
def switch(hc=4., lam=LAM, rho=RHO_FE, pairs=2, active=1, grid=VGRID, tubes=2):
    """Solve the tube load line during a linear flux reversal.

    pairs is the number of series drive windings. active of them reverse.
    dB/dt forced to zero when the required coercive field is not reached.
    """
    r = pairs * wire(N, 120, .2)[1]
    beta = eddy(lam, rho)
    lo, hi = 0., 100 / (active * N * A)
    for _ in range(64):
        rate = (lo + hi) / 2
        amps = (hc + beta * rate) * L / N
        plate = max(0., 100 - active * N * A * rate - r * amps)
        if amps < tubes * TRIODE.ia(plate, grid):
            lo = rate
        else:
            hi = rate
    if lo == 0:
        # Saturation not reached; no event energies are assigned.
        left, right = 0., tubes * TRIODE.limit
        for _ in range(48):
            current = (left + right) / 2
            if current < tubes * TRIODE.ia(max(0., 100 - r * current), grid):
                left = current
            else:
                right = current
        return Pulse(0., left, float("inf"), 0., 0., 0., 0.)
    i = (hc + beta * lo) * L / N
    t = DB / lo
    return Pulse(lo, i, t, NS*A*lo, i*i*r*t, active*hc*A*L*DB,
                 active*beta*lo*A*L*DB)


class Bit:
    """One set core and one reset core. A read destroys both states."""
    def __init__(self):
        self.b = [DB/2, DB/2]  # worst cold start, both positive
        self.read(cold=True)

    def write(self, s, r, p=None):
        p = p or switch(pairs=1)
        assert {s, r} == {0, 1}
        for j, bit in enumerate((s, r)):
            self.b[j] = min(DB/2, self.b[j] + bit*p.rate*PULSE)

    def read(self, cold=False):
        count = sum(b > -DB/2 for b in self.b)
        if not count:
            return (0, 0)
        p = switch(active=count)
        result = []
        for j, b in enumerate(self.b):
            width = min(PULSE, (b + DB/2) / p.rate) if p.rate else 0
            self.b[j] = max(-DB/2, b - p.rate*PULSE)
            result.append(int(width >= .00040 and -2.375 <= p.sense - 11 < 0))
        if cold:
            assert self.b == [-DB/2, -DB/2]
        return tuple(result)


class MagneticMachine:
    """Use the original logic up to sm/rm, then read cores into the last NOR pair."""
    def __init__(self, net):
        self.q = net.state
        self.bank = {q: Bit() for q in self.q}
        self.clk = {q: net.nodes["s"+q].pins[0] for q in self.q}
        omitted = {prefix+q for q in self.q for prefix in ("m", "nm", "r", "s")}
        self.ops = [("SINV", "SH", "SH")]
        for y, g in net.nodes.items():
            if y not in omitted:
                pins = ["SINV" if v == "SH" else v for v in g.pins]
                self.ops.append((y, pins[0], pins[-1]))
        self.v = dict.fromkeys((*cpu.INPUTS, *net.nodes, "SINV"), -1)
        self.v.update({p+q: 0 for q in self.q for p in ("s", "r")})
        self.depth = 0

    def settle(self, mh, sh):
        self.v.update(MH=mh, SH=sh)
        truth = ((1, 0, -1), (0, 0, 0), (-1, 0, -1))
        for i in range(31):
            v = self.v
            new = {y: truth[v[a]][v[b]] for y, a, b in self.ops}
            if all(v[y] == val for y, val in new.items()):
                self.depth = max(i, self.depth)
                return
            v.update(new)
        raise AssertionError("No stable logic before pulse")

    def cycle(self, x, reset=0):
        self.v["RESET"] = reset
        self.v.update({f"X{i}": (x >> i) & 1 for i in range(4)})
        self.settle(1, 1)
        self.settle(0, 1)
        for q, bit in self.bank.items():
            bit.write(self.v["sm"+q], self.v["rm"+q])
        self.settle(1, 1)
        self.settle(1, 0)
        for q, bit in self.bank.items():
            assert self.v[self.clk[q]] == 1
            s, r = bit.read()
            assert s+r == 1
            self.v["s"+q], self.v["r"+q] = s, r
        self.settle(1, 0)
        for q in self.q:
            self.v["s"+q] = self.v["r"+q] = 0
        self.settle(1, 1)
        assert all({self.v[q], self.v["n"+q]} == {0, 1} for q in self.q)
        pc, = [i for i in range(len(self.q)-8) if self.v[f"P{i}"]]
        def word(name):
            return sum(self.v[name+str(i)] << i for i in range(4))
        assert word("O") == word("Y")
        return pc, word("A"), word("Y")


def network(src):
    return cpu.Circuit.read(cpu.synthesize(cpu.assemble(src)).dump())


def trace():
    net = network(cpu.PROGRAM)
    assert len(net.nodes) == 267 and len(net.state) == 14
    m = MagneticMachine(net)
    rows = []
    for i, op, x, pc, a, y in cpu.exercise(net, timed=True):
        actual = m.cycle(x, int(i == 0))
        assert actual == (pc, a % 16, y % 16)
        rows.append((i, op, x, pc, a, y, m.depth))
    return rows


def follow():
    for y0, h0 in ((2., 0.), (-3., 0.), (0., .05)):
        m = MagneticMachine(network(cpu.PROGRAM))
        m.cycle(0, 1)
        for _ in range(7):
            pc, _, cmd = m.cycle(0)
        assert (pc, cmd) == (3, 0)
        y, h, tail = y0, h0, []
        for i in range(100):
            e = round(-y - 40 * sin(h))
            assert -4 <= e <= 3
            for _ in range(2):
                assert m.cycle(e)[2] == cmd % 16
            new = cpu.signed(m.cycle(e)[2])
            assert new == 2 * e
            y, h = cpu.move(y, h, cmd, 3/F)
            if i >= 75:
                tail.append(abs(y))
            cmd = new
        yield y0, h0, max(tail), m.depth


def relay(hc=40., mu=1000., gap=.30e-3, turns=120):
    """Latching relay, constant-current source after build-up."""
    area, length, flux = 4e-6, .025, .12
    turns_i = flux*(gap + length/mu)/MU0 + hc*length
    amp = turns_i/turns
    r = wire(turns, 25, .3)[1]
    ind = turns**2*MU0*area/(gap + length/mu)
    force = flux**2*area/(2*MU0)
    t = 5*ind/r + sqrt(2*.00030*(gap-.00010)/(force-.010)) + .002
    # charge twice the initial stored energy to include mechanical work
    cost = 14*F*(amp**2*r*.016 + ind*amp**2)
    return amp, r, ind*1e3, force*1000, t*1e3, cost, ceil(amp/TRIODE.limit)


def parametron(hc=40., mu=400., freq=2000., modulation=.4):
    """Single-resonator energy balance. No allowance for phase fanout losses."""
    n, flux = 500, .2
    r = wire(n, 50, .30)[1]
    omega = 2*pi*freq
    amp = flux*LA/(MU0*mu*n)
    ind = MU0*mu*n*n*AA/LA
    cap = 1/(omega**2*ind)
    ec = ind*amp**2/2
    ph = 4*hc*flux*AA*LA*freq
    pe = (pi*LAM*freq*flux)**2*AA*LA/(6*RHO_FE)
    pr = amp**2*r/2
    q = omega*ec/(ph+pe+pr)
    gain = omega*(modulation/4 - .5/q)
    delay = log(100)/gain if gain > 0 else float("inf")
    # Assumed magnetic conversion slope d(L/L0)/dBpump = 4 / T.
    bp = modulation/4
    ip = bp*LA/(MU0*mu*150)
    pp = (ip**2*wire(150, 50, .3)[1]/2
          + 4*hc*bp*AA*LA*2*freq
          + (pi*LAM*2*freq*bp)**2*AA*LA/(6*RHO_FE))
    return (amp, ind*1e3, cap*1e6, ph, pe, pr, q, 2/q, delay*1e3,
            21*(ph+pe+pr+pp), cap*.0005/(5*8.8541878128e-12), ip, pp)


def amplifier(hc=40., fo=2, lam=LAM):
    """Clocked saturable NOR. Bound the driving voltage by worst loading."""
    n, ni = 360, 80
    r = wire(n, 50, .40)[1]
    ri = 25 + wire(ni, 50, .30)[1]
    load = 18.
    beta = eddy(lam)
    x = (10-(r+load)*hc*LA/n)/(n*AA+(r+load)*beta*LA/n)
    low = (hc+beta*x)*LA/n*load
    low_field = 2*low/ri*ni/LA
    high = 10/(1+r*(1/load + fo/ri))
    write = (high-ri*hc*LA/ni)/(ni*AA+ri*beta*LA/ni)
    # Under a near-short, the drive winding sees more voltage.
    fast = (10-r*hc*LA/n)/(n*AA+r*beta*LA/n)
    t0 = DB/fast if fast > 0 else float("inf")
    t1 = DB/write if write > 0 else float("inf")
    complete = low_field < hc and t1 < .00065 < t0 and x*.001 > DB
    # Full short-circuit bound at every drive for entire preset and read.
    watts = 21*F*(.001+.00065)*100/r
    return low, low_field, high, t0*1e3, t1*1e3, watts, complete


def compare():
    h = tube.heat()[-1]
    base = (475*h + 284*.017 + 2)/.9
    # Coil currents are already in the 100 V source draw, not added again.
    drivers = 14*2*TRIODE.limit*102.4 + 28*50**2/30e6
    for tag, removed, gates, added, plus, extra in (
            ("dual_core", 112, 56, 85, 1, drivers),
            ("relay_external_driver", 56, 28, 0, 0, relay()[5]+.10),
            ("saturable_external_driver", 38, 21, 0, 0, amplifier()[5]),
            ("parametron_no_start", 38, 21, 0, 0, parametron()[9])):
        count = 475-removed+added
        total = (count*h + (284-gates+plus)*.017 + 2 + extra)/.9
        yield tag, removed, added, count, extra, total, base-total


def generate():
    rows = []
    for h in (2, 4, 5, 6, 8, 10, 20, 40, 100):
        for lam in (.2, .3):
            for rho in (1., 1.5, 2.):
                for pairs, active in ((1,1), (2,1), (2,2)):
                    p = switch(h, lam*1e-3, rho*1e-7, pairs, active)
                    rows.append((h, lam, rho, pairs, active, p.rate, p.current*1e3,
                                 p.duration*1e3, p.sense, p.joule*1e6,
                                 p.hysteresis*1e6, p.eddy*1e6, p.valid if (pairs,active) == (2,1) else ""))
    table("core", "Hc_Am lam_mm rho_1e7_ohmm windings reversing T_s mA ms sense_abs_V Al_uJ hyst_uJ eddy_uJ read_ok", rows)
    table("margin", "Hc_Am H_drive_V sense_abs_V final_grid_V read_ok",
          ((h, v, p.sense, p.sense-11, p.valid)
           for h in (2, 3, 3.5, 4, 4.5, 5, 6) for v in (78.5,92/1.16,80.5)
           for p in [switch(h, grid=.375*v-31.25)]))
    table("trace", "cycle op x pc acc out max_ticks", trace())
    table("tracking", "y0_mm theta0_rad tail_max_mm max_ticks", list(follow()))
    table("relay", "Hc_Am mu_r gap_mm coil_A R_ohm L_mH F_mN response_ms W14 tubes_min_per_coil",
          ((h, m, gap, *relay(h, m, gap*.001)) for h in (4,40,100)
           for m in (200,1000,3000) for gap in (.2,.3,.4)))
    table("parametron", "Hc_Am mu_r Hz h Ipeak_A L_mH C_uF hyst_W eddy_W Al_W Q h_min grow_ms W21 area_m2_each Ipump_A pump_W",
          ((hc, m, f, h, *parametron(hc,m,f,h)) for hc in (4,40,100) for m in (200,400,1000)
           for f in (1000,2000,4000) for h in (.4,.6,.8)))
    table("amplifier", "Hc_Am fanout lam_mm Lmax_V H_false_Am Hmin_V block_ms write_ms W21_bound ok",
          ((hc, fo, lam, *amplifier(hc,fo,lam*.001)) for hc in (4,20,40,80,100)
           for fo in (1,2,3,4) for lam in (.2,.3)))
    table("comparison", "case tubes_removed tubes_added tubes_left component_W conditional_input_W conditional_saved_W", compare())


def check():
    # Rounded, independently readable substitution examples in magnet.md.
    for turns, length, diameter, expected in ((1600,120,.20,244.46),
                                               (1450,120,.20,221.54),
                                               (120,25,.30,1.70)):
        assert round(wire(turns, length, diameter)[1], 2) == expected
    for n, k, ms, sense, hys, loss in ((1,1,7.817,9.498,32.17,36.58),
                                       (2,1,7.860,9.445,32.17,36.38),
                                       (2,2,10.066,7.376,64.34,56.82)):
        p = switch(pairs=n,active=k)
        assert (round(p.duration*1e3,3), round(p.sense,3),
                round(p.hysteresis*1e6,2), round(p.eddy*1e6,2)) == (ms,sense,hys,loss)
    for gap, ms, watts, tubes in ((.2,5.103,.203,218),(.3,5.704,.410,311),(.4,6.234,.689,403)):
        r = relay(gap=gap*.001)
        assert (round(r[4],3), round(r[5],3), r[6]) == (ms,watts,tubes)
    for hc, low, block, write in ((4,.192,.742,.452),(40,.325,.745,.540),(80,.472,.749,.690)):
        a = amplifier(hc)
        assert tuple(round(a[i],3) for i in (0,3,4)) == (low,block,write)
    for freq, c, q, watts in ((1000,1.187,3.292,2.99),(2000,.297,3.114,6.42),(4000,.074,2.298,17.55)):
        p = parametron(freq=freq)
        assert (round(p[2],3),round(p[6],3),round(p[9],2)) == (c,q,watts)
    assert [round(row[-1],2) for row in compare()] == [171.56,359.32,234.17,237.12]
    assert len(trace()) == 32
    for k in range(-8, 8):
        m = MagneticMachine(network(f"IN\nADDI {k}\nOUT 0"))
        assert m.cycle(0, 1) == (0,0,0)
        for x in range(-8, 8):
            assert m.cycle(x)[1] == x % 16
            assert m.cycle(0)[1] == (x+k) % 16
            assert m.cycle(0) == (0,(x+k)%16,(x+k)%16)
    for e in (-2,-1,0,1):
        m = MagneticMachine(network(cpu.PID_PROGRAM))
        m.cycle(0, 1)
        for i, a in enumerate((e, 2*e, 4*e, 4*e+3, 4*e+2, 4*e+2)):
            pc, val, y = m.cycle(e if not i else 0)
            assert pc == (i+1)%6 and val == a%16 and y == (a%16 if i==5 else 0)
    assert [round(t, 3) for _, _, t, _ in follow()] == [.256,.377,.176]
    for pairs, active in ((1,1),(2,1),(2,2)):
        p = switch(pairs=pairs,active=active)
        assert p.duration <= PULSE
        assert isclose(p.current*active*N*A*DB, p.hysteresis+p.eddy, rel_tol=1e-10)
    assert switch().valid and not switch(40).valid and not switch(lam=.3e-3).valid
    assert switch(40).rate == 0 and not switch(tubes=1).valid
    for s in (0,1,1,0):
        bit = Bit()
        bit.write(s, 1-s)
        assert bit.read() == (s,1-s) and bit.read() == (0,0)
    assert amplifier()[-1] and not amplifier(4)[-1] and not amplifier(80)[-1]
    assert parametron()[8] == float("inf") and parametron(4,200,4000,.8)[8] < 2
    assert 5 < relay()[4] < 7 and relay()[-1] > 300
