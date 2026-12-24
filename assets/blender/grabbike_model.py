"""GrabBike. Metres, +X forward, +Y left. Build in a separate Blender process."""

import bpy
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, sqrt

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[1] / "src/fe/public/assets"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def node(name, parent=None, xyz=(0, 0, 0), data=None):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = xyz
    return obj


def material(name, rough, metal=0, light=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    p = tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if light:
        p.inputs["Emission Color"].default_value = (*light, 1)
        p.inputs["Emission Strength"].default_value = 1.4
    return m


paint = material("Pearl", 0.27, 0.16)
rubber = material("Graphite", 0.78)
chrome = material("Machined", 0.29, 0.65)
cloth = material("Twill", 0.86)
leather = material("Saddle", 0.52)
brake = material("BrakeLight_Mat", 0.28, 0, (1, 0.012, 0.005))
led = material("LED", 0.2, 0, (0.78, 0.94, 1))
logo = material("Wordmark", 0.52)
tree = logo.node_tree
tex = tree.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(ASSETS / "brands/grab/logo/grab-logo-white.png"))
tex.image.pack()
for src, dst in [("Color", "Base Color"), ("Alpha", "Alpha")]:
    tree.links.new(tex.outputs[src], tree.nodes.get("Principled BSDF").inputs[dst])

white = (paint, "eff4ef")
green = (paint, "00ba56")
black = (rubber, "171d25")
trim = (leather, "2c3741")
alloy = (chrome, "b8c7d1")
dark = (chrome, "495866")
amber = (paint, "ff941c")
skin = (cloth, "da9264")
pants = (cloth, "222d41")
jacket = (cloth, "00b650")
reflect = (cloth, "e2f6da")
root = node("GrabBike_Root")
batches = {}


def surface(parent, style, rings, weights=None, closed=True, caps=True):
    # Keep one primitive per finish per moving assembly. Bake colour into vertices.
    mat, color = style
    v, f, c, w, uv = batches.setdefault((parent, mat), ([], [], [], [], []))
    rgb = tuple((i / 255) ** 2.2 for i in bytes.fromhex(color)) + (1,)
    n = len(rings[0])
    start = len(v)
    for i, row in enumerate(rings):
        for j, pt in enumerate(row):
            v.append(pt)
            c.append(rgb)
            uv.append((j / max(1, n - 1), i / (len(rings) - 1)))
            w.append(weights[i] if weights else None)
            if i and (closed or j < n - 1):
                a = start + i * n + j
                b = start + i * n + (j + 1) % n
                f.append((a - n, b - n, b, a))
    if caps:
        f.extend(
            [tuple(reversed(range(start, start + n))), tuple(range(len(v) - n, len(v)))]
        )


def tube(parent, style, path, radii, n=8, weights=None):
    pts = list(map(Vector, path))
    rings = []
    ref = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(ref.dot(d)) > 0.96:
            ref = Vector((0, 0, 1))
        u = d.cross(ref).normalized()
        ref = u.cross(d).normalized()
        r = radii[i] if isinstance(radii, list) else radii
        rings.append(
            [
                p + r * (cos(2 * pi * j / n) * ref + sin(2 * pi * j / n) * u)
                for j in range(n)
            ]
        )
    surface(parent, style, rings, weights)


def loft(parent, style, rows, axis="z", n=16, power=0.72, weights=None):
    def rounded(t):
        return abs(t) ** power * (1 if t >= 0 else -1)

    rings = []
    for x, y, z, a, b in rows:
        row = []
        for j in range(n):
            u = a * rounded(cos(2 * pi * j / n))
            v = b * rounded(sin(2 * pi * j / n))
            row.append((x + u, y + v, z) if axis == "z" else (x, y + u, z + v))
        rings.append(row)
    surface(parent, style, rings, weights)


def oval(parent, style, pos, size, bone=None, n=12):
    x, y, z = pos
    a, b, h = size
    loft(
        parent,
        style,
        [
            (x, y, z + h * sin(t), a * cos(t), b * cos(t))
            for t in (-1.51, -1.07, -0.56, 0, 0.56, 1.07, 1.51)
        ],
        n=n,
        power=1,
        weights=[bone] * 7,
    )


