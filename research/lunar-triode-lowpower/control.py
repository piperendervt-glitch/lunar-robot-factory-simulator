"""Update limits for the original delayed straight-line controller.

This is an independent vehicle-only check. Use the actual gate simulation for
the proposed computers. Angles in rad, time in s, distances in mm.
"""
import csv
from dataclasses import dataclass
from math import sin, cos, isclose
from pathlib import Path


ROOT = Path(__file__).resolve().parent
STARTS = ((2., 0.), (-3., 0.), (0., 0.05))
REFERENCE_HZ = 1 / (3 * .0135074)


def measure(y, theta, lookahead=40., offset=0.):
    raw = round(offset - y - lookahead * sin(theta))
    limited = min(3, max(-4, raw))
    return 2 * limited, raw != limited


def step(y, theta, cmd, period, speed=20., gain=.01):
    omega = gain * cmd
    end = theta + period * omega
    dy = (speed * (cos(theta) - cos(end)) / omega if omega
          else speed * period * sin(theta))
    return y + dy, end


def run(period, y, theta, *, speed=20., delay=1, lookahead=40., gain=.01,
        offset=0., duration=20):
    """Use precisely the sample window of ../lunar-triode/cpu.py:tracking."""
    commands = [0] * delay
    clips = 0
    peak = 0.
    for i in range(round(duration / period)):
        cmd, clipped = measure(y, theta, lookahead, offset)
        clips += clipped
        commands.append(cmd)
        y, theta = step(y, theta, commands.pop(0), period, speed, gain)
        if i * period >= duration - 5:
            peak = max(peak, abs(y))
    return peak, clips


def schur(period):
    """Term missing from the cubic's Schur stability inequalities (nominal)."""
    a = .8 * period
    b = .2 * period**2
    return a - 3 * b - (a - b)**2


def critical_period():
    lo, hi = .5, 1.
    for _ in range(60):
        mid = (lo + hi) / 2
        if schur(mid) > 0:
            lo = mid
        else:
            hi = mid
    return lo


@dataclass(frozen=True)
class Trial:
    hz: float
    period: float
    distance: float
    peaks: tuple
    clips: int

    @property
    def passed(self):
        return max(self.peaks) < .5 and not self.clips

    def row(self):
        return (self.hz, self.period, self.distance, *self.peaks, max(self.peaks),
                self.clips, int(self.passed), int(self.distance <= 4))


def trial(hz, **kw):
    period = 1 / hz
    peaks, clips = zip(*(run(period, y, theta, **kw) for y, theta in STARTS))
    return Trial(hz, period, kw.get("speed", 20.) * period, peaks, sum(clips))


def start_grid(hz):
    for i in range(-12, 13):
        for j in range(-5, 6):
            y, theta = i / 4, j / 100
            if not measure(y, theta)[1]:
                peak, clips = run(1 / hz, y, theta)
                yield hz, y, theta, peak, clips, int(peak < .5 and clips == 0)


def write(stem, columns, rows):
    with (ROOT / f"control_{stem}.csv").open("w", newline="", encoding="utf-8") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(columns.split())
        for row in rows:
            out.writerow([f"{v:.12g}" if isinstance(v, float) else v for v in row])


