"""Complete-panel accounting. SI units except table labels."""
from dataclasses import replace
from math import ceil, exp, pi
from study import DESIGNS, A, B, C, BASELINE, write, tube
import electrical as el
import thermal as th

NG = 284
EFF = .90
SPARE = 2.      # W, retain the standard reserve including mode switching
FLUX = .90*tube.SIGMA*390**4-100.


def heater(d, packs, all_on=False, **kw):
    return sum(n*th.heat(d,f,**kw).power for (f,off),n in packs.items() if all_on or not off)


def static(d):
    # keep the 0.5 mW trim envelope for every gate
    return NG*(.0165*d.v**2/d.r+.0005)


def total(d, packs, all_on=False, **kw):
    return (heater(d,packs,all_on,**kw)+static(d)+SPARE)/EFF


def size(d):
    return (.85,.70,.10) if d.double else (1.25,1.0,.10)


def equilibrium(d, packs):
    lo,hi = 100.,450.
    w,h,_ = size(d)
    for i in range(48):
        t = (lo+hi)/2
        if (.9*tube.SIGMA*t**4-100)*w*h < total(d,packs,sink=t):
            lo = t
        else:
            hi = t
    return hi,total(d,packs,sink=hi)


def equipment(d, packs, wire):
    # g/unit. Count fitted Cg trims on all grids including real inputs.
    w,h,_ = size(d)
    n = sum(packs.values())
    c_area = d.cap*1e-9*.0005/(5*8.8541878128e-12)
    return [
        ("single",sum(v for (f,b),v in packs.items() if f==1),th.mass(d,1)[-1]),
        ("dual",sum(v for (f,b),v in packs.items() if f==2),th.mass(d,2)[-1]),
        ("resistors",NG*9,.08),
        ("Cs_3pF",NG*4,.15),
        ("Cg_trim_or_dummy",NG*4,.25),
        ("clock_cap",9,c_area*(.0005*2500+.0006*2700)*1.20*1000),
        ("socket",n,3.),
        ("Al_signal_m",wire,.15**2*pi*2.7),
        ("panel_Al_m2",w*h,4050.),
        ("power_bus_and_insulation",1,1200 if d.double else 2200),
        ("frame_and_cover",1,1000+3000*w*h/3.6),
        ("heater_bank_disconnect",1,200)]


def rate(d, packs, p=1e-6, pe=1e-7, cycles=0., endurance=10000., independent=True):
    """Continuous exposure, consumption on hot faces, cycles per operating hour."""
    poison,evap,_ = th.lifetime(d,p,pe)
    return sum(n*((f if independent else 1)*(1/poison+int(not off)/evap)
                  +int(not off)/50000+cycles/endurance)
               for (f,off),n in packs.items())


def estimate(d, layout):
    packs,wire,longest = layout
    assert longest*10.51 < el.WIRE
    single,paired = el.bins(d)
    attempts = {i:ceil(sum(n for (f,off),n in packs.items() if f==i)/r)
                for i,r in [(1,single),(2,paired)]}
    warm = {f:th.warm(d,f) for f,off in packs}
    ramp = max(s for c,s,e in warm.values())
    energy = sum(n*(warm[f][2]+(ramp-warm[f][1])*th.heat(d,f).power)
                 for (f,off),n in packs.items())/EFF
    weights = equipment(d,packs,wire)
    w,h,z = size(d)
    period = el.ring(d)[0]*1e-6
    active = sum(n for (f,off),n in packs.items() if not off)
    power = total(d,packs)
    all_w = total(d,packs,True)
    eq,w_eq = equilibrium(d,packs)
    assert all_w/FLUX <= w*h
    return dict(case=d.key, units=sum(packs.values()), hot=active,
                trials=sum(attempts.values()), screen_yield=paired if d.double else single,
                heating_W=heater(d,packs), logic_W=static(d), reserve_W=SPARE,
                conversion_W=power*(1-EFF), input_W=power,
                percent_saved=100*(1-power/BASELINE["input_W"]), all_W=all_w,
                ramp_peak_W=1.5*heater(d,packs,True)/EFF,
                ramp_s=ramp, ramp_Wh=energy/3600, first_s=ramp+11*period,
                night_W=total(d,packs,sink=100.), equilibrium_K=eq, balanced_W=w_eq,
                min_radiator_m2=power/FLUX, width_m=w, height_m=h, depth_m=z, liters=w*h*z*1e3,
                kg=sum(n*g for name,n,g in weights)/1000,
                wire_m=wire, longest_m=longest, ips=1/period, updates_s=1/(3*period),
                mean_h=1/rate(d,packs), day_prob=exp(-24*rate(d,packs)),
                once_per_day_h=1/rate(d,packs,cycles=1/24))


