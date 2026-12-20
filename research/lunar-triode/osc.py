"""Slow nine-inverter ring with two separated active-low clock windows."""
import logic
from tube import Tube, write, ROOT

# two NANDs: NAND(R0,R4) and NAND(R1,R5)
NODES = [("R"+str(i), ((i-1)%9,)) for i in range(9)] + [
    ("N0", (0,)), ("N4", (4,)), ("N1", (1,)), ("N5", (5,)),
    ("M", (9, 10)), ("S", (11, 12)), ("MH", (13,)), ("SH", (14,))]
C_BIG = 2.2e-9  # F, per ring gate
C_SMALL = logic.effective_cap(logic.CA, logic.CS, logic.CG, logic.FO)
N_GATES = len(NODES)
N_TUBES = sum(len(pins) for name, pins in NODES)


def simulate(extra=C_BIG, step=.20, save=False, wiring=0.):
    """Explicit Euler, microseconds. Matched dividers reduce to one ODE/node."""
    t = Tube()
    k, imu, sat = t.k, 1/t.mu, t.limit
    g = logic.RB/(logic.RA+logic.RB)
    b = logic.B*(1-g)
    load = 1/logic.RP + logic.FO/(logic.RA+logic.RB)
    source = logic.P/logic.RP - logic.FO*logic.B/(logic.RA+logic.RB)
    small = C_SMALL+wiring
    large = small+extra
    # Force alternating levels, as when releasing an externally clamped R0.
    v = [38.77, 79.31]*4 + [38.77]
    def update(start, end, scale):
        for j in range(start, end):
            x = v[j]
            i = source-load*x
            for f in NODES[j][1]:
                y = g*v[f]-b+x*imu
                if y > 0:
                    i -= min(sat, k*y**1.5)
            out[j] = x+scale*i

    # First let the large-C ring run independently for 100 time constants.
    out = v.copy()
    for _ in range(40000):
        update(0, 9, 1/(400*load))
        v, out = out, v
    v.extend([50.]*8)
    out = v.copy()
    records, changes = [], []
    dt = step*1e-6
    last = None
    for i in range(round(90*large/load/dt)):
        update(0, 9, dt/large)
        update(9, 17, dt/small)
        v, out = out, v
        if i < 1000:
            continue
        mh, sh = v[15:]
        # Classify only guaranteed plate output levels. X is the transition band.
        mode = "".join("L" if z <= logic.OL else "H" if z >= logic.OH else "X"
                       for z in (mh, sh))
        if mode != last:
            changes.append((i*step, mode))
            last = mode
        if save and i % round(10/step) == 0:
            records.append((i*step, v[0], v[4], v[1], v[5], mh, sh))
        if len(changes) >= 26:
            break
    times = [a for a, state in changes if state == "LH"]
    assert len(times) >= 2, changes
    period = times[-1]-times[-2]
    events = [(a, s, b-a) for (a, s), (b, _) in zip(changes, changes[1:])
              if times[-2] <= a < times[-1]]
    assert [x[1] for x in events] == ["LH", "XH", "HH", "HX", "HL", "HX", "HH", "XH"]
    if save:
        write("clock.csv", "t_us R0_V R4_V R1_V R5_V MH_V SH_V", records)
        write("clock_phases.csv", "start_us MH_SH duration_us", events)
    return period, tuple(z for _, s, z in events if "X" not in s)


def generate():
    (ROOT/"clock_net.txt").write_text(
        "# name op inputs...  extra_shunt_pF (ordinary FO4 termination implicit)\n"+
        "".join(f"{name} {'INV' if len(pins)==1 else 'NOR2'} "+
                " ".join(NODES[p][0] for p in pins)+f" {C_BIG*1e12 if j<9 else 0:g}\n"
                for j, (name, pins) in enumerate(NODES)), encoding="utf-8")
    base = simulate(save=True)
    rows = []
    for factor, step, pf in ((1, .2, 0), (1, .1, 0), (.8, .2, 14), (1.2, .2, 14)):
        period, slots = (base if (factor, step, pf) == (1,.2,0)
                         else simulate(C_BIG*factor, step, wiring=pf*1e-12))
        rows.append((factor, step, pf, period, 1e6/period, *slots))
    write("clock_sensitivity.csv", "C_factor dt_us extra_pF period_us Hz M_us gap1_us S_us gap2_us", rows)
    return base
