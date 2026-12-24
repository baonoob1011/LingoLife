"""
LifeLingo 3D — Jollibee Restaurant Exterior Generator (Blender 5.2+)
EXTERIOR ONLY — replaces src/fe/public/assets/3d/previews/fast-food-exterior.glb
while preserving building ID ('fast-food'), footprint, entrance, interior & gameplay.

Uses the official downloaded transparent Jollibee logo PNG (2400x2346 -> 1024x1001, ratio 1.023:1)
as ONE single shared Image Texture with alpha transparency (zero redrawing/approximation).

Exact local Blender coordinate footprint matching original fast-food-exterior.glb:
  X in [-4.42, +4.42]    (Width 8.84m, centered at X=0)
  Y in [-1.28, +10.239]  (Front wall at Y=-0.38, front faces -Y in Blender = +Z South in Three.js)
  Z in [0.00, +5.535]    (Modern commercial restaurant elevation)
"""

import os
import bpy
import bmesh
from mathutils import Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "jollibee")
LOGO_PNG = os.path.join(BRAND_DIR, "logo", "jollibee-logo-1024.png")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_GLB = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "fast-food-exterior.glb")
OUT_BLEND = os.path.join(REPO_ROOT, "assets", "blender", "buildings", "Jollibee_Exterior.blend")

X_MIN = -4.42
X_MAX = 4.42
Y_FRONT_LIMIT = -1.26
Y_FRONT_WALL = -0.38
Y_BACK = 10.239
Z_MAX = 5.535

LOGO_ASPECT = 1024.0 / 1001.0  # Exact 1.0230 aspect ratio of official Jollibee logo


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