# The fork rotates about the front hub. Grip pivot follows a separate steering column.
fork = node("Fork", root, (0.64, 0, 0.27))
bar = node("Handlebars", root, (0.49, 0, 1.035))
for front in (False, True):
    wheel = (
        node("Wheel_Front", fork)
        if front
        else node("Wheel_Rear", root, (-0.60, 0, 0.27))
    )
    for style, r, thick, width in [
        (black, 0.224, 0.046, 0.053),
        (alloy, 0.177, 0.012, 0.044),
        (dark, 0.152, 0.017, 0.027),
    ]:
        rings = []
        for i in range(33):
            t = 2 * pi * i / 32
            row = []
            for j in range(10):
                q = 2 * pi * j / 10
                radius = r + thick * cos(q)
                row.append((radius * cos(t), width * sin(q), radius * sin(t)))
            rings.append(row)
        surface(wheel, style, rings, caps=False)
    for i in range(6):
        t = i * pi / 3
        tube(
            wheel,
            alloy,
            [
                (0.03 * cos(t), 0, 0.03 * sin(t)),
                (0.16 * cos(t + 0.26), 0, 0.16 * sin(t + 0.26)),
            ],
            [0.022, 0.012],
            6,
        )
    tube(wheel, dark, [(0, -0.064, 0), (0, 0.064, 0)], 0.049, 16)
    tube(wheel, alloy, [(0, 0.032, 0), (0, 0.041, 0)], 0.103, 20)
    parent = fork if front else root
    x, z = (0, 0) if front else (-0.60, 0.27)
    arch = [
        (x + 0.31 * cos(i * pi / 24), 0, z + 0.31 * sin(i * pi / 24))
        for i in range(4, 22)
    ]
    tube(
        parent,
        white if front else black,
        arch,
        [0.018 + 0.017 * sin(i * pi / 17) for i in range(18)],
    )
    for side in (-1, 1):
        tube(
            parent,
            white if front else black,
            [(a, side * 0.042, c) for a, b, c in arch[1:-1]],
            0.026,
        )
        y = side * 0.078
        tube(parent, alloy, [(x, y, z), (x - 0.091, y, z + 0.45)], 0.019)
        tube(parent, dark, [(x, y, z - 0.024), (x - 0.052, y, z + 0.24)], 0.029)
        if not front:
            tube(root, black, [(x, y, z), (-0.2, y, 0.33)], 0.054)
            tube(root, dark, [(x, y, z), (-0.42, y, 0.59)], 0.032)

