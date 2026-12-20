"""Lunar vacuum-tube logic. SI except where a unit appears in a name."""
from __future__ import annotations

import csv
import math
from dataclasses import dataclass, replace
from functools import lru_cache
from pathlib import Path
from random import Random

from tube import Tube, mutual_pf

HERE = Path(__file__).resolve().parent
IL, IH, OL, OH, TOP = 57.0, 77.0, 54.0, 78.5, 80.5
P, B, RP, RA, RB, FO = 100., 50., 640e3, 10e6, 6e6, 4
CA, CS, CG = 8.25e-12, 1.5e-12, 2.5e-12
TRIALS, SEED = 10_000, 59238


def grid(x, ra=RA, rb=RB, b=B, leak=math.inf):
    return (x/ra - b/rb)/(1/ra + 1/rb + 1/leak)


def plate_current(v, p=P, rp=RP):
    return (p-v)/rp


def power(v, branches=FO):
    """Positive and negative source power, excluding heaters, matched DC."""
    return P*plate_current(v) + B*branches*(v+B)/(RA+RB)


def effective_cap(ca, cs, cg, n):
    return ca + n*cs*cg/(cs+cg)


def rise_time(r, c, start, stop, asymptote):
    return r*c*math.log((asymptote-start)/(asymptote-stop))


def capacitance_pf(side_mm, thickness_mm=.5, eps=5.):
    return 8.8541878128e-3*eps*side_mm**2/thickness_mm


def feedthrough(cag_pf, step=40.):
    """Instantaneous grid perturbation, fixed driving plate."""
    return step*cag_pf/((CG+CS)*1e12+cag_pf)


def resistor_ohms(length_mm, width_mm=.3, thickness_mm=.3, rho=30.):
    return 1000*rho*length_mm/(width_mm*thickness_mm)


def worst_case():
    """Conservative single-tube DC bin for 1% resistors and 0.1% supplies.
    Reserve half of the NOR off budget for each branch."""
    s, t = 1.001, .999
    u, w = 1.01, .99
    gl = grid(IL, RA*w, RB*u, B*t)
    gh = grid(IH, RA*u, RB*w, B*s)
    off = (plate_current(OH, P*t, RP*u) - FO*(OH+B*s)/((RA+RB)*w))/2
    on = plate_current(OL, P*s, RP*w) - FO*(OL+B*t)/((RA+RB)*u)
    return gl, gh, off, on


def monotone_bounds():
    req = 1.01/(1/RP+FO/(RA+RB))
    cap = 20.25e-12
    return (req*cap*1e6, rise_time(req, cap, 0., IH, OH)*1e6,
            rise_time(req, cap, -TOP, -IL, -OL)*1e6)


@dataclass(frozen=True)
class Gate:
    # All fan-out branches identical for this DC/ODE model.
    t: Tube
    n: int = FO
    leak: float = math.inf  # shunts at each grid and each anode
    ca: float = CA
    cs: float = CS
    cg: float = CG

    def to_grid(self, x):
        return grid(x, leak=self.leak)

    def residual(self, v, g, inputs):
        # Inputs are driving grid potentials. g is the *next* grid.
        return (plate_current(v) - self.n*(v-g)/RA - v/self.leak
                - sum(self.t.ia(v, u) for u in inputs))

    def output(self, *xs):
        """Solve at DC by bisection. xs are plate voltages, not grids."""
        inputs = [self.to_grid(x) for x in xs]
        if max(inputs) > 1e-9:
            raise ValueError("grid current omitted: positive grid outside model")
        lo, hi = 0., P
        for _ in range(48):
            v = .5*(lo+hi)
            if self.residual(v, self.to_grid(v), inputs) > 0:
                lo = v
            else:
                hi = v
        return .5*(lo+hi)

    def rate(self, v, g, *inputs):
        """Two coupled KCLs per driven output, including speed-up capacitor."""
        a = self.ca + self.n*self.cs
        d = self.cg + self.cs
        det = a*d - self.n*self.cs**2
        ip = self.residual(v, g, inputs)
        ig = (v-g)/RA - (g+B)/RB - g/self.leak
        return ((d*ip + self.n*self.cs*ig)/det,
                (a*ig + self.cs*ip)/det)


def rk4(rate, state, dt):
    def advance(k, h):
        return tuple(x+h*y for x, y in zip(state, k))
    k1 = rate(state)
    k2 = rate(advance(k1, dt/2))
    k3 = rate(advance(k2, dt/2))
    k4 = rate(advance(k3, dt))
    return tuple(x+dt/6*(u+2*v+2*w+z)
                 for x, u, v, w, z in zip(state, k1, k2, k3, k4))


