"""Original Majakka Flintail. Run with Python 3 + numpy. Y up, forward +Z."""

import numpy as np, json, struct
from pathlib import Path
from math import sin, cos, pi

bones = [
    ("Root", -1, (0, 0, 0)),
    ("Chest", 0, (0, 1, 0.46)),
    ("Head", 1, (0, 1.84, 0.85)),
    ("EarL", 2, (0.24, 2.38, 0.85)),
    ("EarR", 2, (-0.24, 2.38, 0.85)),
    ("Brush", 0, (0, 1.32, -0.98)),
    ("Tip", 5, (0, 1.44, -1.76)),
]
P = []
C = []
J = []
W = []
F = [[], [], []]
ink = "10182d"
slate = "294863"
blue = "477592"
frost = "9cc8df"
snow = "effaff"
ice = "38faff"
gold = "ffab19"


def rgb(h):
    return (np.array(list(bytes.fromhex(h))) / 255.0) ** 2.2


def unit(a):
    return a / max(np.linalg.norm(a), 1e-10)


def loft(rows, b=0, n=12, axis=1, mat=0, tilt=0):
    # rings x,y,z, half-width, depth, colour. End caps share a pole.
    prev = []
    for k, (x, y, z, w, d, h) in enumerate(rows):
        ids = []
        for i in range(n if w else 1):
            a = i * 2 * pi / n
            u = w * cos(a)
            v = d * sin(a)
            ids.append(len(P))
            P.append((x + u, y + u * tilt + (v if axis == 2 else 0), z + (v if axis == 1 else 0)))
            C.append(rgb(h if isinstance(h, str) else h(v / d if d else 0)))
            j, t = (b, 1) if isinstance(b, int) else b(x, y, z)
            J.append([j if t else 0, max(0, bones[j][1]) if t < 1 else 0, 0, 0])
            W.append([t, 1 - t, 0, 0])
        if prev:
            for i in range(n):
                a, c = [prev[l % len(prev)] for l in (i, i + 1)]
                e, f = [ids[l % len(ids)] for l in (i, i + 1)]
                for tri in [(a, c, e), (e, c, f)]:
                    if len(set(tri)) == 3:
                        F[mat].append(tri if axis == 2 else tri[::-1])
        prev = ids


def oval(x, y, z, w, r, d, h, b=2, n=10, mat=0, tilt=0):
    loft(
        [
            (x, y + r * sin(i * pi / 6), z, w * cos(i * pi / 6) if abs(i) < 3 else 0, d * cos(i * pi / 6), h)
            for i in range(-3, 4)
        ],
        b,
        n,
        mat=mat,
        tilt=tilt,
    )


def line(points, r, h, b, mat=1):
    for a, c in zip(points, points[1:]):
        a = np.array(a)
        c = np.array(c)
        v = unit(c - a)
        u = unit(np.cross(v, [0.03, 1, 0.02]))
        q = np.cross(v, u)
        l = len(P)
        for p in (a, c):
            for j in range(5):
                ang = j * 2 * pi / 5
                P.append(p + r * (cos(ang) * u + sin(ang) * q))
                C.append(rgb(h))
                J.append([b, 0, 0, 0])
                W.append([1, 0, 0, 0])
        for j in range(5):
            i = l + j
            k = l + (j + 1) % 5
            F[mat].extend([(i, k, i + 5), (i + 5, k, k + 5)])


def chest(x, y, z):
    return 1, min(1, max(0, z + 0.42)) * min(1, max(0, y - 0.59) * 1.5)


coat = lambda t: frost if t > 0.7 else blue if t > 0.25 else slate if t > -0.55 else "738fa6"
loft(
    [
        (0, y, z, w, r, coat)
        for z, y, w, r in [
            (-1.19, 1.19, 0, 0),
            (-1.08, 1.19, 0.28, 0.32),
            (-0.84, 1.19, 0.39, 0.45),
            (-0.5, 1.22, 0.34, 0.39),
            (-0.12, 1.21, 0.34, 0.42),
            (0.32, 1.2, 0.43, 0.54),
            (0.65, 1.22, 0.45, 0.58),
            (0.9, 1.26, 0.32, 0.44),
            (1, 1.28, 0, 0),
        ]
    ],
    chest,
    20,
    2,
)
# High collar and layered bib
loft(
    [
        (0, y, z, w, d, c)
        for y, z, w, d, c in [
            (0.72, 0.67, 0, 0, slate),
            (1, 0.67, 0.39, 0.41, slate),
            (1.4, 0.66, 0.48, 0.54, blue),
            (1.7, 0.74, 0.43, 0.5, frost),
            (2, 0.87, 0.34, 0.37, snow),
            (2.15, 0.85, 0, 0, snow),
        ]
    ],
    1,
)
for i in range(-2, 3):
    a = abs(i)
    for j in range(2):
        x = i * 0.154
        z = 1.11 - a * 0.052 + j * 0.072
        y = 1.36 + a * 0.06 + j * 0.29
        loft(
            [
                (x * 1.14, y - 0.5, z - 0.08, 0, 0, frost),
                (x, y - 0.16, z, 0.13, 0.105, "bbd6e4"),
                (x, y + 0.05, z, 0.148, 0.12, snow),
                (x * 0.8, y + 0.32, z - 0.17, 0, 0, snow),
            ],
            1,
            8,
        )
