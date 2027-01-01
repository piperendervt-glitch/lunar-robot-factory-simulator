"""Separate, non-printable assembly mock-up in glTF (Y up, metres)."""
import json
import struct
from collections import defaultdict

import numpy as np
from shapely.geometry import box, Point
from shapely.affinity import rotate

from plates import (parts, solid, rounded, hole, normals, OUT, DECK, MEGA, PI, PERF,
                    BRACKET, SIGNS, CORNERS, AXLE, OUTER, TRACK, DIA)


def export(model, path):
    data = bytearray()
    doc = dict(asset={"version": "2.0"}, scene=0, scenes=[{"nodes": []}],
               nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[])

    def channel(x):
        return (x/255/12.92 if x <= 10 else ((x/255+.055)/1.055)**2.4)

    def attribute(a):
        i = len(doc["accessors"])
        a = a.reshape(-1, 3)
        doc["bufferViews"].append(dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes, target=34962))
        doc["accessors"].append(dict(bufferView=i, componentType=5126, count=len(a),
                                     type="VEC3", min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist()))
        data.extend(a.tobytes())
        return i

    for i, ((name, color), groups) in enumerate(model.items()):
        rgb = [channel(x) for x in bytes.fromhex(color)]
        doc["materials"].append(dict(name=color, pbrMetallicRoughness=dict(baseColorFactor=rgb+[1],
                                     metallicFactor=.42 if color == "a1b0bb" else .06, roughnessFactor=.62)))
        t = np.concatenate(groups).astype("<f4")
        t = t[:, :, [0, 2, 1]]
        t[:, :, 2] *= -1
        n = normals(t).repeat(3, axis=0)
        a = dict(POSITION=attribute(t * .001), NORMAL=attribute(n))
        doc["meshes"].append(dict(primitives=[dict(attributes=a, material=i)]))
        doc["nodes"].append(dict(name=name, mesh=i))
        doc["scenes"][0]["nodes"].append(i)
    doc["buffers"] = [dict(byteLength=len(data))]
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    path.write_bytes(struct.pack("<4s4I", b"glTF", 2, 28+len(header)+len(data), len(header), 0x4e4f534a)
                     +header+struct.pack("<II", len(data), 0x004e4942)+data)


def preview():
    model = defaultdict(list)
    black, navy, gold, gray, white = "18242e", "3c5367", "ffb21c", "a1b0bb", "e2e9ec"

    def put(label, color, a, x=0, y=0, z=0, *, axis=0):
        if axis:  # local +Z maps to outward motor axis
            a = a[:, :, [2, 0, 1]] * [axis, axis, 1]
        model[label, color].append(a + [x, y, z])

    def block(label, color, x, y, z, w, d, h):
        put(label, color, solid(box(-w/2, -d/2, w/2, d/2), h), x, y, z)

    def post(label, color, x, y, z, r, h, axis=0):
        put(label, color, solid(hole(0, 0, 2*r), h), x, y, z, axis=axis)

    dims = parts()
    z0 = DIA/2 + 14.5  # underside of the printed base
    z1 = z0 + 4 + 20  # underside of the upper deck
    z2 = z1 + 3.2 + 8  # PCB underside
    put("Base", navy, solid(*dims["01-Base"]), z=z0)
    put("Deck", white, solid(*dims["02-Deck"]), z=z1)
    for x, y in DECK:
        post("Spacers", gray, x, y, z0+4, 2.8, 20)
        post("Fasteners", navy, x, y, z1+3.2, 3, 2)
    for x, y in BRACKET:
        post("Bracket screws", gold, x, y, z0+4, 3, 3)
        post("Bracket screws", gray, x, y, z0-4, 2.8, 2)
    for x, y in MEGA + PI + PERF:
        post("Insulating standoffs", navy, x, y, z1+3.2, 2.4, 8)
        post("Nylon screws", white, x, y, z2+1.6, 2.2, 1.5)

    rim = Point(0, 0).buffer(38.25, quad_segs=40) - Point(0, 0).buffer(35, quad_segs=40)
    for i in range(6):
        rim = rim.union(rotate(box(-3.7, 0, 3.7, 37), i*60, origin=(0, 0)))
    rim = rim.union(hole(0, 0, 25)) - hole(0, 0, 4)
    tire = Point(0, 0).buffer(40, quad_segs=40) - Point(0, 0).buffer(38.25, quad_segs=40)
    for s, f in CORNERS:
        y = f*AXLE
        x = s*OUTER
        label = ("Front" if f > 0 else "Rear") + (" right" if s > 0 else " left")
        # Brackets, encoder cap, motor can, gearbox, shaft, collet and wheel.
        block(label, gray, x-27*s, y, z0-2, 50, 25, 2)
        block(label, gray, x-s, y, z0-14.5, 2, 25, 12.5)
        post(label, gray, x-2*s, y, 40, 12.5, 2, s)
        post(label, black, x-70.5*s, y, 40, 12.5, 14.7, s)
        post(label, gray, x-55.8*s, y, 40, 12.2, 30.8, s)
        post(label, navy, x-25*s, y, 40, 12.5, 23, s)
        post(label, gold, x, y, 40, 2, 10.5, s)
        put(label, gray, solid(rim, 6.5), (TRACK/2-3.25)*s, y, 40, axis=s)
        put(label, black, solid(tire, 10), (TRACK/2-5)*s, y, 40, axis=s)
        post(label, navy, s*(TRACK/2+3.25), y, 40, 11, 1.75, s)
        for a in np.arange(3)*np.pi*2/3:
            post(label, gold, s*(TRACK/2+5), y+9.5*np.cos(a), 40+9.5*np.sin(a), 2.3, 1, s)

    # The components below are envelopes, not supplied CAD or wiring.
    put("Pi 4", "087760", solid(rounded(38, 33.5, 56, 85, 3), 1.6), z=z2)
    put("Mega 2560", "08779a", solid(rounded(-39.33, 27.2, 53.34, 101.6, 2), 1.6), z=z2)
    block("Perfboard", "ac6a33", 0, -53.5, z2, 100, 50, 1.6)
    z = z2 + 1.6
    for x in (20.25, 39):
        block("USB", gray, x, 70.5, z, 14, 17, 16)
    block("Ethernet", gray, 57, 68.5, z, 16, 21, 13.5)
    block("CPU", gray, 30.5, 23.5, z, 14, 14, 1.6)
    block("Power", gray, 63.5, 2.2, z, 7, 9, 3)
    block("GPIO", black, 13.5, 23.5, z, 4.5, 51, 3)
    for y in np.arange(20)*2.54-.63:
        for x in (12.23, 14.77):
            block("GPIO", gold, x, y, z+3, .65, .65, 5)
    block("USB-B", gray, -27.9, 76.5, z, 12, 16, 11)
    block("Barrel jack", black, -58, 71.5, z, 9, 14, 11)
    block("MCU", black, -38, 24, z, 15, 15, 2)
    for x in (-63.4, -15.2):
        block("Headers", black, x, 22, z, 2.54, 74, 8.5)
    block("Headers", black, -39, -19, z, 46, 5, 8.5)
    for x in (-33, -11, 11, 33):
        block("Drivers", "076355", x, -52, z+2.5, 15.24, 12.7, 1.6)
        block("Drivers", black, x, -52, z+4.1, 5, 5, 1)
        block("Terminals", "287699", x, -68, z, 14, 8, 9)
        for dx in (-3.5, 3.5):
            post("Terminals", gray, x+dx, -68, z+9, 2.2, 1)
    export(model, OUT / "Assembly.glb")


if __name__ == "__main__":
    preview()