def transition(cell, rising, dt_us=.05, duration_us=100., on=1):
    """An ideal input-grid step. Return time, output, next grid and
    next grid in equivalent DC input-voltage units."""
    high = cell.output(0.)
    low = cell.output(*([high]*on))
    initial = low if rising else high
    inputs = (cell.to_grid(initial),)*on
    state = initial, cell.to_grid(initial)
    ans = []
    for i in range(round(duration_us/dt_us)+1):
        v, g = state
        ans.append((i*dt_us, v, g, RA*(g*(1/RA+1/RB+1/cell.leak)+B/RB)))
        state = rk4(lambda s: cell.rate(*s, *inputs), state, dt_us*1e-6)
    return ans


def delay(trace, rising, threshold, index=3):
    """Linearly interpolated first crossing, in microseconds."""
    sign = 1 if rising else -1
    for a, b in zip(trace, trace[1:]):
        if sign*(b[index]-threshold) >= 0:
            return a[0]+(b[0]-a[0])*(threshold-a[index])/(b[index]-a[index])
    raise ValueError("threshold not reached")


def timing(cell, dt_us=.05):
    h = cell.output(0.)
    l = cell.output(h)
    mid = (h+l)/2
    up = transition(cell, True, dt_us)
    dn = transition(cell, False, dt_us)
    return (delay(up, True, mid), delay(dn, False, mid),
            delay(up, True, IH), delay(dn, False, IL),
            max(x[2] for x in up))


