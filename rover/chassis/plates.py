"""Prototype 01. Millimetres, front +Y, right +X. Run from the repo.
Needs Python 3.10+, Shapely 2.1+ with GEOS 3.10+, NumPy. See README.md.
"""
from pathlib import Path
from itertools import product
from struct import pack
from zipfile import ZipFile, ZIP_DEFLATED

import numpy as np
import shapely as shp
from shapely.geometry import Point, LineString, box

OUT = Path(__file__).resolve().parents[2] / "logs" / "chassis"
SIGNS = [-1, 1]
CORNERS = list(product(SIGNS, repeat=2))
BASE, TRACK, DIA = 110, 180, 80
AXLE = BASE / 2
OUTER = TRACK / 2 - 8.5  # Outside of the upright flange. 2 mm plate, then motor.
DECK = [(s*x, f*y) for s, f in CORNERS for x, y in [(73, 71), (72, 28)]]
# #2676. Second and sixth opposing pairs of edge notches, not the central holes.
BRACKET = [(s*(OUTER-9.5-i*6.35), f*AXLE+j*10.85)
           for s, f in CORNERS for i in (1, 5) for j in SIGNS]
PI = [(x, y) for x in (13.5, 62.5) for y in (-5.5, 52.5)]
# USB-B faces the front. Check these assumed hole centres against the board.
MEGA = [(-66+y, 78-x) for x, y in [(13.97, 2.54), (15.24, 50.8),
                                    (96.52, 2.54), (90.17, 50.8)]]
PERF = [(46*s, -53.5+21*f) for s, f in CORNERS]


def rounded(x, y, w, h, r):
    return box(x-w/2+r, y-h/2+r, x+w/2-r, y+h/2-r).buffer(r, quad_segs=8)


def hole(x, y, d=3.5, dx=0, dy=0):
    axis = LineString([(x-dx, y-dy), (x+dx, y+dy)]) if dx or dy else Point(x, y)
    return axis.buffer(d/2, quad_segs=10)


def plate(shell, cuts):
    # Fail on merged holes and on small unprintable webs.
    assert all(shell.contains(c) and shell.exterior.distance(c) >= 2.0
               for c in cuts)
    assert all(c.distance(other) >= 2.0 for i, c in enumerate(cuts) for other in cuts[:i])
    part = shell.difference(shp.union_all(cuts))
    assert part.is_valid and part.geom_type == "Polygon" and len(part.interiors) == len(cuts)
    return part


def parts():
    base = [hole(*p) for p in DECK + BRACKET]
    for s, f in CORNERS:
        base += [rounded(16*s, AXLE*f, 12, 21, 2), rounded(34*s, 23*f, 38, 21, 5)]
    for s in SIGNS:
        base += [hole(61*s, 0, 6, dy=11), hole(70*s, 0, 6, dy=11)]
    base += [rounded(0, 0, 15, 44, 4)]
    top = [hole(*p) for p in DECK]
    top += [hole(*p, 3.0) for p in PI]
    top += [hole(*p, 3.5, dy=2.5) for p in MEGA]
    top += [hole(*p, 3.4, dx=1.5) for p in PERF]
    top += [rounded(0, y, 12, 24, 3) for y in (-9, 30, 61)]
    top += [rounded(-40, 26, 26, 62, 6), rounded(38, 24, 26, 38, 6)]
    for s in SIGNS:
        top += [rounded(60*s, -52, 10, 32, 3), hole(71*s, -52, 4, dy=6)]
        top += [hole(72*s, 50, 4, dy=6), hole(72*s, 0, 4, dy=6)]
    top += [hole(38, -18, 5, dx=17)]
    # Copy precisely the front right-hand pattern including the outer datum.
    coupon = [hole(x-53, y-AXLE) for x, y in BRACKET if x > 0 and y > 0]
    coupon += [hole(-21, 0, 3.0), hole(-13, 0, 3.4)]
    return {
        "00-Fit": (plate(rounded(0, 0, 54, 34, 3), coupon), 4.0),
        "01-Base": (plate(rounded(0, 0, 160, 156, 9), base), 4.0),
        "02-Deck": (plate(rounded(0, 0, 160, 164, 8), top), 3.2),
    }


def solid(poly, h):
    """Return outward facing triangles for an extruded planar polygon."""
    poly = shp.orient_polygons(poly)
    tris = []
    for t in shp.get_parts(shp.constrained_delaunay_triangles(poly)):
        xy = list(shp.orient_polygons(t).exterior.coords)[:3]
        tris.append([(x, y, 0) for x, y in xy[::-1]])
        tris.append([(x, y, h) for x, y in xy])
    for ring in (poly.exterior, *poly.interiors):
        for (x, y), (u, v) in zip(ring.coords, list(ring.coords)[1:]):
            a, b, c, d = (x, y, 0), (u, v, 0), (u, v, h), (x, y, h)
            tris += [(a, b, c), (a, c, d)]
    return np.asarray(tris, dtype=np.float32)


def normals(tris):
    n = np.cross(tris[:, 1]-tris[:, 0], tris[:, 2]-tris[:, 0])
    lengths = np.linalg.norm(n, axis=1)
    assert min(lengths) > 1e-6
    return n/lengths[:, None]


def save(name, tris):
    normals_ = normals(tris)
    with (OUT / (name+".stl")).open("wb") as file:
        file.write(pack("<80sI", b"Rover 01 mm", len(tris)))
        for n, t in zip(normals_, tris):
            file.write(pack("<12fH", *n, *t.ravel(), 0))
    v, idx = np.unique(tris.reshape(-1, 3), axis=0, return_inverse=True)
    verts = ''.join(f'<vertex x="{x:.6f}" y="{y:.6f}" z="{z:.6f}"/>' for x, y, z in v)
    faces = ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in idx.reshape(-1, 3))
    with ZipFile(OUT / (name+".3mf"), "w", ZIP_DEFLATED) as file:
        file.writestr('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                      '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        file.writestr('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                      '<Relationship Target="/3D/3dmodel.model" Id="r1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        file.writestr('3D/3dmodel.model', '<model unit="millimeter" xml:lang="ja-JP" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
                      f'<resources><object id="1" type="model" name="{name}"><mesh><vertices>{verts}</vertices><triangles>{faces}</triangles>'
                      '</mesh></object></resources><build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 90 90 0"/></build></model>')


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (poly, h) in parts().items():
        print(name, len(poly.interiors), "holes")
        save(name, solid(poly, h))
    from assembly import preview
    from templates import templates
    preview()
    templates()
