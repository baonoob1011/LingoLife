"""
LifeLingo 3D — The Gioi Di Dong (thegioididong.com) Exterior Generator (Blender 5.2+)
EXTERIOR ONLY — replaces src/fe/public/assets/3d/previews/pet-shop-exterior.glb
while preserving building ID ('pet-shop'), footprint, entrance & gameplay systems.

Uses the authentic official thegioididong.com logos imported directly:
  - assets/brands/thegioididong/official/tgdd-logo-commons.png (1200x360, ratio 3.333:1)
  - assets/brands/thegioididong/official/tgdd-logo-vnlogos.png (official yellow-circle human symbol)
Zero redrawing or distortion of the official brand logo.

Exact local Blender coordinate footprint matching original pet-shop-exterior.glb:
  X in [-3.620, +3.620]  (Width 7.24m, centered at X=0)
  Y in [-1.26, +10.239]  (Front wall at Y=-0.38; canopy to Y=-1.22; rear at Y=+10.239)
  Z in [0.00, +8.445]    (2-story modern black-and-yellow electronics retail flagship)

Performance optimization:
  - Shared PBR materials and screen textures
  - Static batching by material before glTF export (minimizes Three.js draw calls)
  - Glass materials prefixed 'TGDD_Glass_' for proper transparency & no shadow casting
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "thegioididong")
OFFICIAL_DIR = os.path.join(BRAND_DIR, "official")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_GLB = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "pet-shop-exterior.glb"
)
OUT_BLEND = os.path.join(
    REPO_ROOT, "assets", "blender", "buildings", "The_Gioi_Di_Dong_Exterior.blend"
)

X_MIN = -3.62
X_MAX = 3.62
Y_FRONT_WALL = -0.38
Y_BACK = 10.239
Z_MAX = 8.445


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


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(hex_str):
    h = hex_str.lstrip("#")
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
    )


def make_pbr_mat(
    name,
    color_hex,
    roughness=0.45,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
    double_sided=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgb = hex_rgb(color_hex) if isinstance(color_hex, str) else color_hex
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        ergb = hex_rgb(emission_hex) if isinstance(emission_hex, str) else emission_hex
        bsdf.inputs["Emission Color"].default_value = (*ergb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_image_mat(
    name,
    filepath,
    roughness=0.28,
    metallic=0.0,
    emissive_strength=0.45,
    double_sided=False,
):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required TGDD texture not found: {filepath}")
    img = bpy.data.images.load(filepath, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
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
    return mat


def add_box(name, col, mat, x0, x1, y0, y1, z0, z1, bevel=0.0, rot_x=0.0, pivot=None):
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
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )

    if rot_x != 0.0:
        if pivot is None:
            pivot = Vector(((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5))
        bmesh.ops.rotate(
            bm,
            verts=bm.verts,
            cent=pivot,
            matrix=Matrix.Rotation(rot_x, 3, "X"),
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, col, mat, cx, cy, z0, z1, r_bot, r_top=None, segs=12):
    if r_top is None:
        r_top = r_bot
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=z1 - z0,
        matrix=Matrix.Translation((cx, cy, (z0 + z1) * 0.5)),
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_front_quad(name, col, mat, x0, x1, y, z0, z1, rot_x=0.0, pivot=None):
    """Front-facing (-Y normal) textured quad with non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((x0, y, z0))
    v1 = bm.verts.new((x1, y, z0))
    v2 = bm.verts.new((x1, y, z1))
    v3 = bm.verts.new((x0, y, z1))
    face = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv

    if rot_x != 0.0:
        if pivot is None:
            pivot = Vector(((x0 + x1) * 0.5, y, (z0 + z1) * 0.5))
        bmesh.ops.rotate(
            bm,
            verts=bm.verts,
            cent=pivot,
            matrix=Matrix.Rotation(rot_x, 3, "X"),
        )

    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_side_quad(name, col, mat, x, y0, y1, z0, z1, facing_pos_x=True):
    """Side-facing textured quad (for projecting blade sign)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((x, y0, z0))
    v1 = bm.verts.new((x, y1, z0))
    v2 = bm.verts.new((x, y1, z1))
    v3 = bm.verts.new((x, y0, z1))
    if facing_pos_x:
        face = bm.faces.new((v0, v1, v2, v3))
    else:
        face = bm.faces.new((v1, v0, v3, v2))
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_smartphone(col, idx, cx, cy, z_table, body_mat, screen_mat, metal_mat, dark_mat, tag_mat):
    """Detailed realistic smartphone on angled brushed-aluminum retail display stand."""
    # Aluminum display stand base + angled riser
    add_box(f"PhoneStandBase_{idx}", col, metal_mat, cx - 0.055, cx + 0.055, cy - 0.06, cy + 0.06, z_table, z_table + 0.015, bevel=0.004)
    add_box(f"PhoneStandStem_{idx}", col, metal_mat, cx - 0.025, cx + 0.025, cy + 0.01, cy + 0.035, z_table + 0.015, z_table + 0.14)
    # Angled metallic smartphone body (tilted -28 deg toward street viewer)
    tilt = math.radians(28.0)
    piv = Vector((cx, cy, z_table + 0.14))
    w, h, t = 0.095, 0.195, 0.014
    add_box(f"PhoneBody_{idx}", col, body_mat, cx - w * 0.5, cx + w * 0.5, cy - t * 0.5, cy + t * 0.5, z_table + 0.05, z_table + 0.05 + h, bevel=0.004, rot_x=tilt, pivot=piv)
    # Glossy UI screen face on front
    add_front_quad(f"PhoneScreen_{idx}", col, screen_mat, cx - w * 0.44, cx + w * 0.44, cy - t * 0.5 - 0.002, z_table + 0.06, z_table + 0.04 + h, rot_x=tilt, pivot=piv)
    # Rear camera island bump
    add_box(f"PhoneCamIsland_{idx}", col, dark_mat, cx - w * 0.40, cx - w * 0.02, cy + t * 0.5, cy + t * 0.5 + 0.008, z_table + 0.17, z_table + 0.23, rot_x=tilt, pivot=piv)
    # Electronic price tag card beside phone
    add_box(f"PhoneTag_{idx}", col, tag_mat, cx + 0.07, cx + 0.14, cy - 0.04, cy + 0.02, z_table, z_table + 0.06, rot_x=math.radians(22.0))


def add_laptop(col, idx, cx, cy, z_table, chassis_mat, dark_mat, screen_mat, tag_mat):
    """Detailed open laptop (MacBook / Windows Ultrabook) with angled glowing display lid."""
    w, d = 0.42, 0.28
    # Slim beveled aluminum base deck
    add_box(f"LapBase_{idx}", col, chassis_mat, cx - w * 0.5, cx + w * 0.5, cy - d * 0.5, cy + d * 0.5, z_table, z_table + 0.018, bevel=0.004)
    # Recessed black keyboard well & trackpad
    add_box(f"LapKeys_{idx}", col, dark_mat, cx - w * 0.42, cx + w * 0.42, cy - d * 0.08, cy + d * 0.36, z_table + 0.017, z_table + 0.022)
    add_box(f"LapTrackpad_{idx}", col, dark_mat, cx - 0.075, cx + 0.075, cy - d * 0.40, cy - d * 0.14, z_table + 0.017, z_table + 0.020)
    # Open screen lid hinged at rear (y = cy + d*0.48), angled 15 deg back
    hinge_y = cy + d * 0.47
    piv = Vector((cx, hinge_y, z_table + 0.018))
    lid_tilt = math.radians(15.0)
    lid_h = 0.27
    add_box(f"LapLid_{idx}", col, chassis_mat, cx - w * 0.5, cx + w * 0.5, hinge_y - 0.006, hinge_y + 0.008, z_table + 0.018, z_table + 0.018 + lid_h, bevel=0.003, rot_x=lid_tilt, pivot=piv)
    add_front_quad(f"LapScreen_{idx}", col, screen_mat, cx - w * 0.46, cx + w * 0.46, hinge_y - 0.008, z_table + 0.035, z_table + 0.005 + lid_h, rot_x=lid_tilt, pivot=piv)
    # Electronic price tag in front of laptop
    add_box(f"LapTag_{idx}", col, tag_mat, cx + 0.14, cx + 0.22, cy - d * 0.5 - 0.07, cy - d * 0.5 - 0.01, z_table, z_table + 0.06, rot_x=math.radians(24.0))


def add_tablet(col, idx, cx, cy, z_table, chassis_mat, screen_mat, metal_mat):
    """Detailed iPad / Android tablet on angled aluminum stand."""
    add_box(f"TabStand_{idx}", col, metal_mat, cx - 0.08, cx + 0.08, cy - 0.06, cy + 0.08, z_table, z_table + 0.02)
    tilt = math.radians(24.0)
    piv = Vector((cx, cy, z_table + 0.14))
    w, h = 0.26, 0.19
    add_box(f"TabBody_{idx}", col, chassis_mat, cx - w * 0.5, cx + w * 0.5, cy - 0.008, cy + 0.008, z_table + 0.05, z_table + 0.05 + h, bevel=0.004, rot_x=tilt, pivot=piv)
    add_front_quad(f"TabScreen_{idx}", col, screen_mat, cx - w * 0.45, cx + w * 0.45, cy - 0.010, z_table + 0.06, z_table + 0.04 + h, rot_x=tilt, pivot=piv)


def add_smartwatch(col, idx, cx, cy, z_table, case_mat, strap_mat, screen_mat, stand_mat):
    """Smartwatch on cylindrical display riser."""
    add_cylinder(f"WatchStand_{idx}", col, stand_mat, cx, cy, z_table, z_table + 0.09, 0.036, 0.026, 12)
    add_box(f"WatchStrap_{idx}", col, strap_mat, cx - 0.022, cx + 0.022, cy - 0.045, cy + 0.045, z_table + 0.085, z_table + 0.145, bevel=0.006)
    add_box(f"WatchCase_{idx}", col, case_mat, cx - 0.032, cx + 0.032, cy - 0.036, cy + 0.018, z_table + 0.095, z_table + 0.155, bevel=0.008)
    add_front_quad(f"WatchFace_{idx}", col, screen_mat, cx - 0.024, cx + 0.024, cy - 0.038, z_table + 0.102, z_table + 0.148)


def add_headphones(col, idx, cx, cy, z_table, metal_mat, cup_mat, pad_mat):
    """Over-ear headphones on brushed aluminum stand."""
    add_cylinder(f"HPStandBase_{idx}", col, metal_mat, cx, cy, z_table, z_table + 0.018, 0.065, 0.065, 12)
    add_cylinder(f"HPStandPole_{idx}", col, metal_mat, cx, cy, z_table + 0.018, z_table + 0.28, 0.012, 0.012, 8)
    # Headband arch & earcups
    add_box(f"HPArch_{idx}", col, cup_mat, cx - 0.095, cx + 0.095, cy - 0.022, cy + 0.022, z_table + 0.25, z_table + 0.285, bevel=0.008)
    for sx in (-0.092, 0.092):
        add_box(f"HPArm_{idx}_{sx}", col, metal_mat, cx + sx - 0.012, cx + sx + 0.012, cy - 0.015, cy + 0.015, z_table + 0.14, z_table + 0.26)
        add_box(f"HPCup_{idx}_{sx}", col, cup_mat, cx + sx - 0.026, cx + sx + 0.026, cy - 0.048, cy + 0.048, z_table + 0.11, z_table + 0.20, bevel=0.012)
        add_box(f"HPPad_{idx}_{sx}", col, pad_mat, cx + sx - 0.018, cx + sx + 0.018, cy - 0.040, cy + 0.040, z_table + 0.12, z_table + 0.19, bevel=0.008)


def batch_by_material():
    """Static batching: join all meshes sharing the same material into one mesh per material."""
    bpy.ops.object.select_all(action="DESELECT")
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data.materials:
            continue
        mat_name = obj.data.materials[0].name
        groups.setdefault(mat_name, []).append(obj)

    col_batched = ensure_collection("TGDD_Batched")
    for mat_name, objs in groups.items():
        if len(objs) == 1:
            objs[0].name = f"TGDD_Mesh_{mat_name}"
            link_obj(objs[0], col_batched)
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        joined = bpy.context.active_object
        joined.name = f"TGDD_Mesh_{mat_name}"
        link_obj(joined, col_batched)


def build_tgdd_store():
    clear_scene()

    col_arch = ensure_collection("Architecture")
    col_sign = ensure_collection("Signage")
    col_showroom = ensure_collection("ShowroomDisplay")
    col_products = ensure_collection("ElectronicsProducts")

    # =========================================================================
    # SHARED PBR MATERIALS
    # =========================================================================
    mat_black_panel = make_pbr_mat("TGDD_BlackPanel", "#111214", roughness=0.38, metallic=0.22)
    mat_charcoal = make_pbr_mat("TGDD_CharcoalClad", "#1E2228", roughness=0.42, metallic=0.28)
    mat_slate_gray = make_pbr_mat("TGDD_SlateGray", "#323842", roughness=0.48, metallic=0.20)
    mat_yellow = make_pbr_mat("TGDD_BrandYellow", "#FFD400", roughness=0.28, metallic=0.08)
    mat_yellow_led = make_pbr_mat(
        "TGDD_YellowLED", "#FFD400", roughness=0.22, emission_hex="#FFD400", emission_strength=1.25
    )
    mat_alum_black = make_pbr_mat("TGDD_AluminumBlack", "#16191E", roughness=0.30, metallic=0.82)
    mat_brushed_silver = make_pbr_mat("TGDD_BrushedSilver", "#D0D6DE", roughness=0.22, metallic=0.88)
    mat_titanium = make_pbr_mat("TGDD_Titanium", "#8A8D93", roughness=0.24, metallic=0.85)
    mat_phone_blue = make_pbr_mat("TGDD_PhoneBlue", "#1D4ED8", roughness=0.22, metallic=0.65)
    mat_phone_gold = make_pbr_mat("TGDD_PhoneGold", "#D4AF37", roughness=0.24, metallic=0.78)
    mat_case_coral = make_pbr_mat("TGDD_CaseCoral", "#F43F5E", roughness=0.45)
    mat_case_mint = make_pbr_mat("TGDD_CaseMint", "#10B981", roughness=0.45)
    mat_white_tile = make_pbr_mat("TGDD_ShowroomTile", "#F1F3F6", roughness=0.36)
    mat_white_wall = make_pbr_mat("TGDD_ShowroomWall", "#F6F7F9", roughness=0.58)
    mat_oak_table = make_pbr_mat("TGDD_DisplayOak", "#C9A678", roughness=0.48)
    mat_roof_gray = make_pbr_mat("TGDD_RoofConcrete", "#686D75", roughness=0.85)
    mat_led_white = make_pbr_mat(
        "TGDD_ShowroomLED", "#FFFFFF", roughness=0.18, emission_hex="#F8FBFF", emission_strength=1.65
    )
    mat_upper_glow = make_pbr_mat(
        "TGDD_UpperOfficeGlow", "#FFF5DC", roughness=0.45, emission_hex="#FFE8B6", emission_strength=1.40
    )
    mat_upper_cool = make_pbr_mat(
        "TGDD_UpperOfficeCool", "#DCEEFF", roughness=0.45, emission_hex="#C8E4FF", emission_strength=0.65
    )
    mat_glass_ground = make_pbr_mat(
        "TGDD_Glass_Ground", "#B6DCF2", roughness=0.06, metallic=0.15, alpha=0.20, double_sided=True
    )
    mat_glass_upper = make_pbr_mat(
        "TGDD_Glass_Upper", "#6FA0BE", roughness=0.08, metallic=0.28, alpha=0.36, double_sided=True
    )
    mat_tag_white = make_pbr_mat(
        "TGDD_PriceTag", "#FFFFFF", roughness=0.3, emission_hex="#F8FAFC", emission_strength=0.45
    )

    # Image Materials (official logo & high-res electronics retail signage/screens)
    mat_main_sign = make_image_mat(
        "TGDD_Tex_MainFascia", os.path.join(TEX_DIR, "main-fascia-sign.png"), emissive_strength=0.85
    )
    mat_canopy_sign = make_image_mat(
        "TGDD_Tex_CanopyFascia", os.path.join(TEX_DIR, "canopy-fascia.png"), emissive_strength=0.62
    )
    mat_promo_phones = make_image_mat(
        "TGDD_Tex_PromoPhones", os.path.join(TEX_DIR, "promo-smartphones.png"), emissive_strength=0.55
    )
    mat_promo_laptops = make_image_mat(
        "TGDD_Tex_PromoLaptops", os.path.join(TEX_DIR, "promo-laptops.png"), emissive_strength=0.55
    )
    mat_digital_ad = make_image_mat(
        "TGDD_Tex_DigitalAd", os.path.join(TEX_DIR, "digital-ad-screen.png"), emissive_strength=0.95
    )
    mat_interior_banner = make_image_mat(
        "TGDD_Tex_InteriorBanner",
        os.path.join(TEX_DIR, "interior-service-banner.png"),
        emissive_strength=0.65,
    )
    mat_phone_screen = make_image_mat(
        "TGDD_Tex_PhoneScreen", os.path.join(TEX_DIR, "phone-screen-ui.png"), emissive_strength=1.10
    )
    mat_laptop_screen = make_image_mat(
        "TGDD_Tex_LaptopScreen", os.path.join(TEX_DIR, "laptop-screen-ui.png"), emissive_strength=1.05
    )
    mat_blade_icon = make_image_mat(
        "TGDD_Tex_BladeIcon",
        os.path.join(OFFICIAL_DIR, "tgdd-logo-vnlogos.png"),
        emissive_strength=0.85,
    )

    # =========================================================================
    # 1. BUILDING ENVELOPE & MODERN BLACK/YELLOW ARCHITECTURAL SHELL
    # =========================================================================
    add_box("Wall_SideL", col_arch, mat_charcoal, X_MIN, X_MIN + 0.24, Y_FRONT_WALL, Y_BACK, 0.0, 8.20)
    add_box("Wall_SideR", col_arch, mat_charcoal, X_MAX - 0.24, X_MAX, Y_FRONT_WALL, Y_BACK, 0.0, 8.20)
    add_box("Wall_Rear", col_arch, mat_charcoal, X_MIN, X_MAX, Y_BACK - 0.28, Y_BACK, 0.0, 8.20)
    add_box("Roof_Slab", col_arch, mat_roof_gray, X_MIN + 0.10, X_MAX - 0.10, Y_FRONT_WALL + 0.10, Y_BACK - 0.10, 7.90, 8.15)
    add_box("Parapet_L", col_arch, mat_black_panel, X_MIN, X_MIN + 0.24, Y_FRONT_WALL, Y_BACK, 8.15, 8.38)
    add_box("Parapet_R", col_arch, mat_black_panel, X_MAX - 0.24, X_MAX, Y_FRONT_WALL, Y_BACK, 8.15, 8.38)
    add_box("Parapet_Rear", col_arch, mat_black_panel, X_MIN, X_MAX, Y_BACK - 0.24, Y_BACK, 8.15, 8.38)

    # Ground floor architectural side columns (black composite cladding with yellow vertical accent)
    add_box("Col_OuterL", col_arch, mat_black_panel, X_MIN, -3.28, Y_FRONT_WALL - 0.08, 0.10, 0.0, 4.34, bevel=0.012)
    add_box("Col_OuterR", col_arch, mat_black_panel, 3.28, X_MAX, Y_FRONT_WALL - 0.08, 0.10, 0.0, 4.34, bevel=0.012)
    add_box("Col_YellowStripL", col_arch, mat_yellow_led, X_MIN + 0.06, X_MIN + 0.14, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.06, 0.20, 4.28)
    add_box("Col_YellowStripR", col_arch, mat_yellow_led, X_MAX - 0.14, X_MAX - 0.06, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.06, 0.20, 4.28)

    # Entrance side mullions framing wide glass doors (X in [-0.90, +0.90] open for Entrances.tsx)
    add_box("DoorFrame_L", col_arch, mat_alum_black, -0.96, -0.88, Y_FRONT_WALL - 0.04, 0.05, 0.04, 2.74)
    add_box("DoorFrame_R", col_arch, mat_alum_black, 0.88, 0.96, Y_FRONT_WALL - 0.04, 0.05, 0.04, 2.74)
    add_box("DoorFrame_Top", col_arch, mat_alum_black, -0.96, 0.96, Y_FRONT_WALL - 0.04, 0.05, 2.66, 2.76)

    # Clean tiled entrance flooring apron
    add_box("Entrance_TileApron", col_arch, mat_white_tile, -3.56, 3.56, -0.92, 0.10, 0.00, 0.05, bevel=0.008)
    add_box("Entrance_YellowMatEdge", col_arch, mat_yellow, -1.05, 1.05, -0.92, -0.84, 0.046, 0.055)

    # =========================================================================
    # 2. ILLUMINATED OFFICIAL thegioididong.com SIGNAGE & ENTRANCE CANOPY
    # =========================================================================
    # Large Illuminated Storefront Fascia Box (Z = 2.98..4.34, X = -3.60..+3.60)
    add_box("Fascia_Backing", col_sign, mat_black_panel, X_MIN, X_MAX, Y_FRONT_WALL - 0.18, 0.12, 2.96, 4.36, bevel=0.015)
    add_box("Fascia_YellowTopBar", col_sign, mat_yellow_led, X_MIN, X_MAX, Y_FRONT_WALL - 0.21, Y_FRONT_WALL - 0.12, 4.30, 4.38)
    add_box("Fascia_YellowBotBar", col_sign, mat_yellow_led, X_MIN, X_MAX, Y_FRONT_WALL - 0.21, Y_FRONT_WALL - 0.12, 2.94, 3.00)
    # Exact 5.333:1 face (6.84m x 1.28m -> matches 2048x384 texture with ZERO logo distortion!)
    add_front_quad("Fascia_OfficialLogoFace", col_sign, mat_main_sign, -3.42, 3.42, Y_FRONT_WALL - 0.188, 3.01, 4.29)

    # Premium Entrance Canopy (Z = 2.68..2.94, projects to Y = -1.20)
    add_box("Canopy_Body", col_arch, mat_black_panel, -1.48, 1.48, -1.20, Y_FRONT_WALL + 0.04, 2.68, 2.94, bevel=0.014)
    add_front_quad("Canopy_YellowBanner", col_sign, mat_canopy_sign, -1.44, 1.44, -1.206, 2.69, 2.93)
    # Bright recessed LED soffit strips under canopy
    for lx in (-0.85, 0.0, 0.85):
        add_box(f"Canopy_LED_{lx}", col_arch, mat_led_white, lx - 0.22, lx + 0.22, -0.92, -0.76, 2.67, 2.685)

    # Projecting Illuminated Side Blade Sign (right side pier, square official human-symbol icon)
    add_box("Blade_Bracket", col_sign, mat_alum_black, 3.36, 3.48, -0.96, Y_FRONT_WALL - 0.06, 3.32, 3.92)
    add_box("Blade_Housing", col_sign, mat_yellow, 3.34, 3.50, -1.16, -0.54, 3.30, 3.94, bevel=0.015)
    add_side_quad("Blade_FaceR", col_sign, mat_blade_icon, 3.506, -1.14, -0.56, 3.32, 3.92, facing_pos_x=True)
    add_side_quad("Blade_FaceL", col_sign, mat_blade_icon, 3.334, -1.14, -0.56, 3.32, 3.92, facing_pos_x=False)

    # =========================================================================
    # 3. UPPER-FLOOR MODERN COMMERCIAL FACADE (Z = 4.36..8.445)
    # =========================================================================
    # Sleek charcoal & black architectural cladding panels
    add_box("Upper_Wall_Lower", col_arch, mat_charcoal, X_MIN, X_MAX, Y_FRONT_WALL, 0.12, 4.36, 5.02)
    add_box("Upper_Wall_Upper", col_arch, mat_charcoal, X_MIN, X_MAX, Y_FRONT_WALL, 0.12, 7.22, 8.20)
    # Vertical architectural mullions/pilasters dividing 3 modern glass bays
    for name, x0, x1 in [
        ("Upper_Pier_L", X_MIN, -3.28),
        ("Upper_Pier_ML", -1.24, -0.94),
        ("Upper_Pier_MR", 0.94, 1.24),
        ("Upper_Pier_R", 3.28, X_MAX),
    ]:
        add_box(name, col_arch, mat_black_panel, x0, x1, Y_FRONT_WALL - 0.07, 0.12, 4.36, 8.20, bevel=0.012)

    # Subtle architectural vertical yellow accent lines on outer upper piers
    add_box("Upper_YellowAccentL", col_arch, mat_yellow_led, X_MIN + 0.08, X_MIN + 0.16, Y_FRONT_WALL - 0.09, Y_FRONT_WALL - 0.05, 4.46, 8.12)
    add_box("Upper_YellowAccentR", col_arch, mat_yellow_led, X_MAX - 0.16, X_MAX - 0.08, Y_FRONT_WALL - 0.09, Y_FRONT_WALL - 0.05, 4.46, 8.12)

    # 3 Premium Upper-Floor Glass Windows (illuminated modern commercial interior backing)
    for bname, bx0, bx1, warm in [
        ("UpWinL", -3.28, -1.24, True),
        ("UpWinC", -0.94, 0.94, True),
        ("UpWinR", 1.24, 3.28, False),
    ]:
        bz0, bz1 = 5.02, 7.22
        add_box(f"{bname}_Sill", col_arch, mat_slate_gray, bx0 - 0.02, bx1 + 0.02, Y_FRONT_WALL - 0.09, 0.04, bz0 - 0.08, bz0)
        add_box(f"{bname}_FrmL", col_arch, mat_alum_black, bx0, bx0 + 0.055, Y_FRONT_WALL - 0.03, 0.06, bz0, bz1)
        add_box(f"{bname}_FrmR", col_arch, mat_alum_black, bx1 - 0.055, bx1, Y_FRONT_WALL - 0.03, 0.06, bz0, bz1)
        add_box(f"{bname}_FrmB", col_arch, mat_alum_black, bx0, bx1, Y_FRONT_WALL - 0.03, 0.06, bz0, bz0 + 0.055)
        add_box(f"{bname}_FrmT", col_arch, mat_alum_black, bx0, bx1, Y_FRONT_WALL - 0.03, 0.06, bz1 - 0.055, bz1)
        mid = (bx0 + bx1) * 0.5
        add_box(f"{bname}_MulV", col_arch, mat_alum_black, mid - 0.022, mid + 0.022, Y_FRONT_WALL - 0.02, 0.05, bz0, bz1)
        add_box(f"{bname}_MulH", col_arch, mat_alum_black, bx0, bx1, Y_FRONT_WALL - 0.02, 0.05, bz1 - 0.56, bz1 - 0.51)
        # Illuminated interior backing (warm/cool showroom office glow — no black placeholder windows!)
        add_box(f"{bname}_Back", col_arch, mat_upper_glow if warm else mat_upper_cool, bx0 + 0.05, bx1 - 0.05, 0.22, 0.28, bz0 + 0.04, bz1 - 0.04)
        # Subtle modern ceiling light louver bars visible behind glass
        add_box(f"{bname}_Louver", col_arch, mat_led_white, bx0 + 0.20, bx1 - 0.20, 0.14, 0.20, bz1 - 0.20, bz1 - 0.14)
        add_box(f"{bname}_Glass", col_arch, mat_glass_upper, bx0 + 0.05, bx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, bz0 + 0.05, bz1 - 0.05)

    # Modern Roofline Parapet Cap & Yellow LED Architectural Crown Strip
    add_box("Roof_CrownCap", col_arch, mat_black_panel, X_MIN, X_MAX, Y_FRONT_WALL - 0.14, 0.22, 8.16, Z_MAX, bevel=0.014)
    add_box("Roof_YellowLine", col_arch, mat_yellow_led, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL - 0.155, Y_FRONT_WALL - 0.10, 8.20, 8.28)

    # =========================================================================
    # 4. FLOOR-TO-CEILING GROUND WINDOWS & ELECTRONICS SHOWROOM PREVIEW
    # =========================================================================
    for wname, wx0, wx1 in [("GWinL", -3.28, -0.96), ("GWinR", 0.96, 3.28)]:
        add_box(f"{wname}_FrmL", col_arch, mat_alum_black, wx0, wx0 + 0.05, Y_FRONT_WALL - 0.02, 0.05, 0.05, 2.94)
        add_box(f"{wname}_FrmR", col_arch, mat_alum_black, wx1 - 0.05, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.05, 2.94)
        add_box(f"{wname}_FrmB", col_arch, mat_alum_black, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.05, 0.12)
        add_box(f"{wname}_FrmT", col_arch, mat_alum_black, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 2.86, 2.94)
        # Clear floor-to-ceiling glass
        add_box(f"{wname}_Glass", col_arch, mat_glass_ground, wx0 + 0.05, wx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, 0.12, 2.86)

    # Lightweight Showroom Alcoves (Left X:-3.36..-0.98, Right X:+0.98..+3.36, Y:0.06..2.38)
    # Center corridor X in [-0.98, +0.98] stays open for ShopWindow NPC preview!
    for sname, sx0, sx1 in [("ShowL", -3.38, -0.98), ("ShowR", 0.98, 3.38)]:
        add_box(f"{sname}_Floor", col_showroom, mat_white_tile, sx0, sx1, 0.05, 2.38, 0.00, 0.08)
        add_box(f"{sname}_BackWall", col_showroom, mat_white_wall, sx0, sx1, 2.30, 2.40, 0.08, 2.96)
        add_box(f"{sname}_Ceiling", col_showroom, mat_white_wall, sx0, sx1, 0.05, 2.38, 2.88, 2.96)
        # Bright showroom ceiling LED light panels
        add_box(f"{sname}_LED1", col_showroom, mat_led_white, sx0 + 0.25, sx1 - 0.25, 0.55, 0.95, 2.86, 2.88)
        add_box(f"{sname}_LED2", col_showroom, mat_led_white, sx0 + 0.25, sx1 - 0.25, 1.45, 1.85, 2.86, 2.88)

    # --- LEFT SHOWROOM: SMARTPHONES, SMARTWATCHES, AUDIO & ACCESSORIES ---
    # Flagship Oak & Black Experience Table (X:-3.12..-1.24, Y:0.58..1.38, Z:0.08..0.90)
    add_box("TableL_Base", col_showroom, mat_black_panel, -3.02, -1.34, 0.68, 1.28, 0.08, 0.84, bevel=0.01)
    add_box("TableL_Top", col_showroom, mat_oak_table, -3.14, -1.22, 0.56, 1.40, 0.84, 0.90, bevel=0.012)
    add_box("TableL_YellowTrim", col_showroom, mat_yellow, -3.04, -1.32, 0.67, 0.69, 0.72, 0.78)

    # 4 Detailed Flagship Smartphones (iPhone, Samsung, OPPO, Xiaomi) on angled stands
    phone_specs = [
        (-2.90, 0.82, mat_titanium),
        (-2.46, 0.82, mat_phone_blue),
        (-2.02, 0.82, mat_phone_gold),
        (-1.58, 0.82, mat_black_panel),
    ]
    for pi, (px, py, pmat) in enumerate(phone_specs):
        add_smartphone(
            col_products, pi, px, py, 0.90, pmat, mat_phone_screen, mat_brushed_silver, mat_alum_black, mat_tag_white
        )

    # Back row of left table: 2 Smartwatches, Wireless Earbuds, Over-Ear Headphones, Bluetooth Speaker
    add_smartwatch(col_products, 0, -2.86, 1.18, 0.90, mat_titanium, mat_black_panel, mat_phone_screen, mat_brushed_silver)
    add_smartwatch(col_products, 1, -2.50, 1.18, 0.90, mat_phone_gold, mat_case_coral, mat_phone_screen, mat_brushed_silver)
    # Wireless Earbuds in open charging cases
    for ei, ex in enumerate([-2.16, -1.96]):
        add_box(f"EarbudsCase_{ei}", col_products, mat_white_wall, ex - 0.032, ex + 0.032, 1.14, 1.20, 0.90, 0.955, bevel=0.01)
        add_box(f"EarbudsLid_{ei}", col_products, mat_white_wall, ex - 0.030, ex + 0.030, 1.19, 1.21, 0.955, 0.995, bevel=0.008)
    # Over-Ear Headphones on aluminum stand
    add_headphones(col_products, 0, -1.66, 1.18, 0.90, mat_brushed_silver, mat_black_panel, mat_slate_gray)
    # Cylindrical Bluetooth Speaker
    add_cylinder("BTSpeaker_Body", col_products, mat_phone_blue, -1.36, 1.16, 0.90, 1.12, 0.055, 0.055, 14)
    add_cylinder("BTSpeaker_Ring", col_products, mat_yellow, -1.36, 1.16, 1.11, 1.13, 0.056, 0.056, 14)

    # Accessories Wall Rack (Phone Cases, Fast Chargers, Power Banks) on Left Back Wall
    add_box("AccWall_Panel", col_showroom, mat_black_panel, -3.30, -2.26, 2.22, 2.30, 0.72, 2.48)
    for row in range(3):
        rz = 1.98 - row * 0.42
        add_box(f"AccShelf_{row}", col_showroom, mat_yellow, -3.24, -2.32, 2.08, 2.24, rz - 0.02, rz)
        for ci in range(4):
            ax = -3.14 + ci * 0.24
            cmat = [mat_case_coral, mat_phone_blue, mat_case_mint, mat_yellow][ci]
            if row == 0:  # Phone Cases
                add_box(f"PhoneCase_{ci}", col_products, cmat, ax - 0.045, ax + 0.045, 2.13, 2.18, rz, rz + 0.18, bevel=0.006)
            elif row == 1:  # Fast Chargers & Boxes
                add_box(f"Charger_{ci}", col_products, mat_white_wall, ax - 0.05, ax + 0.05, 2.11, 2.20, rz, rz + 0.14, bevel=0.005)
            else:  # Power Banks
                add_box(f"PowerBank_{ci}", col_products, mat_slate_gray if ci % 2 == 0 else mat_titanium, ax - 0.045, ax + 0.045, 2.12, 2.18, rz, rz + 0.16, bevel=0.006)

    # Illuminated Smartphone Promo Poster Frame inside Left Window
    add_box("PromoFrameL", col_sign, mat_black_panel, -2.14, -1.14, 2.22, 2.29, 0.92, 2.30, bevel=0.01)
    add_front_quad("PromoPosterL", col_sign, mat_promo_phones, -2.10, -1.18, 2.212, 0.96, 2.26)

    # --- RIGHT SHOWROOM: MACBOOKS, WINDOWS LAPTOPS, IPADS, TABLETS & DIGITAL TOTEM ---
    # Flagship Laptop & Tablet Experience Table (X:+1.22..+3.14, Y:0.56..1.44, Z:0.08..0.90)
    add_box("TableR_Base", col_showroom, mat_black_panel, 1.34, 3.02, 0.68, 1.32, 0.08, 0.84, bevel=0.01)
    add_box("TableR_Top", col_showroom, mat_oak_table, 1.22, 3.14, 0.56, 1.44, 0.84, 0.90, bevel=0.012)
    add_box("TableR_YellowTrim", col_showroom, mat_yellow, 1.32, 3.04, 0.67, 0.69, 0.72, 0.78)

    # 2 MacBooks (brushed silver) & 2 Windows Ultrabooks (charcoal/titanium)
    add_laptop(col_products, 0, 1.56, 0.82, 0.90, mat_brushed_silver, mat_alum_black, mat_laptop_screen, mat_tag_white)
    add_laptop(col_products, 1, 2.14, 0.82, 0.90, mat_titanium, mat_alum_black, mat_laptop_screen, mat_tag_white)
    add_laptop(col_products, 2, 2.74, 0.82, 0.90, mat_charcoal, mat_alum_black, mat_laptop_screen, mat_tag_white)
    # 2 Tablets (iPad & Android Tablet) on angled aluminum stands on back row
    add_tablet(col_products, 0, 1.66, 1.24, 0.90, mat_brushed_silver, mat_laptop_screen, mat_brushed_silver)
    add_tablet(col_products, 1, 2.16, 1.24, 0.90, mat_charcoal, mat_phone_screen, mat_brushed_silver)
    # 4th Laptop (compact 13" MacBook Air) on back right
    add_laptop(col_products, 3, 2.76, 1.22, 0.90, mat_brushed_silver, mat_alum_black, mat_laptop_screen, mat_tag_white)

    # Freestanding Digital Advertising Totem Screen right inside Right Window corner
    add_box("DigitalTotem_Base", col_sign, mat_black_panel, 2.66, 3.24, 1.72, 2.10, 0.08, 0.16)
    add_box("DigitalTotem_Body", col_sign, mat_black_panel, 2.68, 3.22, 1.84, 1.98, 0.16, 2.12, bevel=0.015)
    add_box("DigitalTotem_YellowRim", col_sign, mat_yellow_led, 2.67, 3.23, 1.83, 1.86, 2.08, 2.13)
    add_front_quad("DigitalTotem_Screen", col_sign, mat_digital_ad, 2.72, 3.18, 1.832, 0.24, 2.04)

    # Customer Service & Checkout Counter Banner + Laptop Promo Poster on Right Back Wall
    add_front_quad("ShowR_ServiceBanner", col_sign, mat_interior_banner, 1.06, 2.62, 2.285, 2.12, 2.52)
    add_box("PromoFrameR", col_sign, mat_black_panel, 1.18, 2.14, 2.22, 2.29, 0.78, 2.04, bevel=0.01)
    add_front_quad("PromoPosterR", col_sign, mat_promo_laptops, 1.22, 2.10, 2.212, 0.82, 2.00)

    # =========================================================================
    # STATIC BATCHING & EXPORT
    # =========================================================================
    batch_by_material()

    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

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
    mesh_count = 0
    mins = [1e9, 1e9, 1e9]
    maxs = [-1e9, -1e9, -1e9]
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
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
    print(f"BATCHED MESHES (DRAW CALLS): {mesh_count}")
    print(f"TRIANGLES: {total_tris}")
    print(f"BBOX MIN: {[round(v, 3) for v in mins]}  MAX: {[round(v, 3) for v in maxs]}")


if __name__ == "__main__":
    build_tgdd_store()
