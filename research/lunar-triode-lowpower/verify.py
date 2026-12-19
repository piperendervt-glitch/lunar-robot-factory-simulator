"""Integration and numerical regression tests. Generation also checks every cycle."""
import csv
import re
import unittest
from math import isclose
from xml.etree import ElementTree
from study import ROOT, BASE, BASELINE, DESIGNS, A, B, C, cpu, logic, tube
import budget
import electrical as el
import limits
import thermal as th
import control
import magnet
import serial


def data(name):
    with (ROOT/name).open(encoding="utf-8") as file:
        return list(csv.DictReader(file))


class Verification(unittest.TestCase):
    def test_01_reference(self):
        self.assertAlmostEqual((475*tube.heat()[-1]+284*.017+2)/.9, BASELINE["input_W"],5)
        self.assertEqual(logic.bin_tubes(.1),3901)
        for file in ["cpu_net.txt","cpu_pid_net.txt"]:
            self.assertEqual((ROOT/file).read_text(encoding="utf-8"),(BASE/file).read_text(encoding="utf-8"))
        self.assertEqual(cpu.timing(cpu.Circuit.read((ROOT/"cpu_net.txt").read_text()))[0],(5,4,5,21))

    def test_02_hand_examples(self):
        for d,expected in zip(DESIGNS,[
            (18.087049,88.55419,26.71087,14.10859,2.174309,14.23693,2.28836),
            (4.455043,9.08829,9.08829,4.702864,.935342,35.83562,2.163585),
            (4.660384,9.50718,9.50718,4.702864,.4106845,55.74371,1.653073)]):
            f = 1+int(d.double)
            actual = (tube.rd(d.temp,d.phi),*el.dc(d)[:3],th.heat(d,f).power,
                      th.warm(d,f)[1],limits.threshold(d)[0])
            for got,want in zip(actual,expected):
                self.assertTrue(isclose(got,want,rel_tol=2e-6), (got,want))
        for n,expected in enumerate((.65,.276981982,.240049505)):
            self.assertAlmostEqual(th.effective(.65,n,.25,.30),expected,8)

    def test_03_heat_balance(self):
        for d in DESIGNS:
            for f in range(1,2+int(d.double)):
                h = th.heat(d,f)
                self.assertAlmostEqual(h.amps**2*h.heater_ohm+h.returned_W,
                                       h.open_W+h.covered_W+h.fin0_W,11)
                self.assertTrue(390<h.shield_K<d.temp)
                self.assertLess(h.power,th.heat(d,f,leak=1).power)
                self.assertLess(h.power,th.heat(d,f,100).power)
                self.assertAlmostEqual(th.warm(d,f)[1],th.warm(d,f,steps=400)[1],2)
                self.assertGreater(th.warm(d,f)[2], (d.temp-390)*th.warm(d,f)[0])

    def test_04_logic(self):
        for d in DESIGNS:
            self.assertTrue(all(el.dc(d)[-2:]))
            g = el.cell(d)
            for a,b in [(0,0),(0,1),(1,0),(1,1)]:
                out = g.output(77 if a else 57,77 if b else 57)
                self.assertTrue(out<=54 if a or b else out>=78.5)
            x = g.output(77)
            self.assertAlmostEqual(d.element.ia(x*d.v,logic.grid(77)*d.v),
                                   ((100-x)/640000-4*(x+50)/16e6)*d.v/d.r,13)
            for row in logic.latch(el.cell(d))[99::100]:
                a,b = row[-2:]
                self.assertTrue(max(a,b)>=78.5 and min(a,b)<=54)
            self.assertEqual([int(r["n"]) for r in data("fanout.csv") if r["case"]==d.key and
                              float(r["load_leak_Mohm"])>1e10 and r["valid"]=="True"], [4])
            self.assertTrue(el.bins(d,.05)[0]>el.bins(d)[0]>el.bins(d)[1])
            self.assertTrue(0<d.element.point(40,-3)[1])
        self.assertEqual([el.bins(d) for d in DESIGNS],[(.4448,.1983),(.491,.2448),(.491,.2448)])

    def test_05_delay_and_phases(self):
        for d in DESIGNS:
            for a,b in zip(el.wave(d),el.wave(d,.025)):
                self.assertAlmostEqual(a,b,2)
            for f in (.95,1.,1.05):
                t,windows = el.ring(d,1.,f)
                self.assertLessEqual(t*3,200000)
                self.assertTrue(all(w>n*el.stages(d)[1] for w,n in zip(windows,(5,4,5,21))))
            self.assertLessEqual(abs(el.ring(d)[0]-el.ring(d,.5)[0]),2.)

    def test_06_programs(self):
        for d in DESIGNS:
            def values(name,key):
                return [int(r[key]) for r in data(name) if r["case"]==d.key]
            self.assertEqual(values("trace.csv","PC")[:8],[0,1,2,1,2,1,2,3])
            self.assertEqual(values("trace.csv","Y")[10::3],[4,-6,2,-2,-8,6,-4,0])
            self.assertEqual(values("pid.csv","Y")[5::6],[-6,-2,2,6])
            self.assertEqual(values("trials.csv","sums"),[256])
        cases = set()
        for r in data("tracking.csv"):
            cases.add((r["case"],r["period_s"],r["y0"],r["theta0"]))
            self.assertEqual(int(r["Y"]),2*int(r["X"]))
            if float(r["end_s"])-float(r["period_s"])>=15.:
                self.assertLess(abs(float(r["y_mm"])),.5)
        self.assertEqual(len(cases),27)
        self.assertEqual(len(data("cooling.csv")),24)
        self.assertTrue(all(row["match"]=="True" for row in data("cooling.csv")))

    def test_07_inventory_power_and_lifetime(self):
        for tag,n in (("A",475),("BC",238)):
            parts = data("packages_"+tag+".csv")
            self.assertEqual(len(parts),n)
            self.assertEqual(sum(1+bool(p["face_2"]) for p in parts),475)
            self.assertEqual(sum(1+bool(p["face_2"]) for p in parts if int(p["cold"])),70)
        for d,row,p,mass,hours in zip(DESIGNS,data("system.csv"),(982.225,213.419,95.236),
                                       (14.8892,8.3698,8.3698),(13.136,13.710,13.040)):
            total = sum(float(row[k]) for k in ["heating_W","logic_W","reserve_W","conversion_W"])
            self.assertAlmostEqual(total,float(row["input_W"]),5)
            self.assertAlmostEqual(total,p,3)
            self.assertAlmostEqual(float(row["kg"]),mass,4)
            self.assertAlmostEqual(float(row["mean_h"]),hours,3)
            self.assertGreater(float(row["mean_h"]),float(row["once_per_day_h"]))
            area = float(row["height_m"])*float(row["width_m"])
            self.assertAlmostEqual(float(row["balanced_W"]),area*(.9*tube.SIGMA*float(row["equilibrium_K"])**4-100),4)
        self.assertEqual(float(data("freight.csv")[1]["fleet100_g"]),14.25)

    def test_08_vehicle(self):
        control.check()

    def test_09_serial_and_diodes(self):
        serial.check()

    def test_10_magnetic(self):
        magnet.check()

    def test_11_artifacts(self):
        for f in ("README.md","examples.md","serial.md","magnet.md","control.md"):
            doc = (ROOT/f).read_text(encoding="utf-8")
            for link in re.findall(r"\]\(([^)]+)\)",doc):
                self.assertTrue((ROOT/link.split("#")[0]).is_file(),(f,link))
        for f in ("dual.svg","power.svg","emission.svg","control_rate.svg"):
            self.assertTrue(ElementTree.parse(ROOT/f).getroot().tag.endswith("svg"))
        for f in ROOT.glob("*.csv"):
            with f.open(encoding="utf-8") as fp:
                rows = csv.reader(fp)
                n = len(next(rows))
                self.assertTrue(n>1 and all(len(row)==n for row in rows),f)
