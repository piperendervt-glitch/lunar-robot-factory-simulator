"""Planar triode design model. SI internally except the documented mm inputs."""
from math import pi, log, log10, sqrt, exp
from pathlib import Path
import csv

ROOT = Path(__file__).resolve().parent
E = 1.602176634e-19
KB = 1.380649e-23
KEV = KB / E
NA = 6.02214076e23
R = NA * KB
SIGMA = 5.670374419e-8
CL = (4/9) * 8.8541878128e-12 * sqrt(2 * E / 9.1093837e-31)
AREA = 16.0                  # mm²
TK = 1260.0
PHI = 2.10
AR = 1.0e4                   # A m^-2 K^-2, effective, assumed
CAO_M = 0.05608              # kg/mol
CAO_RHO = 2500               # kg/m³, porous coating
SITE = 1e19                  # m^-2
PRESSURES = (1e-10, 1e-8, 1e-6, 1e-4, 1e-2, 1.0)


def write(name, header, rows):
    with (ROOT / name).open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(header.split())
        for row in rows:
            writer.writerow([format(n, ".10g") if isinstance(n, float) else n for n in row])


def rd(temp, phi=PHI, ar=AR):
    return ar * temp**2 * exp(-phi / (KEV * temp))   # A/m²


def child(volt, gap_mm, area_mm2):
    return CL * area_mm2 * max(0., volt)**1.5 / gap_mm**2


def mutual_pf(area_mm2, a=.9, b=2.5, p=2., d=.30):
    """Small-signal electrostatics, *without* space charge; ignore fringing."""
    ell = Tube(a, b, p, d).ell
    return 8.8541878128e-3 * area_mm2 / (b*(1+ell*(1/a+1/b)))


class Tube:
    """Cold grid, no grid current. Maximum-emission hard clip."""
    def __init__(self, a=0.9, b=2.5, p=2., d=0.30, em=1., *,
                 area=AREA, temp=TK, phi=PHI, ar=AR):
        if min(a-d/2, b-d/2, p-pi*d, d, area, temp, ar, em) <= 0:
            raise ValueError("Geometry or emission outside this model")
        self.ell = p/(2*pi) * log(p/(pi*d))
        self.mu = b/self.ell
        self.tau = 1-d/p
        self.h = 1+4*self.ell/(3*a)+self.ell/b
        self.k = self.tau * child(1., a, area) / self.h**1.5
        self.limit = self.tau * em * area * 1e-6 * rd(temp, phi, ar)

    def ia(self, va, vg):
        if va < 0:
            raise ValueError("Negative plate supply is outside this model")
        return min(self.limit, self.k * max(0., vg+va/self.mu)**1.5)

    def point(self, va, vg):
        x = vg + va/self.mu
        i = self.ia(va, vg)
        gm = 1.5*self.k*sqrt(x) if 0 < i < self.limit else 0.
        return i, gm, self.mu/gm if gm else float("inf")


def fn_log(field, phi=4.33):
    """log10 of A/m². Elementary triangular barrier Fowler–Nordheim."""
    return log10(1.541434e-6*field**2/phi)-6.83089e9*phi**1.5/(field*log(10))


def fn_target(current=1e-4, area=1e-8):
    low, high = 1e6, 1e11
    for _ in range(80):
        f = (low+high)/2
        if fn_log(f) < log10(current/area):
            low = f
        else:
            high = f
    return high


def heat(temp=TK, sink=390., eps=1., conduct=1.):
    # two broad faces, four sides, effective grey view to a common sink
    qrad = SIGMA * (temp**4-sink**4) * (16*.75+16*.50+4*4*.9*.65)*1e-6*eps
    qcond = 20 * (.18*2+.06)*1e-6/.008 * (temp-sink) * conduct
    rh = 1.6e-6*.0288/(.06e-6)
    rl = 1.2e-6*.016/(.18e-6)
    current = sqrt((qrad+qcond)/rh)
    return qrad, qcond, rh, rl, current, current*(rh+rl), current**2*(rh+rl)


def gas(p, temp=390., frac=.01, stick=.001):
    """Mean free path, O2-equivalent number flux, poisoning exposure (h)."""
    mfp = KB*temp/(sqrt(2)*pi*(.35e-9)**2*p)
    z = p/sqrt(2*pi*(.032/NA)*KB*temp)
    return mfp, z, SITE/(z*frac*stick)/3600


def loss(p, temp=TK):
    """Net CaO-equivalent evaporation flux and two inventory times."""
    flux = p*sqrt(CAO_M/(2*pi*R*temp))
    return flux, SITE*(CAO_M/NA)/flux/3600, .01*CAO_RHO*.0002/flux/3600


def masses():
    # volumes mm³, densities g/cm³. The pastes / joining allowances are budget items.
    common = [
        ("cathode", "Ti", 16*.2, 4.50),
        ("porous_emitter", "CaO", 16*.2, 2.50),
        ("electrical_spacer", "Al2O3", 16*.3, 3.80),
        ("heater", "Ti", .3*.2*28.8, 4.50),
        ("hot_straps", "Ti", (.18*2+.06)*8, 4.50),
        ("grid_wire", "Fe", 4*8*pi*.15**2, 7.87),
        ("grid_rails", "Fe", 2*8*.5*.5, 7.87),
        ("plate", "Fe", 8*8*.4, 7.87),
        ("pins", "Fe", 5*14*pi*.3**2, 7.87),
        ("posts", "ceramic", 4*1*1*10, 3.00),
        ("base", "ceramic", 14*14*1.5, 3.00),
        ("joints_budget", "glass", 20, 2.50),
    ]
    covers = [
        ("open", "vented_dust_cap", "Fe", .5*(14**2+4*14*16)*.7, 7.87),
        ("sealed", "shell", "glass", 14**2*16-12**2*15, 2.50),
        ("sealed", "getter", "Ti", 4*4*.3, 4.50)
    ]
    rows = [("both", *x) for x in common] + covers
    return [(kind, part, mat, v, rho, v*rho/1000) for kind, part, mat, v, rho in rows]