# Swept tail, saddle, step-through deck, knee shield and nose
loft(
    root,
    white,
    [
        (-0.89, 0, 0.688, 0.07, 0.032),
        (-0.81, 0, 0.67, 0.153, 0.073),
        (-0.57, 0, 0.643, 0.194, 0.089),
        (-0.35, 0, 0.555, 0.207, 0.16),
        (-0.16, 0, 0.49, 0.17, 0.2),
        (-0.04, 0, 0.48, 0.126, 0.2),
        (0.025, 0, 0.45, 0.09, 0.135),
    ],
    "x",
)
loft(
    root,
    trim,
    [
        (-0.81, 0, 0.59, 0.112, 0.023),
        (-0.46, 0, 0.495, 0.17, 0.055),
        (-0.22, 0, 0.38, 0.188, 0.092),
        (0.06, 0, 0.32, 0.164, 0.05),
    ],
    "x",
)
loft(
    root,
    (leather, "202832"),
    [
        (-0.81, 0, 0.754, 0.105, 0.027),
        (-0.75, 0, 0.763, 0.176, 0.061),
        (-0.55, 0, 0.765, 0.185, 0.064),
        (-0.36, 0, 0.745, 0.17, 0.055),
        (-0.19, 0, 0.719, 0.135, 0.057),
        (-0.04, 0, 0.715, 0.126, 0.055),
        (0.033, 0, 0.702, 0.087, 0.03),
    ],
    "x",
    24,
)
loft(
    root,
    black,
    [
        (-0.24, 0, 0.289, 0.15, 0.055),
        (-0.02, 0, 0.28, 0.207, 0.045),
        (0.31, 0, 0.28, 0.207, 0.045),
        (0.405, 0, 0.34, 0.141, 0.054),
    ],
    "x",
)
loft(
    root,
    white,
    [
        (0.31, 0, 0.247, 0.066, 0.15),
        (0.36, 0, 0.31, 0.073, 0.197),
        (0.403, 0, 0.54, 0.072, 0.195),
        (0.494, 0, 0.68, 0.134, 0.21),
        (0.526, 0, 0.795, 0.142, 0.208),
        (0.51, 0, 0.93, 0.078, 0.139),
        (0.49, 0, 1, 0.04, 0.073),
    ],
)
loft(
    root,
    green,
    [
        (0.607, 0, 0.69, 0.021, 0.024),
        (0.652, 0, 0.8, 0.023, 0.088),
        (0.59, 0, 0.923, 0.018, 0.116),
        (0.56, 0, 0.95, 0.011, 0.085),
    ],
)
loft(
    bar,
    white,
    [
        (0, 0, -0.067, 0.075, 0.127),
        (0.016, 0, -0.012, 0.109, 0.178),
        (0.012, 0, 0.048, 0.098, 0.158),
        (-0.01, 0, 0.083, 0.055, 0.11),
    ],
)
oval(bar, trim, (-0.064, 0, 0.052), (0.061, 0.12, 0.046))
oval(bar, (paint, "85d9ed"), (-0.088, 0, 0.075), (0.047, 0.084, 0.028))
oval(bar, dark, (0.099, 0, 0.01), (0.039, 0.137, 0.061))
oval(bar, (led, "e6fbff"), (0.119, 0, 0.014), (0.026, 0.116, 0.046))
oval(root, (brake, "ff2525"), (-0.866, 0, 0.694), (0.047, 0.13, 0.046))
tube(root, trim, [(-0.81, 0, 0.67), (-0.913, 0, 0.43)], 0.046)
loft(
    root,
    white,
    [(-0.918, 0, 0.425, 0.009, 0.102), (-0.877, 0, 0.55, 0.009, 0.102)],
    power=0.28,
)
tube(
    root,
    alloy,
    [
        (-0.64, -0.183, 0.74),
        (-0.856, -0.161, 0.806),
        (-0.89, 0, 0.81),
        (-0.856, 0.161, 0.806),
        (-0.64, 0.183, 0.74),
    ],
    0.016,
)
tube(
    root,
    dark,
    [
        (-0.838, -0.155, 0.312),
        (-0.78, -0.155, 0.302),
        (-0.4, -0.155, 0.26),
        (-0.27, -0.132, 0.32),
    ],
    [0.042, 0.068, 0.058, 0.026],
    12,
)
tube(root, alloy, [(-0.79, -0.21, 0.329), (-0.44, -0.21, 0.284)], 0.026)
for s, side in [(1, "left"), (-1, "right")]:
    tube(
        root,
        trim,
        [
            (-0.802, 0.152 * s, 0.706),
            (-0.56, 0.19 * s, 0.694),
            (-0.35, 0.188 * s, 0.634),
            (-0.16, 0.15 * s, 0.58),
        ],
        0.008,
    )
    tube(
        root,
        green,
        [
            (-0.8, 0.15 * s, 0.67),
            (-0.56, 0.193 * s, 0.643),
            (-0.35, 0.206 * s, 0.56),
            (-0.16, 0.171 * s, 0.49),
        ],
        0.012,
    )
    tube(root, alloy, [(-0.31, 0.13 * s, 0.39), (-0.31, 0.298 * s, 0.39)], 0.02)
    tube(
        root,
        white,
        [(-0.15, s * 0.185, 0.269), (0.31, s * 0.193, 0.269), (0.39, s * 0.174, 0.36)],
        0.024,
    )
    oval(root, amber, (0.604, s * 0.144, 0.794), (0.036, 0.035, 0.064))
    oval(root, amber, (-0.833, s * 0.127, 0.673), (0.031, 0.032, 0.025))
    tube(bar, dark, [(0, s * 0.12, 0), (-0.04, s * 0.33, 0)], 0.018)
    tube(bar, black, [(-0.018, s * 0.21, 0), (-0.046, s * 0.346, 0)], 0.024)
    tube(
        bar,
        alloy,
        [(0, s * 0.176, 0), (0.04, s * 0.236, -0.02), (0.024, s * 0.34, -0.026)],
        0.008,
    )
    tube(
        bar,
        dark,
        [(0, s * 0.18, 0), (0.03, s * 0.208, 0.128), (0.032, s * 0.289, 0.177)],
        0.009,
    )
    oval(bar, black, (0.03, s * 0.305, 0.184), (0.028, 0.08, 0.048))
    oval(bar, (chrome, "aedbea"), (0.014, s * 0.305, 0.184), (0.017, 0.069, 0.039))
    node(side + "HandlebarAnchor", bar, (-0.03, s * 0.27, 0))
    node(side + "DriverFootAnchor", root, (0.155, s * 0.153, 0.325))
    node(side + "PassengerFootAnchor", root, (-0.31, s * 0.24, 0.41))
