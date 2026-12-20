"""DC levels, selection, transient bounds and a re-biased two-phase clock."""
from dataclasses import replace
from functools import cache
from math import log, sqrt
from random import Random

from study import DESIGNS, A, B, C, logic, osc, tube, write, save

# Use normalized voltages v_actual / d.v and currents i_actual * d.r / d.v.
# Then the standard load lines and divider ratio apply without changing globals.
CA, CS, CG = 8.25, 3., 5.    # pF
WIRE = 11.                   # pF budget incl. external pads
CF = logic.effective_cap(CA+WIRE, CS, CG, 4)
TRIALS = 10000


def cell(d, n=4, leakage_M=1e30, extra=0.):
    t = d.element
    t.k *= d.r*sqrt(d.v)
    t.limit *= d.r/d.v
    return logic.Gate(t, n=n, leak=leakage_M*1e6/d.r, ca=(CA+extra)*1e-12,
                      cs=CS*1e-12, cg=CG*1e-12)


def stages(d):
    tau, rise, fall = logic.monotone_bounds()
    return tuple(x*CF/20.25*d.r for x in (tau, rise, fall))


def dc(d):
    t = d.element
    g = cell(d)
    h = g.output(logic.IL, logic.IL)
    l = g.output(logic.IH)
    gl, gh, off, on = logic.worst_case()
    t_on = t.ia(54*d.v, gh*d.v)
    high = h >= logic.OH and h <= logic.TOP and logic.grid(h) <= 0
    screened = t_on >= on*d.v/d.r and t.ia(logic.OH*d.v, gl*d.v) <= off*d.v/d.r
    return (t.limit*1e6, t_on*1e6, on*d.v/d.r*1e6, h*d.v, l*d.v,
            (h-logic.IH)*d.v, (logic.IL-l)*d.v, high and l <= logic.OL, screened)


@cache
def bins(d, mm=.1, scale=1., shift=0., mu_scale=1.):
    """Common emitter footprint and activity, independent grids on the two faces."""
    rng = Random(59238)
    def delta():
        return rng.uniform(-mm, mm)
    gl, gh, off, on = logic.worst_case()
    single = pair = 0
    for _ in range(TRIALS):
        area = (d.w+delta())*(d.h+delta())
        em = rng.uniform(.7, 1.3)*scale
        ok = []
        for j in range(2):
            t = tube.Tube(d.gap+delta(), 2.5+delta(), 2+delta(), .3+delta(),
                          em, area=area, temp=d.temp, phi=d.phi, ar=d.ar)
            t.mu *= mu_scale
            ok.append(t.ia(logic.OH*d.v+shift, gl*d.v+shift) <= off*d.v/d.r
                      and t.ia(logic.OL*d.v+shift, gh*d.v+shift) >= on*d.v/d.r)
        single += ok[0]
        pair += all(ok)
    return single/TRIALS, pair/TRIALS


@cache
def wave(d, fine=.05):
    g = cell(d, extra=WIRE)
    # With *matched* compensation the next grid follows the plate exactly.
    h = g.output(0)
    low = g.output(h, h)
    up = logic.transition(g, True, fine, 100, on=2)
    down = logic.transition(g, False, fine, 100)
    rise = logic.delay(up, True, logic.IH)*d.r
    fall = logic.delay(down, False, logic.IL)*d.r
    expected = CF*1e-6/(1/logic.RP+4/(logic.RA+logic.RB))*log((h-low)/(h-logic.IH))*d.r
    assert abs(rise-expected) < .002
    return rise, fall


