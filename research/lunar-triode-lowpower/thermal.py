"""Open faces, floating radiation guards and electrically heated Ti supports."""
from dataclasses import replace, dataclass, astuple
from functools import cache
from math import sqrt, tanh, log
from study import A, B, C, DESIGNS, write, tube
import electrical as el

SIG = tube.SIGMA


def effective(e, n, foil, leak):
    return leak*e+(1-leak)/(1/e+n*(2/foil-1))


def hottest(temp, sink, e, n, foil):
    if not n:
        return sink
    # half the first shield's total resistance is on the hot side.
    f = (1/e+1/foil-1)/(1/e+n*(2/foil-1))
    return ((1-f)*temp**4+f*sink**4)**.25


def fin(temp, sink, length, w, k=20., eps=.3):
    # Per lead. Unit conversions mm -> m. Linearize radiation using the
    # maximum secant slope over [sink,temp]. Solution of the steady fin ODE.
    area = w*.2e-6
    length *= .001
    perim = 2*(w+.2)*.001
    h = SIG*eps*(temp+sink)*(temp*temp+sink*sink)
    z = length*sqrt(h*perim/(k*area))
    factor = z/tanh(z) if z else 1.
    returned = tanh(z/2)/z if z else .5
    return k*area/length*(temp-sink)*factor, 1.2e-6*length/area, returned


def geometry(d, faces):
    # Sandwiched heater; second face adds spacer, Ti sheet and oxide.
    thick = .2+.7*faces
    perimeter = (d.w+d.h)*2
    length = (d.w-.3)*d.runs+(d.runs-1)*.6
    return thick, perimeter*thick, length


def mass(d, faces):
    """Hot part, ribbons, Fe guards and complete tube in grams."""
    thick, side, length = geometry(d,faces)
    hot = (d.area*faces*(.2*2.5+.2*4.5+.3*3.8)
           +length*.06*(4 if d.double else 4.5))/1000
    ribbon = d.lead*(2*lead_width(d)*.2+.04)*4.5/1000
    guard = 0
    for n in range(1, d.shield+1):
        off = .6*n
        w,h = d.w+2*off, d.h+2*off
        guard += ((2-faces)*w*h+2*(w+h)*thick)*.2*7.87/1000
    # Keep housing, joins, pins and supports of standard. Extra pins for back.
    keep = {"open","both"}
    base = sum(row[-1] for row in tube.masses() if row[0] in keep and row[1] in
               {"vented_dust_cap","posts","base","pins","joints_budget"})
    grid = (4*8*.5*.5+4*8*3.14159265*.15**2+4*4*.4)*7.87/1000
    pins = (faces-1)*2*14*3.14159265*.3**2*7.87/1000
    return hot, ribbon, guard, base+hot+ribbon+guard+faces*grid+pins


def lead_width(d):
    return .2 if d.double else .5


@dataclass(frozen=True)
class Heat:
    open_W: float
    covered_W: float
    fin0_W: float
    returned_W: float
    heater_ohm: float
    feeds_ohm: float
    amps: float
    volts: float
    power: float
    shield_K: float


@cache
def heat(d, faces=1, sink=390., foil=.25, leak=.30, k=20., eps=.3, rad=1.):
    t = d.temp
    thick, side, length = geometry(d,faces)
    density = rad*SIG*(t**4-sink**4)*1e-6
    direct = density*.75*d.area*faces
    other = density*(side*effective(.65,d.shield,foil,leak)
                     +(2-faces)*d.area*effective(.5,d.shield,foil,leak))
    q, rl, back = fin(t, sink, d.lead, lead_width(d), k, eps)
    q0 = 2*q+fin(t, sink, d.lead,.2,k,eps)[0]
    rh = d.rho*.001*length/.06
    amps = sqrt((direct+other+q0)/(rh+2*rl*back))
    volts = amps*(rh+2*rl)
    return Heat(direct, other, q0, 2*rl*back*amps**2, rh, 2*rl, amps,
                volts, amps*volts, hottest(t,sink,.65,d.shield,foil))