def draw(trials):
    navy, green, red, pale = "#193451", "#006955", "#B94617", "#DAE4ED"
    buf = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 430">',
           '<title>更新数と走行終盤の最大横ずれ。標準3条件の比較</title>',
           '<rect width="1000" height="430" fill="white"/>',
           f'<g font-family="sans-serif" font-size="14" fill="{navy}">']

    def label(x, y, s, anchor="middle", size=14, color=navy):
        buf.append(f'<text x="{x:g}" y="{y:g}" text-anchor="{anchor}" '
                   f'font-size="{size}" fill="{color}">{s}</text>')

    def line(x1, y1, x2, y2, color=pale, dash="none"):
        buf.append(f'<path d="M{x1:g} {y1:g}L{x2:g} {y2:g}" '
                   f'stroke="{color}" stroke-dasharray="{dash}"/>')

    label(22, 33, "最後の約5秒の最大横ずれ（mm）", "start", 19)
    label(972, 33, "点は0.01 Hz刻み。右は縦軸を拡大", "end")
    for left, low, high, ymax, xticks, yticks, marker, caption in (
        (60, 1., 1.9, 6., [1, 1.2, 1.4, 1.6, 1.8], [0, 1, 2, 3, 4, 5, 6],
         1 / critical_period(), "線形限界 1.265 Hz"),
        (555, 1.6, 7., .6, [1.6, 2, 3, 4, 5, 6, 7], [0, .1, .2, .3, .4, .5, .6],
         5, "4 mm刻みの下限 5 Hz")
    ):
        def x(value):
            return left + 415 * (value - low) / (high - low)

        def y(value):
            return 354 - 255 * value / ymax

        for tick in xticks:
            line(x(tick), 99, x(tick), 354)
            label(x(tick), 377, f"{tick:g}")
        for tick in yticks:
            line(left, y(tick), left + 415, y(tick))
            label(left - 11, y(tick) + 4, f"{tick:g}", "end")
        label(x(marker), 81, caption)
        line(x(marker), 89, x(marker), 354, navy, "4 4")
        line(left, y(.5), left + 415, y(.5), red, "6 3")
        label(left + 411, y(.5) - 6, "0.5 mm", "end", 13, red)
        for t in trials:
            if low <= t.hz <= high:
                val = max(t.peaks)
                assert val <= ymax
                color = green if t.passed else red
                buf.append(f'<circle cx="{x(t.hz):.2f}" cy="{y(val):.2f}" '
                           f'r="1.85" fill="{color}"/>')
        label(left + 207, 408, "更新数（Hz）")
    (ROOT / "control_rate.svg").write_text(
        "\n".join(buf + ["</g></svg>"]) + "\n", encoding="utf-8")


def generate():
    rates = [trial(i / 100) for i in range(100, 1001)]
    header = ("Hz period_s distance_mm peak_start1_mm peak_start2_mm peak_start3_mm "
              "max_mm clip_count passes_tracking passes_distance")
    write("rates", header + " nominal_schur_margin",
          [(*t.row(), schur(t.period)) for t in rates + [trial(REFERENCE_HZ)]])
    cases = [("baseline", {}), ("slow", dict(speed=16)), ("fast", dict(speed=24)),
             ("delay0", dict(delay=0)), ("delay2", dict(delay=2)),
             ("near", dict(lookahead=30)), ("far", dict(lookahead=50)),
             ("weak", dict(gain=.005)), ("strong", dict(gain=.015)),
             ("bias", dict(offset=.25)), ("long", dict(duration=120))]
    write("sensitivity", "case speed_mm_s delay_periods arm_mm gain offset_mm duration_s " + header,
          ((name, kw.get("speed", 20), kw.get("delay", 1), kw.get("lookahead", 40),
            kw.get("gain", .01), kw.get("offset", 0), kw.get("duration", 20),
            *trial(hz, **kw).row()) for name, kw in cases
           for hz in (1.42, 1.59, 1.6, 2, 5, 6, REFERENCE_HZ)))
    write("starts", "Hz y0_mm theta0_rad peak_mm clip_count passes_tracking",
          (row for hz in (1.42, 1.6, 2, 5, 6, REFERENCE_HZ) for row in start_grid(hz)))
    draw(rates)


def check():
    """Three numerical checks per equation, plus independent regression data."""
    for y, theta, cmd, end_y, end_theta, new in (
        (2., 0., 0, 2., 0., -4), (-3., 0., 6, -2.976000288, .012, 6),
        (0., .05, -4, .183934626, .042, -4)
    ):
        assert measure(y, theta) == (new, False)
        got_y, got_theta = step(y, theta, cmd, .2)
        assert abs(got_y - end_y) < 1e-9 and abs(got_theta - end_theta) < 1e-12
    for period, distance, margin in ((.2, 4., .112896), (.5, 10., .1275), (.8, 16., -.006144)):
        assert isclose(trial(1 / period).distance, distance)
        assert isclose(schur(period), margin)
    assert abs(critical_period() - .790482511165) < 1e-12
    assert tuple(round(p, 3) for p in trial(5).peaks) == (.256, .377, .176)
    assert tuple(round(p, 3) for p in trial(REFERENCE_HZ).peaks) == (.419, .428, .448)
    assert measure(4.6, 0) == (-8, True) and measure(-3.6, 0) == (6, True)
    assert measure(.5, 0) == (0, False) and not trial(5, offset=.25).passed
    grid = list(start_grid(5))
    assert (len(grid), sum(r[-1] for r in grid), sum(r[-2] > 0 for r in grid)) == (256, 249, 5)
    # Re-evaluate the pass region if imported without generating CSV first.
    passed = [i for i in range(100, 1001) if trial(i / 100).passed]
    assert passed == [142] + list(range(160, 1001))


if __name__ == "__main__":
    generate()
    check()
