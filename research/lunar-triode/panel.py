"""One approximate routing and heat rejection budget, not production CAD."""
from math import exp, log, pi, ceil
from random import Random
from tube import SIGMA, ROOT, write, mass, gas, loss, heat
import cpu
import osc

NX, NY = 19, 15
W, H, D = 2.0, 1.8, .08
AREA = W*H
CABLE = 2*pi*8.8541878128/log(2*.015/.00015)  # pF/m, isolated wire above metal
FEED_LOSS = .10
GROUND = 100.     # W/m² permanent absorbed flux (shaded assumption)
EPS = .9
HOT = 390.


def place():
    """Minimize squared Manhattan fan-out lengths with reproducible swaps."""
    net = cpu.Circuit.read((ROOT/"cpu_net.txt").read_text(encoding="utf-8"))
    names = list(net.nodes)+[name for name, _ in osc.NODES]+["spare"]
    size = len(names)
    assert size == NX*NY
    ids = {n:i for i, n in enumerate(names)}
    links = [list() for n in names]
    for name, gate in net.nodes.items():
        for source in gate.pins:
            if source in ids:
                links[ids[source]].append(ids[name])
    for name, pins in osc.NODES:
        for p in pins:
            links[ids[osc.NODES[p][0]]].append(ids[name])
    assert max(map(len, links)) <= 4
    affects = [{i} for i in range(size)]
    for i, targets in enumerate(links):
        for j in targets:
            affects[j].add(i)
    dist = [[abs(i%NX-j%NX)*W/NX+abs(i//NX-j//NX)*H/NY
             for j in range(size)] for i in range(size)]
    pos = list(range(size))

    def length(i):
        row = dist[pos[i]]
        return sum(row[pos[j]] for j in links[i])

    rng = Random(923)
    cost = [length(i)**2 for i in range(size)]
    steps = 140000
    for s in range(steps):
        i, j = rng.randrange(size), rng.randrange(size)
        group = sorted(affects[i] | affects[j])
        pos[i], pos[j] = pos[j], pos[i]
        revised = [length(u)**2 for u in group]
        delta = sum(revised) - sum(cost[u] for u in group)
        if delta <= 0 or rng.random() < exp(-delta/(1.1*.0001**(s/steps))):
            for u, v in zip(group, revised):
                cost[u] = v
        else:
            pos[i], pos[j] = pos[j], pos[i]
    lengths = [length(i) for i in range(size)]
    write("layout.csv", "gate col row fanout_internal wire_m extra_pF",
          [(names[i], p%NX, p//NX, len(links[i]), lengths[i], lengths[i]*CABLE)
           for i, p in enumerate(pos)])
    return sum(lengths), max(lengths), max(lengths[len(net.nodes):])


def radiator(power, sink=HOT, absorbed=GROUND):
    return power/(EPS*SIGMA*sink**4-absorbed)


def meter(power):
    return ((power/AREA+GROUND)/(EPS*SIGMA))**.25


def life(p=1e-6, pe=1e-7):
    # Independent exponential proxy, not a wear-out fit.
    return 1/(1/gas(p)[2]+1/loss(pe)[2]+1/50000.)


def system_watts(n, gates, pkg, sink=HOT, emiss=1., conduction=1.):
    # Envelope for 150 V rails, cathode trim and logic transients rounded up.
    static = pkg["bound_W"] + .0005
    return (n*heat(1260., sink, emiss, conduction)[-1]+gates*static+2)/(1-FEED_LOSS)


def generate(chip, pkg, clock):
    gates = chip["gates"]+osc.N_GATES
    n = chip["tubes"]+osc.N_TUBES
    period, slots = clock
    freq = 1e6/period
    total, longest, clock_max = place()
    stage = pkg["stage_us"]*max(1., (12+longest*CABLE)/20.25)
    y = pkg["bin_yield"]
    needed = ceil(n/y)
    nres = 9*gates
    # Inputs from outside: RESET and X0..3. Outputs Y0..3 each consume a branch.
    dummy = 4*gates-(n-5+4)
    ncap = 4*gates+dummy
    c_area = osc.C_BIG*.0005/(5*8.8541878128e-12)
    weights = [
        ("open_tubes", n, mass("open")),
        ("resistors", nres, .08),
        ("small_caps", ncap, .15),
        ("ring_caps_incl_edges", 9, c_area*(.0005*2500+.0006*2700)*1.20*1e3),
        ("sockets_and_straps", n, 3.),
        ("Al_signal_D0.30", total, .15**2*pi*2.7),
        ("Al_panel_1.5mm", AREA, 1.5*2700),
        ("feed_bus_insulators_allowance", 1, 3000),
        ("sunshade_frame_cover_allowance", 1, 4000)]
    write("equipment.csv", "item count_or_m_or_m2 g_per_unit mass_kg",
          [(tag, qty, g, qty*g/1000) for tag, qty, g in weights])
    kg = sum(qty*g/1000 for _, qty, g in weights)
    power = system_watts(n, gates, pkg)
    write("thermal.csv", "sink_K rad_factor conduct_factor input_W radiator_m2_at390K equilibrium_K",
          [(s, e, k, w, radiator(w), meter(w))
           for s in (100., HOT, 500.) for e, k in ((1., 1.), (.7, .5), (1.3, 1.5))
           for w in [system_watts(n, gates, pkg, s, e, k)]])
    write("reliability.csv", "P_Pa Pnet_Pa tube_h machine_h failures_per_24h probability_24h_clean",
          [(p, pe, h, h/n, 24*n/h, exp(-24*n/h))
           for p in (1e-10, 1e-8, 1e-6, 1e-4) for pe in (1e-9, 1e-7, 1e-5)
           for h in [life(p, pe)]])
    write("selection.csv", "tolerance_mm yield tubes_for_475_expected_ceil",
          [(d, r, ceil(n/r)) for d, r in pkg["bins"]])
    result = dict(tubes=n, gates=gates, resistors=nres, small_caps=ncap, dummy=dummy,
                  build=needed, panel_kg=kg, panel_L=AREA*D*1000, input_W=power,
                  radiation_m2=radiator(power), avg_surface_K=meter(power),
                  tube_h=life(), system_h=life()/n, frequency_Hz=freq,
                  instructions_s=freq/chip["cpi"], control_Hz=freq/chip["control_clocks"],
                  total_m=total, longest_m=longest, osc_max_m=clock_max, wire_pF_m=CABLE,
                  stage_budget_us=stage, phase_margin=min(t/s/stage for t, s in zip(slots, chip["slots"])))
    write("system.csv", "parameter value", result.items())
    write("comparison.csv", "scenario computing_panel_kg Earth_electronics_kg input_W instructions_s",
          [("lunar_open_nominal", kg, 0, power, freq/chip["cpi"]),
           ("lunar_sealed_same_thermal_assumptions", kg+n*(mass("sealed")-mass("open"))/1000,
            0, power, freq/chip["cpi"]),
           ("imported_controller_assumption", .050, .050, .5, 1e6)])
    return result