@cache
def warm(d, faces, boost=1.5, steps=200, sink=390.):
    """Quasi-static ramp, fixed heater power. Thermal mass in g, cp in J/gK."""
    hot, ribbons, guards, _ = mass(d,faces)
    cp = hot*.75+ribbons*.6*.5+guards*.6*(heat(d,faces,sink).shield_K-sink)/(d.temp-sink)
    target = heat(d,faces,sink)
    input_w = target.power*boost
    dt = (d.temp-sink)/steps
    seconds = 0.
    for j in range(steps):
        t = sink+(j+.5)*dt
        s = heat(replace(d,temp=t),faces,sink)
        back = fin(t,sink,d.lead,lead_width(d))[2]
        use = (s.heater_ohm+back*s.feeds_ohm)/(s.heater_ohm+s.feeds_ohm)
        seconds += cp*dt/((input_w-s.power)*use)
    return cp, seconds, seconds*input_w


def lifetime(d, pressure=1e-6, net=1e-7):
    # CaO-equivalent depletion for all coatings. Actual BaO kinetics unknown.
    poison, evap = tube.gas(pressure)[2], tube.loss(net, d.temp)[2]
    return poison, evap, 1/(1/poison+1/evap+1/50000)


def sweeps():
    both = [(d,f) for d in DESIGNS for f in range(1,2+int(d.double))]
    fields = "front_W covered_W support0_W returned_W Rh_ohm Rleads_ohm A V total_W hottest_K"
    write("heat.csv","case faces sink_K "+fields+" hot_g strap_g guard_g tube_g J_K seconds ramp_J",
          ((d.key, f, s,*astuple(heat(d,f,s)),*mass(d,f), *warm(d,f,sink=s))
           for d,f in both for s in (390.,100.,300.)))
    write("guards.csv","case faces n emissivity leak "+fields,
          ((d.key,f,n,e,u,*astuple(heat(replace(d,shield=n),f,foil=e,leak=u)))
           for d,f in both for n in range(4) for e in (.08,.25,.6)
           for u in (0.,.3,1.)))
    write("supports.csv","case faces length_mm k_W_mK lead_eps heater_rho_uohm_m "+fields,
          ((d.key,f,l,k,e,rho,*astuple(heat(replace(d,lead=l,rho=rho),f,k=k,eps=e)))
           for d,f in both for l in (4.,6.,8.,10.) for k,e in ((20,.3),(20,0),(20,.7),(10,.3),(30,.3))
           for rho in (1.6,10.,100.)))
    write("surface.csv","coating T_K phi_eV A_SI J_A_m2 Isat_uA Ion_uA required_uA screened single_W dual_W",
          ((name,t,p,ar,tube.rd(t,p,ar),*el.dc(x)[:3],el.dc(x)[-1],
            heat(x).power,heat(x,2).power)
           for name,phi in [("CaO",2.1), ("MgO_scenario",3.0), ("CaO_MgO_scenario",2.3),
                            ("CaO_Al2O3_scenario",2.5), ("BaO_CaO_scenario",1.6)]
           for p in (phi-.1, phi, phi+.1) for ar in (1e3,1e4,1e5)
           for t in (800,850,875,900,950,1000,1050,1100,1120,1150,1200,1260)
           for x in [replace(B,temp=t,phi=p,ar=ar)]))
    header = "Isat_uA Ion_uA min_uA H_V L_V NH_V NL_V nominal screened"
    write("area.csv","circuit width_mm height_mm gap_mm Vpos Rfactor heater_W "+header+
          " single paired rise_bound_us up_us down_us",
          ((label,w,h,x.gap,x.v*100,x.r,heat(x).power,*el.dc(x),*el.bins(x),
            el.stages(x)[1],*(el.wave(x) if el.dc(x)[-1] else ("","")))
           for label,orig in [("fixed_100V",replace(A,v=1,r=1,gap=.9,temp=1260,shield=0)),
                              ("A",A),("B",B)]
           for w,h,n in [(4.,4.,7),(3.,3.,5),(2.4,2.4,4),(2.,2.,3),
                         (2.,1.2,2),(1.2,1.2,2),(1.,1.,2),(.8,.8,1)]
           for x in [replace(orig,w=w,h=h,runs=n)]))
    write("heater_errors.csv","case faces width_mm thickness_mm resistance_ohm P_at_nominal_V_W hot_W feed_W",
          ((d.key,f,w,t,rh,amps**2*(rh+s.feeds_ohm),amps**2*rh,amps**2*s.feeds_ohm)
           for d,f in both for w in (.2,.3,.4) for t in (.1,.2,.3) for s in [heat(d,f)]
           for rh in [s.heater_ohm*.06/(w*t)] for amps in [s.volts/(rh+s.feeds_ohm)]))