# Skull, muzzle
loft(
    [
        (0, y, z, w, d, h)
        for y, z, w, d, h in [
            (1.74, 1, 0, 0, snow),
            (1.86, 1, 0.33, 0.32, snow),
            (2, 0.96, 0.46, 0.43, frost),
            (2.18, 0.92, 0.465, 0.47, blue),
            (2.36, 0.9, 0.396, 0.397, blue),
            (2.49, 0.89, 0.26, 0.29, frost),
            (2.56, 0.86, 0, 0, snow),
        ]
    ],
    2,
    20,
)
oval(0, 1.912, 1.373, 0.218, 0.106, 0.23, ink)
oval(0, 1.888, 1.374, 0.211, 0.098, 0.217, snow)
loft(
    [
        (0, 2.09, 1.12, 0, 0, frost),
        (0, 2.06, 1.29, 0.265, 0.191, frost),
        (0, 2.03, 1.51, 0.19, 0.123, snow),
        (0, 2.04, 1.65, 0, 0, snow),
    ],
    2,
    14,
    2,
)
loft(
    [
        (0, 1.99, 1.62, 0, 0, ink),
        (0, 2.067, 1.62, 0.112, 0.067, ink),
        (0, 2.108, 1.61, 0.105, 0.055, slate),
        (0, 2.115, 1.6, 0, 0, slate),
    ],
    2,
)
for s in (-1, 1):

    def shape(rows, b, n=10):
        loft([(s * x, y, z, w, d, h) for x, y, z, w, d, h in rows], b, n)

    # Forelegs, hocks, paws
    off = s * 0.092
    for front in (True, False):
        x = s * (0.267 if front else 0.245)
        z = (0.69 if front else -1.08) + off
        leg = (
            [
                (0.1, 0, 0.117, 0.123, snow),
                (0.32, -0.025, 0.099, 0.108, frost),
                (0.68, -0.06, 0.124, 0.144, blue),
                (0.92, -0.095, 0.157, 0.18, slate),
                (1.23, -0.075, 0.193, 0.26, blue),
                (1.58, -0.06, 0, 0, blue),
            ]
            if front
            else [
                (0.1, 0, 0.102, 0.11, snow),
                (0.44, 0.008, 0.09, 0.116, frost),
                (0.57, -0.016, 0.12, 0.143, blue),
                (0.825, 0.255, 0.164, 0.225, slate),
                (1.12, 0.295, 0.207, 0.317, blue),
                (1.36, 0.26, 0.177, 0.235, blue),
                (1.58, 0.22, 0, 0, frost),
            ]
        )
        loft(
            [(x, 0, z, 0, 0, snow)] + [(x, y, z + dz, w, d, h) for y, dz, w, d, h in leg],
            chest if front else 0,
        )
        oval(x, 0.119, z + 0.067, 0.146, 0.119, 0.201, snow, 0)
        for i in (-1, 0, 1):
            oval(x + i * 0.09, 0.077, z + 0.194 - abs(i) * 0.027, 0.073, 0.075, 0.097, "cee4eb", 0, 7)
    # Ears, velvet and tapered black tufts
    ear = 3 if s > 0 else 4
    shape(
        [
            (0.21, 2.27, 0.85, 0, 0, ink),
            (0.266, 2.383, 0.85, 0.222, 0.155, slate),
            (0.344, 2.61, 0.8, 0.143, 0.111, blue),
            (0.402, 2.815, 0.751, 0.054, 0.041, frost),
            (0.426, 2.9, 0.722, 0, 0, ink),
        ],
        ear,
    )
    shape(
        [
            (0.272, 2.419, 1.015, 0, 0, ink),
            (0.321, 2.49, 0.975, 0.119, 0.039, "643e56"),
            (0.375, 2.67, 0.898, 0.06, 0.02, "422e49"),
            (0.416, 2.818, 0.81, 0, 0, ink),
        ],
        ear,
    )
    shape(
        [
            (0.382, 2.72, 0.78, 0, 0, ink),
            (0.408, 2.81, 0.76, 0.048, 0.057, ink),
            (0.44, 2.956, 0.68, 0.028, 0.034, slate),
            (0.501, 3.056, 0.569, 0, 0, frost),
        ],
        ear,
        7,
    )
    for i in range(3):
        y = 1.97 + i * 0.134
        loft(
            [
                (s * x, h, z, w, d, c)
                for x, h, z, w, d, c in [
                    (0.598 - i * 0.041, y - 0.12 + i * 0.092, 0.496 + i * 0.05, 0, 0, snow),
                    (0.439, y, 0.784, 0.112, 0.119, frost),
                    (0.375, y + 0.03, 0.974, 0.128, 0.145, snow if i == 0 else blue),
                    (0.344, y + 0.035, 1.128, 0.079, 0.077, snow),
                    (0.301, y + 0.044, 1.234, 0, 0, frost),
                ]
            ],
            2,
            10,
            2,
        )
        y = 1.38 + i * 0.178
        loft(
            [
                (s * x, h, z, w, d, c)
                for x, h, z, w, d, c in [
                    (0.293, y - 0.24 + i * 0.12, -0.12 + i * 0.145, 0, 0, frost),
                    (0.313, y - 0.046, 0.243 + i * 0.069, 0.134, 0.167, slate),
                    (0.32, y, 0.51, 0.189, 0.205, blue),
                    (0.352, y, 0.776, 0.144, 0.171, frost),
                    (0.298, y, 0.965, 0, 0, snow),
                ]
            ],
            1,
            10,
            2,
        )
    # Alert almond eyes
    oval(s * 0.235, 2.185, 1.308, 0.155, 0.087, 0.067, ink, tilt=0.34 * s)
    oval(s * 0.221, 2.182, 1.354, 0.088, 0.062, 0.032, gold, mat=2, tilt=0.24 * s)
    oval(s * 0.213, 2.184, 1.382, 0.023, 0.056, 0.013, ink, n=8)
    oval(s * 0.194, 2.211, 1.393, 0.017, 0.017, 0.012, snow, n=6, mat=1)
    oval(s * 0.258, 2.279, 1.272, 0.179, 0.046, 0.078, frost, tilt=0.28 * s)
    oval(s * 0.104, 1.993, 1.484, 0.131, 0.086, 0.128, snow)
    line([(s * 0.36, 2.09, 1.255), (s * 0.434, 2.136, 1.121), (s * 0.477, 2.145, 1.022)], 0.018, ice, 2)
    for pts, b in [
        ([(0.413, 1.218, -0.86), (0.443, 1.062, -0.785), (0.421, 0.947, -0.657), (0.406, 0.859, -0.781)], 0),
        (
            [
                (0.345, 1.294, -0.424),
                (0.364, 1.17, -0.158),
                (0.413, 1.285, 0.123),
                (0.445, 1.325, 0.273),
                (0.496, 1.421, 0.438),
            ],
            1,
        ),
        ([(0.495, 1.26, 0.528), (0.469, 1.102, 0.644), (0.428, 0.993, 0.59), (0.417, 0.917, 0.675)], 1),
    ]:
        line([(s * x, y, z) for x, y, z in pts], 0.022, ice, b)