@cache
def ring(d, step=1., factor=1.):
    """Same 9-stage ring and phase decoder as osc.py. Euler step in actual us."""
    g = cell(d)
    k, im, sat = g.t.k, 1/g.t.mu, g.t.limit
    load, source = 1.8125, 143.75   # uS, uA (normalized)
    dt = step/d.r
    large = CF+d.cap*1000*factor
    # First settle the free ring using steps scaled to the RC constant.
    nodes = [p for name, p in osc.NODES]
    v = [g.output(g.output(0)), g.output(0)]*4+[g.output(g.output(0))]
    out = list(v)

    def update(start, end, delta):
        for j in range(start, end):
            x = v[j]
            i = source-load*x
            for f in nodes[j]:
                u = .375*v[f]-31.25+x*im
                if u > 0.:
                    i -= min(sat*1e6, k*1e6*u**1.5)
            out[j] = x+delta*i

    for _ in range(14000):
        update(0, 9, 1/(100*load))
        v, out = out, v
    v.extend([50.]*8)
    out = list(v)
    changes, starts = [], []
    for i in range(round(100*large/load/dt)):
        update(0, 9, dt/large)
        update(9, 17, dt/CF)
        v, out = out, v
        if i < 1000:
            continue
        mode = "".join("L" if z <= logic.OL else "H" if z >= logic.OH else "X" for z in v[15:])
        if not changes or changes[-1][1] != mode:
            changes.append((i*step, mode))
            if mode == "LH" and len(changes) > 1:
                starts.append(i*step)
                if len(starts) == 3:
                    break
    assert len(starts) == 3 and abs(starts[-1]-2*starts[-2]+starts[-3]) <= 3*step, (starts,changes[-10:])
    final = [(m, b-a) for (a, m), (b, _) in zip(changes, changes[1:]) if a >= starts[-2]]
    assert [m for m, us in final] == ["LH", "XH", "HH", "HX", "HL", "HX", "HH", "XH"]
    return starts[-1]-starts[-2], tuple(us for m, us in final if "X" not in m)


def sweeps():
    write("clock.csv", "case extra_nF factor step_us period_us instructions_s updates_s M_us gap1_us S_us gap2_us",
          ((d.key, d.cap, f, s, p, 1e6/p, 1e6/(3*p), *windows)
           for d in DESIGNS for f, s in [(1.,1.), (1.,.5), (.95,1.), (1.05,1.)]
           for p, windows in [ring(d, s, f)]))
    save("clock_net.txt", "".join(f"{name} {'INV' if len(inputs)==1 else 'NOR2'} "+
                                  " ".join(osc.NODES[i][0] for i in inputs)+"\n"
                                  for name, inputs in osc.NODES))
    write("dc.csv", "case mu K_uA gm50_uS Isat_uA I_on_uA I_min_uA Hmin_V Lmax_V NH_V NL_V nominal screened tau_us rise_bound_us fall_bound_us rise_us fall_us",
          ((d.key, d.element.mu, d.element.k*1e6, d.element.point(50, 0)[1]*1e6, *dc(d),
            *stages(d), *wave(d)) for d in DESIGNS))
    write("selection.csv", "case err_mm activity contact_residual_V mu_factor trials single paired",
          ((d.key, tol, em, residual, mu, TRIALS, *bins(d, tol, em, residual, mu))
           for d in DESIGNS for tol, em, residual, mu in
           [(.025,1.,0.,1.), (.05,1.,0.,1.), (.1,1.,0.,1.), (.1,.5,0.,1.),
            (.1,1.,-.3,1.), (.1,1.,.3,1.), (.1,1.,0.,.7), (.1,1.,0.,1.3)]))
    write("fanout.csv", "case n load_leak_Mohm H_V grid_H_V L_V valid",
          ((d.key, n, leak, h*d.v, g.to_grid(h)*d.v, l*d.v,
            logic.OH <= h <= logic.TOP and l <= logic.OL and g.to_grid(h) <= 0)
           for d in DESIGNS for n, leak in ([(n,1e30) for n in range(1,7)]+[(4,r) for r in (1000,300,100,10)])
           for g in [cell(d,n,leak)] for h,l in [(g.output(57,57), g.output(77))]))
    write("voltage.csv", "case positive_V negative_V r_factor static_mW Isat_uA on_uA min_uA Hmin_V Lmax_V NH_V NL_V nominal screened yield_single",
          ((d.key, 100*v, -50*v, d.r, 16.5*v*v/d.r, *dc(x), bins(x)[0])
           for d in DESIGNS for v in (1.,.9,.8,.6,.4,.2,.1) for x in [replace(d,v=v)]))
    write("noise.csv", "case Cag_pF step_V kick_V grid_margin_V thermal_rms_uV max_grid_nA",
          ((d.key, cap, 80.5*d.v, 80.5*d.v*cap/(CS+CG+cap), .5625*d.v,
            sqrt(tube.KB*390/((CS+CG)*1e-12))*1e6, .5625*d.v/(3.75e6*d.r)*1e9)
           for d in DESIGNS for cap in (tube.mutual_pf(16,d.gap), .05, .1)))