def mass(kind):
    return sum(row[-1] for row in masses() if row[0] in ("both", kind))


def reference(length=14, a=.20, b=1.50, p=.35, d=.025):
    # 12AU7 single section: engineering estimates for internal sizes.
    # Emission deliberately non-limiting. Avoid deriving geometry from the data.
    # Short-plate version, 2 mm end allowance, two 1 mm wide active faces
    t = Tube(a, b, p, d, area=(length-2)*2, em=100)
    i, gm, rp = t.point(250., -8.5)
    return (t.mu, i*1000, gm*1000, rp/1000)


def generate():
    import figures
    t = Tube()
    write("parts.csv", "type part material volume_mm3 density_g_cm3 mass_g", masses())
    materials = [
        # names, K, eV, A m^-2 K^-2. Values are scenarios, not a property database.
        ("Fe", 1700, 4.50, 1.2e6), ("Ti", 1850, 4.33, 1.2e6),
        ("Al", 850, 4.28, 1.2e6), ("Mg", 850, 3.66, 1.2e6),
        ("Si", 1550, 4.85, 1.2e6), ("Ca", 1000, 2.87, 1.2e6),
        ("CaO_poor", TK, 3.0, AR), ("CaO_degraded", TK, 2.30, AR),
        ("CaO_nominal", TK, PHI, AR), ("CaO_best_case", TK, 1.90, AR),
        ("bare_Ti_same_T", TK, 4.33, 1.2e6)]
    write("cathodes.csv", "scenario T_K phi_eV A_SI J_A_m2 Isat_uA",
          [(name, temp, phi, ar, rd(temp, phi, ar), t.tau*AREA*rd(temp, phi, ar))
           for name, temp, phi, ar in materials])
    write("heater.csv", "T_K sink_K rad_factor conduct_factor Qrad_W Qcond_W Rh_ohm Rfeed_ohm I_A V_V P_W Isat_uA",
          [(temp, sink, e, c, *heat(temp, sink, e, c), t.tau*AREA*rd(temp))
           for temp in (1160, 1210, TK, 1310, 1360) for sink in (100, 390, 500)
           for e, c in ((1, 1), (.7, .5), (1.3, 1.5))])
    write("vacuum.csv", "P_Pa mfp_m flux_m2_s poison_h poison_all_stick_h collision_3p4mm sealed_Q_for_1000h_Pa_m3_s",
          [(p, *gas(p), gas(p, frac=1, stick=1)[2], 1-exp(-.0034/gas(p)[0]),
            p*2e-6/3.6e6) for p in PRESSURES])
    write("evaporation.csv", "Pnet_Pa kg_m2_s monolayer_h one_percent_h",
          [(10.**n, *loss(10.**n)) for n in range(-11, -2)])
    write("field.csv", "beta V_V gap_mm E_V_m log10_J_A_m2 required_V_at_100uA",
          [(beta, 100, .75, beta*100/.00075, fn_log(beta*100/.00075), fn_target()*.00075/beta)
           for beta in (1, 10, 100, 1000, 10000)])
    write("reference.csv", "data length_mm a_mm b_mm p_mm d_mm mu Ia_mA gm_mS rp_kohm",
          [("12AU7_RCA_memory", "", "", "", "", "", 17, 10.5, 2.2, 7.7)] +
          [("estimated_geometry", *dims, *reference(*dims))
           for dims in [(14, .20, 1.5, .35, .025), (17, .20, 1.5, .35, .025),
                        (14, .20, 1.5, .30, .025), (14, .20, 1.5, .40, .025)]])
    write("heater_tolerance.csv", "width_mm thickness_mm Rh_ohm heater_W_at_fixed_V Vfeed_for_nominal_T",
          [(w, h, rh, rh*(heat()[5]/(rh+heat()[3]))**2,
            sqrt(sum(heat()[:2])/rh)*(rh+heat()[3]))
           for w, h in ((.2,.1), (.25,.15), (.3,.2), (.35,.25), (.4,.3))
           for rh in [heat()[2]*.06/(w*h)]])
    write("contact.csv", "uncorrected_drop_V off_uA on_uA",
          [(delta, t.ia(78.5-delta,-9.341165414-delta)*1e6,
            t.ia(54-delta,-3.000311721-delta)*1e6)
           for delta in (-.5, -.25, 0, .25, .5, 1, 2.4)])
    write("wire.csv", "diameter_mm mu off_uA on_uA",
          [(d, u.mu, u.ia(78.5,-9.341165414)*1e6, u.ia(54,-3.000311721)*1e6)
           for d in (.20, .25, .30, .35, .40) for u in [Tube(d=d)]])
    for grid in (True, False):
        name = "ia_vg" if grid else "ia_va"
        series, rows = [], []
        for fixed in ((25, 50, 75, 100, 120) if grid else (0, -1.5, -3, -5, -8)):
            points = []
            for j in range(121):
                x = (j-120)/10 if grid else j
                va, vg = (fixed, x) if grid else (x, fixed)
                i, gm, rp = t.point(va, vg)
                rows.append((va, vg, i*1e6, gm*1e6, rp/1000))
                points.append((x, i*1e6))
            series.append((("Va" if grid else "Vg")+f" = {fixed} V", points))
        write(name+".csv", "Va_V Vg_V Ia_uA gm_uS rp_kohm", rows)
        figures.curve(name, grid, series, t.limit*1e6)
    figures.section()
