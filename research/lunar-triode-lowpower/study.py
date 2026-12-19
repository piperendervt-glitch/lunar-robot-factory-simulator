"""Read the standard design in place. No generator in that directory is called."""
import csv
import sys
from dataclasses import dataclass
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent
BASE = ROOT.parent / "lunar-triode"
sys.path.insert(0, str(BASE))
import cpu
import logic
import osc
import tube

with (BASE/"system.csv").open(encoding="utf-8") as f:
    BASELINE = {r["parameter"]: float(r["value"]) for r in csv.DictReader(f)}


def write(name, header, rows):
    with (ROOT/name).open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header.split())
        for row in rows:
            w.writerow([format(x, ".10g") if isinstance(x, float) else x for x in row])


def save(name, data):
    (ROOT/name).write_text(data, encoding="utf-8", newline="\n")


@dataclass(frozen=True)
class Design:
    key: str
    w: float       # mm
    h: float
    gap: float
    temp: float    # K
    phi: float     # eV
    v: float       # voltage / standard
    r: float       # resistance / standard
    shield: int
    double: bool
    runs: int
    rho: float     # heater resistivity, microohm m
    lead: float    # mm of Ti ribbon, per terminal
    cap: float     # additional clock C, nF per inverter
    ar: float = 1e4

    @property
    def area(self):
        return self.w*self.h

    @property
    def element(self):
        return tube.Tube(a=self.gap, area=self.area, temp=self.temp, phi=self.phi, ar=self.ar)


A = Design("A", 2.4, 2.4, .8, 1190, 2.1, .9, 3., 1, False, 4, 1.6, 6., 3.4)
B = Design("B", 2., 1.2, .55, 1120, 2.1, .6, 6., 2, True, 2, 100., 8., 1.65)
C = Design("C", 2., 1.2, .55, 875, 1.6, .6, 6., 2, True, 2, 100., 8., 1.65)
DESIGNS = A, B, C
