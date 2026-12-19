"""Build the offline polar survey from the PDS IMG, without changing the source.

Run with Python + NumPy. --check compares bytes without writing anything.
All offsets in this program are metres, all internal angles radians.
"""
import argparse
import base64
import heapq
import json
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / 'src' / 'lola-data.mjs'
R = 1_737_400
DEG = np.pi / 180
LIMB = .2666 * DEG
TILT = 1.54 * DEG
YEAR = 365.25 * 86400
SYNODIC = 2_551_443
SIZE = 7584
ORIGIN = (SIZE - 1) / 2
BOUND = 2 * R * np.tan(1.25 * DEG)
DEM = np.memmap(HERE / 'raw/LDEM_875S_20M.IMG', '<i2', 'r', shape=(SIZE, SIZE))


def sample(x, y):
    """Bilinear on pixel centres. Discard rays leaving the 87.5 S cap."""
    i, j = ORIGIN + x / 20, ORIGIN - y / 20
    ix = np.clip(i.astype(np.int32), 0, SIZE - 2)
    iy = np.clip(j.astype(np.int32), 0, SIZE - 2)
    u, v = i-ix, j-iy
    h = ((DEM[iy, ix] * (1-u) + DEM[iy, ix+1] * u) * (1-v) +
         (DEM[iy+1, ix] * (1-u) + DEM[iy+1, ix+1] * u) * v)
    return np.where(x*x + y*y <= BOUND**2, h * .5, -1e6)


def calendar(lat, lon, dt):
    t = np.arange(0, YEAR, dt) + dt / 2

    def sky(hour, dec, parallax=0):
        x = -np.sin(hour)*np.cos(dec)
        y = np.cos(lat)*np.sin(dec)-np.sin(lat)*np.cos(hour)*np.cos(dec)
        z = np.sin(lat)*np.sin(dec)+np.cos(lat)*np.cos(hour)*np.cos(dec)-parallax
        return np.arctan2(x, y), np.arctan2(z, np.hypot(x, y))
    return (sky(-30*DEG + 2*np.pi*t/SYNODIC, -TILT*np.cos(2*np.pi*t/YEAR)),
            sky(lon - 7.9*DEG*np.sin(2*np.pi*t/(27.55*86400)),
                -6.68*DEG*np.cos(2*np.pi*t/(27.212*86400)), R/384400000))


def interpolate(mask, az):
    n = mask.shape[-1]
    a = np.mod(az * n/(2*np.pi), n)
    i = a.astype(np.int32)
    return mask[..., i % n]*(1-(a-i)) + mask[..., (i+1) % n]*(a-i)


def coverage(mask, sun):
    az, el = sun
    f = np.clip((el - interpolate(mask, az)) / LIMB, -1, 1)
    # Circular segment with uniform radiance.
    disc = (np.arccos(-f) + f*np.sqrt(1-f*f)) / np.pi
    on = f > -1
    index = np.arange(1, on.shape[-1]+1, dtype=np.int32)
    run = index - np.maximum.accumulate(index * on, axis=-1)
    return disc.mean(axis=-1), run.max(axis=-1) * YEAR / len(az) / 3600


def bearings(n):
    return np.arange(n)*2*np.pi/n


