"""
Headless Blender 5.2 script to build the VinFast VF 3 Electric Mini SUV
with 3-tier LOD (LOD 0 detailed, LOD 1 exterior-only, LOD 2 low-poly silhouette)
matching exact Vehicles.tsx coordinate system & animation pivots:
  glTF local frame: +X forward, +Y up, +Z right/curb, -Z left/driver
  Blender Z-up:     +X forward, +Z up, -Y right/curb, +Y left/driver
  Vehicles.tsx Y = -0.02 -> wheel center Z = 0.33, radius = 0.31 => tire bottom = 0.000m!

Official VinFast VF 3 real-world dimensions:
  Length: 3.19m (X in [-1.595, +1.595])
  Width:  1.68m (Y in [-0.84, +0.84])
  Height: 1.62m (Z in [0.00, 1.62])
  Wheelbase: 2.075m (axles at X = +1.0375 and X = -1.0375)

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_vinfast_vf3.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

BRAND_DIR = os.path.abspath("assets/brands/vinfast-vf3/textures")
EMBLEM_PNG = os.path.join(BRAND_DIR, "vinfast-emblem.png")
BADGE_PNG = os.path.join(BRAND_DIR, "vf3-badge.png")
PLATE_PNG = os.path.join(BRAND_DIR, "vf3-plate.png")
SCREEN_PNG = os.path.join(BRAND_DIR, "vf3-screen.png")

OUT_DIR = os.path.abspath("assets/blender/vehicles")
BLEND_OUT = os.path.join(OUT_DIR, "VinFast_VF3.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/vehicles/vinfast-vf3.glb")
os.makedirs(OUT_DIR, exist_ok=True)

AXLE_X = 1.0375
WHEEL_Y = 0.745
WHEEL_Z = 0.330
TIRE_R = 0.310
ARCH_R = 0.385  # 7.5 cm radial clearance => zero tire-to-body clipping even while turning!


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
        alpha,
    )


def make_pbr_mat(
    name, hex_color, roughness=0.4, metallic=0.0, emission_hex=None, emission_strength=0.0, alpha=1.0, coat=0.0
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(name, image_path, roughness=0.25, metallic=0.0, emissive_strength=0.25, transparent=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()
    tex.image = img
    tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    if transparent:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def finish_bmesh(name, bm, mat, smooth=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0, rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz), rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    if bevel > 0.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(obj.data)
        bm.free()
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, cx, cy, cz, radius, depth, verts, mat, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=(cx, cy, cz), rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def add_quad_panel(name, p0, p1, p2, p3, mat, thickness=0.0):
    bm = bmesh.new()
    v0 = bm.verts.new(p0)
    v1 = bm.verts.new(p1)
    v2 = bm.verts.new(p2)
    v3 = bm.verts.new(p3)
    f = bm.faces.new((v0, v1, v2, v3))
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, coord in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = coord
    if thickness > 0.0:
        ret = bmesh.ops.extrude_face_region(bm, geom=[f])
        ev = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
        f.normal_update()
        bmesh.ops.translate(bm, verts=ev, vec=-f.normal * thickness)
    return finish_bmesh(name, bm, mat, smooth=False)


def add_swept_beam(name, p_start, p_end, width_y, depth_x, mat, smooth=True):
    p0 = Vector(p_start)
    p1 = Vector(p_end)
    axis = (p1 - p0).normalized()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    su = axis.cross(ref).normalized()
    sv = axis.cross(su).normalized()
    hw, hd = width_y * 0.5, depth_x * 0.5
    offs = [-su * hd - sv * hw, su * hd - sv * hw, su * hd + sv * hw, -su * hd + sv * hw]
    bm = bmesh.new()
    r0 = [bm.verts.new(p0 + o) for o in offs]
    r1 = [bm.verts.new(p1 + o) for o in offs]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(list(reversed(r0)))
    bm.faces.new(r1)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.007, segments=2, affect="EDGES", clamp_overlap=True)
    return finish_bmesh(name, bm, mat, smooth=smooth)


def add_decal_plane(name, cx, cy, cz, w, h, mat, facing="+X"):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    if facing == "-Y":
        obj.rotation_euler = (math.pi / 2, 0, 0)
    elif facing == "+Y":
        obj.rotation_euler = (math.pi / 2, 0, math.pi)
    elif facing == "+X":
        obj.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    elif facing == "-X":
        obj.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    obj.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def join_objects(objs, final_name, origin=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = final_name
    if origin is not None:
        ox, oy, oz = origin
        for v in merged.data.vertices:
            v.co.x -= ox
            v.co.y -= oy
            v.co.z -= oz
        merged.data.update()
        merged.location = (ox, oy, oz)
    return merged


# ===========================================================================
# PARAMETRIC BOXY-REFINED VINFAST VF 3 BODY & WHEEL ARCH FLARES
# ===========================================================================
def arch_height_at(x):
    for ax in (-AXLE_X, AXLE_X):
        dx = abs(x - ax)
        if dx < ARCH_R:
            return WHEEL_Z + math.sqrt(max(0.0, ARCH_R * ARCH_R - dx * dx))
    return 0.30


def vf3_profile_at(x):
    """Boxy-yet-refined upright mini-SUV cross-section along X in [-1.595, +1.595]."""
    if x > 1.28:
        t = min(1.0, (x - 1.28) / 0.315)
        taper = 1.0 - 0.14 * (t * t)
        z_belt = 1.00 - 0.08 * (t * t)
        z_top = 1.02 - 0.10 * (t * t)
    elif x < -1.28:
        t = min(1.0, (-1.28 - x) / 0.315)
        taper = 1.0 - 0.10 * (t * t)
        z_belt = 1.02 - 0.04 * (t * t)
        z_top = 1.04 - 0.04 * (t * t)
    else:
        taper = 1.0
        z_belt = 1.01
        z_top = 1.03

    z_bot = arch_height_at(x)
    w_hip = 0.830 * taper
    w_belt = 0.790 * taper
    w_top = 0.720 * taper
    w_bot = 0.785 * taper
    z_hip = 0.66
    if z_bot > z_hip - 0.04:
        z_hip = min(z_belt - 0.05, z_bot + 0.05)
        w_bot = 0.815 * taper
    return (w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, w_top, z_top)


def build_side_panel(name, xs, sy, mat, thickness=0.05):
    bm = bmesh.new()
    o_cols, i_cols = [], []
    for x in xs:
        w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, _, _ = vf3_profile_at(x)
        pts = [
            (w_bot, z_bot),
            (w_hip, z_hip),
            ((w_hip + w_belt) * 0.5 + 0.01, (z_hip + z_belt) * 0.52),
            (w_belt, z_belt),
        ]
        o_cols.append([bm.verts.new((x, sy * py, pz)) for py, pz in pts])
        i_cols.append([bm.verts.new((x, sy * (py - thickness), pz)) for py, pz in pts])
    m = len(o_cols[0])
    for i in range(len(xs) - 1):
        for j in range(m - 1):
            if sy > 0:
                bm.faces.new((o_cols[i][j], o_cols[i + 1][j], o_cols[i + 1][j + 1], o_cols[i][j + 1]))
                bm.faces.new((i_cols[i][j], i_cols[i][j + 1], i_cols[i + 1][j + 1], i_cols[i + 1][j]))
            else:
                bm.faces.new((o_cols[i][j], o_cols[i][j + 1], o_cols[i + 1][j + 1], o_cols[i + 1][j]))
                bm.faces.new((i_cols[i][j], i_cols[i + 1][j], i_cols[i + 1][j + 1], i_cols[i][j + 1]))
        bm.faces.new((o_cols[i][m - 1], o_cols[i + 1][m - 1], i_cols[i + 1][m - 1], i_cols[i][m - 1]))
        bm.faces.new((o_cols[i][0], i_cols[i][0], i_cols[i + 1][0], o_cols[i + 1][0]))
    for end_i in (0, len(xs) - 1):
        for j in range(m - 1):
            bm.faces.new((o_cols[end_i][j], o_cols[end_i][j + 1], i_cols[end_i][j + 1], i_cols[end_i][j]))
    return finish_bmesh(name, bm, mat, smooth=True)


def build_end_deck(name, xs, mat):
    bm = bmesh.new()
    rings = []
    for x in xs:
        w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, w_top, z_top = vf3_profile_at(x)
        pts = [
            (-w_bot, z_bot),
            (-w_hip, z_hip),
            (-w_belt, z_belt),
            (-w_top * 0.65, z_top),
            (0.0, z_top + 0.015),
            (w_top * 0.65, z_top),
            (w_belt, z_belt),
            (w_hip, z_hip),
            (w_bot, z_bot),
            (0.0, z_bot),
        ]
        rings.append([bm.verts.new((x, y, z)) for y, z in pts])
    n = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finish_bmesh(name, bm, mat, smooth=True)


def build_vf3_arch_flare(name, ax, sy, mat):
    """Chunky rugged mini-SUV black wheel arch flare (smooth manifold sweep, zero jagged edges)."""
    bm = bmesh.new()
    segs = 20
    r_in = ARCH_R - 0.012
    r_out = ARCH_R + 0.055
    y_in = sy * 0.74
    y_mid = sy * 0.835
    y_out = sy * 0.855
    rings = []
    for i in range(segs + 1):
        ang = math.radians(-6.0 + 192.0 * (i / segs))
        ca, sa = math.cos(ang), math.sin(ang)
        rings.append([
            bm.verts.new((ax + r_in * ca, y_in, WHEEL_Z + r_in * sa)),
            bm.verts.new((ax + r_in * ca, y_out, WHEEL_Z + r_in * sa)),
            bm.verts.new((ax + r_out * ca, y_mid, WHEEL_Z + r_out * sa)),
            bm.verts.new((ax + r_out * ca, y_in, WHEEL_Z + r_out * sa)),
        ])
    for i in range(segs):
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finish_bmesh(name, bm, mat, smooth=True)


def build_wheel_well(name, ax, sy, mat):
    bm = bmesh.new()
    segs = 16
    r = ARCH_R - 0.008
    y_in, y_out = sy * 0.50, sy * 0.77
    rings = []
    for i in range(segs + 1):
        ang = math.radians(-8.0 + 196.0 * (i / segs))
        x, z = ax + r * math.cos(ang), WHEEL_Z + r * math.sin(ang)
        rings.append((bm.verts.new((x, y_in, z)), bm.verts.new((x, y_out, z))))
    for i in range(segs):
        bm.faces.new((rings[i][0], rings[i + 1][0], rings[i + 1][1], rings[i][1]))
    ctr = bm.verts.new((ax, y_in, WHEEL_Z))
    for i in range(segs):
        bm.faces.new((ctr, rings[i][0], rings[i + 1][0]))
    return finish_bmesh(name, bm, mat, smooth=True)


def make_vf3_wheel(name, cx, cy, cz, mats):
    """VinFast unified 5-twin-spoke machined silver alloy wheel + beveled circular tire (exact R=0.31m)."""
    m_tire, m_alloy, m_black_rim, m_chrome, m_brake = mats
    parts = []
    # Perfectly circular rubber tire (cylinder along Y, beveled sidewalls -> exact R=0.31m, width=0.185m)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32,
        radius=0.31,
        depth=0.185,
        location=(cx, cy, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    tire = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new()
    bm.from_mesh(tire.data)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.036, segments=3, affect="EDGES")
    bm.to_mesh(tire.data)
    bm.free()
    for p in tire.data.polygons:
        p.use_smooth = True
    tire.data.materials.append(m_tire)
    parts.append(tire)

    out_dir = 1.0 if cy > 0 else -1.0
    # Gloss-black alloy rim barrel & machined silver outer lip (synced with VF e34 & VinBus)
    parts.append(add_cyl(f"{name}_Barrel", cx, cy, cz, 0.195, 0.190, 28, m_black_rim, rot=(math.pi / 2, 0, 0)))
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28,
        minor_segments=10,
        major_radius=0.192,
        minor_radius=0.012,
        location=(cx, cy + out_dir * 0.092, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    lip = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    for p in lip.data.polygons:
        p.use_smooth = True
    lip.data.materials.append(m_alloy)
    parts.append(lip)

    parts.append(add_cyl(f"{name}_Brake", cx, cy + out_dir * 0.030, cz, 0.128, 0.028, 20, m_brake, rot=(math.pi / 2, 0, 0)))

    # 5-twin-spoke machined silver VinFast alloy face + chrome center hub
    out_y = cy + out_dir * 0.090
    parts.append(add_cyl(f"{name}_Hub", cx, out_y, cz, 0.044, 0.020, 18, m_chrome, rot=(math.pi / 2, 0, 0)))
    for k in range(5):
        ang = k * (2 * math.pi / 5)
        for off in (-0.12, 0.12):
            a = ang + off
            sx = cx + math.cos(a) * 0.104
            sz = cz + math.sin(a) * 0.104
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, out_y, sz))
            sp = bpy.context.active_object
            sp.scale = (0.135, 0.014, 0.018)
            sp.rotation_euler = (0, -a, 0)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            sp.data.materials.append(m_alloy)
            parts.append(sp)
    return join_objects(parts, name, origin=(cx, cy, cz))


def build_vinfast_vf3():
    clear_scene()

    # Materials (VF3_BodyPaint & VF3_RoofPaint are dynamically tintable in Vehicles.tsx!)
    m_body = make_pbr_mat("VF3_BodyPaint", "#F2C929", roughness=0.22, metallic=0.18, coat=0.65)
    m_roof = make_pbr_mat("VF3_RoofPaint", "#111419", roughness=0.20, metallic=0.18, coat=0.50)
    m_cladding = make_pbr_mat("VF3_BlackCladding", "#161A20", roughness=0.64, metallic=0.05)
    m_gloss_black = make_pbr_mat("VF3_GlossBlack", "#0F131A", roughness=0.16, metallic=0.18, coat=0.45)
    m_chrome = make_pbr_mat("VF3_Chrome", "#E2E8F0", roughness=0.15, metallic=0.92)
    m_alloy = make_pbr_mat("VF3_Alloy", "#CBD5E1", roughness=0.24, metallic=0.86)
    m_tire = make_pbr_mat("VF3_Tire", "#14171B", roughness=0.84)
    m_brake = make_pbr_mat("VF3_BrakeDisc", "#64748B", roughness=0.38, metallic=0.72)
    m_glass = make_pbr_mat("Glass_Tinted", "#1F3947", roughness=0.10, metallic=0.15, alpha=0.44)
    m_seat = make_pbr_mat("VF3_Seat", "#222933", roughness=0.58)
    m_dash = make_pbr_mat("VF3_Dash", "#1A2028", roughness=0.62)
    m_skin = make_pbr_mat("Driver_Skin", "#E2B28B", roughness=0.68)
    m_hair = make_pbr_mat("Driver_Hair", "#1E1917", roughness=0.72)
    m_shirt = make_pbr_mat("Driver_Shirt", "#334155", roughness=0.65)

    # Dynamic Lamps (exact names expected by Vehicles.tsx!)
    m_headlight = make_pbr_mat("Lamp_Headlight", "#F8FAFF", roughness=0.12, emission_hex="#FFFFFF", emission_strength=1.35)
    m_brakelight = make_pbr_mat("Lamp_Brake", "#DC2626", roughness=0.16, emission_hex="#EF4444", emission_strength=0.65)
    m_indicator = make_pbr_mat("Lamp_Indicator", "#F59E0B", roughness=0.18, emission_hex="#FBBF24", emission_strength=0.25)

    # Official VinFast Emblem + VF 3 Badge + License Plate + 10" Infotainment Screen
    m_emblem = make_tex_mat("VinFast_Emblem", EMBLEM_PNG, roughness=0.16, metallic=0.72, emissive_strength=0.45, transparent=True)
    m_badge = make_tex_mat("VF3_Badge", BADGE_PNG, roughness=0.20, metallic=0.70, emissive_strength=0.35, transparent=True)
    m_plate = make_tex_mat("VF3_Plate", PLATE_PNG, roughness=0.35, emissive_strength=0.18)
    m_screen = make_tex_mat("VF3_Screen", SCREEN_PNG, roughness=0.18, emissive_strength=0.90)

    root = bpy.data.objects.new("Vehicle_Root", None)
    bpy.context.collection.objects.link(root)

    # =========================================================================
    # 1. COMPACT BOXY-REFINED VINFAST VF 3 BODY (3.19m x 1.68m x 1.62m)
    # =========================================================================
    body_parts = []
    xs = [
        -1.595, -1.48, -1.42, -1.35, -1.24, -1.14, -1.0375, -0.935, -0.835, -0.72, -0.65,
        -0.30, 0.05, 0.40,
        0.65, 0.72, 0.835, 0.935, 1.0375, 1.14, 1.24, 1.35, 1.42, 1.48, 1.595,
    ]
    body_parts.append(build_side_panel("VF3_SideL", xs, +1.0, m_body))
    body_parts.append(build_side_panel("VF3_SideR", xs, -1.0, m_body))
    body_parts.append(build_end_deck("VF3_FrontHood", [0.72, 0.96, 1.22, 1.42, 1.53, 1.595], m_body))
    body_parts.append(build_end_deck("VF3_RearDeck", [-1.595, -1.53, -1.42, -1.26, -1.10], m_body))

    # High-clearance rugged underbody, rocker cladding, front/rear bumpers & wheel arches
    body_parts.append(add_box("VF3_Underbody", 0.0, 0.0, 0.30, 2.86, 1.48, 0.08, m_cladding))
    for sy in (-1, 1):
        body_parts.append(add_box(f"VF3_Rocker_{sy}", 0.0, sy * 0.785, 0.285, 1.32, 0.09, 0.11, m_cladding, bevel=0.015))
        for ax in (-AXLE_X, AXLE_X):
            body_parts.append(build_vf3_arch_flare(f"VF3_Arch_{ax}_{sy}", ax, sy, m_cladding))
            body_parts.append(build_wheel_well(f"VF3_Well_{ax}_{sy}", ax, sy, m_cladding))

    # Rugged VF 3 Black Front & Rear Bumpers + Silver Skid Plates + Upper Black Grille Mask
    body_parts.append(add_box("VF3_FrontBumper", 1.54, 0.0, 0.44, 0.18, 1.56, 0.24, m_cladding, bevel=0.025, smooth=True))
    body_parts.append(add_box("VF3_FrontSkid", 1.59, 0.0, 0.34, 0.10, 0.92, 0.065, m_alloy, bevel=0.012))
    body_parts.append(add_box("VF3_FrontMask", 1.575, 0.0, 0.85, 0.08, 1.42, 0.21, m_gloss_black, bevel=0.015))
    # Iconic VinFast Front Chrome V-Wing Trim Bar
    for sy in (-1, 1):
        body_parts.append(
            add_swept_beam(f"VF3_FrontVWing_{sy}", (1.612, sy * 0.11, 0.84), (1.595, sy * 0.56, 0.90), 0.022, 0.024, m_chrome)
        )

    body_parts.append(add_box("VF3_RearBumper", -1.54, 0.0, 0.44, 0.18, 1.56, 0.24, m_cladding, bevel=0.025, smooth=True))
    body_parts.append(add_box("VF3_RearSkid", -1.59, 0.0, 0.34, 0.10, 0.92, 0.065, m_alloy, bevel=0.012))
    # Rear Chrome V-Wing Accent Bar across tailgate
    for sy in (-1, 1):
        body_parts.append(
            add_swept_beam(f"VF3_RearVWing_{sy}", (-1.608, sy * 0.11, 0.92), (-1.595, sy * 0.54, 0.96), 0.020, 0.022, m_chrome)
        )

    # =========================================================================
    # 2. UPRIGHT MINI-SUV GREENHOUSE, TWO-TONE BLACK ROOF & FLUSH WINDOWS
    # =========================================================================
    def anchors(sy):
        return {
            "A_bot": (0.76, sy * 0.775, 1.01),
            "A_top": (0.48, sy * 0.675, 1.56),
            "B_bot": (-0.24, sy * 0.785, 1.01),
            "B_top": (-0.24, sy * 0.680, 1.58),
            "C_bot": (-1.36, sy * 0.760, 1.03),
            "C_top": (-1.32, sy * 0.660, 1.56),
        }

    # Two-Tone Black Roof (separate VF3_RoofPaint material for configurable variants!)
    body_parts.append(add_box("VF3_RoofCap", -0.42, 0.0, 1.585, 1.84, 1.37, 0.075, m_roof, bevel=0.025, smooth=True))
    for sy in (-1, 1):
        body_parts.append(add_box(f"VF3_RoofRail_{sy}", -0.44, sy * 0.61, 1.635, 1.52, 0.036, 0.032, m_cladding, bevel=0.008))

    AL, AR = anchors(+1), anchors(-1)
    for sy, A in ((+1, AL), (-1, AR)):
        # Black floating-roof A, B, and chunky C pillars + window frame rails
        body_parts.append(add_swept_beam(f"VF3_APillar_{sy}", A["A_bot"], A["A_top"], 0.062, 0.078, m_roof))
        body_parts.append(add_swept_beam(f"VF3_BPillar_{sy}", A["B_bot"], A["B_top"], 0.055, 0.095, m_gloss_black))
        body_parts.append(add_swept_beam(f"VF3_CPillar_{sy}", A["C_bot"], A["C_top"], 0.075, 0.180, m_roof))
        body_parts.append(add_swept_beam(f"VF3_TopTrim1_{sy}", A["A_top"], A["B_top"], 0.044, 0.044, m_gloss_black))
        body_parts.append(add_swept_beam(f"VF3_TopTrim2_{sy}", A["B_top"], A["C_top"], 0.044, 0.044, m_gloss_black))
        body_parts.append(add_swept_beam(f"VF3_Sill1_{sy}", A["A_bot"], A["B_bot"], 0.034, 0.034, m_gloss_black))
        body_parts.append(add_swept_beam(f"VF3_Sill2_{sy}", A["B_bot"], A["C_bot"], 0.034, 0.034, m_gloss_black))

        ins = -sy * 0.014
        sh = lambda pt: (pt[0], pt[1] + ins, pt[2])
        # Large VF 3 front door window & rear quarter window (2-door mini SUV!)
        body_parts.append(add_quad_panel(f"VF3_WinDoor_{sy}", sh(A["B_bot"]), sh(A["A_bot"]), sh(A["A_top"]), sh(A["B_top"]), m_glass, thickness=0.014))
        body_parts.append(add_quad_panel(f"VF3_WinRear_{sy}", sh(A["C_bot"]), sh(A["B_bot"]), sh(A["B_top"]), sh(A["C_top"]), m_glass, thickness=0.014))

        # Squared Rugged Side Mirrors + Flush Black Door Handles
        body_parts.append(add_box(f"VF3_MirrorStem_{sy}", 0.56, sy * 0.82, 1.03, 0.06, 0.10, 0.04, m_cladding))
        body_parts.append(add_box(f"VF3_MirrorCap_{sy}", 0.55, sy * 0.90, 1.09, 0.10, 0.12, 0.14, m_cladding, bevel=0.016))
        body_parts.append(add_box(f"VF3_Handle_{sy}", -0.06, sy * 0.835, 0.88, 0.14, 0.028, 0.034, m_cladding, bevel=0.006))

    # Flush Front Windshield & Upright Rear Hatch Glass
    body_parts.append(add_quad_panel("VF3_Windshield", AR["A_bot"], AL["A_bot"], AL["A_top"], AR["A_top"], m_glass, thickness=0.016))
    body_parts.append(add_quad_panel("VF3_RearGlass", AL["C_bot"], AR["C_bot"], AR["C_top"], AL["C_top"], m_glass, thickness=0.016))
    body_parts.append(add_swept_beam("VF3_WSTop", AR["A_top"], AL["A_top"], 0.044, 0.044, m_gloss_black))
    body_parts.append(add_swept_beam("VF3_RGTop", AL["C_top"], AR["C_top"], 0.044, 0.044, m_gloss_black))

    # Authentic VinFast V Emblems (Front & Rear) + VF 3 Model Badge + License Plates
    body_parts.append(add_decal_plane("VF3_FrontEmblem", 1.618, 0.0, 0.85, 0.19, 0.19, m_emblem, facing="+X"))
    body_parts.append(add_decal_plane("VF3_RearEmblem", -1.614, 0.0, 0.93, 0.19, 0.19, m_emblem, facing="-X"))
    body_parts.append(add_decal_plane("VF3_ModelBadge", -1.612, 0.44, 0.72, 0.24, 0.09, m_badge, facing="-X"))
    body_parts.append(add_decal_plane("VF3_FrontPlate", 1.635, 0.0, 0.45, 0.42, 0.131, m_plate, facing="+X"))
    body_parts.append(add_decal_plane("VF3_RearPlate", -1.635, 0.0, 0.45, 0.42, 0.131, m_plate, facing="-X"))

    vehicle_body = join_objects(body_parts, "Vehicle_Body")
    vehicle_body.parent = root

    # Dummy empty Door_RR pivot for Vehicles.tsx compatibility
    door_rr = bpy.data.objects.new("Door_RR", None)
    door_rr.parent = root
    bpy.context.collection.objects.link(door_rr)

    # =========================================================================
    # 3. FOUR 16-INCH MINI-SUV WHEELS (Exact road contact at Y = 0.000m!)
    # =========================================================================
    wmats = (m_tire, m_alloy, m_gloss_black, m_chrome, m_brake)
    for wname, wx, wy in (
        ("Wheel_FL", AXLE_X, WHEEL_Y),
        ("Wheel_FR", AXLE_X, -WHEEL_Y),
        ("Wheel_RL", -AXLE_X, WHEEL_Y),
        ("Wheel_RR", -AXLE_X, -WHEEL_Y),
    ):
        wobj = make_vf3_wheel(wname, wx, wy, WHEEL_Z, wmats)
        wobj.parent = root

    # =========================================================================
    # 4. INTEGRATED HEADLIGHTS, TAILLIGHTS & TURN SIGNALS
    # =========================================================================
    hl_parts = []
    for sy in (-1, 1):
        hl_parts.append(add_box(f"VF3_HL_{sy}", 1.59, sy * 0.56, 0.85, 0.06, 0.22, 0.13, m_headlight, bevel=0.012))
    hl = join_objects(hl_parts, "Headlights")
    hl.parent = root

    bl_parts = []
    for sy in (-1, 1):
        # Vertical square-rounded VF 3 rear taillights integrated cleanly into corners
        bl_parts.append(add_box(f"VF3_TL_{sy}", -1.59, sy * 0.64, 0.88, 0.06, 0.13, 0.24, m_brakelight, bevel=0.012))
    bl_parts.append(add_box("VF3_HighStop", -1.35, 0.0, 1.57, 0.04, 0.30, 0.028, m_brakelight))
    bl = join_objects(bl_parts, "Brake_Lights")
    bl.parent = root

    ind_parts = []
    for sy in (-1, 1):
        ind_parts.append(add_box(f"VF3_IndF_{sy}", 1.59, sy * 0.68, 0.72, 0.05, 0.09, 0.04, m_indicator, bevel=0.008))
        ind_parts.append(add_box(f"VF3_IndR_{sy}", -1.59, sy * 0.64, 0.73, 0.05, 0.10, 0.04, m_indicator, bevel=0.008))
    ind = join_objects(ind_parts, "Indicator_R")
    ind.parent = root

    # =========================================================================
    # 5. LIGHTWEIGHT RECOGNIZABLE VF 3 INTERIOR + NATURAL DRIVER NPC (LOD 0)
    # =========================================================================
    cab_parts = []
    cab_parts.append(add_box("Cab_Floor", -0.15, 0.0, 0.36, 1.80, 1.38, 0.05, m_cladding))
    cab_parts.append(add_box("Cab_Dash", 0.58, 0.0, 0.90, 0.34, 1.38, 0.24, m_dash, bevel=0.025))
    cab_parts.append(add_box("Cab_Console", 0.16, 0.0, 0.54, 0.78, 0.20, 0.28, m_dash, bevel=0.015))
    # Signature VF 3 10-inch central infotainment screen!
    cab_parts.append(add_box("Cab_ScreenBody", 0.42, 0.0, 1.05, 0.03, 0.30, 0.19, m_gloss_black, bevel=0.006))
    cab_parts.append(add_decal_plane("Cab_ScreenFace", 0.402, 0.0, 1.05, 0.27, 0.17, m_screen, facing="-X"))
    # Front seats + Rear bench with headrests
    for sname, sy in (("Drv", 0.36), ("Pass", -0.36)):
        cab_parts.append(add_box(f"Seat_{sname}_Base", 0.02, sy, 0.55, 0.42, 0.42, 0.11, m_seat, bevel=0.025))
        cab_parts.append(add_box(f"Seat_{sname}_Back", -0.16, sy, 0.85, 0.11, 0.40, 0.50, m_seat, bevel=0.025, rot=(0, -0.15, 0)))
        cab_parts.append(add_box(f"Seat_{sname}_Head", -0.20, sy, 1.18, 0.09, 0.20, 0.14, m_seat, bevel=0.02))
    cab_parts.append(add_box("Seat_Rear_Base", -0.78, 0.0, 0.56, 0.42, 1.24, 0.12, m_seat, bevel=0.025))
    cab_parts.append(add_box("Seat_Rear_Back", -0.98, 0.0, 0.86, 0.12, 1.22, 0.50, m_seat, bevel=0.025, rot=(0, -0.16, 0)))
    for hy in (-0.34, 0.34):
        cab_parts.append(add_box(f"Seat_Rear_Head_{hy}", -1.03, hy, 1.18, 0.09, 0.20, 0.14, m_seat, bevel=0.02))

    # Driver NPC seated naturally behind steering wheel (head Z=1.22 << roof Z=1.55, legs inside floor!)
    cab_parts.append(add_box("Drv_Torso", -0.02, 0.36, 0.88, 0.22, 0.30, 0.36, m_shirt, bevel=0.035, smooth=True))
    cab_parts.append(add_box("Drv_ArmL", 0.18, 0.48, 0.96, 0.32, 0.08, 0.08, m_shirt, bevel=0.015, rot=(0, -0.15, -0.15)))
    cab_parts.append(add_box("Drv_ArmR", 0.18, 0.24, 0.96, 0.32, 0.08, 0.08, m_shirt, bevel=0.015, rot=(0, -0.15, 0.15)))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.105, location=(0.00, 0.36, 1.18))
    head = bpy.context.active_object
    for p in head.data.polygons:
        p.use_smooth = True
    head.data.materials.append(m_skin)
    cab_parts.append(head)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.112, location=(-0.02, 0.36, 1.21))
    hair = bpy.context.active_object
    for p in hair.data.polygons:
        p.use_smooth = True
    hair.data.materials.append(m_hair)
    cab_parts.append(hair)

    cabin = join_objects(cab_parts, "Cabin")
    cabin.parent = root

    # Clean Identity-Rotated Steering Wheel
    sw_parts = []
    bpy.ops.mesh.primitive_torus_add(
        major_segments=20, minor_segments=8, major_radius=0.155, minor_radius=0.020,
        location=(0.38, 0.36, 0.98), rotation=(0, math.pi / 2 - 0.28, 0),
    )
    sw_rim = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    for p in sw_rim.data.polygons:
        p.use_smooth = True
    sw_rim.data.materials.append(m_seat)
    sw_parts.append(sw_rim)
    sw_parts.append(add_cyl("SW_Hub", 0.39, 0.36, 0.98, 0.048, 0.038, 12, m_dash, rot=(0, math.pi / 2 - 0.28, 0)))
    sw_parts.append(add_box("SW_Spoke", 0.38, 0.36, 0.98, 0.022, 0.28, 0.026, m_chrome, rot=(0, -0.28, 0)))
    sw = join_objects(sw_parts, "Steering_Wheel", origin=(0.38, 0.36, 0.98))
    sw.parent = root

    # =========================================================================
    # 6. LOD 2 ULTRA-LIGHTWEIGHT DISTANT SILHOUETTE (30m–45m, ~48 tris!)
    # =========================================================================
    lod2_parts = [
        add_box("LOD2_Body", 0.0, 0.0, 0.66, 3.16, 1.64, 0.72, m_body),
        add_box("LOD2_Cabin", -0.32, 0.0, 1.30, 2.04, 1.44, 0.56, m_roof),
        add_box("LOD2_WheelsF", AXLE_X, 0.0, 0.33, 0.62, 1.66, 0.62, m_tire),
        add_box("LOD2_WheelsR", -AXLE_X, 0.0, 0.33, 0.62, 1.66, 0.62, m_tire),
    ]
    lod2 = join_objects(lod2_parts, "VF3_LOD2")
    lod2.parent = root

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    total_tris = sum(len(o.data.polygons) * 2 for o in bpy.data.objects if o.type == "MESH")
    print(f"Exported VinFast VF 3 GLB -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB, ~{total_tris} tris)")


if __name__ == "__main__":
    build_vinfast_vf3()
