"""Rebuild the complete local study and run the verification suite."""
import sys
import unittest

import checks
import cpu
import figures
import logic
import osc
import panel
import tube


def main():
    if not __debug__:
        raise SystemExit("Assertions are required. Do not use -O.")
    tube.generate()
    pkg = logic.generate()
    pkg["bins"] = [(d, logic.bin_tubes(d)/logic.TRIALS) for d in (.025, .05, .1)]
    clock = osc.generate()
    chip = cpu.generate()
    metrics = panel.generate(chip, pkg, clock)
    figures.board()
    cases = unittest.defaultTestLoader.loadTestsFromTestCase(checks.Verification)
    result = unittest.TextTestRunner(verbosity=2, stream=sys.stdout).run(cases)
    if not result.wasSuccessful():
        raise SystemExit(1)
    print("33 physical/system examples plus circuit and program checks passed.")
    print("{tubes} triodes | {panel_kg:.2f} kg | {input_W:.2f} W | "
          "{instructions_s:.3f} instructions/s | {control_Hz:.3f} updates/s".format(**metrics))


if __name__ == "__main__":
    main()