line([(0, 2.254, 1.391), (0, 2.377, 1.304), (0, 2.427, 1.271)], 0.023, ice, 2)
# Graduated dorsal guard hairs
for i in range(6):
    y = 1.56 + i * 0.089
    z = 0.214 + i * 0.08
    loft(
        [
            (0, y + 0.063, z - 0.46, 0, 0, snow),
            (0, y, z - 0.18, 0.155, 0.132, blue),
            (0, y, z + 0.08, 0.254, 0.215, slate),
            (0, y, z + 0.37, 0, 0, blue),
        ],
        1,
        10,
        2,
    )


# Sweeping brush
def tail(x, y, z):
    return 6, np.clip((-z - 1.48) / 0.58, 0, 1)


loft(
    [
        (x, y, z, w, d, h)
        for z, x, y, w, d, h in [
            (-2.95, 0.49, 0.92, 0, 0, snow),
            (-2.708, 0.473, 0.984, 0.16, 0.207, ice),
            (-2.49, 0.411, 1.165, 0.273, 0.348, "53cadd"),
            (-2.25, 0.331, 1.341, 0.34, 0.419, blue),
            (-1.95, 0.164, 1.46, 0.337, 0.395, slate),
            (-1.66, 0.067, 1.497, 0.283, 0.302, blue),
            (-1.4, 0.016, 1.469, 0.177, 0.187, slate),
            (-1.04, 0, 1.325, 0.165, 0.161, blue),
            (-0.827, 0, 1.272, 0, 0, slate),
        ]
    ],
    tail,
    16,
    2,
)
for i in range(9):
    a = i * pi * 2 / 9
    loft(
        [
            (x + r * cos(a), y + r * sin(a), z, w, w, h)
            for z, x, y, r, w, h in [
                (-2.86, 0.49, 0.975, 0.149, 0, snow),
                (-2.49, 0.41, 1.22, 0.254, 0.109, "76edf7"),
                (-2.16, 0.261, 1.415, 0.308, 0.112, blue),
                (-1.814, 0.108, 1.441, 0.218, 0, slate),
            ]
        ],
        tail,
        7,
        2,
    )