node("driverSeatAnchor", root, (-0.145, 0, 0.775))
seat = node("passengerSeatAnchor", root, (-0.547, 0, 0.829))
node("PassengerView", seat, (0.014, 0, 0.804))


def rider(passenger):
    prefix = "Passenger" if passenger else "Driver"
    base = -0.547 if passenger else -0.145
    h = 0.829 if passenger else 0.775

    def pt(x, y, z):
        return (base + x, y, h + z)

    coat = (cloth, "d67835") if passenger else jacket
    rig = node(prefix + "Rig", root, data=bpy.data.armatures.new(prefix))
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = rig.data.edit_bones

    def bone(name, a, b, parent=None):
        obj = bones.new(prefix + name)
        obj.head = a
        obj.tail = b
        if parent:
            obj.parent = bones[prefix + parent]
        return obj.name

    pelvis = pt(0, 0, 0.102)
    chest = pt(0.058, 0, 0.372)
    neck = pt(0.10, 0, 0.556)
    skull = pt(0.124, 0, 0.632)
    bone("Root", pt(0, 0, 0), pelvis)
    hip = bone("Pelvis", pelvis, pt(0.01, 0, 0.192), "Root")
    spine = bone("Spine", pt(0.01, 0, 0.192), chest, "Pelvis")
    upper = bone("Chest", chest, neck, "Spine")
    collar = bone("Neck", neck, skull, "Chest")
    head = bone("Head", skull, pt(0.122, 0, 0.828), "Neck")
    oval(rig, pants, pelvis, (0.151, 0.161, 0.105), hip)
    torso = [
        (0.012, 0.117, 0.137, 0.157),
        (0.009, 0.153, 0.139, 0.16),
        (0.014, 0.171, 0.149, 0.169),
        (0.01, 0.19, 0.141, 0.161),
        (0.014, 0.209, 0.149, 0.164),
        (0.024, 0.235, 0.135, 0.157),
        (0.052, 0.353, 0.134, 0.181),
        (0.076, 0.453, 0.135, 0.204),
        (0.085, 0.501, 0.115, 0.206),
        (0.092, 0.536, 0.096, 0.17),
        (0.1, 0.56, 0.079, 0.088),
        (0.1, 0.589, 0.078, 0.083),
    ]
    loft(
        rig,
        coat,
        [(*pt(x, 0, z), a, b) for x, z, a, b in torso],
        weights=[
            hip,
            hip,
            hip,
            hip,
            spine,
            spine,
            spine,
            upper,
            upper,
            upper,
            upper,
            upper,
        ],
    )
    tube(
        rig,
        trim,
        [pt(x + a + 0.003, 0, z + 0.002) for x, z, a, b in torso],
        0.005,
        6,
        [hip] * 4 + [spine] * 3 + [upper] * 5,
    )
    tube(rig, skin, [neck, pt(0.122, 0, 0.68)], 0.064, 10, [collar, head])
    oval(rig, skin, pt(0.132, 0, 0.693), (0.103, 0.092, 0.128), head, 16)
    oval(rig, skin, pt(0.227, 0, 0.678), (0.019, 0.017, 0.022), head, 8)
    tube(
        rig,
        black,
        [pt(0.222, -0.021, 0.642), pt(0.226, 0, 0.64), pt(0.222, 0.021, 0.642)],
        0.003,
        6,
        [head] * 3,
    )
    # Open-face shell with dark lip, sun peak and chin webbing.
    shell = [
        (0.088, 0.674, 0.088, 0.105),
        (0.095, 0.719, 0.126, 0.122),
        (0.11, 0.751, 0.14, 0.124),
        (0.108, 0.8, 0.124, 0.113),
        (0.108, 0.843, 0.086, 0.079),
        (0.108, 0.863, 0.033, 0.034),
    ]
    loft(
        rig,
        green,
        [(*pt(x, 0, z), a, b) for x, z, a, b in shell],
        n=20,
        power=0.95,
        weights=[head] * 6,
    )
    oval(rig, black, pt(0.216, 0, 0.737), (0.076, 0.114, 0.012), head)
    oval(rig, green, pt(0.213, 0, 0.745), (0.075, 0.113, 0.012), head)

    def decal(rows, weight):
        surface(rig, (logo, "ffffff"), rows, [weight] * len(rows), False, False)

    if not passenger:
        decal(
            [
                [
                    pt(
                        0.062
                        + 0.018 * i
                        - 0.137 * (1 - abs(y / 0.192) ** 2.78) ** 0.36,
                        y,
                        0.387 + i * 0.072,
                    )
                    for y in [(5 - j) * 0.02 for j in range(11)]
                ]
                for i in (0, 1)
            ],
            upper,
        )
    for s, k in [(1, "L"), (-1, "R")]:
        oval(rig, black, pt(0.224, 0.041 * s, 0.692), (0.007, 0.009, 0.012), head, 8)
        oval(rig, skin, pt(0.1, 0.089 * s, 0.663), (0.023, 0.015, 0.031), head, 8)
        tube(
            rig,
            black,
            [
                pt(0.129, 0.099 * s, 0.701),
                pt(0.144, 0.085 * s, 0.615),
                pt(0.148, 0, 0.574),
            ],
            0.009,
            6,
            [head] * 3,
        )
        decal(
            [
                [
                    pt(
                        0.11 + x,
                        s * (0.126 - 0.003 * i) * sqrt(1 - (x / 0.14) ** 2),
                        0.731 + i * 0.036,
                    )
                    for x in [s * (5 - j) * 0.01 for j in range(11)]
                ]
                for i in (0, 1)
            ],
            head,
        )
        shoulder = pt(0.084, 0.177 * s, 0.479)
        elbow = (
            pt(0.204, 0.253 * s, 0.227) if not passenger else pt(0.089, 0.24 * s, 0.205)
        )
        grip = (0.46, 0.27 * s, 1.035) if not passenger else pt(0.351, 0.19 * s, 0.191)
        bone("Shoulder" + k, chest, shoulder, "Chest")
        arm = bone("UpperArm" + k, shoulder, elbow, "Shoulder" + k)
        fore = bone("Forearm" + k, elbow, grip, "UpperArm" + k)
        hand = bone(
            "Hand" + k, grip, Vector(grip) + Vector((0.05, 0, 0)), "Forearm" + k
        )

        def mix(a, b, t):
            return Vector(a).lerp(Vector(b), t)

        path = (
            [mix(shoulder, elbow, t) for t in (-0.19, -0.105, 0, 0.22, 0.63, 0.8, 0.89)]
            + [elbow]
            + [
                mix(elbow, grip, t)
                for t in (0.1, 0.19, 0.3, 0.67, 0.76, 0.81, 0.88, 0.91)
            ]
        )
        tube(
            rig,
            coat,
            path,
            [
                0.04,
                0.067,
                0.078,
                0.077,
                0.065,
                0.067,
                0.061,
                0.064,
                0.061,
                0.063,
                0.064,
                0.052,
                0.054,
                0.046,
                0.042,
                0.041,
            ],
            12,
            [arm] * 6
            + [{arm: 0.78, fore: 0.22}, {arm: 0.5, fore: 0.5}, {arm: 0.23, fore: 0.77}]
            + [fore] * 6
            + [hand],
        )
        tube(
            rig,
            reflect,
            [mix(elbow, grip, t) for t in (0.676, 0.717)],
            0.0565,
            12,
            [fore] * 2,
        )
        oval(rig, skin, grip, (0.054, 0.046, 0.042), hand)
        oval(
            rig,
            skin,
            Vector(grip) + Vector((-0.017, -0.033 * s, -0.016)),
            (0.029, 0.019, 0.021),
            hand,
            8,
        )
        thighStart = pt(0, 0.099 * s, 0.11)
        knee = (
            pt(0.397, 0.17 * s, 0.034) if not passenger else pt(0.31, 0.246 * s, 0.018)
        )
        ankle = (
            (0.137, 0.153 * s, 0.397) if not passenger else (-0.346, 0.24 * s, 0.482)
        )
        thigh = bone("Thigh" + k, thighStart, knee, "Pelvis")
        calf = bone("Calf" + k, knee, ankle, "Thigh" + k)
        foot = bone(
            "Foot" + k, ankle, Vector(ankle) + Vector((0.155, 0, -0.032)), "Calf" + k
        )
        tube(
            rig,
            pants,
            [mix(thighStart, knee, t) for t in (-0.15, 0, 0.24, 0.64, 0.85)]
            + [knee]
            + [mix(knee, ankle, t) for t in (0.13, 0.38, 0.74, 0.89, 0.97, 1.04)],
            [
                0.079,
                0.103,
                0.097,
                0.084,
                0.076,
                0.077,
                0.071,
                0.072,
                0.054,
                0.057,
                0.052,
                0.05,
            ],
            12,
            [thigh] * 4
            + [
                {thigh: 0.8, calf: 0.2},
                {thigh: 0.5, calf: 0.5},
                {thigh: 0.2, calf: 0.8},
            ]
            + [calf] * 5,
        )
        x, y, z = ankle
        loft(
            rig,
            black,
            [
                (x + d, y, z + a, 0.052, b)
                for d, a, b in [
                    (-0.061, -0.025, 0.033),
                    (-0.04, -0.016, 0.052),
                    (0.02, -0.015, 0.054),
                    (0.092, -0.027, 0.036),
                    (0.143, -0.037, 0.026),
                    (0.155, -0.042, 0.014),
                ]
            ],
            "x",
            10,
            weights=[foot] * 6,
        )
        oval(rig, trim, (x + 0.046, y, z - 0.062), (0.115, 0.057, 0.012), foot)
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.select_set(False)