def latch(cell):
    """Two cross-coupled NOR gates. External S/R levels are DC."""
    h = cell.output(0.)
    l = cell.output(h)
    state = l, cell.to_grid(l), h, cell.to_grid(h)
    out = []
    for phase, (s, r) in enumerate([(0, 0), (1, 0), (0, 0), (0, 1), (0, 0)]):
        gs, gr = [cell.to_grid(h if bit else l) for bit in (s, r)]

        def rate(state):
            q, gq, qb, gqb = state
            return (*cell.rate(q, gq, gr, gqb), *cell.rate(qb, gqb, gs, gq))

        for i in range(1000):
            state = rk4(rate, state, 1e-7)
            if i % 10 == 9:
                out.append((phase*100 + (i+1)//10, s, r, state[0], state[2]))
    return out


@lru_cache(maxsize=None)
def yield_test(mm, rtol=.01, emtol=.30, railtol=.001):
    """Paired trials: INV samples use the first branch of the NOR2 trials.
    A monotone load line permits exact pass/fail tests at the bounds."""
    rng = Random(SEED)
    signed = lambda d: rng.uniform(-d, d)
    def resistor(value):
        return value*(1+signed(rtol))
    inv = nor = 0
    fail_hi = fail_lo = fail_grid = 0
    for _ in range(TRIALS):
        p, b = P*(1+signed(railtol)), B*(1+signed(railtol))
        rp = resistor(RP)
        conductance = sum(1/(resistor(RA)+resistor(RB)) for _ in range(FO))

        def available(v):
            return plate_current(v, p, rp) - conductance*(v+b)

        off = 0.
        weakest = math.inf
        grid_ok = True
        for j in range(2):
            t = random_tube(signed, mm, emtol)
            ra, rb = resistor(RA), resistor(RB)
            grid_ok &= grid(TOP, ra, rb, b) <= 0.
            off += t.ia(OH, grid(IL, ra, rb, b))
            weakest = min(weakest, t.ia(OL, grid(IH, ra, rb, b)))
            hi_ok = available(OH) >= off and available(TOP) <= 0
            lo_ok = available(OL) <= weakest
            if j == 0:
                inv += int(grid_ok and hi_ok and lo_ok)
            else:
                nor += int(grid_ok and hi_ok and lo_ok)
                fail_hi += int(not hi_ok)
                fail_lo += int(not lo_ok)
                fail_grid += int(not grid_ok)
    return inv, nor, fail_hi, fail_lo, fail_grid


def sweep():
    for d, r, em in ((0., .01, .30), (.025, .01, .30), (.05, .01, .30),
                     (.1, .01, .30), (.1, .01, 0.), (.1, .03, .30)):
        yield (d, r, em, TRIALS, *yield_test(d, r, em))


def random_tube(signed, mm, emtol):
    return Tube(a=.9+signed(mm), b=2.5+signed(mm), p=2.+signed(mm),
                d=.30+signed(mm), em=1+signed(emtol))


@lru_cache(maxsize=None)
def bin_tubes(mm):
    rng = Random(SEED)
    signed = lambda d: rng.uniform(-d, d)
    gl, gh, off, on = worst_case()
    count = 0
    for _ in range(TRIALS):
        t = random_tube(signed, mm, .30)
        count += int(t.ia(OH, gl) <= off and t.ia(OL, gh) >= on)
    return count


def truth(cell):
    inv = cell.output
    levels = [inv(inv(0)), inv(0)]
    for a, x in enumerate(levels):
        for b, y in enumerate(levels):
            ix, iy = inv(x), inv(y)
            both = inv(ix, iy)
            nand = inv(both)
            yield (a, b, ix, inv(x, y), nand,
                   sum(power(v) for v in (ix, iy, both, nand))*1e3)


def write_table(name, headers, rows):
    with (HERE/f"logic_{name}.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(headers.split())
        for row in rows:
            w.writerow([f"{val:.10g}" if isinstance(val, float) else val for val in row])


def fanout(cell):
    for n in range(1, 7):
        unit = replace(cell, n=n)
        h = unit.output(0.)
        yield (n, h, unit.to_grid(h), unit.output(IH), OL >= unit.output(IH)
               and OH <= h <= TOP and unit.to_grid(h) <= 0.)


def leakage(cell):
    for r in (math.inf, 10_000, 1000, 300, 100, 10):
        unit = replace(cell, leak=r*1e6)
        yield (r, unit.output(IL, IL), unit.output(IH), unit.to_grid(IL))


def caps(cell):
    for ca in (CA, 2*CA, 4*CA):
        for cs, cg in ((0., 1.), (1., 1.), (.9, 1.1), (1.1, .9)):
            yield (ca*1e12, cs, cg, *timing(replace(cell, cs=cs*CS, cg=cg*CG, ca=ca)))


def work_function():
    for phi in (2.1, 2.3, 2.4, 2.42, 2.45, 2.5):
        cell = Gate(Tube(phi=phi))
        yield phi, cell.t.limit*1e6, cell.output(IH), cell.output(IH) <= OL


def draw(cell, up, dn, lat):
    """Three panels share the same output scale in volts."""
    navy, teal, rust = "#18304a", "#00756a", "#bb4215"
    lines = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 980 610">',
             '<rect width="980" height="610" fill="white"/>',
             '<g font-family="sans-serif" font-size="14">']

    def label(x, y, s, color=navy, anchor="start", size=14):
        lines.append(f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" '
                     f'text-anchor="{anchor}">{s}</text>')

    def path(coords, color, weight=1, dash="none"):
        pts = " ".join(f"{x:.2f},{y:.2f}" for x, y in coords)
        lines.append(f'<polyline points="{pts}" stroke="{color}" fill="none" '
                     f'stroke-width="{weight}" stroke-dasharray="{dash}"/>')

    def panel(x, y, width, tick, title, axis, keys, curves):
        xx = lambda u: x + width*u/tick[-1]
        yy = lambda v: y+3*(85-v)
        label(x, y-34, title, size=18)
        for i, (key, col) in enumerate(zip(keys, (teal, rust))):
            label(x+210+105*i, y-34, key, col)
        label(x-18, y-2, "V", anchor="end")
        for v in (20, 40, 60, 80):
            path([(x, yy(v)), (x+width, yy(v))], "#cedae6")
            label(x-10, yy(v)+5, v, anchor="end")
        for u in tick:
            path([(xx(u), y), (xx(u), yy(20))], "#e3e9ef")
            label(xx(u), yy(20)+22, u, anchor="middle")
        for v in (IH, IL):
            path([(x, yy(v)), (x+width, yy(v))], "#626f7a", dash="5 4")
        path([(x, y), (x, yy(20)), (x+width, yy(20))], navy)
        label(x+width/2, yy(20)+46, axis, anchor="middle")
        for curve, col in zip(curves, (teal, rust)):
            path([(xx(a), yy(b)) for a, b in curve], col, 2.8)

    panel(62, 64, 390, [0, 20, 40, 60, 80], "直流の入出力", "入力電圧 (V)",
          ["反転", "NOR 両入力"],
          [[(i/5, cell.output(*([i/5]*k))) for i in range(401)] for k in (1, 2)])
    panel(542, 64, 390, [0, 10, 20, 30, 40], "反転器の応答", "経過時間 (μs)",
          ["立上がり", "立下がり"],
          [[(i, v) for i, v, *_ in data[:801:2]] for data in (up, dn)])
    panel(62, 348, 870, list(range(0, 501, 50)), "記憶回路の出力",
          "経過時間 (μs)　　破線は受信しきい値 57 V と 77 V", ["Q", "反転 Q"],
          [[(row[0], row[k]) for row in lat] for k in (3, 4)])
    for j, s in enumerate(("保持", "セット", "保持", "リセット", "保持")):
        label(149+174*j, 341, s, anchor="middle")
    lines.append("</g></svg>")
    (HERE/"logic_wave.svg").write_text("\n".join(lines)+"\n", encoding="utf-8")


def schematic():
    """NOR2. Bias and compensation branches belong to the preceding stage."""
    pieces = [f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 430">
<rect width="900" height="430" fill="white"/>
<g font-family="sans-serif" font-size="16" text-anchor="middle" fill="#18304a">
<text x="450" y="28">+{P:g} V</text>
<g fill="none" stroke="#18304a" stroke-width="2.3">
<path d="M450 36v10m0 53v37M360 202V136H540V202M540 136H605V90H864"/>
<rect x="442" y="46" width="16" height="53"/>
<path d="M360 266V330H540V266M450 330V352m-16 0h32m-27 6h22m-16 6h10"/>
</g>
<text x="510" y="79">Rp {RP/1e3:g} kΩ</text>
<text x="750" y="75" fill="#00756a">Y → 受信枝 4 本</text>
<text x="450" y="387">陰極 0 V</text>
<text x="450" y="415">NOR 2 入力　　ヒーター省略</text>
<circle cx="450" cy="136" r="4"/><circle cx="540" cy="136" r="4"/>
<circle cx="450" cy="330" r="4"/>''']
    for label, sign, x in (("A", 1, 360), ("B", -1, 540)):
        pieces.append(f'''<g transform="translate({x} 236) scale({sign} 1)">
<g fill="none" stroke="#18304a" stroke-width="2.3">
<circle r="54"/>
<path d="M-26 -34H26M-24 30H24"/>
<path d="M-28 0H28" stroke-dasharray="7 4"/>
<path d="M-325 0H-254M-188 0H-28M-278 0V-65H-228M-214 -65H-160V0
M-228 -81V-49M-214 -81V-49M-110 0V36M-110 93V128"/>
<rect x="-254" y="-8" width="66" height="16"/>
<rect x="-118" y="36" width="16" height="57"/>
</g>
<circle cx="-278" cy="0" r="4"/><circle cx="-160" cy="0" r="4"/>
<circle cx="-110" cy="0" r="4"/></g>
<text x="{x-325*sign}" y="221" fill="#00756a">{label}</text>
<text x="{x-221*sign}" y="144">Cs {CS*1e12:g} pF</text>
<text x="{x-221*sign}" y="267">Ra {RA/1e6:g} MΩ</text>
<text x="{x-175*sign}" y="305">Rb {RB/1e6:g} MΩ</text>
<text x="{x-110*sign}" y="387">−{B:g} V</text>''')
    pieces.append("</g></svg>")
    (HERE/"logic_gate.svg").write_text("\n".join(pieces)+"\n", encoding="utf-8")


def check():
    """Independent numerical examples in logic.md, plus circuit tests."""
    def close(actual, expected, tol=1e-6):
        if not math.isclose(actual, expected, rel_tol=tol, abs_tol=1e-10):
            raise AssertionError((actual, expected))

    cell = Gate(Tube())
    for x, g, y, supply, bias, ia in (
            (57., -9.875, 79.310345, 32.327586, 32.327586, 0.),
            (77., -2.375, 45.280893, 85.498605, 23.820223, 61.678382),
            (80., -1.25, 36.810091, 98.734233, 21.702523, 77.031710)):
        close(grid(x), g)
        v = cell.output(x)
        close(v, y)
        close(1e6*plate_current(v), supply)
        close(1e6*FO*(v-grid(v))/RA, bias)
        close(1e6*cell.t.ia(v, g), ia)
    for v, mw in ((0, 16.25), (40, 10.5), (80, 4.75)):
        close(power(v)*1e3, mw)
    for n, pf in ((1, 9.1875), (2, 10.125), (4, 12)):
        close(effective_cap(CA, CS, CG, n)*1e12, pf)
    for x, us in ((.5, .69314718), (.75, 1.38629436), (.9, 2.30258509)):
        close(rise_time(1e6, 1e-12, 0., x, 1.)*1e6, us)
    for side, pf in ((1., .08854188), (3., .7968769), (5., 2.213547)):
        close(capacitance_pf(side), pf)
    for cag, dv in ((.01, .099750623), (.05, .49382716), (.10, .97560976),
                    (.20, 1.90476190)):
        close(feedthrough(cag), dv)
    for length, mohm in ((1.92, .64), (18., 6.), (30., 10.)):
        close(resistor_ohms(length)/1e6, mohm)
    for a, b, inv, nor, nand, mw in truth(cell):
        for v, expected in ((inv, not a), (nor, not (a or b)), (nand, not (a and b))):
            assert (OH <= v <= TOP) if expected else (0 <= v <= OL)
        close(mw, (26.2177933, 31.0511696, 36.8784785)[a+b])
    assert [row[0] for row in fanout(cell) if row[-1]] == [4]
    assert cell.output(IL, IL) >= OH and cell.output(IH, 0) <= OL
    high, low = cell.output(0.), cell.output(cell.output(0.))
    tau = effective_cap(CA, CS, CG, FO)/(1/RP+FO/(RA+RB))
    for t, v, g, _ in transition(cell, True):
        close(v, high+(low-high)*math.exp(-t*1e-6/tau))
        close(g, grid(v))
    for coarse, fine in zip(timing(cell), timing(cell, .025)):
        assert abs(coarse-fine) < .001
    close(delay(transition(cell, True, on=2), True, IH), 20.0099013)
    for row, want in zip(latch(cell)[99::100], (0, 1, 1, 0, 0)):
        q, qb = row[3:]
        assert (q >= OH and qb <= OL) if want else (q <= OL and qb >= OH)
    assert all(t < 50 for t in monotone_bounds())
    assert grid(TOP, RA*.99, RB*1.01, B*.999) < 0.
    assert plate_current(TOP, P*1.001, RP*.99) < FO*(TOP+B*.999)/((RA+RB)*1.01)
    assert yield_test(.1)[:2] == (6326, 4067)
    assert bin_tubes(.1) == 3901
    assert yield_test(.05)[1] > yield_test(.1)[1]
    assert not list(work_function())[-1][-1]


def generate():
    cell = Gate(Tube())
    write_table("dc", "input_V grid_V INV_V NOR_tied_V",
                ((x/10, grid(x/10), cell.output(x/10), cell.output(x/10, x/10))
                 for x in range(806)))
    write_table("truth", "A B INV_A_V NOR_V NAND_V NAND_mW", truth(cell))
    write_table("fo", "branches H_V grid_at_H_V L_at_IH_V meets_spec", fanout(cell))
    write_table("leak", "shunt_Mohm H_at_IL_IL_V L_at_IH_V grid_at_IL_V", leakage(cell))
    write_table("yield", "dim_mm r_frac emission_frac trials INV_pass NOR_pass "
                "NOR_H_fail NOR_L_fail NOR_grid_fail", sweep())
    write_table("bin", "dim_mm trials passed IL_grid_V IH_grid_V off_max_uA on_min_uA",
                ((d, TRIALS, bin_tubes(d), gl, gh, off*1e6, on*1e6)
                 for gl, gh, off, on in [worst_case()] for d in (.025, .05, .1)))
    write_table("phi", "phi_eV limit_uA L_at_IH_V meets_OL", work_function())
    cap_cases = [(c, "") for c in (.01, .05, .10, .20)]
    cap_cases.extend((mutual_pf(area), area) for area in (16, 32, 64))
    write_table("feedback", "Cag_pF dVgrid_V dVin_equiv_V inferred_from_area_mm2",
                ((c, feedthrough(c), feedthrough(c)*(RA+RB)/RB, area)
                 for c, area in cap_cases))
    write_table("caps", "Ca_pF Cs_factor Cg_factor up50_us down50_us "
                "up_IH_us down_IL_us grid_peak_V", caps(cell))
    up, dn = transition(cell, True), transition(cell, False)
    write_table("step", "time_us up_V up_grid_V down_V down_grid_V",
                ((a[0], a[1], a[2], b[1], b[2]) for a, b in zip(up, dn)))
    lat = latch(cell)
    write_table("latch", "time_us S R Q_V Qbar_V", lat)
    draw(cell, up, dn, lat)
    schematic()
    h = cell.output(0.)
    l = cell.output(h)
    ll = cell.output(h, h)
    t = timing(cell)
    return dict(fo=FO, high_V=h, low_V=l, low2_V=ll, up_us=t[2], down_us=t[3],
                high_W=power(h), low_W=power(l), low2_W=power(ll), bound_W=.0165,
                inv_yield=yield_test(.1)[0]/TRIALS, nor_yield=yield_test(.1)[1]/TRIALS,
                bin_yield=bin_tubes(.1)/TRIALS, stage_us=50.)
