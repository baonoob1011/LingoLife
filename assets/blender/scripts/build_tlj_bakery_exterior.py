"""
LifeLingo 3D — Tous les Jours Bakery Exterior Generator (Blender 5.2+)
EXTERIOR ONLY — replaces src/fe/public/assets/3d/previews/bakery-exterior.glb
while preserving building ID ('bakery'), footprint, entrance, interior & gameplay.

Uses the authentic official Tous les Jours logos downloaded directly from https://www.tljus.com/:
  - tlj-logo-green.png (1080x437, aspect 2.4714:1)
  - tlj-logo-white.png (800x214, aspect 3.7383:1)
Zero redrawing or procedural logo approximation; shared Image Textures & reusable bakery product meshes.

Exact local Blender coordinate footprint matching original bakery-exterior.glb:
  X in [-4.42, +4.42]    (Width 8.84m, centered at X=0)
  Y in [-1.262, +10.239] (Front wall at Y=-0.38, front faces -Y in Blender = +Z South in Three.js)
  Z in [0.00, +8.445]    (2-story French-Korean Artisan Bakery architecture)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "tous-les-jours")
LOGO_GREEN_PNG = os.path.join(BRAND_DIR, "logo", "tlj-logo-green.png")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_GLB = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "bakery-exterior.glb")
OUT_BLEND = os.path.join(REPO_ROOT, "assets", "blender", "buildings", "Tous_les_Jours_Exterior.blend")

X_MIN = -4.42
X_MAX = 4.42
Y_FRONT_LIMIT = -1.24
Y_FRONT_WALL = -0.38
Y_BACK = 10.239
Z_MAX = 8.445

LOGO_GREEN_ASPECT = 1080.0 / 437.0  # Exact 2.4714:1 official ratio


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def make_pbr_mat(name, color, roughness=0.50, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_image_mat(name, filepath, roughness=0.32, metallic=0.0, use_alpha=False, emissive_strength=0.36):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required Tous les Jours texture not found: {filepath}")
    img = bpy.data.images.load(filepath, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    if use_alpha:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def add_box(name, col, mat, x0, x1, y0, y1, z0, z1, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    v0 = bm.verts.new((x0, y0, z0))
    v1 = bm.verts.new((x1, y0, z0))
    v2 = bm.verts.new((x1, y1, z0))
    v3 = bm.verts.new((x0, y1, z0))
    v4 = bm.verts.new((x0, y0, z1))
    v5 = bm.verts.new((x1, y0, z1))
    v6 = bm.verts.new((x1, y1, z1))
    v7 = bm.verts.new((x0, y1, z1))

    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v4, v5, v6, v7))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v2, v3, v7, v6))
    bm.faces.new((v1, v2, v6, v5))
    bm.faces.new((v3, v0, v4, v7))

    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_front_quad(name, col, mat, x_min, x_max, y, z_min, z_max):
    """Creates a -Y-facing quad (front facing +Z South in Three.js) with upright non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((x_min, y, z_min))
    v1 = bm.verts.new((x_max, y, z_min))
    v2 = bm.verts.new((x_max, y, z_max))
    v3 = bm.verts.new((x_min, y, z_max))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_side_quad(name, col, mat, x, y_min, y_max, z_min, z_max, face_plus_x=True):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    if face_plus_x:
        v0 = bm.verts.new((x, y_min, z_min))
        v1 = bm.verts.new((x, y_max, z_min))
        v2 = bm.verts.new((x, y_max, z_max))
        v3 = bm.verts.new((x, y_min, z_max))
    else:
        v0 = bm.verts.new((x, y_max, z_min))
        v1 = bm.verts.new((x, y_min, z_min))
        v2 = bm.verts.new((x, y_min, z_max))
        v3 = bm.verts.new((x, y_max, z_max))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, col, mat, cx, cy, z0, z1, r1, r2=None, segments=12):
    if r2 is None:
        r2 = r1
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r1, radius2=r2, depth=(z1 - z0)
    )
    for v in bm.verts:
        v.co.x += cx
        v.co.y += cy
        v.co.z += (z0 + z1) * 0.5
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def make_croissant_mesh(name, mat):
    """Creates a reusable sculpted crescent croissant mesh (tapered curved segments, NOT a box/sphere)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = 7
    ring_verts = []
    segs = 6
    for i in range(rings):
        t = (i / (rings - 1)) * 2.0 - 1.0  # -1..+1
        angle = t * 1.15
        radius_arc = 0.095
        cx = math.sin(angle) * radius_arc
        cy = (1.0 - math.cos(angle)) * radius_arc * 0.7
        r = 0.036 * (1.0 - 0.68 * (t * t)) + 0.008
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            vx = cx + math.cos(angle) * math.cos(a) * r * 0.7
            vy = cy + math.sin(angle) * math.cos(a) * r * 0.7
            vz = math.sin(a) * r * 0.78 + r * 0.78
            ring.append(bm.verts.new((vx, vy, vz)))
        ring_verts.append(ring)
    for i in range(rings - 1):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    bm.faces.new(ring_verts[0][::-1])
    bm.faces.new(ring_verts[-1])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


def make_donut_mesh(name, mat):
    """Creates a reusable low-poly torus donut mesh."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    maj_segs, min_segs = 10, 6
    R, r = 0.055, 0.024
    rings = []
    for i in range(maj_segs):
        u = (i / maj_segs) * math.tau
        ring = []
        for j in range(min_segs):
            v = (j / min_segs) * math.tau
            px = (R + r * math.cos(v)) * math.cos(u)
            py = (R + r * math.cos(v)) * math.sin(u)
            pz = r * math.sin(v) + r
            ring.append(bm.verts.new((px, py, pz)))
        rings.append(ring)
    for i in range(maj_segs):
        r0, r1 = rings[i], rings[(i + 1) % maj_segs]
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            bm.faces.new((r0[j], r0[nj], r1[nj], r1[j]))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