rider(False)
rider(True)
for (parent, mat), (vertices, faces, colors, weights, uv) in batches.items():
    name = parent.name + "_" + mat.name
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    obj = node(name, parent, data=mesh)
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
    for item, value in zip(attr.data, colors):
        item.color = value
    mesh.color_attributes.active_color = attr
    if uv:
        layer = mesh.uv_layers.new()
        for face in mesh.polygons:
            for j, idx in enumerate(face.loop_indices):
                theta = 2 * pi * j / face.loop_total
                layer.data[idx].uv = (
                    uv[mesh.loops[idx].vertex_index]
                    if face.loop_total == 4
                    else (0.5 + 0.49 * cos(theta), 0.5 + 0.49 * sin(theta))
                )
    if parent.type == "ARMATURE":
        groups = {}
        for i, weight in enumerate(weights):
            assert weight
            for key, value in (
                weight if isinstance(weight, dict) else {weight: 1}
            ).items():
                if key not in groups:
                    groups[key] = obj.vertex_groups.new(name=key)
                groups[key].add([i], value, "REPLACE")
        obj.modifiers.new("Skin", "ARMATURE").object = parent
    mesh.update()
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "GrabBike.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(ASSETS / "3d/vehicles/grabbike.glb"),
    export_format="GLB",
    export_yup=True,
    export_animations=False,
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=True,
)
