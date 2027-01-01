"""Check exported meshes and dimensions, independent of the slicer."""
from collections import Counter
from itertools import combinations
from struct import unpack_from
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import json

import numpy as np
from shapely.geometry import Point

from plates import (OUT, parts, BRACKET, DECK, PI, MEGA, PERF, OUTER,
                    TRACK, BASE, DIA)


def verify(tris, volume, span, holes):
    points, idx = np.unique(tris.reshape(-1, 3), axis=0, return_inverse=True)
    faces = idx.reshape(-1, 3)
    assert np.allclose(np.ptp(points, axis=0), span, atol=1e-4)
    assert abs(points[:, 2].min()) < 1e-5
    edges = Counter((a, b) for i, j, k in faces for a, b in [(i, j), (j, k), (k, i)])
    assert all(a != b and n == edges[b, a] == 1 for (a, b), n in edges.items())
    assert len(points) - len(edges)//2 + len(tris) == 2 - 2*holes
    cross = np.cross(tris[:, 1], tris[:, 2])
    assert np.isclose(np.sum(tris[:, 0]*cross)/6, volume, rtol=1e-6)
    floor = tris[np.all(tris[:, :, 2] == 0, axis=1)]
    area = np.cross(floor[:, 1]-floor[:, 0], floor[:, 2]-floor[:, 0])[:, 2]
    assert max(area) < 0 and np.isclose(-sum(area)/2, volume/span[2])


def check():
    info = []
    sizes = [(54, 34, 4), (160, 156, 4), (160, 164, 3.2)]
    model = parts()
    for (name, (poly, h)), size in zip(model.items(), sizes, strict=True):
        stl = (OUT / (name+'.stl')).read_bytes()
        n = unpack_from('<I', stl, 80)[0]
        assert len(stl) == 84+50*n
        mesh = np.array([unpack_from('<9f', stl, 96+50*i) for i in range(n)]).reshape(-1, 3, 3)
        with ZipFile(OUT / (name+'.3mf')) as z:
            xml = ET.fromstring(z.read("3D/3dmodel.model"))
            assert xml.get("unit") == "millimeter"
            v = np.array([[float(p.get(k)) for k in 'xyz'] for p in xml.iterfind('.//{*}vertex')])
            t = np.array([[int(p.get(k)) for k in ('v1', 'v2', 'v3')] for p in xml.iterfind('.//{*}triangle')])
            assert xml.find('.//{*}item').get("transform") == "1 0 0 0 1 0 0 0 1 90 90 0"
            assert abs(v[:, :2]).max() <= 82 and np.allclose(v[t], mesh, atol=1e-6)
        for tris in (mesh, v[t]):
            verify(tris, h*poly.area, size, len(poly.interiors))
        info.append(f"{name} STL+3MF  {size} mm  {n} triangles  {len(poly.interiors)} holes  {h*poly.area/1000:.2f} cm3 solid")

    # Clearance of a 5.5 x 1.65 button head + 0.5 washer in the edge notches
    # of the 2 mm flange. Radius 12.5 is the larger of the two motor envelopes.
    head = np.hypot(10.85-5.5/2, 14.5-2-.5-1.65)-12.5
    gap = (OUTER-2-69)*2
    tyre = TRACK/2-5-OUTER
    assert min(head, gap, tyre-2.5, BASE-DIA, TRACK/2-5-80) > 0
    assert min(np.linalg.norm(np.subtract(a, b)) for a, b in combinations(BRACKET + DECK, 2)) > 6.5
    assert min(np.linalg.norm(np.subtract(a, b)) for a, b in combinations(PI+MEGA+PERF+DECK, 2)) > 6.5
    # Match the coupon against the installed pattern by its right edge.
    for x, y in BRACKET:
        if x > 0 and y > 0:
            assert not model["00-Fit"][0].intersects(Point(x-53, y-BASE/2).buffer(1.6))
    info += [f"Nominal motor-to-motor gap {gap:.2f} mm, head-to-can radial margin {head:.2f} mm",
             f"Nominal tire-to-flange {tyre:.2f} mm, tire-to-plate {TRACK/2-5-80:.2f} mm",
             f"Nominal wheel spacing front to rear {BASE-DIA} mm free, tread centres {TRACK} mm"]
    data = (OUT / 'Assembly.glb').read_bytes()
    magic, ver, length, count, typ = unpack_from('<4s4I', data)
    assert (magic, ver, length, typ) == (b'glTF', 2, len(data), 0x4e4f534a)
    glb = json.loads(data[20:20+count])
    assert len(data) == 28+count+glb['buffers'][0]['byteLength']
    assert all(a['count'] % 3 == 0 for a in glb['accessors'])
    info.append(f"GLB  {len(glb['nodes'])} groups. No physical fit, load, wiring or print test.")
    print('\n'.join(info))
    (OUT / 'geometry.txt').write_text('\n'.join(info)+'\n', encoding="utf-8")


if __name__ == "__main__":
    check()
