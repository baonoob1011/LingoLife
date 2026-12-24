"""
Headless Blender 5.2 script to build a clean, accurately proportioned,
smooth-shaded VinFast VF e34 Xanh SM Electric Taxi for LifeLingo 3D.

Coordinate system matching Vehicles.tsx:
  glTF local frame: +X forward, +Y up, +Z right/curb side, -Z left/driver side
  Blender Z-up:     +X forward, +Z up, -Y right/curb side, +Y left/driver side
  Vehicles.tsx places Vehicle_Root at Y = -0.02 -> wheel center Z = 0.355, radius 0.335 => tire bottom = 0.000m!

Dimensions (real VinFast VF e34 proportions):
  Length: 4.28m (X in [-2.14, +2.14])
  Width:  1.77m (Y in [-0.885, +0.885])
  Height: 1.61m (Z in [0.00, 1.61], roof taxi sign to 1.81m)
  Wheelbase: 2.68m (axles at X = +1.34 and X = -1.34)

Uses authentic unmodified official Xanh SM & VinFast SVG-rasterized textures from:
  assets/brands/xanhsm/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_xanhsm_taxi.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

BRAND_DIR = os.path.abspath("assets/brands/xanhsm/textures")
SIDE_LOGO_PNG = os.path.join(BRAND_DIR, "xanhsm-side-white.png")
ROOF_SIGN_PNG = os.path.join(BRAND_DIR, "xanhsm-roof-sign.png")
VINFAST_PNG = os.path.join(BRAND_DIR, "vinfast-emblem.png")
PLATE_PNG = os.path.join(BRAND_DIR, "license-plate.png")
DASH_SCREEN_PNG = os.path.join(BRAND_DIR, "dashboard-screen.png")

OUT_DIR = os.path.abspath("assets/blender/vehicles")
BLEND_OUT = os.path.join(OUT_DIR, "VinFast_VFe34_XanhSM.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/vehicles/xanh-sm-taxi.glb")
os.makedirs(OUT_DIR, exist_ok=True)

AXLE_X = 1.34
WHEEL_Y = 0.785
WHEEL_Z = 0.355
TIRE_R = 0.335
ARCH_R = 0.415  # 8cm radial clearance around tire => zero clipping even while steering!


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
    name,
    hex_color,
    roughness=0.4,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
    coat=0.0,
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
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(
    name,
    image_path,
    roughness=0.26,
    metallic=0.0,
    emissive_strength=0.25,
    transparent=False,
):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing required brand texture: {image_path}")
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


def add_quad_panel(name, p0, p1, p2, p3, mat, thickness=0.0, smooth=False):
    """Build a crisp flush quad (or thin extruded panel) directly from 4 exact 3D corners."""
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
        extruded_verts = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
        f.normal_update()
        bmesh.ops.translate(bm, verts=extruded_verts, vec=-f.normal * thickness)
    return finish_bmesh(name, bm, mat, smooth=smooth)


def add_swept_beam(name, p_start, p_end, width_y, depth_x, mat, smooth=True):
    """Build a clean, exact-endpoint pillar/trim beam connecting p_start to p_end with zero misalignment."""
    p0 = Vector(p_start)
    p1 = Vector(p_end)
    axis = (p1 - p0).normalized()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    side_u = axis.cross(ref).normalized()
    side_v = axis.cross(side_u).normalized()

    hw = width_y * 0.5
    hd = depth_x * 0.5
    offsets = [
        -side_u * hd - side_v * hw,
        side_u * hd - side_v * hw,
        side_u * hd + side_v * hw,
        -side_u * hd + side_v * hw,
    ]
    bm = bmesh.new()
    r0 = [bm.verts.new(p0 + o) for o in offsets]
    r1 = [bm.verts.new(p1 + o) for o in offsets]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(list(reversed(r0)))
    bm.faces.new(r1)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.008, segments=2, affect="EDGES", clamp_overlap=True)
    return finish_bmesh(name, bm, mat, smooth=smooth)


def add_decal_plane(name, cx, cy, cz, w, h, mat, facing="+X", tilt_y=0.0):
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
    if abs(tilt_y) > 1e-4:
        obj.rotation_euler = (0, tilt_y, 0)
        bpy.ops.object.transform_apply(rotation=True)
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
# PARAMETRIC SMOOTH CROSSOVER BODY & WHEEL ARCH FLARES (ZERO JAGGED EDGES!)
# ===========================================================================
def arch_height_at(x):
    """Exact smooth semicircular wheel arch cutout height over front & rear axles."""
    for ax in (-AXLE_X, AXLE_X):
        dx = abs(x - ax)
        if dx < ARCH_R:
            return WHEEL_Z + math.sqrt(max(0.0, ARCH_R * ARCH_R - dx * dx))
    return 0.28


def body_profile_at(x):
    """
    Smooth aerodynamic VinFast VF e34 crossover half-width & vertical profile at station X.
    Returns (w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, w_top, z_top).
    """
    # Longitudinal width taper at front nose (X > 1.55) and rear hatch (X < -1.55)
    if x > 1.55:
        t = min(1.0, (x - 1.55) / 0.59)
        taper = 1.0 - 0.26 * (t * t)
        z_belt = 0.99 - 0.26 * (t ** 1.5)
        z_top = 1.02 - 0.28 * (t ** 1.5)
        z_hip = 0.62 - 0.14 * (t * t)
    elif x < -1.55:
        t = min(1.0, (-1.55 - x) / 0.59)
        taper = 1.0 - 0.20 * (t * t)
        z_belt = 1.03 - 0.08 * (t * t)
        z_top = 1.05 - 0.08 * (t * t)
        z_hip = 0.64 - 0.06 * (t * t)
    else:
        taper = 1.0
        # Subtle upward crossover beltline wedge from front to rear
        u = (x + 1.55) / 3.10  # 0 at rear, 1 at front
        z_belt = 1.03 - 0.04 * u
        z_top = 1.05 - 0.03 * u
        z_hip = 0.64 - 0.02 * u

    z_bot = arch_height_at(x)
    # Slightly raise front/rear overhang clearance
    if x > 1.78:
        z_bot = max(z_bot, 0.28 + 0.14 * ((x - 1.78) / 0.36) ** 1.5)
    elif x < -1.78:
        z_bot = max(z_bot, 0.28 + 0.14 * ((-1.78 - x) / 0.36) ** 1.5)

    w_hip = 0.885 * taper
    w_belt = 0.825 * taper
    w_top = 0.72 * taper
    w_bot = 0.805 * taper

    # Ensure z_hip stays safely above wheel arch
    if z_bot > z_hip - 0.05:
        z_hip = min(z_belt - 0.06, z_bot + 0.06)
        w_bot = 0.845 * taper

    return (w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, w_top, z_top)


def build_lofted_side_panel(name, xs, sy, mat, thickness=0.055):
    """
    Build a continuous, smooth, curved crossover side body panel along X stations
    with exact wheel-arch cutouts and clean inward bevel thickness.
    """
    bm = bmesh.new()
    outer_cols = []
    inner_cols = []

    for x in xs:
        w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, _, _ = body_profile_at(x)
        # 5 smooth curve points from lower sill/arch up to beltline
        pts_yz = [
            (w_bot, z_bot),
            (w_hip * 0.985, z_bot + (z_hip - z_bot) * 0.45),
            (w_hip, z_hip),
            ((w_hip + w_belt) * 0.5 + 0.015, (z_hip + z_belt) * 0.52),
            (w_belt, z_belt),
        ]
        o_col = [bm.verts.new((x, sy * py, pz)) for py, pz in pts_yz]
        i_col = [bm.verts.new((x, sy * (py - thickness), pz)) for py, pz in pts_yz]
        outer_cols.append(o_col)
        inner_cols.append(i_col)

    m = len(outer_cols[0])
    for i in range(len(xs) - 1):
        for j in range(m - 1):
            if sy > 0:
                bm.faces.new((outer_cols[i][j], outer_cols[i + 1][j], outer_cols[i + 1][j + 1], outer_cols[i][j + 1]))
                bm.faces.new((inner_cols[i][j], inner_cols[i][j + 1], inner_cols[i + 1][j + 1], inner_cols[i + 1][j]))
            else:
                bm.faces.new((outer_cols[i][j], outer_cols[i][j + 1], outer_cols[i + 1][j + 1], outer_cols[i + 1][j]))
                bm.faces.new((inner_cols[i][j], inner_cols[i + 1][j], inner_cols[i + 1][j + 1], inner_cols[i][j + 1]))
        # Stitch top beltline & bottom arch/sill edges cleanly
        bm.faces.new((outer_cols[i][m - 1], outer_cols[i + 1][m - 1], inner_cols[i + 1][m - 1], inner_cols[i][m - 1]))
        bm.faces.new((outer_cols[i][0], inner_cols[i][0], inner_cols[i + 1][0], outer_cols[i + 1][0]))

    # Cap front and rear ends
    for end_i in (0, len(xs) - 1):
        for j in range(m - 1):
            bm.faces.new((outer_cols[end_i][j], outer_cols[end_i][j + 1], inner_cols[end_i][j + 1], inner_cols[end_i][j]))

    return finish_bmesh(name, bm, mat, smooth=True)


def build_closed_end_cap(name, xs, mat):
    """Build smooth sculpted front hood/nose or rear hatch deck spanning both sides."""
    bm = bmesh.new()
    rings = []
    for x in xs:
        w_bot, z_bot, w_hip, z_hip, w_belt, z_belt, w_top, z_top = body_profile_at(x)
        pts = [
            (-w_bot, z_bot),
            (-w_hip, z_hip),
            (-w_belt, z_belt),
            (-w_top * 0.62, z_top),
            (0.0, z_top + 0.025),
            (w_top * 0.62, z_top),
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


def build_smooth_wheel_arch_flare(name, ax, sy, mat):
    """
    Build a 100% clean, manifold semicircular crossover wheel-arch flare
    swept parametrically from -6 deg to 186 deg around the wheel center.
    ZERO deleted vertices, ZERO jagged edges!
    """
    bm = bmesh.new()
    segs = 22
    r_in = ARCH_R - 0.015
    r_out = ARCH_R + 0.048
    y_in = sy * 0.77
    y_mid = sy * 0.875
    y_out = sy * 0.892

    rings = []
    for i in range(segs + 1):
        ang = math.radians(-6.0 + 192.0 * (i / segs))
        ca = math.cos(ang)
        sa = math.sin(ang)
        # 4-point beveled cross-section of fender flare
        ring = [
            bm.verts.new((ax + r_in * ca, y_in, WHEEL_Z + r_in * sa)),
            bm.verts.new((ax + r_in * ca, y_out, WHEEL_Z + r_in * sa)),
            bm.verts.new((ax + r_out * ca, y_mid, WHEEL_Z + r_out * sa)),
            bm.verts.new((ax + r_out * ca, y_in, WHEEL_Z + r_out * sa)),
        ]
        rings.append(ring)

    for i in range(segs):
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finish_bmesh(name, bm, mat, smooth=True)


def build_wheel_well_liner(name, ax, sy, mat):
    """Curved dark inner wheel-well liner recessed cleanly behind the tire (no overlap!)."""
    bm = bmesh.new()
    segs = 18
    r = ARCH_R - 0.008
    y_inner = sy * 0.52
    y_outer = sy * 0.80
    rings = []
    for i in range(segs + 1):
        ang = math.radians(-8.0 + 196.0 * (i / segs))
        x = ax + r * math.cos(ang)
        z = WHEEL_Z + r * math.sin(ang)
        rings.append((bm.verts.new((x, y_inner, z)), bm.verts.new((x, y_outer, z))))
    for i in range(segs):
        bm.faces.new((rings[i][0], rings[i + 1][0], rings[i + 1][1], rings[i][1]))
    # Inner backing plate at y_inner so you never see through the car
    center = bm.verts.new((ax, y_inner, WHEEL_Z))
    for i in range(segs):
        bm.faces.new((center, rings[i][0], rings[i + 1][0]))
    return finish_bmesh(name, bm, mat, smooth=True)


def make_wheel(name, cx, cy, cz, mats):
    """Build a perfectly circular VinFast VF e34 18-inch machined alloy wheel + rounded rubber tire (R=WHEEL_Z=0.355m)."""
    m_tire, m_alloy, m_black_rim, m_chrome, m_brake = mats
    parts = []
    radius = cz  # Exact ground contact at Z = 0.0 (0.355m)

    # Perfectly circular rubber tire (cylinder rotated along Y, beveled sidewalls -> ZERO oval distortion!)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32,
        radius=radius,
        depth=0.21,
        location=(cx, cy, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    tire = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new()
    bm.from_mesh(tire.data)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.042, segments=3, affect="EDGES")
    bm.to_mesh(tire.data)
    bm.free()
    for p in tire.data.polygons:
        p.use_smooth = True
    tire.data.materials.append(m_tire)
    parts.append(tire)

    out_dir = 1.0 if cy > 0 else -1.0
    # Gloss-black alloy rim barrel & machined silver outer lip
    parts.append(add_cyl(f"{name}_Barrel", cx, cy, cz, 0.225, 0.216, 28, m_black_rim, rot=(math.pi / 2, 0, 0)))
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28,
        minor_segments=10,
        major_radius=0.22,
        minor_radius=0.014,
        location=(cx, cy + out_dir * 0.104, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    lip = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    for p in lip.data.polygons:
        p.use_smooth = True
    lip.data.materials.append(m_alloy)
    parts.append(lip)

    parts.append(add_cyl(f"{name}_Brake", cx, cy + out_dir * 0.035, cz, 0.145, 0.03, 20, m_brake, rot=(math.pi / 2, 0, 0)))

    # 5-twin-spoke machined silver VinFast alloy face (outward side, flush inside rim)
    out_y = cy + out_dir * 0.102
    parts.append(add_cyl(f"{name}_Hub", cx, out_y, cz, 0.048, 0.022, 18, m_chrome, rot=(math.pi / 2, 0, 0)))
    for k in range(5):
        ang = k * (2 * math.pi / 5)
        for off in (-0.12, 0.12):
            a = ang + off
            sx = cx + math.cos(a) * 0.118
            sz = cz + math.sin(a) * 0.118
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, out_y, sz))
            sp = bpy.context.active_object
            sp.scale = (0.155, 0.016, 0.020)
            sp.rotation_euler = (0, -a, 0)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            sp.data.materials.append(m_alloy)
            parts.append(sp)

    return join_objects(parts, name, origin=(cx, cy, cz))


def build_xanhsm_taxi():
    clear_scene()

    # Materials (clean automotive PBR)
    m_cyan = make_pbr_mat("XanhSM_CyanPaint", "#24B8BA", roughness=0.22, metallic=0.26, coat=0.65)
    m_cladding = make_pbr_mat("XanhSM_BlackCladding", "#181D24", roughness=0.62, metallic=0.05)
    m_gloss_black = make_pbr_mat("XanhSM_GlossBlack", "#10161D", roughness=0.16, metallic=0.18, coat=0.45)
    m_chrome = make_pbr_mat("XanhSM_Chrome", "#DFE7EF", roughness=0.15, metallic=0.92)
    m_alloy = make_pbr_mat("XanhSM_Alloy", "#CFD9E3", roughness=0.22, metallic=0.88)
    m_tire = make_pbr_mat("XanhSM_Tire", "#15181C", roughness=0.84)
    m_brake = make_pbr_mat("XanhSM_BrakeDisc", "#64748B", roughness=0.36, metallic=0.75)
    # Lightweight automotive tinted glass (NOT flat black — subtle cyan/slate reflection)
    m_glass = make_pbr_mat("Glass_Tinted", "#1F3947", roughness=0.10, metallic=0.15, alpha=0.46)
    m_leather = make_pbr_mat("XanhSM_SeatLeather", "#202730", roughness=0.56)
    m_seat_trim = make_pbr_mat("XanhSM_SeatAccent", "#24B8BA", roughness=0.45)
    m_dash = make_pbr_mat("XanhSM_Dashboard", "#1A212A", roughness=0.62)
    m_belt = make_pbr_mat("XanhSM_SeatBelt", "#10141A", roughness=0.75)
    m_skin = make_pbr_mat("Driver_Skin", "#E2B28B", roughness=0.68)
    m_hair = make_pbr_mat("Driver_Hair", "#1E1917", roughness=0.72)
    m_uniform = make_pbr_mat("Driver_XanhSMShirt", "#168B8E", roughness=0.62)

    # Dynamic lamp materials (cloned & animated by Vehicles.tsx!)
    m_headlight = make_pbr_mat("Lamp_Headlight", "#F4FAFF", roughness=0.12, emission_hex="#FFFFFF", emission_strength=1.35)
    m_brakelight = make_pbr_mat("Lamp_Brake", "#DC2626", roughness=0.16, emission_hex="#EF4444", emission_strength=0.65)
    m_indicator = make_pbr_mat("Lamp_Indicator", "#F59E0B", roughness=0.18, emission_hex="#FBBF24", emission_strength=0.25)

    # Authentic Brand Textures (never redrawn or approximated!)
    m_side_logo = make_textured_mat("XanhSM_SideLogo", SIDE_LOGO_PNG, roughness=0.24, emissive_strength=0.18, transparent=True)
    m_roof_sign = make_textured_mat("XanhSM_RoofSign", ROOF_SIGN_PNG, roughness=0.22, emissive_strength=0.95)
    m_vinfast = make_textured_mat("VinFast_Emblem", VINFAST_PNG, roughness=0.16, metallic=0.70, emissive_strength=0.55, transparent=True)
    m_plate = make_textured_mat("XanhSM_Plate", PLATE_PNG, roughness=0.35, emissive_strength=0.18)
    m_dash_screen = make_textured_mat("XanhSM_DashScreen", DASH_SCREEN_PNG, roughness=0.18, emissive_strength=0.85)

    root = bpy.data.objects.new("Vehicle_Root", None)
    bpy.context.collection.objects.link(root)

    # =========================================================================
    # 1. CONTINUOUS SCULPTED VINFAST VF e34 CROSSOVER BODY
    # =========================================================================
    body_parts = []

    # Dense X stations around wheel arches (-1.34, +1.34) for razor-smooth semicircular cutouts
    xs_full = [
        -2.14, -2.02, -1.86, -1.755, -1.71, -1.62, -1.49, -1.34, -1.19, -1.06, -0.97, -0.925,
        -0.70, -0.35, -0.04, 0.35, 0.72,
        0.925, 0.97, 1.06, 1.19, 1.34, 1.49, 1.62, 1.71, 1.755, 1.88, 2.02, 2.14,
    ]
    # Left full continuous side (Y > 0)
    body_parts.append(build_lofted_side_panel("VFe34_SideLeft", xs_full, +1.0, m_cyan))

    # Right side split cleanly at Door_RR opening (X in [-0.92, -0.04]) so animated door is 100% flush!
    xs_right_rear = [x for x in xs_full if x <= -0.92]
    xs_right_front = [x for x in xs_full if x >= -0.04]
    body_parts.append(build_lofted_side_panel("VFe34_SideRightRear", xs_right_rear, -1.0, m_cyan))
    body_parts.append(build_lofted_side_panel("VFe34_SideRightFront", xs_right_front, -1.0, m_cyan))

    # Sculpted Front Hood/Nose (X in [0.96, 2.14]) & Rear Hatch/Deck (X in [-2.14, -1.06])
    body_parts.append(build_closed_end_cap("VFe34_FrontNose", [0.96, 1.18, 1.45, 1.72, 1.94, 2.07, 2.14], m_cyan))
    body_parts.append(build_closed_end_cap("VFe34_RearHatch", [-2.14, -2.06, -1.94, -1.78, -1.55, -1.32, -1.10], m_cyan))

    # Underbody floor pan & clean lower rocker cladding between arches
    body_parts.append(add_box("VFe34_Underbody", 0.0, 0.0, 0.30, 3.65, 1.56, 0.08, m_cladding))
    for sy in (-1, 1):
        body_parts.append(add_box(f"VFe34_Rocker_{sy}", 0.0, sy * 0.815, 0.275, 1.88, 0.08, 0.09, m_cladding, bevel=0.015))
        # Parametric smooth semicircular wheel arch flares + recessed inner wheel-well liners
        for ax in (-AXLE_X, AXLE_X):
            body_parts.append(build_smooth_wheel_arch_flare(f"VFe34_Arch_{ax}_{sy}", ax, sy, m_cladding))
            body_parts.append(build_wheel_well_liner(f"VFe34_Well_{ax}_{sy}", ax, sy, m_cladding))

    # Clean, proportional Front & Rear Lower Valances + Silver Skid Plates (NO oversized black blobs!)
    body_parts.append(add_box("VFe34_FrontGrille", 2.10, 0.0, 0.58, 0.08, 0.92, 0.14, m_gloss_black, bevel=0.015))
    body_parts.append(add_box("VFe34_FrontLowerValance", 2.06, 0.0, 0.36, 0.16, 1.32, 0.14, m_cladding, bevel=0.02, smooth=True))
    body_parts.append(add_box("VFe34_FrontSkid", 2.10, 0.0, 0.29, 0.10, 0.86, 0.05, m_alloy, bevel=0.01))

    body_parts.append(add_box("VFe34_RearLowerValance", -2.06, 0.0, 0.37, 0.16, 1.36, 0.15, m_cladding, bevel=0.02, smooth=True))
    body_parts.append(add_box("VFe34_RearSkid", -2.10, 0.0, 0.29, 0.10, 0.90, 0.055, m_alloy, bevel=0.01))
    # Subtle rear license plate recess frame
    body_parts.append(add_box("VFe34_RearPlateRecess", -2.12, 0.0, 0.64, 0.04, 0.50, 0.17, m_gloss_black, bevel=0.008))

    # =========================================================================
    # 2. EXACT VERTEX-MATCHED GREENHOUSE, ROOF, PILLARS & FLUSH WINDOWS
    #    Every pillar & window shares exact corner anchors -> ZERO floating edges!
    # =========================================================================
    # Anchor points per side (sy = +1 left, -1 right):
    def anchors(sy):
        return {
            "A_bot": (1.06, sy * 0.805, 0.99),
            "A_top": (0.56, sy * 0.645, 1.56),
            "B_bot": (-0.04, sy * 0.822, 1.00),
            "B_top": (-0.06, sy * 0.660, 1.60),
            "C_bot": (-0.94, sy * 0.818, 1.02),
            "C_top": (-0.98, sy * 0.652, 1.59),
            "D_bot": (-1.78, sy * 0.745, 1.03),
            "D_top": (-1.54, sy * 0.610, 1.54),
        }

    # Smooth arched Crossover Roof Panel spanning exact A_top -> B_top -> C_top -> D_top!
    bm_roof = bmesh.new()
    roof_stations = [
        (0.56, 0.645, 1.56, 1.59),
        (0.25, 0.658, 1.59, 1.62),
        (-0.06, 0.660, 1.60, 1.63),
        (-0.52, 0.658, 1.60, 1.63),
        (-0.98, 0.652, 1.59, 1.62),
        (-1.28, 0.635, 1.57, 1.60),
        (-1.54, 0.610, 1.54, 1.57),
    ]
    r_rings = []
    for rx, rw, rz_edge, rz_mid in roof_stations:
        pts = [
            (-rw, rz_edge - 0.045),
            (-rw, rz_edge),
            (-rw * 0.55, rz_mid),
            (0.0, rz_mid + 0.012),
            (rw * 0.55, rz_mid),
            (rw, rz_edge),
            (rw, rz_edge - 0.045),
            (0.0, rz_edge - 0.05),
        ]
        r_rings.append([bm_roof.verts.new((rx, y, z)) for y, z in pts])
    rn = len(r_rings[0])
    for i in range(len(r_rings) - 1):
        for j in range(rn):
            jn = (j + 1) % rn
            bm_roof.faces.new((r_rings[i][j], r_rings[i + 1][j], r_rings[i + 1][jn], r_rings[i][jn]))
    bm_roof.faces.new(list(reversed(r_rings[0])))
    bm_roof.faces.new(r_rings[-1])
    body_parts.append(finish_bmesh("VFe34_Roof", bm_roof, m_cyan, smooth=True))

    # Integrated Rear Roof Spoiler + Shark-fin Antenna + Aluminum Roof Rails
    body_parts.append(add_box("VFe34_Spoiler", -1.62, 0.0, 1.55, 0.24, 1.24, 0.05, m_gloss_black, bevel=0.014, smooth=True))
    body_parts.append(add_box("VFe34_SharkFin", -1.24, 0.0, 1.64, 0.16, 0.036, 0.075, m_gloss_black, bevel=0.008))
    for sy in (-1, 1):
        body_parts.append(add_box(f"VFe34_RoofRail_{sy}", -0.48, sy * 0.59, 1.625, 1.82, 0.036, 0.034, m_chrome, bevel=0.008))

    # Pillars, window trim rails, and flush glass panels on both sides
    AL = anchors(+1)
    AR = anchors(-1)
    for sy, A in ((+1, AL), (-1, AR)):
        # A-pillar (cyan outer) + B-pillar (gloss black) + C/D-pillar (cyan + gloss black trim)
        body_parts.append(add_swept_beam(f"VFe34_APillar_{sy}", A["A_bot"], A["A_top"], 0.065, 0.085, m_cyan))
        body_parts.append(add_swept_beam(f"VFe34_BPillar_{sy}", A["B_bot"], A["B_top"], 0.050, 0.095, m_gloss_black))
        body_parts.append(add_swept_beam(f"VFe34_CPillar_{sy}", A["C_bot"], A["C_top"], 0.048, 0.075, m_gloss_black))
        body_parts.append(add_swept_beam(f"VFe34_DPillar_{sy}", A["D_bot"], A["D_top"], 0.070, 0.140, m_cyan))
        # Upper window frame trim along roof edge
        body_parts.append(add_swept_beam(f"VFe34_TrimAB_{sy}", A["A_top"], A["B_top"], 0.045, 0.045, m_gloss_black))
        body_parts.append(add_swept_beam(f"VFe34_TrimBC_{sy}", A["B_top"], A["C_top"], 0.045, 0.045, m_gloss_black))
        body_parts.append(add_swept_beam(f"VFe34_TrimCD_{sy}", A["C_top"], A["D_top"], 0.045, 0.045, m_gloss_black))
        # Beltline chrome/black window sill trim
        body_parts.append(add_swept_beam(f"VFe34_SillAB_{sy}", A["A_bot"], A["B_bot"], 0.036, 0.036, m_gloss_black))
        body_parts.append(add_swept_beam(f"VFe34_SillCD_{sy}", A["C_bot"], A["D_bot"], 0.036, 0.036, m_gloss_black))
        if sy > 0:
            body_parts.append(add_swept_beam("VFe34_SillBC_L", A["B_bot"], A["C_bot"], 0.036, 0.036, m_gloss_black))

        # Front door glass (both sides) + Rear quarter glass (both sides) + Left rear door glass
        inset = -sy * 0.015
        def shift_y(pt):
            return (pt[0], pt[1] + inset, pt[2])

        body_parts.append(
            add_quad_panel(
                f"VFe34_WinFront_{sy}",
                shift_y(A["B_bot"]), shift_y(A["A_bot"]), shift_y(A["A_top"]), shift_y(A["B_top"]),
                m_glass, thickness=0.014,
            )
        )
        body_parts.append(
            add_quad_panel(
                f"VFe34_WinQuarter_{sy}",
                shift_y(A["D_bot"]), shift_y(A["C_bot"]), shift_y(A["C_top"]), shift_y(A["D_top"]),
                m_glass, thickness=0.014,
            )
        )
        if sy > 0:
            body_parts.append(
                add_quad_panel(
                    "VFe34_WinRearL",
                    shift_y(A["C_bot"]), shift_y(A["B_bot"]), shift_y(A["B_top"]), shift_y(A["C_top"]),
                    m_glass, thickness=0.014,
                )
            )

    # Flush Front Windshield & Rear Hatch Glass spanning exact left-to-right A & D anchors!
    body_parts.append(
        add_quad_panel(
            "VFe34_Windshield",
            AR["A_bot"], AL["A_bot"], AL["A_top"], AR["A_top"],
            m_glass, thickness=0.018,
        )
    )
    body_parts.append(
        add_quad_panel(
            "VFe34_RearGlass",
            AL["D_bot"], AR["D_bot"], AR["D_top"], AL["D_top"],
            m_glass, thickness=0.018,
        )
    )
    # Windshield & rear glass top/bottom black frame headers
    body_parts.append(add_swept_beam("VFe34_WS_Top", AR["A_top"], AL["A_top"], 0.045, 0.045, m_gloss_black))
    body_parts.append(add_swept_beam("VFe34_RG_Top", AL["D_top"], AR["D_top"], 0.045, 0.045, m_gloss_black))

    # Side Mirrors (attached cleanly to front door shoulder near A-pillar)
    for sy in (-1, 1):
        body_parts.append(add_box(f"VFe34_MirrorStem_{sy}", 0.78, sy * 0.86, 1.01, 0.07, 0.11, 0.04, m_gloss_black, bevel=0.008))
        body_parts.append(add_box(f"VFe34_MirrorCap_{sy}", 0.76, sy * 0.94, 1.04, 0.12, 0.14, 0.085, m_cyan, bevel=0.022, smooth=True))

    # Chrome Door Handles
    body_parts.append(add_box("VFe34_Handle_FL", 0.12, 0.875, 0.86, 0.15, 0.028, 0.034, m_chrome, bevel=0.007))
    body_parts.append(add_box("VFe34_Handle_FR", 0.12, -0.875, 0.86, 0.15, 0.028, 0.034, m_chrome, bevel=0.007))
    body_parts.append(add_box("VFe34_Handle_RL", -0.78, 0.875, 0.87, 0.15, 0.028, 0.034, m_chrome, bevel=0.007))

    # Authentic VinFast V Emblems (Front nose + Rear hatch — bright chrome, flush!)
    body_parts.append(add_decal_plane("VFe34_FrontVinFastV", 2.148, 0.0, 0.72, 0.21, 0.21, m_vinfast, facing="+X", tilt_y=-0.12))
    body_parts.append(add_decal_plane("VFe34_RearVinFastV", -2.148, 0.0, 0.90, 0.21, 0.21, m_vinfast, facing="-X", tilt_y=0.08))

    # Authentic Vietnamese Yellow Commercial License Plates (30K-888.68, 3.2:1 ratio)
    body_parts.append(add_decal_plane("VFe34_FrontPlate", 2.152, 0.0, 0.43, 0.44, 0.1375, m_plate, facing="+X"))
    body_parts.append(add_decal_plane("VFe34_RearPlate", -2.145, 0.0, 0.64, 0.44, 0.1375, m_plate, facing="-X"))

    # Authentic Xanh SM Side Logos (flush on curved doors, non-mirrored on both sides, 3.2:1 ratio!)
    body_parts.append(add_decal_plane("VFe34_SideLogo_L", 0.04, 0.890, 0.64, 1.24, 0.3875, m_side_logo, facing="+Y"))
    body_parts.append(add_decal_plane("VFe34_SideLogo_FR", 0.42, -0.890, 0.64, 0.86, 0.26875, m_side_logo, facing="-Y"))

    vehicle_body = join_objects(body_parts, "Vehicle_Body")
    vehicle_body.parent = root

    # =========================================================================
    # 3. FLUSH ANIMATED REAR-RIGHT PASSENGER DOOR (Door_RR)
    #    Uses the EXACT same curved body profile as SideRight -> 100% flush when closed!
    # =========================================================================
    door_parts = []
    door_parts.append(build_lofted_side_panel("DoorRR_Body", [-0.92, -0.62, -0.32, -0.04], -1.0, m_cyan, thickness=0.055))
    door_parts.append(add_swept_beam("DoorRR_SillTrim", AR["B_bot"], AR["C_bot"], 0.036, 0.036, m_gloss_black))
    door_parts.append(
        add_quad_panel(
            "DoorRR_Glass",
            (AR["C_bot"][0], AR["C_bot"][1] + 0.015, AR["C_bot"][2]),
            (AR["B_bot"][0], AR["B_bot"][1] + 0.015, AR["B_bot"][2]),
            (AR["B_top"][0], AR["B_top"][1] + 0.015, AR["B_top"][2]),
            (AR["C_top"][0], AR["C_top"][1] + 0.015, AR["C_top"][2]),
            m_glass, thickness=0.014,
        )
    )
    door_parts.append(add_box("DoorRR_Handle", -0.78, -0.878, 0.87, 0.15, 0.028, 0.034, m_chrome, bevel=0.007))
    door_parts.append(add_decal_plane("DoorRR_Logo", -0.48, -0.890, 0.64, 0.72, 0.225, m_side_logo, facing="-Y"))
    door_rr = join_objects(door_parts, "Door_RR", origin=(-0.04, -0.855, 0.46))
    door_rr.parent = root

    # =========================================================================
    # 4. FOUR PERFECTLY ALIGNED VINFAST VF e34 WHEELS (Contact road at Y = 0.000m!)
    # =========================================================================
    wheel_mats = (m_tire, m_alloy, m_gloss_black, m_chrome, m_brake)
    for wname, wx, wy in (
        ("Wheel_FL", AXLE_X, WHEEL_Y),
        ("Wheel_FR", AXLE_X, -WHEEL_Y),
        ("Wheel_RL", -AXLE_X, WHEEL_Y),
        ("Wheel_RR", -AXLE_X, -WHEEL_Y),
    ):
        wobj = make_wheel(wname, wx, wy, WHEEL_Z, wheel_mats)
        wobj.parent = root

    # =========================================================================
    # 5. FLUSH INTEGRATED VINFAST SIGNATURE LED LIGHTING (ZERO FLOATING LIGHTS!)
    # =========================================================================
    # Front LED Headlights + V-wing DRLs integrated flush into nose curvature
    hl_parts = []
    for sy in (-1, 1):
        hl_parts.append(add_box(f"HL_Main_{sy}", 2.06, sy * 0.56, 0.64, 0.11, 0.24, 0.075, m_headlight, bevel=0.015))
        hl_parts.append(
            add_swept_beam(
                f"HL_VWing_{sy}",
                (2.155, sy * 0.10, 0.72),
                (2.07, sy * 0.63, 0.78),
                0.028, 0.032, m_headlight,
            )
        )
    headlights = join_objects(hl_parts, "Headlights")
    headlights.parent = root

    # Rear VinFast full-width V-wing LED Taillight Bar integrated flush into rear hatch!
    bl_parts = []
    for sy in (-1, 1):
        bl_parts.append(
            add_swept_beam(
                f"BL_Wing_{sy}",
                (-2.156, sy * 0.11, 0.90),
                (-2.085, sy * 0.70, 0.955),
                0.042, 0.040, m_brakelight,
            )
        )
        # Corner wraparound taillight housing flush with rear fender
        bl_parts.append(add_box(f"BL_Corner_{sy}", -2.02, sy * 0.73, 0.945, 0.14, 0.10, 0.065, m_brakelight, bevel=0.012))
    # High-mount LED stop lamp integrated into rear roof spoiler
    bl_parts.append(add_box("BL_HighStop", -1.735, 0.0, 1.545, 0.03, 0.36, 0.028, m_brakelight))
    brake_lights = join_objects(bl_parts, "Brake_Lights")
    brake_lights.parent = root

    # Flush Integrated Turn Signal Indicators (recessed inside light housings — NO floating orange blocks!)
    ind_parts = []
    for sy in (-1, 1):
        ind_parts.append(add_box(f"Ind_Front_{sy}", 2.04, sy * 0.67, 0.57, 0.06, 0.10, 0.035, m_indicator, bevel=0.008))
        ind_parts.append(add_box(f"Ind_Mirror_{sy}", 0.79, sy * 0.95, 1.03, 0.03, 0.10, 0.018, m_indicator))
        ind_parts.append(add_box(f"Ind_Rear_{sy}", -2.04, sy * 0.68, 0.89, 0.05, 0.10, 0.032, m_indicator, bevel=0.008))
    indicators = join_objects(ind_parts, "Indicator_R")
    indicators.parent = root

    # =========================================================================
    # 6. SLEEK AERODYNAMIC ILLUMINATED XANH SM ROOF TAXI SIGN (Taxi_Sign)
    # =========================================================================
    sign_parts = []
    sign_parts.append(add_box("TaxiSign_Base", -0.10, 0.0, 1.635, 0.22, 0.64, 0.032, m_gloss_black, bevel=0.008))
    sign_parts.append(add_box("TaxiSign_Body", -0.10, 0.0, 1.725, 0.19, 0.60, 0.155, m_cyan, bevel=0.022, smooth=True))
    sign_parts.append(add_decal_plane("TaxiSign_Front", -0.001, 0.0, 1.725, 0.56, 0.14, m_roof_sign, facing="+X"))
    sign_parts.append(add_decal_plane("TaxiSign_Rear", -0.199, 0.0, 1.725, 0.56, 0.14, m_roof_sign, facing="-X"))
    taxi_sign = join_objects(sign_parts, "Taxi_Sign", origin=(-0.10, 0.0, 1.635))
    taxi_sign.parent = root

    # =========================================================================
    # 7. LIGHTWEIGHT INTERIOR (Cabin + Steering_Wheel, distance-culled at 12m!)
    # =========================================================================
    cabin_parts = []
    cabin_parts.append(add_box("Cab_Floor", -0.12, 0.0, 0.35, 2.15, 1.44, 0.05, m_cladding))
    cabin_parts.append(add_box("Cab_Console", 0.28, 0.0, 0.56, 1.12, 0.24, 0.34, m_dash, bevel=0.02))
    cabin_parts.append(add_box("Cab_ConsoleTrim", 0.28, 0.0, 0.74, 0.88, 0.20, 0.02, m_chrome))
    cabin_parts.append(add_box("Cab_DashMain", 0.94, 0.0, 0.90, 0.40, 1.44, 0.26, m_dash, bevel=0.03, smooth=True))
    cabin_parts.append(add_box("Cab_DashTrim", 0.74, 0.0, 0.90, 0.04, 1.38, 0.032, m_seat_trim))
    cabin_parts.append(add_decal_plane("Cab_DigitalScreens", 0.72, 0.18, 0.96, 0.64, 0.24, m_dash_screen, facing="-X"))
    cabin_parts.append(add_box("Cab_RearMirror", 0.62, 0.0, 1.42, 0.04, 0.22, 0.06, m_gloss_black, bevel=0.01))

    # Front Seats + Rear Bench + Driver Maya
    for sname, sy in (("Driver", 0.39), ("Pass", -0.39)):
        cabin_parts.append(add_box(f"Seat_{sname}_Base", 0.24, sy, 0.54, 0.46, 0.44, 0.12, m_leather, bevel=0.03, smooth=True))
        cabin_parts.append(add_box(f"Seat_{sname}_Back", 0.04, sy, 0.84, 0.12, 0.42, 0.52, m_leather, bevel=0.03, rot=(0, -0.18, 0), smooth=True))
        cabin_parts.append(add_box(f"Seat_{sname}_Head", -0.01, sy, 1.17, 0.10, 0.22, 0.15, m_leather, bevel=0.022, smooth=True))
        cabin_parts.append(add_box(f"Seat_{sname}_Stripe", 0.10, sy, 0.86, 0.02, 0.34, 0.038, m_seat_trim))
        cabin_parts.append(add_box(f"Seat_{sname}_Belt", 0.02, sy + (0.19 if sy > 0 else -0.19), 0.90, 0.02, 0.038, 0.52, m_belt, rot=(0, -0.18, 0)))

    cabin_parts.append(add_box("Seat_Rear_Base", -0.66, 0.0, 0.56, 0.48, 1.34, 0.13, m_leather, bevel=0.03, smooth=True))
    cabin_parts.append(add_box("Seat_Rear_Back", -0.90, 0.0, 0.87, 0.13, 1.32, 0.54, m_leather, bevel=0.03, rot=(0, -0.20, 0), smooth=True))
    for hy in (-0.40, 0.0, 0.40):
        cabin_parts.append(add_box(f"Seat_Rear_Head_{hy}", -0.96, hy, 1.20, 0.10, 0.21, 0.15, m_leather, bevel=0.022, smooth=True))

    # Driver Maya in Xanh SM cyan uniform
    cabin_parts.append(add_box("Maya_Torso", 0.20, 0.39, 0.87, 0.23, 0.32, 0.36, m_uniform, bevel=0.04, smooth=True))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.11, location=(0.22, 0.39, 1.16))
    head = bpy.context.active_object
    for p in head.data.polygons:
        p.use_smooth = True
    head.data.materials.append(m_skin)
    cabin_parts.append(head)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.118, location=(0.20, 0.39, 1.19))
    hair = bpy.context.active_object
    for p in hair.data.polygons:
        p.use_smooth = True
    hair.data.materials.append(m_hair)
    cabin_parts.append(hair)

    cabin = join_objects(cabin_parts, "Cabin")
    cabin.parent = root

    # Clean Identity-Rotated Steering Wheel (geometry tilted in local space!)
    sw_parts = []
    bpy.ops.mesh.primitive_torus_add(
        major_segments=22, minor_segments=8, major_radius=0.16, minor_radius=0.021,
        location=(0.69, 0.39, 1.00), rotation=(0, math.pi / 2 - 0.30, 0),
    )
    sw_rim = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    for p in sw_rim.data.polygons:
        p.use_smooth = True
    sw_rim.data.materials.append(m_leather)
    sw_parts.append(sw_rim)
    sw_parts.append(add_cyl("SW_Hub", 0.70, 0.39, 1.00, 0.052, 0.042, 14, m_dash, rot=(0, math.pi / 2 - 0.30, 0)))
    sw_parts.append(add_box("SW_SpokeH", 0.69, 0.39, 1.00, 0.024, 0.29, 0.028, m_chrome, rot=(0, -0.30, 0)))
    sw_parts.append(add_box("SW_SpokeV", 0.67, 0.39, 0.92, 0.024, 0.032, 0.13, m_chrome, rot=(0, -0.30, 0)))
    steering_wheel = join_objects(sw_parts, "Steering_Wheel", origin=(0.69, 0.39, 1.00))
    steering_wheel.parent = root

    # Save Blender source & export optimized GLB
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
    print(f"Exported repaired VinFast VF e34 Xanh SM GLB -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB, ~{total_tris} tris)")


if __name__ == "__main__":
    build_xanhsm_taxi()
