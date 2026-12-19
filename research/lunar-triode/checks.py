"""Independent rounded target values and file-level consistency tests."""
import csv
import math
import re
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

import cpu
import logic
import osc
import panel
import tube as t

ROOT = Path(__file__).resolve().parent


def read(name):
    with (ROOT/name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def hand_calculations():
    """Inputs and expected results are literals, never recalculated on update."""
    lines = ["# 電卓で照合する例", "",
             "各表の左が代入値、中央が別に固定した丸め値、右がモデルの計算値。"
             "自動テストは各数値を相対誤差 0.0002% 以内で比較する。"
             "指数の e は 10 のべき。ln は自然対数。回路の検算は [logic.md](logic.md)、"
             "機械語と車両の検算は [cpu.md](cpu.md) にもある。"]
    count = 0

    def group(name, calculation, inputs, outputs, fn, examples):
        nonlocal count
        assert len(examples) >= 3
        lines.extend(("", "## "+name, "", calculation, "",
                      f"|{inputs}|電卓での目標値　{outputs}|実行結果|", "|---|---|---|"))
        for args, targets in examples:
            actual = fn(*args)
            for val, target in zip(actual, targets, strict=True):
                if not math.isclose(val, target, rel_tol=2e-6):
                    raise AssertionError((name, args, val, target))
            def fmt(xx):
                return ", ".join(f"{v:.9g}" for v in xx)
            lines.append(f"|{fmt(args)}|{fmt(targets)}|{fmt(actual)}|")
            count += 1

    group("熱電子放出", "J = 10000 T² exp[−2.10/(8.617333262×10⁻⁵ T)]。"
          "例として 1260 K なら指数は約 −19.34。", "T (K)", "J (A/m²)",
          lambda x: (t.rd(x),), [((1160,), (10.119979,)), ((1260,), (63.257319,)),
                                 ((1360,), (305.539514,))])
    group("平行平板の空間電荷", "µA 表示で I = 2.333952 S V√V / a²。"
          "4 V では 4√4/2² = 2。", "V, a (mm), S (mm²)", "I (µA)",
          lambda *x: (t.child(*x)*1e6,),
          [((1, 1, 1), (2.333952,)), ((4, 2, 1), (4.667904,)), ((9, 3, 4), (28.007423,))])

    def geometry(*args):
        u = t.Tube(*args)
        return u.ell, u.mu, u.h, u.k*1e6

    group("格子による遮蔽", "ℓ = p ln[p/(πd)]/(2π)、µ = b/ℓ、"
          "h = 1 + 4ℓ/(3a) + ℓ/b、K = 2.333952×16(1−d/p)/(a² h√h)。",
          "a, b, p, d (mm)", "ℓ (mm), µ, h, K (µA/V^1.5)", geometry,
          [((.9, 2.5, 2, .3), (.239493207, 10.438709, 1.450602, 22.429695)),
           ((1, 2.4, 2.1, .2), (.403291508, 5.951030, 1.705760, 15.165937)),
           ((.8, 2.6, 1.9, .4), (.125014297, 20.797621, 1.256440, 32.708239))])

    def point(*args):
        i, gm, rp = t.Tube().point(*args)
        return i*1e6, gm*1e6, rp/1e3

    group("三極管の電流と微分", "x = Vg + Va/10.438709。"
          "この3点では I = 22.429695 x√x、gm = 1.5 I/x、rp = 10438.709/gm。"
          "例えば 50 V 時は x ≈ 3.290。", "Va, Vg (V)", "Ia (µA), gm (µS), rp (kΩ)", point,
          [((25, 0), (83.131032, 52.066842, 200.486704)),
           ((50, -1.5), (133.841353, 61.024414, 171.057923)),
           ((80, -3), (225.907591, 72.658058, 143.668986))])
    group("冷陰極", "log₁₀ J = log₁₀(1.541434×10⁻⁶ F²/4.33) "
          "− 6.83089×10⁹ ×4.33^1.5/(F ln 10)。", "F (V/m)", "log₁₀ J (A/m²)",
          lambda f: (t.fn_log(f),),
          [((1e8,), (-257.745171,)), ((1e9,), (-15.178224,)), ((3e9,), (3.595793,))])
    group("放射・熱伝導・ジュール熱", "Qr = 5.670374419×10⁻⁸ ×29.36×10⁻⁶ (T⁴−390⁴)、"
          "Qc = 0.00105(T−390)、I = √[(Qr+Qc)/0.768]、P = I²(0.768+0.106667)。",
          "T (K)", "Qr, Qc (W), I (A), P (W)",
          lambda x: tuple(t.heat(x)[j] for j in (0, 1, 4, 6)),
          [((1160,), (2.975877, .8085, 2.219814, 4.309985)),
           ((1260,), (4.157625, .9135, 2.569636, 5.775448)),
           ((1360,), (5.656875, 1.0185, 2.948202, 7.602510))])
    group("ガスの衝突と表面被毒",
          "390 K、k = 1.380649×10⁻²³、m = 0.032/(6.02214076×10²³)。"
          "λ = kT/(√2 π (3.5×10⁻¹⁰)² P)、Z = P/√(2πmkT)、t = 10¹⁹/(Z×10⁻⁵×3600)。",
          "P (Pa)", "λ (m), Z (m⁻²s⁻¹), t (h)", t.gas,
          [((1e-8,), (989343.103, 2.358504e14, 1177771.16)),
           ((1e-6,), (9893.43103, 2.358504e16, 11777.7116)),
           ((1e-4,), (98.9343103, 2.358504e18, 117.777116))])
    group("蒸発と表面在庫",
          "j = P√[0.05608/(2π×8.3144626×1260)]。1層の時間は "
          "10¹⁹×0.05608/(6.02214076×10²³×3600j)、1% は 0.005/(3600j)。",
          "正味 P (Pa)", "j (kg/m²/s), 1層 (h), 1% (h)", t.loss,
          [((1e-8,), (9.230213e-12, 28.024824, 150472.037)),
           ((1e-6,), (9.230213e-10, .28024824, 1504.72037)),
           ((1e-4,), (9.230213e-8, .0028024824, 15.0472037))])
    group("放熱器", "A = W/(0.9σ390⁴−100)、"
          "固定面積 3.6 m² の T = [(W/3.6+100)/(0.9σ)]^0.25。",
          "発熱 (W)", "必要面積 (m²), 平均温度 (K)",
          lambda w: (panel.radiator(w), panel.meter(w)),
          [((1000,), (.92538877, 293.32261)), ((2000,), (1.85077754, 336.65790)),
           ((3000,), (2.77616632, 367.74403))])
    group("故障の仮想モデル", "1/L = P/(0.0117777116 Pa·h) + 1/15047.2037 + 1/50000。"
          "475 本なら平均交換間隔はさらに 475 で割る。", "外圧 (Pa)", "L (h), 交換間隔 (h)",
          lambda p: (panel.life(p), panel.life(p)/475),
          [((1e-8,), (11453.88885, 24.1134502)), ((1e-6,), (5835.54269, 12.2853530)),
           ((1e-4,), (116.589914, .24545245))])
    group("命令と制御", "命令毎秒 = 10⁶/周期 (µs)。3命令で1回更新。",
          "クロック周期 (µs)", "命令/s, 更新/s",
          lambda us: (1e6/us, 1e6/us/3), [((10000,), (100., 33.333333)),
                                          ((13507.4,), (74.033493, 24.677831)),
                                          ((20000,), (50., 16.666667))])
    (ROOT/"examples.md").write_text("\n".join(lines)+"\n", encoding="utf-8")
    return count


class Verification(unittest.TestCase):
    def test_01_examples(self):
        self.assertEqual(hand_calculations(), 33)

    def test_02_limits(self):
        u = t.Tube()
        self.assertEqual(u.ia(80., -10.), 0.)
        self.assertEqual(u.ia(150., 0.), u.limit)
        self.assertAlmostEqual(t.fn_log(t.fn_target()), 4.)
        with self.assertRaises(ValueError):
            t.Tube(p=.5)
        for va, vg in [(25, 0), (50, -1.5), (80, -3)]:
            i, gm, rp = u.point(va, vg)
            h = .0001
            self.assertAlmostEqual(gm, (u.ia(va, vg+h)-u.ia(va, vg-h))/(2*h), places=12)
            self.assertAlmostEqual(1/rp, (u.ia(va+h, vg)-u.ia(va-h, vg))/(2*h), places=12)

    def test_03_reference(self):
        target = (17, 10.5, 2.2, 7.7)
        for length in [14, 17]:
            for model, reported in zip(t.reference(length), target):
                self.assertTrue(.1 < model/reported < 10.)
        self.assertLess(t.reference(p=.30)[1], t.reference(p=.40)[1])

    def test_04_logic(self):
        logic.check()
        for area, capacitance, spike in [(16, .041608611, .41180247),
                                         (32, .083217221, .81521229),
                                         (64, .166434442, 1.59785970)]:
            self.assertAlmostEqual(t.mutual_pf(area), capacitance, places=8)
            self.assertAlmostEqual(logic.feedthrough(t.mutual_pf(area)), spike, places=7)

    def test_05_cpu(self):
        cpu.check()

    def test_06_clock(self):
        rows = read("clock_sensitivity.csv")
        self.assertEqual(len(rows), 4)
        self.assertLess(abs(float(rows[0]["period_us"])-float(rows[1]["period_us"])), 1)
        self.assertAlmostEqual(float(rows[0]["period_us"]), 13507.4, delta=.5)
        self.assertAlmostEqual(float(rows[0]["period_us"])*1e-6, cpu.OSCILLATOR_S, delta=1e-7)
        for row in rows:
            for key, n in zip(("M_us", "gap1_us", "S_us", "gap2_us"), (5, 4, 5, 21)):
                self.assertGreater(float(row[key])/n, 72.)
        self.assertEqual([r["MH_SH"] for r in read("clock_phases.csv")],
                         ["LH", "XH", "HH", "HX", "HL", "HX", "HH", "XH"])

    def test_07_parts(self):
        s = {r["parameter"]:float(r["value"]) for r in read("system.csv")}
        parts = read("cpu_parts.csv")
        self.assertEqual(sum(int(r["tubes"]) for r in parts[:-1])+osc.N_TUBES, 475)
        self.assertEqual(s["tubes"], 475)
        self.assertEqual(s["gates"], 284)
        self.assertGreater(s["phase_margin"], 1.)
        self.assertLess(s["stage_budget_us"], 72.)
        self.assertAlmostEqual(sum(float(r["mass_kg"]) for r in read("equipment.csv")),
                               s["panel_kg"], places=6)
        self.assertAlmostEqual(t.mass("open"), 4.529967, places=5)
        self.assertAlmostEqual(t.mass("sealed"), 3.983653, places=5)
        self.assertAlmostEqual(s["input_W"], 3055.74, places=2)
        self.assertEqual(len({(r["col"], r["row"]) for r in read("layout.csv")}), 285)

    def test_08_files(self):
        for name in ("ia_va", "ia_vg"):
            rows = read(name+".csv")
            self.assertEqual(len(rows), 605)
            u = t.Tube()
            for r in rows:
                i = u.ia(float(r["Va_V"]), float(r["Vg_V"]))
                self.assertAlmostEqual(i*1e6, float(r["Ia_uA"]), places=6)
        for name in ("ia_va", "ia_vg", "section", "logic_gate", "logic_wave", "cpu_tracking", "panel"):
            root = ET.parse(ROOT/(name+".svg")).getroot()
            self.assertTrue(root.tag.endswith("svg"))
        for name in ("README.md", "cpu.md", "logic.md", "examples.md"):
            for link in re.findall(r"\]\(([^)]+)\)", (ROOT/name).read_text(encoding="utf-8")):
                self.assertTrue((ROOT/link).is_file(), (name, link))