class Site:
    def __init__(self, x, y):
        self.x, self.y = int(x), int(y)
        self.height = float(sample(np.array(x), np.array(y)))
        self.lat = 2*np.arctan(np.hypot(x, y)/(2*R)) - np.pi/2
        self.lon = np.arctan2(x, y)
        self.c, self.s = np.cos(self.lon), np.sin(self.lon)

    def ground(self, u, v):
        return sample(self.x + self.c*u + self.s*v,
                      self.y - self.s*u + self.c*v) - self.height

    def screen(self):
        # Same landing and hauling criteria at every candidate. No grading.
        d = np.arange(0, 501, 4)
        z = np.array([self.ground(-.6*d, -.8*d), self.ground(0., -d)])
        if np.max(np.abs(np.diff(z, axis=1))) > .2 * 4:
            return None
        az = bearings(72)[:, None]
        d = np.r_[10:500:15, 500:3000:50, np.geomspace(3000, 100000, 85)]
        h = self.ground(d*np.sin(az), d*np.cos(az))
        sun, earth = calendar(self.lat, self.lon, 21600)
        mask = np.arctan(np.max((h-.3)/d - d/(2*R), axis=1))
        radio = np.arctan(np.max((h-1.75)/d - d/(2*R), axis=1))
        if np.any(interpolate(mask, sun[0][:4]) + LIMB > sun[1][:4]):
            return None
        if np.mean(earth[1] > interpolate(radio, earth[0])) < .5:
            return None
        return coverage(mask, sun)[0]

    def traverse(self, ice):
        """Compare bare DEM tracks. The game routes again from the garage
        with craters, parked vehicles and each later excavation included.
        """
        u = np.arange(-620, 620.1, .5)
        v = np.arange(-620, .1, .5)
        h = self.ground(u[None, :], v[:, None])
        end = tuple(1240 + q*2 for q in ice)
        start = (1240, 1240)
        queue, cost, prev, closed = [(0, 0, start)], {start: 0}, {}, set()
        moves = [(dx, dy, .5*np.hypot(dx, dy)) for dx in (-1, 0, 1)
                 for dy in (-1, 0, 1) if dx or dy]
        while queue and len(cost) <= 120000:
            _, g, a = heapq.heappop(queue)
            if a == end:
                break
            if a in closed:
                continue
            closed.add(a)
            i, j = a
            for di, dj, d in moves:
                x, y = b = i+di, j+dj
                if b in closed or not (0 <= x < len(u) and 0 <= y < len(v)):
                    continue
                delta = abs(h[y, x] - h[j, i])
                if delta > .2*d:
                    continue
                f = g + d + .6*delta
                if f < cost.get(b, float('inf')):
                    cost[b], prev[b] = f, a
                    r, s = abs(x-end[0]), abs(y-end[1])
                    heapq.heappush(queue, (f+.6*(max(r, s)+.4142*min(r, s)), f, b))
        else:
            raise ValueError(f'No route to {ice}')
        distance, slope, current = 0., 0., end
        while current != start:
            i, j = current
            x, y = current = prev[current]
            d = .5*np.hypot(i-x, j-y)
            distance += d
            slope = max(slope, abs(h[j, i]-h[y, x])/d)
        return dict(distance=round(float(distance), 2), grade=round(float(slope), 6))

    def record(self, name, ice):
        az = bearings(720)[:, None]
        d = np.r_[.5:100:.5, 100:1000:5, 1000:4000:15, np.geomspace(4000, 100000, 420)]

        def profile(x, y, h):
            z = self.ground(x + d*np.sin(az), y + d*np.cos(az))
            return np.arctan(np.max((z-h)/d - d/(2*R), axis=1))
        sun, earth = calendar(self.lat, self.lon, 300)
        light, dark = coverage(profile(-2.7, 0, .3), sun)
        radio = profile(-.43, -2.7, 1.75)
        visible = np.mean(earth[1] > interpolate(radio, earth[0]))
        a = bearings(32)
        grade = np.max(np.abs(self.ground(9*np.sin(a), 9*np.cos(a))))/9
        u, v = ice
        h = float(self.ground(u, v))
        # A permanent shadow must also exclude every possible summer upper limb.
        margin = np.min(profile(u, v, h) - max_sun(self.lat, az[:, 0]))
        assert margin > 0, (name, margin)
        return dict(name=name, x=self.x, y=self.y, lat=self.lat/DEG, lon=self.lon/DEG,
                    height=self.height, light=round(float(light), 6), dark=round(float(dark), 2),
                    earth=round(float(visible), 6), grade=round(float(grade), 6),
                    ice=dict(x=u, y=v, height=round(h, 3), margin=round(float(margin/DEG), 3)),
                    route=self.traverse(ice))


def max_sun(lat, az):
    # sin(delta) = sin(phi) sin(el) + cos(phi) cos(el) cos(az).
    a = np.cos(lat)*np.cos(az)
    b = -np.sin(lat)
    return np.arctan2(a, b) + np.arcsin(np.sin(TILT)/np.hypot(a, b)) + LIMB


def shortlist():
    a = DEM[2592:4992, 2592:4992]
    p = a[:-1, :-1]
    # Look for genuinely level 20 m squares, not flattened terrain.
    j, i = np.nonzero((p == a[1:, :-1]) & (p == a[:-1, 1:]) & (p == a[1:, 1:]))
    ranked = []
    for x, y in zip((i-1199)*20, (1199-j)*20):
        site = Site(x, y)
        if -89.75 < site.lat/DEG < -89.23 and site.height >= 700:
            score = site.screen()
            if score is not None:
                ranked.append((score, site))
    return [site for _, site in sorted(ranked, key=lambda row: -row[0])]