def make_image_mat(name, filepath, roughness=0.30, use_alpha=False, emissive_strength=0.38):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required Jollibee texture not found: {filepath}")
    img = bpy.data.images.load(filepath, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness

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

    bm.faces.new((v0, v3, v2, v1))  # bottom
    bm.faces.new((v4, v5, v6, v7))  # top
    bm.faces.new((v0, v1, v5, v4))  # -Y (front)
    bm.faces.new((v2, v3, v7, v6))  # +Y (back)
    bm.faces.new((v1, v2, v6, v5))  # +X
    bm.faces.new((v3, v0, v4, v7))  # -X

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
    """Creates a +X or -X facing textured quad with upright non-mirrored UVs."""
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


def add_cylinder(name, col, mat, cx, cy, z0, z1, r1, r2=None, segments=14):
    if r2 is None:
        r2 = r1
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=(z1 - z0),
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


def build_jollibee():
    clear_scene()
    col_shell = ensure_collection("Jollibee_Shell")
    col_facade = ensure_collection("Jollibee_Facade")
    col_signage = ensure_collection("Jollibee_Signage")
    col_window = ensure_collection("Jollibee_WindowPreview")

    # Shared Jollibee Brand PBR Materials
    mat_red = make_pbr_mat("JB_Red", (0.890, 0.094, 0.216), roughness=0.34)
    mat_red_deep = make_pbr_mat("JB_RedDeep", (0.680, 0.055, 0.145), roughness=0.40)
    mat_white = make_pbr_mat("JB_WhiteCladding", (0.96, 0.96, 0.97), roughness=0.40)
    mat_cream = make_pbr_mat("JB_WarmCream", (0.97, 0.94, 0.89), roughness=0.52)
    mat_yellow = make_pbr_mat("JB_Yellow", (1.0, 0.78, 0.17), roughness=0.32)
    mat_charcoal = make_pbr_mat("JB_DarkAlum", (0.12, 0.14, 0.17), roughness=0.30, metallic=0.72)
    mat_silver = make_pbr_mat("JB_SilverAlum", (0.80, 0.82, 0.85), roughness=0.24, metallic=0.82)
    mat_roof = make_pbr_mat("JB_Roof", (0.30, 0.32, 0.35), roughness=0.80)
    mat_floor = make_pbr_mat("JB_TileFloor", (0.84, 0.82, 0.78), roughness=0.58)
    mat_glass = make_pbr_mat("JB_Glass", (0.76, 0.88, 0.96), roughness=0.06, metallic=0.08, alpha=0.22)
    mat_led_warm = make_pbr_mat(
        "JB_WarmLED", (1.0, 0.94, 0.80), roughness=0.20, emission=(1.0, 0.88, 0.66), emission_strength=1.45
    )
    mat_led_yellow = make_pbr_mat(
        "JB_YellowLED", (1.0, 0.82, 0.24), roughness=0.20, emission=(1.0, 0.78, 0.18), emission_strength=1.10
    )
    mat_backlit_white = make_pbr_mat(
        "JB_BacklitWhite", (0.99, 0.99, 1.0), roughness=0.24, emission=(1.0, 0.99, 0.98), emission_strength=0.46
    )

    # Shared Image Textures (ONE official Jollibee logo texture reused everywhere!)
    mat_logo = make_image_mat("JB_OfficialLogo", LOGO_PNG, roughness=0.24, use_alpha=True, emissive_strength=0.26)
    mat_fascia = make_image_mat(
        "JB_FasciaSign", os.path.join(TEX_DIR, "storefront-fascia.png"), roughness=0.28, emissive_strength=0.50
    )
    mat_promo_l = make_image_mat(
        "JB_PromoChickenjoy", os.path.join(TEX_DIR, "promo-chickenjoy.png"), roughness=0.32, emissive_strength=0.38
    )
    mat_promo_r = make_image_mat(
        "JB_PromoSpaghetti", os.path.join(TEX_DIR, "promo-spaghetti-burger.png"), roughness=0.32, emissive_strength=0.38
    )
    mat_menu = make_image_mat(
        "JB_OutdoorMenu", os.path.join(TEX_DIR, "outdoor-digital-menu.png"), roughness=0.26, emissive_strength=0.48
    )
    mat_standee = make_image_mat(
        "JB_MascotStandee", os.path.join(TEX_DIR, "mascot-standee.png"), roughness=0.32, emissive_strength=0.28
    )
    mat_win_menu = make_image_mat(
        "JB_WindowMenuBoard", os.path.join(TEX_DIR, "window-menu-board.png"), roughness=0.28, emissive_strength=0.58
    )

    # =========================================================================
    # 1. BUILDING SHELL (Exact footprint: X[-4.42,4.42], Y[-0.38,10.239], Z[0,5.535])
    # =========================================================================
    add_box("JB_BackWall", col_shell, mat_white, X_MIN, X_MAX, Y_BACK - 0.30, Y_BACK, 0.0, 5.10)
    add_box("JB_LeftWall", col_shell, mat_white, X_MIN, X_MIN + 0.28, Y_FRONT_WALL, Y_BACK, 0.0, 5.10)
    add_box("JB_RightWall", col_shell, mat_white, X_MAX - 0.28, X_MAX, Y_FRONT_WALL, Y_BACK, 0.0, 5.10)
    add_box("JB_SideRedStripeL", col_shell, mat_red, X_MIN - 0.01, X_MIN + 0.02, Y_FRONT_WALL, Y_BACK, 3.60, 4.35)
    add_box("JB_SideRedStripeR", col_shell, mat_red, X_MAX - 0.02, X_MAX + 0.01, Y_FRONT_WALL, Y_BACK, 3.60, 4.35)
    add_box("JB_RoofSlab", col_shell, mat_roof, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL + 0.04, Y_BACK - 0.04, 4.82, 5.05)
    add_box("JB_ParapetBack", col_shell, mat_red_deep, X_MIN, X_MAX, Y_BACK - 0.22, Y_BACK, 5.02, 5.26)
    add_box("JB_ParapetLeft", col_shell, mat_red, X_MIN, X_MIN + 0.22, Y_FRONT_WALL, Y_BACK, 5.02, 5.28)
    add_box("JB_ParapetRight", col_shell, mat_red, X_MAX - 0.22, X_MAX, Y_FRONT_WALL, Y_BACK, 5.02, 5.28)
    # Clean stone entrance apron inside lot
    add_box("JB_EntranceFloor", col_shell, mat_floor, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_LIMIT + 0.08, Y_FRONT_WALL + 0.08, 0.0, 0.04)

    # =========================================================================
    # 2. MODERN RED & WHITE STOREFRONT FACADE (Y = -0.38, front faces -Y)
    # =========================================================================
    # Framing red & white architectural columns
    add_box("JB_ColLeft", col_facade, mat_white, X_MIN, X_MIN + 0.72, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.14, 0.0, 3.16, bevel=0.02)
    add_box("JB_ColRight", col_facade, mat_white, X_MAX - 0.72, X_MAX, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.14, 0.0, 3.16, bevel=0.02)
    add_box("JB_ColRedTrimL", col_facade, mat_red, X_MIN + 0.72, X_MIN + 0.86, Y_FRONT_WALL - 0.20, Y_FRONT_WALL + 0.10, 0.0, 3.16)
    add_box("JB_ColRedTrimR", col_facade, mat_red, X_MAX - 0.86, X_MAX - 0.72, Y_FRONT_WALL - 0.20, Y_FRONT_WALL + 0.10, 0.0, 3.16)

    # Central double-glass entrance portal (clear opening X in [-1.14, +1.14])
    door_x0, door_x1 = -1.14, 1.14
    add_box("JB_DoorPierL", col_facade, mat_charcoal, door_x0 - 0.14, door_x0, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 0.0, 3.12)
    add_box("JB_DoorPierR", col_facade, mat_charcoal, door_x1, door_x1 + 0.14, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 0.0, 3.12)
    add_box("JB_DoorHeader", col_facade, mat_charcoal, door_x0 - 0.14, door_x1 + 0.14, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.10, 2.74, 3.12)
    add_box("JB_DoorRedAccent", col_facade, mat_red, door_x0 - 0.14, door_x1 + 0.14, Y_FRONT_WALL - 0.14, Y_FRONT_WALL - 0.11, 2.78, 3.06)

    # Premium transparent glass double doors + brushed aluminum handles
    add_box("JB_DoorGlassL", col_facade, mat_glass, door_x0 + 0.06, -0.03, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.06, 2.70)
    add_box("JB_DoorGlassR", col_facade, mat_glass, 0.03, door_x1 - 0.06, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.06, 2.70)
    add_box("JB_DoorCenterBar", col_facade, mat_charcoal, -0.03, 0.03, Y_FRONT_WALL - 0.04, Y_FRONT_WALL + 0.04, 0.04, 2.74)
    add_box("JB_DoorHandleL", col_facade, mat_silver, -0.14, -0.09, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.03, 0.90, 1.56)
    add_box("JB_DoorHandleR", col_facade, mat_silver, 0.09, 0.14, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.03, 0.90, 1.56)

    # Large floor-to-ceiling storefront glass windows flanking the entrance
    win_l0, win_l1 = X_MIN + 0.86, door_x0 - 0.14
    win_r0, win_r1 = door_x1 + 0.14, X_MAX - 0.86
    for tag, wx0, wx1 in [("Left", win_l0, win_l1), ("Right", win_r0, win_r1)]:
        add_box(f"JB_WinPlinth_{tag}", col_facade, mat_red_deep, wx0, wx1, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.08, 0.0, 0.34)
        add_box(f"JB_WinHead_{tag}", col_facade, mat_charcoal, wx0, wx1, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.08, 2.94, 3.12)
        add_box(f"JB_WinGlass_{tag}", col_facade, mat_glass, wx0 + 0.04, wx1 - 0.04, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.02, 0.34, 2.94)
        wmid = (wx0 + wx1) * 0.5
        add_box(f"JB_WinMullion_{tag}", col_facade, mat_charcoal, wmid - 0.035, wmid + 0.035, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.04, 0.34, 2.94)
        add_box(f"JB_WinTransom_{tag}", col_facade, mat_charcoal, wx0, wx1, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.04, 2.38, 2.45)

    # =========================================================================
    # 3. MODERN ENTRANCE CANOPY + WARM ARCHITECTURAL LED LIGHTING
    # =========================================================================
    add_box("JB_CanopyBody", col_facade, mat_red, X_MIN + 0.10, X_MAX - 0.10, Y_FRONT_LIMIT + 0.04, Y_FRONT_WALL + 0.04, 3.12, 3.36, bevel=0.02)
    add_box("JB_CanopyYellowEdge", col_facade, mat_led_yellow, X_MIN + 0.08, X_MAX - 0.08, Y_FRONT_LIMIT + 0.02, Y_FRONT_LIMIT + 0.06, 3.18, 3.26)
    add_box("JB_CanopySoffit", col_facade, mat_white, X_MIN + 0.20, X_MAX - 0.20, Y_FRONT_LIMIT + 0.12, Y_FRONT_WALL + 0.02, 3.09, 3.13)
    add_box("JB_CanopyWarmLED", col_facade, mat_led_warm, X_MIN + 0.35, X_MAX - 0.35, Y_FRONT_LIMIT + 0.10, Y_FRONT_LIMIT + 0.16, 3.07, 3.11)

    # =========================================================================
    # 4. UPPER CROWN, ILLUMINATED JOLLIBEE FASCIA & HERO OFFICIAL LOGO MEDALLION
    # =========================================================================
    # Bold Jollibee Red upper facade + stepped architectural white ribs
    add_box("JB_UpperRedWall", col_facade, mat_red, X_MIN, X_MAX, Y_FRONT_WALL - 0.14, Y_FRONT_WALL + 0.14, 3.36, 5.18, bevel=0.02)
    add_box("JB_UpperYellowBand", col_facade, mat_yellow, X_MIN, X_MAX, Y_FRONT_WALL - 0.18, Y_FRONT_WALL - 0.12, 5.06, 5.20)
    # Decorative vertical white architectural fins flanking the fascia
    for idx, fx in enumerate([X_MIN + 0.18, X_MIN + 0.42, X_MAX - 0.42, X_MAX - 0.18]):
        add_box(f"JB_UpperFin_{idx}", col_facade, mat_white, fx - 0.05, fx + 0.05, Y_FRONT_WALL - 0.26, Y_FRONT_WALL - 0.10, 3.42, 5.04)

    # Primary illuminated JOLLIBEE fascia sign (unobstructed below the crown medallion!)
    add_box("JB_FasciaFrame", col_signage, mat_red_deep, -3.72, 3.72, Y_FRONT_WALL - 0.22, Y_FRONT_WALL - 0.12, 3.38, 4.12, bevel=0.02)
    add_front_quad("JB_FasciaSignFace", col_signage, mat_fascia, -3.64, 3.64, Y_FRONT_WALL - 0.235, 3.42, 4.08)

    # Hero Illuminated Official Jollibee Mascot Logo Crown Medallion (sits cleanly ABOVE fascia, zero overlap!)
    crown_h = 1.22
    crown_w = crown_h * LOGO_ASPECT  # 1.248m -> exact official 1.023:1 proportion!
    add_box(
        "JB_CrownLogoBacking",
        col_signage,
        mat_backlit_white,
        -crown_w * 0.5 - 0.14,
        crown_w * 0.5 + 0.14,
        Y_FRONT_WALL - 0.30,
        Y_FRONT_WALL - 0.14,
        4.14,
        Z_MAX - 0.04,
        bevel=0.03,
    )
    add_box(
        "JB_CrownLogoTrim",
        col_signage,
        mat_yellow,
        -crown_w * 0.5 - 0.18,
        crown_w * 0.5 + 0.18,
        Y_FRONT_WALL - 0.27,
        Y_FRONT_WALL - 0.14,
        4.10,
        Z_MAX,
    )
    add_front_quad(
        "JB_CrownOfficialLogo",
        col_signage,
        mat_logo,
        -crown_w * 0.5,
        crown_w * 0.5,
        Y_FRONT_WALL - 0.315,
        4.21,
        4.21 + crown_h,
    )

    # Double-sided Projecting Jollibee Blade Sign (visible from both street directions, exact 1.023:1 ratio!)
    blade_h = 0.72
    blade_d = blade_h * LOGO_ASPECT  # 0.736m (fits cleanly within Y_FRONT_LIMIT = -1.26)
    blade_x = X_MAX - 0.30
    blade_y1 = Y_FRONT_WALL - 0.16
    blade_y0 = blade_y1 - blade_d - 0.10
    blade_z0 = 3.62
    blade_z1 = blade_z0 + blade_h + 0.10
    add_box("JB_BladeBracket", col_signage, mat_charcoal, blade_x - 0.04, blade_x + 0.04, blade_y1 - 0.02, Y_FRONT_WALL, blade_z0 + 0.08, blade_z1 - 0.08)
    add_box("JB_BladeBox", col_signage, mat_backlit_white, blade_x - 0.05, blade_x + 0.05, blade_y0, blade_y1, blade_z0, blade_z1, bevel=0.015)
    add_box("JB_BladeTrim", col_signage, mat_red, blade_x - 0.055, blade_x + 0.055, blade_y0 - 0.02, blade_y1 + 0.01, blade_z0 - 0.02, blade_z1 + 0.02)
    add_side_quad("JB_BladeLogoE", col_signage, mat_logo, blade_x + 0.062, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.05, blade_z1 - 0.05, face_plus_x=True)
    add_side_quad("JB_BladeLogoW", col_signage, mat_logo, blade_x - 0.062, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.05, blade_z1 - 0.05, face_plus_x=False)

    # =========================================================================
    # 5. OFFICIAL JOLLIBEE MASCOT WELCOME STANDEE & OUTDOOR DIGITAL MENU / POSTERS
    # =========================================================================
    # Left pillar: Outdoor Digital Menu & Opening Hours Display
    add_box("JB_OutdoorMenuFrame", col_signage, mat_charcoal, X_MIN + 0.06, X_MIN + 0.68, Y_FRONT_WALL - 0.24, Y_FRONT_WALL - 0.16, 1.08, 2.04)
    add_front_quad("JB_OutdoorMenuFace", col_signage, mat_menu, X_MIN + 0.10, X_MIN + 0.64, Y_FRONT_WALL - 0.252, 1.12, 2.00)

    # Right pillar: Chickenjoy Promotional Poster Lightbox
    add_box("JB_PromoFrameR", col_signage, mat_charcoal, X_MAX - 0.68, X_MAX - 0.06, Y_FRONT_WALL - 0.24, Y_FRONT_WALL - 0.16, 1.08, 2.04)
    add_front_quad("JB_PromoFaceR", col_signage, mat_promo_l, X_MAX - 0.64, X_MAX - 0.10, Y_FRONT_WALL - 0.252, 1.12, 2.00)

    # Hanging Window Promo Posters (behind outer glass on left & right panes — Spaghetti/Yumburger + Chickenjoy)
    add_front_quad("JB_WinPosterL", col_window, mat_promo_l, win_l0 + 0.14, win_l0 + 0.94, Y_FRONT_WALL + 0.06, 1.04, 2.24)
    add_front_quad("JB_WinPosterR", col_window, mat_promo_r, win_r1 - 0.94, win_r1 - 0.14, Y_FRONT_WALL + 0.06, 1.04, 2.24)

    # Official Jollibee Mascot Welcome Standee (right side of entrance apron, completely unobstructed by street bench!)
    st_x0, st_x1 = 1.42, 2.26
    st_y = Y_FRONT_WALL - 0.42
    add_box("JB_MascotBase", col_signage, mat_red, st_x0 - 0.06, st_x1 + 0.06, st_y - 0.18, st_y + 0.18, 0.04, 0.16, bevel=0.02)
    add_box("JB_MascotBoard", col_signage, mat_yellow, st_x0, st_x1, st_y - 0.04, st_y + 0.04, 0.16, 1.50, bevel=0.01)
    add_front_quad("JB_MascotFace", col_signage, mat_standee, st_x0 + 0.03, st_x1 - 0.03, st_y - 0.052, 0.19, 1.47)

    # =========================================================================
    # 6. LIGHTWEIGHT WINDOW DISPLAY PREVIEW (Visible through exterior glass only)
    #    Ordering counter, digital menu board, red/white seating, chicken buckets, cups, pendant lights
    # =========================================================================
    # Back counter & backlit digital menu board (shallow depth Y = 1.6..2.2 so it never clashes with interior)
    add_box("JB_PrevCounterBase", col_window, mat_red, -1.85, 1.85, 1.45, 2.05, 0.04, 1.02)
    add_box("JB_PrevCounterTop", col_window, mat_white, -1.92, 1.92, 1.38, 2.10, 1.02, 1.10)
    add_box("JB_PrevMenuBoardBox", col_window, mat_charcoal, -1.85, 1.85, 2.35, 2.50, 1.88, 2.94)
    add_front_quad("JB_PrevMenuBoardFace", col_window, mat_win_menu, -1.80, 1.80, 2.338, 1.93, 2.89)

    # Branded Fried Chicken Buckets & Soft Drink Cups on counter
    for bx in [-1.15, -0.78, 0.88]:
        add_cylinder(f"JB_PrevBucket_{bx:.2f}", col_window, mat_red, bx, 1.62, 1.10, 1.34, 0.09, 0.12, 10)
        add_cylinder(f"JB_PrevBucketLid_{bx:.2f}", col_window, mat_white, bx, 1.62, 1.34, 1.37, 0.122, 0.122, 10)
    for cx in [-0.45, 0.55, 1.22]:
        add_cylinder(f"JB_PrevCup_{cx:.2f}", col_window, mat_white, cx, 1.56, 1.10, 1.28, 0.042, 0.055, 8)
        add_cylinder(f"JB_PrevCupBand_{cx:.2f}", col_window, mat_yellow, cx, 1.56, 1.16, 1.22, 0.048, 0.052, 8)

    # Red & White Window Dining Tables + Chairs + Warm Pendant Lights (left & right window bays)
    for tag, tx in [("Left", -2.55), ("Right", 2.55)]:
        # White tabletop + red central pedestal + red/white chairs
        add_box(f"JB_PrevTableTop_{tag}", col_window, mat_white, tx - 0.48, tx + 0.48, 0.25, 1.05, 0.74, 0.80)
        add_cylinder(f"JB_PrevTableLeg_{tag}", col_window, mat_charcoal, tx, 0.65, 0.04, 0.74, 0.06, 0.06, 8)
        for side, cx in [("A", tx - 0.68), ("B", tx + 0.68)]:
            add_box(f"JB_PrevChairSeat_{tag}_{side}", col_window, mat_red, cx - 0.20, cx + 0.20, 0.44, 0.86, 0.44, 0.50)
            add_box(f"JB_PrevChairLeg_{tag}_{side}", col_window, mat_charcoal, cx - 0.16, cx + 0.16, 0.48, 0.82, 0.04, 0.44)
        # Branded red chicken bucket & cup on window table
        add_cylinder(f"JB_TableBucket_{tag}", col_window, mat_red, tx - 0.12, 0.62, 0.80, 1.00, 0.08, 0.10, 10)
        add_cylinder(f"JB_TableCup_{tag}", col_window, mat_yellow, tx + 0.18, 0.66, 0.80, 0.96, 0.038, 0.048, 8)
        # Warm glowing pendant lamp hanging inside window
        add_cylinder(f"JB_PendantCord_{tag}", col_window, mat_charcoal, tx, 0.65, 2.38, 3.05, 0.015, 0.015, 6)
        add_cylinder(f"JB_PendantShade_{tag}", col_window, mat_red, tx, 0.65, 2.22, 2.38, 0.18, 0.08, 12)
        add_cylinder(f"JB_PendantBulb_{tag}", col_window, mat_led_warm, tx, 0.65, 2.16, 2.24, 0.12, 0.12, 10)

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
    build_jollibee()