def make_baguette_mesh(name, mat):
    """Creates a reusable elongated tapered French baguette mesh."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.036, radius2=0.032, depth=0.44)
    for v in bm.verts:
        # Taper ends softly
        t = abs(v.co.z) / 0.22
        if t > 0.7:
            v.co.x *= 0.65
            v.co.y *= 0.65
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


def place_shared(name, col, mesh, loc, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    link_obj(obj, col)
    return obj


def build_tlj_bakery():
    clear_scene()
    col_shell = ensure_collection("TLJ_Shell")
    col_facade = ensure_collection("TLJ_Facade")
    col_signage = ensure_collection("TLJ_Signage")
    col_bread = ensure_collection("TLJ_BreadDisplay")
    col_cakes = ensure_collection("TLJ_CakeDisplay")

    # Authentic Tous les Jours Brand PBR Materials
    mat_green = make_pbr_mat("TLJ_DarkGreen", (0.082, 0.278, 0.204), roughness=0.42)
    mat_green_deep = make_pbr_mat("TLJ_DeepGreen", (0.055, 0.200, 0.145), roughness=0.48)
    mat_cream = make_pbr_mat("TLJ_CreamStone", (0.953, 0.933, 0.894), roughness=0.58)
    mat_cream_trim = make_pbr_mat("TLJ_CreamTrim", (0.980, 0.965, 0.935), roughness=0.46)
    mat_wood = make_pbr_mat("TLJ_NaturalOak", (0.680, 0.465, 0.275), roughness=0.54)
    mat_wicker = make_pbr_mat("TLJ_BasketWicker", (0.580, 0.390, 0.200), roughness=0.72)
    mat_black = make_pbr_mat("TLJ_MatteBlack", (0.10, 0.11, 0.13), roughness=0.32, metallic=0.68)
    mat_brass = make_pbr_mat("TLJ_WarmBrass", (0.82, 0.65, 0.36), roughness=0.26, metallic=0.82)
    mat_marble = make_pbr_mat("TLJ_WhiteMarble", (0.96, 0.95, 0.94), roughness=0.22)
    mat_roof = make_pbr_mat("TLJ_Roof", (0.30, 0.31, 0.33), roughness=0.82)
    mat_floor = make_pbr_mat("TLJ_StoneFloor", (0.85, 0.82, 0.76), roughness=0.56)
    mat_foliage = make_pbr_mat("TLJ_Greenery", (0.14, 0.42, 0.20), roughness=0.68)
    mat_glass = make_pbr_mat("TLJ_Glass", (0.80, 0.90, 0.95), roughness=0.06, metallic=0.08, alpha=0.20)
    mat_led_warm = make_pbr_mat(
        "TLJ_WarmLED", (1.0, 0.92, 0.76), roughness=0.2, emission=(1.0, 0.85, 0.60), emission_strength=1.50
    )

    # Pastry & Cake Materials
    mat_croissant = make_pbr_mat("TLJ_GoldenPastry", (0.82, 0.50, 0.18), roughness=0.42)
    mat_baguette = make_pbr_mat("TLJ_CrustBread", (0.76, 0.48, 0.22), roughness=0.58)
    mat_choco = make_pbr_mat("TLJ_DarkChocolate", (0.20, 0.10, 0.06), roughness=0.28)
    mat_icing_pink = make_pbr_mat("TLJ_StrawberryPink", (0.94, 0.54, 0.62), roughness=0.26)
    mat_strawberry = make_pbr_mat("TLJ_StrawberryRed", (0.84, 0.14, 0.18), roughness=0.30)
    mat_frosting = make_pbr_mat("TLJ_CreamFrosting", (0.99, 0.97, 0.94), roughness=0.44)
    mat_cheesecake = make_pbr_mat("TLJ_CheesecakeGold", (0.92, 0.76, 0.42), roughness=0.38)
    mat_pistachio = make_pbr_mat("TLJ_PistachioGreen", (0.64, 0.82, 0.54), roughness=0.36)

    # Shared Official Brand Image Textures
    mat_logo_green = make_image_mat(
        "TLJ_OfficialGreenLogo", LOGO_GREEN_PNG, roughness=0.26, use_alpha=True, emissive_strength=0.18
    )
    mat_fascia = make_image_mat(
        "TLJ_FasciaSign", os.path.join(TEX_DIR, "storefront-fascia.png"), roughness=0.28, emissive_strength=0.46
    )
    mat_menu = make_image_mat(
        "TLJ_OutdoorMenu", os.path.join(TEX_DIR, "outdoor-menu.png"), roughness=0.30, emissive_strength=0.34
    )
    mat_promo_bread = make_image_mat(
        "TLJ_PromoBread", os.path.join(TEX_DIR, "promo-bread.png"), roughness=0.32, emissive_strength=0.32
    )
    mat_promo_cakes = make_image_mat(
        "TLJ_PromoCakes", os.path.join(TEX_DIR, "promo-cakes.png"), roughness=0.32, emissive_strength=0.32
    )
    mat_box_tex = make_image_mat(
        "TLJ_TakeawayBox", os.path.join(TEX_DIR, "takeaway-box.png"), roughness=0.42, emissive_strength=0.14
    )
    mat_upper_glass = make_image_mat(
        "TLJ_UpperWindowGlass",
        os.path.join(TEX_DIR, "upper-window-glass.png"),
        roughness=0.12,
        metallic=0.16,
        emissive_strength=0.36,
    )

    # =========================================================================
    # 1. BUILDING SHELL (Exact 2-story footprint matching original bakery-exterior.glb)
    # =========================================================================
    add_box("TLJ_BackWall", col_shell, mat_cream, X_MIN, X_MAX, Y_BACK - 0.30, Y_BACK, 0.0, 8.20)
    add_box("TLJ_LeftWall", col_shell, mat_cream, X_MIN, X_MIN + 0.28, Y_FRONT_WALL, Y_BACK, 0.0, 8.20)
    add_box("TLJ_RightWall", col_shell, mat_cream, X_MAX - 0.28, X_MAX, Y_FRONT_WALL, Y_BACK, 0.0, 8.20)
    add_box("TLJ_RoofSlab", col_shell, mat_roof, X_MIN + 0.05, X_MAX - 0.05, Y_FRONT_WALL + 0.05, Y_BACK - 0.05, 8.02, 8.20)
    add_box("TLJ_ParapetFront", col_shell, mat_green, X_MIN, X_MAX, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.10, 8.10, Z_MAX, bevel=0.02)
    add_box("TLJ_ParapetCornice", col_shell, mat_cream_trim, X_MIN - 0.02, X_MAX + 0.02, Y_FRONT_WALL - 0.22, Y_FRONT_WALL + 0.08, 7.96, 8.12)
    add_box("TLJ_ParapetBack", col_shell, mat_cream, X_MIN, X_MAX, Y_BACK - 0.22, Y_BACK, 8.05, 8.36)
    add_box("TLJ_ParapetLeft", col_shell, mat_green_deep, X_MIN, X_MIN + 0.22, Y_FRONT_WALL, Y_BACK, 8.05, 8.38)
    add_box("TLJ_ParapetRight", col_shell, mat_green_deep, X_MAX - 0.22, X_MAX, Y_FRONT_WALL, Y_BACK, 8.05, 8.38)
    # Premium stone entrance flooring inside lot apron
    add_box("TLJ_EntranceFloor", col_shell, mat_floor, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_LIMIT + 0.08, Y_FRONT_WALL + 0.08, 0.0, 0.04)

    # =========================================================================
    # 2. GROUND-FLOOR FRENCH-KOREAN ARTISAN STOREFRONT (Z = 0..3.65)
    # =========================================================================
    # Cream stone framing piers with natural oak vertical accent panels
    add_box("TLJ_ColLeft", col_facade, mat_cream, X_MIN, X_MIN + 0.72, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.14, 0.0, 3.65, bevel=0.02)
    add_box("TLJ_ColRight", col_facade, mat_cream, X_MAX - 0.72, X_MAX, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.14, 0.0, 3.65, bevel=0.02)
    add_box("TLJ_ColWoodL", col_facade, mat_wood, X_MIN + 0.72, X_MIN + 0.88, Y_FRONT_WALL - 0.18, Y_FRONT_WALL + 0.10, 0.0, 3.65)
    add_box("TLJ_ColWoodR", col_facade, mat_wood, X_MAX - 0.88, X_MAX - 0.72, Y_FRONT_WALL - 0.18, Y_FRONT_WALL + 0.10, 0.0, 3.65)

    # Central double-glass entrance portal (clear opening X in [-1.12, +1.12])
    door_x0, door_x1 = -1.12, 1.12
    add_box("TLJ_DoorPierL", col_facade, mat_green, door_x0 - 0.16, door_x0, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 0.0, 3.16)
    add_box("TLJ_DoorPierR", col_facade, mat_green, door_x1, door_x1 + 0.16, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 0.0, 3.16)
    add_box("TLJ_DoorHeader", col_facade, mat_green, door_x0 - 0.16, door_x1 + 0.16, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 2.74, 3.16)
    add_box("TLJ_DoorGlassL", col_facade, mat_glass, door_x0 + 0.06, -0.03, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.06, 2.70)
    add_box("TLJ_DoorGlassR", col_facade, mat_glass, 0.03, door_x1 - 0.06, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.06, 2.70)
    add_box("TLJ_DoorCenterBar", col_facade, mat_black, -0.03, 0.03, Y_FRONT_WALL - 0.04, Y_FRONT_WALL + 0.04, 0.04, 2.74)
    add_box("TLJ_DoorHandleL", col_facade, mat_brass, -0.14, -0.09, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.03, 0.92, 1.58)
    add_box("TLJ_DoorHandleR", col_facade, mat_brass, 0.09, 0.14, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.03, 0.92, 1.58)

    # Large floor-to-ceiling storefront glass windows with dark-green paneling & matte-black metal mullions
    win_l0, win_l1 = X_MIN + 0.88, door_x0 - 0.16
    win_r0, win_r1 = door_x1 + 0.16, X_MAX - 0.88
    for tag, wx0, wx1 in [("Left", win_l0, win_l1), ("Right", win_r0, win_r1)]:
        add_box(f"TLJ_WinPlinth_{tag}", col_facade, mat_green, wx0, wx1, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.08, 0.0, 0.42)
        add_box(f"TLJ_WinPlinthTrim_{tag}", col_facade, mat_brass, wx0, wx1, Y_FRONT_WALL - 0.12, Y_FRONT_WALL - 0.08, 0.39, 0.43)
        add_box(f"TLJ_WinHead_{tag}", col_facade, mat_black, wx0, wx1, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.08, 2.96, 3.14)
        add_box(f"TLJ_WinGlass_{tag}", col_facade, mat_glass, wx0 + 0.04, wx1 - 0.04, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.42, 2.96)
        wmid = (wx0 + wx1) * 0.5
        add_box(f"TLJ_WinMullion_{tag}", col_facade, mat_black, wmid - 0.03, wmid + 0.03, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.04, 0.42, 2.96)
        add_box(f"TLJ_WinTransom_{tag}", col_facade, mat_black, wx0, wx1, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.04, 2.46, 2.52)

    # =========================================================================
    # 3. ELEGANT DARK-GREEN & NATURAL-OAK CANOPY + ILLUMINATED FASCIA SIGNAGE
    # =========================================================================
    add_box("TLJ_CanopyBody", col_facade, mat_green_deep, X_MIN + 0.12, X_MAX - 0.12, Y_FRONT_LIMIT + 0.06, Y_FRONT_WALL + 0.04, 3.16, 3.38, bevel=0.02)
    add_box("TLJ_CanopyWoodSoffit", col_facade, mat_wood, X_MIN + 0.22, X_MAX - 0.22, Y_FRONT_LIMIT + 0.14, Y_FRONT_WALL + 0.02, 3.12, 3.17)
    add_box("TLJ_CanopyBrassEdge", col_facade, mat_brass, X_MIN + 0.10, X_MAX - 0.10, Y_FRONT_LIMIT + 0.04, Y_FRONT_LIMIT + 0.08, 3.22, 3.30)
    add_box("TLJ_CanopyWarmLED", col_facade, mat_led_warm, X_MIN + 0.36, X_MAX - 0.36, Y_FRONT_LIMIT + 0.12, Y_FRONT_LIMIT + 0.17, 3.10, 3.14)

    # Primary Illuminated TOUS les JOURS Storefront Signboard (official white logo embedded)
    add_box("TLJ_FasciaFrame", col_signage, mat_green_deep, X_MIN + 0.36, X_MAX - 0.36, Y_FRONT_WALL - 0.24, Y_FRONT_WALL - 0.08, 3.44, 4.46, bevel=0.02)
    add_front_quad("TLJ_FasciaSignFace", col_signage, mat_fascia, X_MIN + 0.44, X_MAX - 0.44, Y_FRONT_WALL - 0.255, 3.48, 4.42)

    # Double-sided Projecting Blade Sign (East side, exact official 2.4714:1 green logo ratio)
    blade_d = 0.78
    blade_h = blade_d / LOGO_GREEN_ASPECT  # 0.3156m
    blade_x = X_MAX - 0.32
    blade_y1 = Y_FRONT_WALL - 0.14
    blade_y0 = blade_y1 - blade_d - 0.10
    blade_z0 = 4.72
    blade_z1 = blade_z0 + blade_h + 0.12
    add_box("TLJ_BladeBracket", col_signage, mat_black, blade_x - 0.04, blade_x + 0.04, blade_y1 - 0.02, Y_FRONT_WALL, blade_z0 + 0.06, blade_z1 - 0.06)
    add_box("TLJ_BladeBox", col_signage, mat_cream_trim, blade_x - 0.045, blade_x + 0.045, blade_y0, blade_y1, blade_z0, blade_z1, bevel=0.01)
    add_side_quad("TLJ_BladeLogoE", col_signage, mat_logo_green, blade_x + 0.052, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.06, blade_z1 - 0.06, face_plus_x=True)
    add_side_quad("TLJ_BladeLogoW", col_signage, mat_logo_green, blade_x - 0.052, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.06, blade_z1 - 0.06, face_plus_x=False)

    # =========================================================================
    # 4. UPPER-FLOOR PARISIAN-KOREAN ARCHITECTURE (Z = 4.46..8.12)
    #    Cream Stone Panels + Dark Green Pilasters + 3 Reflective French Windows + Crown Logo
    # =========================================================================
    add_box("TLJ_UpperCreamWall", col_facade, mat_cream, X_MIN, X_MAX, Y_FRONT_WALL - 0.08, Y_FRONT_WALL + 0.18, 4.46, 8.10)
    add_box("TLJ_MidCornice", col_facade, mat_cream_trim, X_MIN - 0.02, X_MAX + 0.02, Y_FRONT_WALL - 0.22, Y_FRONT_WALL + 0.06, 4.44, 4.60)
    # Dark green architectural pilasters framing upper floor
    for px in [X_MIN + 0.26, X_MAX - 0.26]:
        add_box(f"TLJ_UpperPilaster_{px:.1f}", col_facade, mat_green, px - 0.24, px + 0.24, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.04, 4.60, 7.96)

    # 3 Tall Reflective French Windows (NEVER black!) with Black Metal Frames & Juliet Railings
    for idx, wx in enumerate([-2.65, 0.0, 2.65]):
        hw = 0.82
        wz0, wz1 = 4.92, 6.96
        add_box(f"TLJ_UpWinFrameT_{idx}", col_facade, mat_green, wx - hw - 0.08, wx + hw + 0.08, Y_FRONT_WALL - 0.18, Y_FRONT_WALL, wz1, wz1 + 0.11)
        add_box(f"TLJ_UpWinSill_{idx}", col_facade, mat_cream_trim, wx - hw - 0.10, wx + hw + 0.10, Y_FRONT_WALL - 0.24, Y_FRONT_WALL, wz0 - 0.10, wz0)
        add_box(f"TLJ_UpWinFrameL_{idx}", col_facade, mat_black, wx - hw - 0.06, wx - hw, Y_FRONT_WALL - 0.14, Y_FRONT_WALL, wz0, wz1)
        add_box(f"TLJ_UpWinFrameR_{idx}", col_facade, mat_black, wx + hw, wx + hw + 0.06, Y_FRONT_WALL - 0.14, Y_FRONT_WALL, wz0, wz1)
        add_box(f"TLJ_UpWinMullion_{idx}", col_facade, mat_black, wx - 0.025, wx + 0.025, Y_FRONT_WALL - 0.12, Y_FRONT_WALL - 0.05, wz0, wz1)
        add_box(f"TLJ_UpWinTransom_{idx}", col_facade, mat_black, wx - hw, wx + hw, Y_FRONT_WALL - 0.12, Y_FRONT_WALL - 0.05, 6.22, 6.27)
        add_front_quad(f"TLJ_UpWinGlass_{idx}", col_facade, mat_upper_glass, wx - hw, wx + hw, Y_FRONT_WALL - 0.095, wz0, wz1)
        # Elegant black iron Juliet railing bar
        add_box(f"TLJ_JulietRail_{idx}", col_facade, mat_black, wx - hw - 0.04, wx + hw + 0.04, Y_FRONT_WALL - 0.22, Y_FRONT_WALL - 0.18, wz0 + 0.42, wz0 + 0.46)

    # Refined Upper Crown Official Green Logo Plaque (exact 2.4714:1 ratio, balanced proportion)
    crown_h = 0.72
    crown_w = crown_h * LOGO_GREEN_ASPECT  # 1.78m
    add_box("TLJ_CrownPlaque", col_signage, mat_cream_trim, -crown_w * 0.5 - 0.18, crown_w * 0.5 + 0.18, Y_FRONT_WALL - 0.22, Y_FRONT_WALL - 0.08, 7.12, 7.94, bevel=0.02)
    add_front_quad("TLJ_CrownOfficialLogo", col_signage, mat_logo_green, -crown_w * 0.5, crown_w * 0.5, Y_FRONT_WALL - 0.235, 7.17, 7.17 + crown_h)

    # =========================================================================
    # 5. ENTRANCE SIGNAGE, PROMOTIONAL POSTERS & DECORATIVE GREENERY
    # =========================================================================
    # Left pillar: Outdoor Menu & Opening Hours Board
    add_box("TLJ_MenuFrame", col_signage, mat_green_deep, X_MIN + 0.08, X_MIN + 0.66, Y_FRONT_WALL - 0.24, Y_FRONT_WALL - 0.16, 1.08, 2.02)
    add_front_quad("TLJ_MenuFace", col_signage, mat_menu, X_MIN + 0.11, X_MIN + 0.63, Y_FRONT_WALL - 0.252, 1.12, 1.98)

    # Right pillar: Freshly Baked / Cakes Promotional Poster
    add_box("TLJ_PromoFrameR", col_signage, mat_green_deep, X_MAX - 0.66, X_MAX - 0.08, Y_FRONT_WALL - 0.24, Y_FRONT_WALL - 0.16, 1.08, 2.02)
    add_front_quad("TLJ_PromoFaceR", col_signage, mat_promo_cakes, X_MAX - 0.63, X_MAX - 0.11, Y_FRONT_WALL - 0.252, 1.12, 1.98)

    # Hanging interior window poster on far-left pane
    add_front_quad("TLJ_WinPosterL", col_bread, mat_promo_bread, win_l0 + 0.12, win_l0 + 0.84, Y_FRONT_WALL + 0.08, 1.24, 2.34)

    # Two dark-green ceramic planters with lush greenery flanking the doorway (strictly inside lot apron)
    for tag, px in [("Left", -1.46), ("Right", 1.46)]:
        add_cylinder(f"TLJ_Pot_{tag}", col_facade, mat_green, px, Y_FRONT_WALL - 0.34, 0.04, 0.52, 0.16, 0.21, 10)
        add_cylinder(f"TLJ_PotRim_{tag}", col_facade, mat_brass, px, Y_FRONT_WALL - 0.34, 0.49, 0.53, 0.215, 0.215, 10)
        add_box(f"TLJ_Plant_{tag}", col_facade, mat_foliage, px - 0.18, px + 0.18, Y_FRONT_WALL - 0.52, Y_FRONT_WALL - 0.16, 0.50, 0.98, bevel=0.07)

    # =========================================================================
    # 6. REUSABLE 3D BAKERY WINDOW DISPLAYS (Bread Rack + Refrigerated Cake Cabinet)
    # =========================================================================
    # Shared reusable product meshes (zero duplicate geometry definitions!)
    mesh_croissant = make_croissant_mesh("TLJ_Croissant_Mesh", mat_croissant)
    mesh_baguette = make_baguette_mesh("TLJ_Baguette_Mesh", mat_baguette)
    mesh_donut_pink = make_donut_mesh("TLJ_DonutPink_Mesh", mat_icing_pink)
    mesh_donut_choco = make_donut_mesh("TLJ_DonutChoco_Mesh", mat_choco)

    # --- 6A. LEFT WINDOW BAY: ARTISAN BREAD DISPLAY & WOODEN BASKETS ---
    bx0, bx1 = win_l0 + 0.24, win_l1 - 0.16
    bmid = (bx0 + bx1) * 0.5
    # Natural oak 2-tier bakery display counter
    add_box("TLJ_BreadBase", col_bread, mat_wood, bx0, bx1, 0.18, 0.96, 0.04, 0.82)
    add_box("TLJ_BreadTop", col_bread, mat_marble, bx0 - 0.04, bx1 + 0.04, 0.14, 1.00, 0.82, 0.88)
    add_box("TLJ_BreadShelf2", col_bread, mat_wood, bx0 + 0.08, bx1 - 0.08, 0.42, 0.94, 1.24, 1.29)

    # Wooden bread baskets with sculpted Croissants, Baguettes, Chocolate Bread, Donuts & Sandwiches
    add_box("TLJ_BasketL", col_bread, mat_wicker, bx0 + 0.10, bmid - 0.08, 0.22, 0.62, 0.88, 0.98)
    add_box("TLJ_BasketR", col_bread, mat_wicker, bmid + 0.08, bx1 - 0.10, 0.22, 0.62, 0.88, 0.98)
    for i, cx in enumerate([bx0 + 0.24, bx0 + 0.48, bx0 + 0.72]):
        place_shared(f"TLJ_Croissant_{i}", col_bread, mesh_croissant, (cx, 0.42, 0.98), (0.0, 0.0, 0.25 * i))
    # Upright French Baguettes in tall wicker basket
    add_cylinder("TLJ_BaguetteBasket", col_bread, mat_wicker, bx1 - 0.24, 0.74, 0.88, 1.20, 0.13, 0.16, 10)
    for i, (dx, dy, tilt) in enumerate([(-0.04, 0.0, 0.12), (0.04, -0.02, -0.14), (0.0, 0.04, 0.08)]):
        place_shared(f"TLJ_Baguette_{i}", col_bread, mesh_baguette, (bx1 - 0.24 + dx, 0.74 + dy, 1.28), (tilt, -tilt, 0.0))
    # Pain au Chocolat (Chocolate Bread) & Glazed Donuts on upper shelf
    for i, dx in enumerate([bmid + 0.18, bmid + 0.42, bmid + 0.66]):
        add_box(f"TLJ_ChocoBread_{i}", col_bread, mat_croissant, dx - 0.07, dx + 0.07, 0.30, 0.46, 0.98, 1.06, bevel=0.015)
        add_box(f"TLJ_ChocoDrizzle_{i}", col_bread, mat_choco, dx - 0.06, dx + 0.06, 0.34, 0.42, 1.06, 1.075)
    for i, dx in enumerate([bx0 + 0.28, bx0 + 0.48, bx0 + 0.68, bx0 + 0.88]):
        dm = mesh_donut_pink if i % 2 == 0 else mesh_donut_choco
        place_shared(f"TLJ_Donut_{i}", col_bread, dm, (dx, 0.64, 1.29))
    # Fresh Sandwiches & Branded Paper Shopping Bag
    for i, sx in enumerate([bmid + 0.22, bmid + 0.44]):
        add_box(f"TLJ_Sandwich_{i}", col_bread, mat_cream_trim, sx - 0.07, sx + 0.07, 0.58, 0.72, 1.29, 1.38)
        add_box(f"TLJ_SandwichFill_{i}", col_bread, mat_foliage, sx - 0.075, sx + 0.075, 0.575, 0.725, 1.32, 1.345)
    add_box("TLJ_PaperBag", col_bread, mat_cream, bx0 + 0.14, bx0 + 0.40, 0.68, 0.84, 0.88, 1.20)
    add_front_quad("TLJ_PaperBagLogo", col_bread, mat_box_tex, bx0 + 0.15, bx0 + 0.39, 0.675, 0.90, 1.18)

    # Warm pendant lamp over left bread display
    add_cylinder("TLJ_PendantCord_L", col_bread, mat_black, bmid, 0.56, 2.40, 3.05, 0.014, 0.014, 6)
    add_cylinder("TLJ_PendantShade_L", col_bread, mat_brass, bmid, 0.56, 2.24, 2.40, 0.18, 0.07, 12)
    add_cylinder("TLJ_PendantBulb_L", col_bread, mat_led_warm, bmid, 0.56, 2.18, 2.26, 0.11, 0.11, 10)

    # --- 6B. RIGHT WINDOW BAY: REFRIGERATED GLASS CAKE CABINET ---
    cx0, cx1 = win_r0 + 0.16, win_r1 - 0.24
    cmid = (cx0 + cx1) * 0.5
    # Marble & black-metal refrigerated cake showcase
    add_box("TLJ_CakeCabinetBase", col_cakes, mat_marble, cx0, cx1, 0.18, 0.98, 0.04, 0.74)
    add_box("TLJ_CakeCabinetTrim", col_cakes, mat_green, cx0, cx1, 0.16, 0.20, 0.04, 0.74)
    add_box("TLJ_CakeGlassFront", col_cakes, mat_glass, cx0 + 0.02, cx1 - 0.02, 0.18, 0.21, 0.74, 1.56)
    add_box("TLJ_CakeGlassTop", col_cakes, mat_glass, cx0, cx1, 0.18, 0.98, 1.54, 1.58)
    add_box("TLJ_CakeShelfMid", col_cakes, mat_marble, cx0 + 0.06, cx1 - 0.06, 0.28, 0.92, 1.14, 1.18)
    add_box("TLJ_CakeLightStrip", col_cakes, mat_led_warm, cx0 + 0.08, cx1 - 0.08, 0.26, 0.32, 1.50, 1.53)

    # Lower shelf: Strawberry Cloud Cake, Chocolate Ganache Cake, Cheesecake
    # Strawberry Cloud Cake
    add_cylinder("TLJ_CakeStrawBody", col_cakes, mat_frosting, cx0 + 0.36, 0.54, 0.74, 0.96, 0.16, 0.16, 12)
    add_cylinder("TLJ_CakeStrawBand", col_cakes, mat_icing_pink, cx0 + 0.36, 0.54, 0.82, 0.88, 0.164, 0.164, 12)
    for ang in [0.0, 1.57, 3.14, 4.71]:
        add_cylinder(
            f"TLJ_CakeStrawBerry_{ang:.1f}",
            col_cakes,
            mat_strawberry,
            cx0 + 0.36 + math.cos(ang) * 0.08,
            0.54 + math.sin(ang) * 0.08,
            0.96,
            1.02,
            0.028,
            0.014,
            6,
        )
    # Chocolate Ganache Cake
    add_cylinder("TLJ_CakeChocoBody", col_cakes, mat_choco, cmid, 0.54, 0.74, 0.95, 0.16, 0.16, 12)
    add_cylinder("TLJ_CakeChocoGold", col_cakes, mat_brass, cmid, 0.54, 0.95, 0.98, 0.06, 0.06, 8)
    # Baked Cheesecake
    add_cylinder("TLJ_CheesecakeBody", col_cakes, mat_cheesecake, cx1 - 0.36, 0.54, 0.74, 0.92, 0.15, 0.15, 12)

    # Upper shelf: 2-Tier Birthday Cake + Colorful French Macarons + Branded Takeaway Cake Box
    add_cylinder("TLJ_BdayTier1", col_cakes, mat_frosting, cx0 + 0.42, 0.58, 1.18, 1.32, 0.14, 0.14, 12)
    add_cylinder("TLJ_BdayTier2", col_cakes, mat_icing_pink, cx0 + 0.42, 0.58, 1.32, 1.44, 0.09, 0.09, 12)
    for i, (mx, mm) in enumerate([(cmid - 0.08, mat_icing_pink), (cmid + 0.04, mat_pistachio), (cmid + 0.16, mat_cheesecake), (cmid + 0.28, mat_choco)]):
        add_cylinder(f"TLJ_Macaron_{i}", col_cakes, mm, mx, 0.56, 1.18, 1.24, 0.042, 0.042, 8)
    # Branded Takeaway Cake Box on cabinet
    add_box("TLJ_TakeawayCakeBox", col_cakes, mat_cream, cx1 - 0.54, cx1 - 0.16, 0.44, 0.80, 1.58, 1.88)
    add_front_quad("TLJ_TakeawayCakeBoxFace", col_cakes, mat_box_tex, cx1 - 0.53, cx1 - 0.17, 0.435, 1.59, 1.87)

    # Warm pendant lamp over right cake display
    add_cylinder("TLJ_PendantCord_R", col_cakes, mat_black, cmid, 0.56, 2.40, 3.05, 0.014, 0.014, 6)
    add_cylinder("TLJ_PendantShade_R", col_cakes, mat_brass, cmid, 0.56, 2.24, 2.40, 0.18, 0.07, 12)
    add_cylinder("TLJ_PendantBulb_R", col_cakes, mat_led_warm, cmid, 0.56, 2.18, 2.26, 0.11, 0.11, 10)

    # Save Blender source file
    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Export optimized GLB
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_image_format="AUTO",
    )

    total_tris = 0
    mins = [1e9, 1e9, 1e9]
    maxs = [-1e9, -1e9, -1e9]
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        total_tris += len(mesh.loop_triangles)
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            for i in range(3):
                mins[i] = min(mins[i], wc[i])
                maxs[i] = max(maxs[i], wc[i])

    print(f"EXPORTED: {OUT_GLB}")
    print(f"BLENDER SOURCE: {OUT_BLEND}")
    print(f"TRIANGLES: {total_tris}")
    print(f"BBOX MIN: {[round(v, 3) for v in mins]}  MAX: {[round(v, 3) for v in maxs]}")


if __name__ == "__main__":
    build_tlj_bakery()