def raster(site, n, step):
    axis = (np.arange(n) - (n-1)/2)*step
    h = sample(site.x+axis, site.y-axis[:, None])
    return np.rint(2*(h-site.height)).astype('<i2')


def skyline(site):
    # Far silhouettes from the original DEM. Retain two supporting rays
    # for each azimuth so changing receiver height changes the horizon.
    az = bearings(360)[:, None]
    d = np.r_[1800:4000:20, 4000:10000:50, np.geomspace(10000, 100000, 260)]
    u, v = d*np.sin(az), d*np.cos(az)
    data = np.empty((17, 17, 360, 2), dtype=[('slope', '<i2'), ('inv', 'u1')])
    for j, y in enumerate(range(-1200, 1201, 150)):
        for i, x in enumerate(range(-1200, 1201, 150)):
            h = site.ground(x+u, y+v) - d*d/(2*R)
            for k, z in enumerate((-60., 40.)):
                index = np.argmax((h-z)/d, axis=1)
                intercept = h[np.arange(len(az)), index]/d[index]
                data[j, i, :, k]['slope'] = np.rint(intercept*32768).astype('<i2')
                data[j, i, :, k]['inv'] = np.rint(255*1800/d[index]).astype('u1')
    return data


def atlas(site):
    # Static natural surface. A summer envelope is stricter than seeing no
    # sunrise during one sampled year. 10 m sampling interpolates 20 m data.
    n = 129
    axis = (np.arange(n) - n//2)*10
    x, y = np.meshgrid(axis, -axis)
    az = bearings(120)
    d = np.r_[1:80:6, 80:400:12, 400:1800:28, np.geomspace(1800, 100000, 115)]
    u = np.sin(az)[:, None] * d
    v = np.cos(az)[:, None] * d
    sun, _ = calendar(site.lat, site.lon, 3600)
    envelope = max_sun(site.lat, az)
    data = np.empty(n*n, dtype=[('light', 'u1'), ('hours', '<u2'), ('psr', 'u1')])
    for i in range(0, n*n, 20):
        a, b = x.ravel()[i:i+20, None, None], y.ravel()[i:i+20, None, None]
        dh = site.ground(a+u, b+v) - site.ground(a, b)
        mask = np.arctan(np.max(dh/d-d/(2*R), axis=-1))
        light, hours = coverage(mask, sun)
        out = data[i:i+20]
        out['light'] = np.rint(light*255).astype('u1')
        out['hours'] = hours.astype('<u2')
        out['psr'] = np.all(mask > envelope, axis=-1)
    return data


def generate():
    assert DEM[3792, 3792]*.5 == 1288.5
    assert DEM[3791:3793, 3791:3793].mean()*.5 == 1290.125
    y, x = np.ogrid[-599.5:600, -599.5:600]
    assert DEM[3192:4392, 3192:4392][x*x+y*y <= 600**2].min()*.5 == -2872.5
    candidates = shortlist()
    print('Coarse ranking', [(s.x, s.y) for s in candidates[:6]], flush=True)
    # Of the leading three, take the one with a reachable low-grade ice
    # traverse and more annual light than the south-western spur.
    choices = [(-19520, -8660, 'A', (168, -244)), (-11140, -11980, 'B', (80, -460)),
               (-20480, -8700, 'C', (-190, -90))]
    sites = {(s.x, s.y): s for s in candidates[:3]}
    records = [sites[x, y].record(name, ice) for x, y, name, ice in choices]
    print(records, flush=True)
    s = sites[choices[0][:2]]
    lines = ['// Generated from LRO LOLA by tools/terrain/prepare.py. Do not edit.',
             'export const SITES='+json.dumps(records, separators=(',', ':'))]
    for name, data in [('LOCAL', raster(s, 300, 20)), ('REGIONAL', raster(s, 126, 200)),
                       ('SKYLINE', skyline(s)), ('ATLAS_BYTES', atlas(s))]:
        lines.append("export const "+name+"='"+base64.b64encode(data.tobytes()).decode('ascii')+"'")
    return ('\n'.join(lines)+'\n').encode('ascii')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    result = generate()
    if args.check:
        if result != DEST.read_bytes():
            raise SystemExit('Terrain data differ')
        print('Identical', len(result), 'bytes')
    else:
        DEST.write_bytes(result)
        print('Wrote', DEST, len(result), 'bytes')
