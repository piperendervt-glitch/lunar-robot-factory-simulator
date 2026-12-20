"""Offline rebuild. Only the current directory's generated files are written."""
import sys
import unittest
sys.dont_write_bytecode = True

import study
import budget
import control
import electrical
import limits
import machine
import magnet
import plots
import serial
import thermal
import verify


def main():
    if not __debug__:
        raise SystemExit("Do not disable assertions.")
    print("1/4   DC, tolerance, transients and two-phase oscillators",flush=True)
    electrical.sweeps()
    print("2/4   Thermal models, gate-level programs and closed-loop drives",flush=True)
    thermal.sweeps()
    layouts = machine.generate()
    results = budget.generate(layouts)
    limits.generate(layouts)
    plots.draw(results)
    print("3/4   Vehicle sweep, serial logic, diode and magnetic alternatives",flush=True)
    control.generate()
    serial.generate()
    magnet.generate()
    print("4/4   Automatic checks",flush=True)
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(verify.Verification)
    if not unittest.TextTestRunner(stream=sys.stdout,verbosity=2).run(suite).wasSuccessful():
        raise SystemExit(1)
    for row in results:
        print("{case}   {input_W:.2f} W @390K   {balanced_W:.2f} W balanced   "
              "{kg:.2f} kg   {updates_s:.3f} Hz".format(**row))


if __name__ == "__main__":
    main()
