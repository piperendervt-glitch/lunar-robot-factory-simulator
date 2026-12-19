"""Explore the physical limits behind a DC pass. No clock claim for sweeps."""
from dataclasses import replace
from math import log
import electrical as el
import thermal as th
import budget
from study import DESIGNS, A, B, C, logic, tube, write


def min_temp(d, factor=1.):
    need = el.dc(d)[2]
    return next(t for t in range(550,2200)
                if .85*d.area*factor*tube.rd(t,d.phi,d.ar) >= need)


def threshold(d):
    t = d.element
    sat,on,need,*_ = el.dc(d)
    critical = d.phi+tube.KEV*d.temp*log(sat/need)
    # 0.1 V drop through the 0.20 mm emitter at the minimum on current.
    rho = .1/(need*1e-6)*d.area*1e-6/.0002
    return (critical,min_temp(d),min_temp(d,.7),min_temp(d,.1),rho,
            need/sat*d.area, (.75*tube.SIGMA*(d.temp**4-390**4)*d.area*1e-6)*405/.90)


def response(d):
    t = d.element
    for j in range(162):
        x = j*.5
        v = el.cell(d).output(x)*d.v
        current,gm,rp = t.point(v,logic.grid(x)*d.v)
        yield d.key,x*d.v,logic.grid(x)*d.v,v,current*1e6,gm*1e6,rp/1e3


def ablate(d, packs):
    """Change exactly one parameter for each comparison, including failures."""
    for key,alt,all_on in [
        ("chosen",d,False),("4mm",replace(d,w=4,h=4,runs=7),False),
        ("1260K",replace(d,temp=1260),False),("no_guards",replace(d,shield=0),False),
        ("one_guard",replace(d,shield=1),False),("three_guards",replace(d,shield=3),False),
        ("Ti_heater",replace(d,rho=1.6),False),("4mm_leads",replace(d,lead=4),False),
        ("10mm_leads",replace(d,lead=10),False),("100V",replace(d,v=1),False),
        ("no_cold",d,True),("CaO",replace(d,phi=2.1),False),
        ("old_resistors",replace(d,r=1),False),("wide_gap",replace(d,gap=.9),False)]:
        p = budget.total(alt,packs,all_on)
        yield d.key,key,p,p-budget.total(d,packs),el.dc(alt)[-1]


def generate(layouts):
    write("limits.csv","case phi_max_eV T_min_K T_70pct_K T_10pct_K coating_ohm_m area_min_mm2 front_only_input_W",
          ((d.key,*threshold(d)) for d in DESIGNS))
    write("transfer.csv","case X_V grid_V INV_V I_uA gm_uS rp_kohm",
          (row for d in DESIGNS for row in response(d)))
    write("effects.csv","case variant input_W delta_W nominal_DC_bin",
          (row for d in DESIGNS for row in ablate(d,layouts[d.double][0])))
    # Find how far the same panel could be pushed without recalibrating the
    # oscillator. Only emission sufficiency and nominal DC are checked here.
    write("frontier.csv","case w_mm h_mm activity_required T_K Vpos I_sat_uA Ineed_uA selected W",
          ((d.key,w,h,m,t,100*v,el.dc(alt)[0],el.dc(alt)[2],el.dc(alt)[-1],
            budget.total(alt,layouts[True][0]))
           for d in (B,C) for w,h in ((1.,1.),(1.2,1.2),(2.,1.2),(2.,2.))
           for v in (.2,.4,.6,.8) for m in (1.,.7,.5)
           for x in [replace(d,w=w,h=h,runs=3 if h==2. else 2,v=v)]
           for t in [min_temp(x,m)] for alt in [replace(x,temp=t)]))