def pipeline(packs):
    cold = {(1,False):405,(1,True):70}
    seq = [
        ("standard_reported",BASELINE["input_W"]),
        ("A_geometry_1260_no_guard",total(replace(A,temp=1260,shield=0,v=1,r=1),cold,True)),
        ("A_T1190",total(replace(A,shield=0,v=1,r=1),cold,True)),
        ("A_Fe",total(replace(A,v=1,r=1),cold,True)),
        ("A_rebias",total(A,cold,True)),
        ("A_cold",total(A,cold)),
        ("B_single_Ti",total(replace(B,rho=1.6),cold)),
        ("B_single_oxide",total(B,cold)),
        ("B_paired",total(B,packs)),
        ("C_paired",total(C,packs))]
    write("steps.csv","stage input_W drop_W",((name,w,seq[i-1][1]-w if i else 0)
                                             for i,(name,w) in enumerate(seq)))


def sensitivity(d,packs):
    base = total(d,packs)
    for label,kwargs in [
        ("nominal",{}),("emissive_guard",dict(foil=.6)),("shiny_guard",dict(foil=.08)),
        ("exposed_edges",dict(leak=1.)),("no_opening_leak",dict(leak=0.)),
        ("low_k",dict(k=10)),("high_k",dict(k=30)),("dark_support",dict(eps=.7)),
        ("rad_130",dict(rad=1.3)),("rad_70",dict(rad=.7)),("cold_300K",dict(sink=300))]:
        w = total(d,packs,**kwargs)
        yield d.key,label,w,w-base
    for label,x in [("Ti",replace(d,rho=1.6)),("no_shield",replace(d,shield=0)),
                    ("constant_resistance_100V",replace(d,v=1)),("hotter",replace(d,temp=d.temp+50))]:
        yield d.key,label,total(x,packs),total(x,packs)-base


def generate(layouts):
    rows = [estimate(d,layouts[d.double]) for d in DESIGNS]
    write("system.csv"," ".join(rows[0]),(r.values() for r in rows))
    write("equipment.csv","case component count g_per_unit kg",
          ((d.key,name,n,g,n*g/1e3) for d in DESIGNS
           for name,n,g in equipment(d,*layouts[d.double][:2])))
    write("risk.csv","case pressure_Pa Pnet_Pa cycles_h mean_cycles independent_faces poison_h wear_h mean_interval_h",
          ((d.key,p,pe,c,e,int(ind),*th.lifetime(d,p,pe)[:2],1/rate(d,layouts[d.double][0],p,pe,c,e,ind))
           for d in DESIGNS for p,pe in [(1e-10,1e-9),(1e-6,1e-7),(1e-4,1e-7),(1e-6,1e-5)]
           for c,e in [(0,1e4),(1/24,1e4),(1,1e3),(1,1e4),(1,1e5)] for ind in (True,False)))
    write("sensitivity.csv","case variation W delta_W",
          (v for d in DESIGNS for v in sensitivity(d,layouts[d.double][0])))
    write("duty.csv","case walk_s stop_s always_Wh switched_Wh saving_Wh",
          ((r["case"],walk,stop,keep,sw,keep-sw) for r in rows for walk in (60,3600)
           for stop in (10,60,300,3600) if r["first_s"]<=stop
           for keep in [r["input_W"]*(walk+stop)/3600]
           for sw in [r["ramp_Wh"]+(r["first_s"]-r["ramp_s"])*r["all_W"]/3600+r["input_W"]*walk/3600]))
    # Activity and composition are independent assumptions.
    mg = C.area*.2*2.5
    write("freight.csv","BaO_mass_fraction single_mg dual_mg fitted_g fleet100_g incl_reject_g fleet100_incl_reject_g",
          ((f,f*mg,2*f*mg,475*f*mg/1000,475*f*mg/10,n*f*mg/1000,n*f*mg/10)
           for f in (.1,.25,.5,1.) for n in [2*ceil(237/el.bins(C)[1])+ceil(1/el.bins(C)[0])]))
    write("clock_energy.csv","case clock_Hz minimum_cap_event_W count_estimate_W",
          ((d.key,f,9*d.cap*1e-9*((78.5-54)*d.v)**2*f,
            (NG*el.CF*1e-12+9*d.cap*1e-9)*(80.5*d.v)**2*f)
           for d in DESIGNS for f in (15.,1e6/el.ring(d)[0],BASELINE["frequency_Hz"])))
    pipeline(layouts[True][0])
    return rows