# Pack indexed skin and a seamless four-second loop.
P = np.array(P)
N = np.zeros_like(P)
for group in F:
    for a, b, c in group:
        normal = unit(np.cross(P[b] - P[a], P[c] - P[a]))
        for i in (a, b, c):
            N[i] += normal
data = bytearray()
views = []
acc = []


def put(a, d="<f4", kind=None):
    a = np.asarray(a, d)
    offset = len(data)
    data.extend(a.tobytes())
    data.extend(bytes(-len(data) % 4))
    views.append(dict(buffer=0, byteOffset=offset, byteLength=a.nbytes))
    entry = dict(
        bufferView=len(views) - 1,
        componentType={"<f4": 5126, "<u2": 5123, "u1": 5121}[d],
        count=len(a),
        type=kind or ("SCALAR" if a.ndim == 1 else "VEC" + str(a.shape[1])),
    )
    if kind != "MAT4":
        entry.update(min=np.atleast_1d(a.min(axis=0)).tolist(), max=np.atleast_1d(a.max(axis=0)).tolist())
    acc.append(entry)
    return len(acc) - 1


attrs = dict(
    POSITION=put(P), NORMAL=put([unit(n) for n in N]), COLOR_0=put(C), JOINTS_0=put(J, "u1"), WEIGHTS_0=put(W)
)
prims = [dict(attributes=attrs, indices=put(np.ravel(g), "<u2"), material=i) for i, g in enumerate(F)]
for i in range(8):
    views[i]["target"] = 34962 if i < 5 else 34963
nodes = []
inv = []
for i, (name, parent, p) in enumerate(bones):
    nodes.append(
        dict(name=name, translation=(np.array(p) - (bones[parent][2] if i else np.zeros(3))).tolist())
    )
    if i:
        nodes[parent].setdefault("children", []).append(i)
    m = np.eye(4)
    m[3, :3] = -np.array(p)
    inv.append(m.flatten())
nodes.append(dict(name="Flintail", mesh=0, skin=0))
t = np.linspace(0, 4, 65)
time = put(t)
channels = []
samplers = []


def animate(j, axis, fn):
    values = []
    for sec in t:
        a = fn(2 * pi * sec / 4)
        values.append([*(unit(np.array(axis)) * sin(a / 2)), cos(a / 2)] if axis else [0, 1 + a, 0.46])
    channels.append(
        dict(sampler=len(samplers), target=dict(node=j, path="rotation" if axis else "translation"))
    )
    samplers.append(dict(input=time, output=put(values)))


animate(1, None, lambda a: 0.029 * sin(a * 2))
animate(2, [0.23, 1, 0.12], lambda a: 0.154 * sin(a) + 0.045 * sin(2 * a))
for i in [3, 4]:
    animate(i, [1, 0, i - 3.5], lambda a: 0.24 * max(0, cos(a - i)) ** 46)
animate(5, [0.24, 1, 0], lambda a: 0.205 * sin(a))
animate(6, [0.48, 1, 0], lambda a: 0.248 * sin(a - 0.92))
mats = [
    dict(name=name, emissiveFactor=e, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.77))
    for name, e in zip(["Fur", "Resonance", "Amber"], [[0, 0, 0], [0.01, 0.69, 0.86], [1, 0.34, 0.008]])
]
doc = dict(
    asset=dict(version="2.0", generator="Majakka Flintail"),
    scene=0,
    scenes=[dict(nodes=[0, 7])],
    nodes=nodes,
    meshes=[dict(primitives=prims)],
    skins=[dict(inverseBindMatrices=put(inv, kind="MAT4"), joints=list(range(7)), skeleton=0)],
    animations=[dict(name="Idle", channels=channels, samplers=samplers)],
    materials=mats,
    accessors=acc,
    bufferViews=views,
    buffers=[dict(byteLength=len(data))],
)
raw = json.dumps(doc, separators=(",", ":")).encode()
raw += b" " * (-len(raw) % 4)
glb = (
    struct.pack("<4sIII4s", b"glTF", 2, 28 + len(raw) + len(data), len(raw), b"JSON")
    + raw
    + struct.pack("<I4s", len(data), b"BIN\0")
    + data
)
print(len(glb), sum(map(len, F)))
assert len(glb) < 1500000 and sum(map(len, F)) < 15000
(Path(__file__).resolve().parents[1] / "world/game/models/flintail.glb").write_bytes(glb)
