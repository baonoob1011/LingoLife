"""
Headless Blender 5.2 script to build the modern FPT Shop electronics flagship exterior
+ lightweight showroom & electronics window preview matching the exact gift-shop footprint:
  Blender Z-up: X in [-3.60, +3.60], Y in [-1.10, +10.20], Z in [0.0, 8.20]
  glTF Y-up:    X in [-3.60, +3.60], Y in [0.0, 8.20], Z in [-10.20, +1.10]
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_fptshop_exterior.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler

REPO_ROOT = os.path.abspath(".")
TEX_DIR = os.path.join(REPO_ROOT, "assets", "brands", "fptshop", "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "FPT_Shop_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "gift-shop-exterior.glb"
)

bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(
        v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals
    ) + (1.0,)


def make_pbr(
    name,
    hex_color,
    roughness=0.42,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(
    name,
    filename,
    roughness=0.28,
    metallic=0.05,
    emission_strength=0.0,
    repeat=(1.0, 1.0),
    emissive_filename=None,
):
    image_path = os.path.join(TEX_DIR, filename)
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing FPT Shop texture: {image_path}")
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex = nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path)
    img.colorspace_settings.name = "sRGB"
    img.pack()
    tex.image = img
    tex.interpolation = "Linear"

    if repeat != (1.0, 1.0):
        tc = nodes.new("ShaderNodeTexCoord")
        mp = nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (repeat[0], repeat[1], 1.0)
        links.new(tc.outputs["UV"], mp.inputs["Vector"])
        links.new(mp.outputs["Vector"], tex.inputs["Vector"])

    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if emission_strength > 0:
        if emissive_filename:
            em_path = os.path.join(TEX_DIR, emissive_filename)
            if not os.path.exists(em_path):
                raise FileNotFoundError(f"Missing FPT Shop emissive texture: {em_path}")
            em_tex = nodes.new("ShaderNodeTexImage")
            em_img = bpy.data.images.load(em_path)
            em_img.colorspace_settings.name = "sRGB"
            em_img.pack()
            em_tex.image = em_img
            em_tex.interpolation = "Linear"
            links.new(em_tex.outputs["Color"], bsdf.inputs["Emission Color"])
        else:
            links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# ---------------------------------------------------------------------------
# Shared PBR Materials (Batched by material for minimal draw calls)
# ---------------------------------------------------------------------------
M_FPT_RED = make_pbr("FPT_RedClad", "#B51B21", roughness=0.52, metallic=0.16)
M_BLACK_ALU = make_pbr("FPT_BlackAluminum", "#15181E", roughness=0.30, metallic=0.72)
M_DARK_WALL = make_pbr("FPT_DarkClad", "#20242C", roughness=0.48, metallic=0.22)
M_WHITE_WALL = make_pbr("FPT_WhitePanel", "#F3F5F8", roughness=0.32, metallic=0.04)
M_SILVER_METAL = make_pbr("FPT_BrushedAluminum", "#CFD5DF", roughness=0.22, metallic=0.88)
M_TITANIUM = make_pbr("FPT_Titanium", "#8C939E", roughness=0.26, metallic=0.85)
M_KEYCAP = make_pbr("FPT_KeyboardDark", "#1A1D24", roughness=0.55, metallic=0.15)
M_RGB_ACCENT = make_pbr("FPT_RedLED", "#FF2A36", roughness=0.18, emission_hex="#FF2A36", emission_strength=2.0)
M_LED_WHITE = make_pbr("FPT_WarmWhiteLED", "#FFFDF8", roughness=0.15, emission_hex="#FFF7E6", emission_strength=2.6)
M_GLASS = make_pbr("FPT_Glass", "#B8D8EE", roughness=0.06, metallic=0.10, alpha=0.22)
M_ROOF = make_pbr("FPT_RoofConcrete", "#30353E", roughness=0.86)
M_OAK_TOP = make_pbr("FPT_LightOak", "#DFCBB2", roughness=0.42, metallic=0.0)
M_BOX_BLUE = make_pbr("FPT_RetailAccent", "#1E40AF", roughness=0.38, metallic=0.05)

M_FLOOR = make_tex_mat("FPT_FloorTile", "fptshop-floor-tile.png", roughness=0.22, repeat=(3.0, 3.0))
# Realistic matte red aluminum composite signage: 0 background emission, logo-only emissive mask for nighttime!
M_MAIN_SIGN = make_tex_mat(
    "FPT_MainSign",
    "fptshop-main-sign.png",
    roughness=0.54,
    metallic=0.15,
    emission_strength=0.55,
    emissive_filename="fptshop-main-sign-emissive.png",
)
M_BLADE_SIGN = make_tex_mat(
    "FPT_BladeSign",
    "fptshop-blade-sign.png",
    roughness=0.54,
    metallic=0.15,
    emission_strength=0.55,
    emissive_filename="fptshop-blade-sign-emissive.png",
)
M_PROMO_PHONE = make_tex_mat("FPT_PromoPhone", "fptshop-promo-phone.png", roughness=0.18, emission_strength=0.95)
M_PROMO_LAPTOP = make_tex_mat("FPT_PromoLaptop", "fptshop-promo-laptop.png", roughness=0.18, emission_strength=0.95)
M_WALL_BRAND = make_tex_mat("FPT_WallBrand", "fptshop-wall-brand.png", roughness=0.24, emission_strength=0.55)
M_SCR_PHONE = make_tex_mat("FPT_ScreenPhone", "fptshop-screen-phone.png", roughness=0.12, emission_strength=0.90)
M_SCR_LAPTOP = make_tex_mat("FPT_ScreenLaptop", "fptshop-screen-laptop.png", roughness=0.12, emission_strength=0.90)

created = []


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    if any(abs(r) > 1e-4 for r in rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix())
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv].uv = (co.x * 0.25, co.y * 0.25)
            elif ax >= ay:
                loop[uv].uv = (co.y * 0.25, co.z * 0.25)
            else:
                loop[uv].uv = (co.x * 0.25, co.z * 0.25)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


def add_cyl(name, cx, cy, cz, r, h, segs, mat, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h)
    if any(abs(a) > 1e-4 for a in rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix())
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


def add_panel(name, cx, cy, cz, w, h, mat, facing="-Y", rot=(0.0, 0.0, 0.0)):
    """Exact 0..1 UV-mapped plane for crisp logos, posters, and device screens."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    hw, hh = w * 0.5, h * 0.5
    if facing == "-Y":
        coords = [(-hw, 0, -hh), (hw, 0, -hh), (hw, 0, hh), (-hw, 0, hh)]
    elif facing == "+Y":
        coords = [(hw, 0, -hh), (-hw, 0, -hh), (-hw, 0, hh), (hw, 0, hh)]
    elif facing == "+X":
        coords = [(0, -hw, -hh), (0, hw, -hh), (0, hw, hh), (0, -hw, hh)]
    elif facing == "-X":
        coords = [(0, hw, -hh), (0, -hw, -hh), (0, -hw, hh), (0, hw, hh)]
    else:  # +Z
        coords = [(-hw, -hh, 0), (hw, -hh, 0), (hw, hh, 0), (-hw, hh, 0)]
    verts = [bm.verts.new(c) for c in coords]
    f = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, uvc in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = uvc
    if any(abs(r) > 1e-4 for r in rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix())
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


# ---------------------------------------------------------------------------
# Realistic Electronics Product Builders (No Generic Colored Cubes!)
# ---------------------------------------------------------------------------
def add_smartphone(prefix, x, y, z, yaw=0.0, frame_mat=M_TITANIUM, show_back=False):
    """Detailed flagship smartphone on an angled brushed-aluminum security stand + info card."""
    tilt = math.radians(-28)
    # Security stand base & riser
    add_box(f"{prefix}_StandBase", x, y, z + 0.012, 0.09, 0.11, 0.018, M_BLACK_ALU, bevel=0.004, rot=(0, 0, yaw))
    add_cyl(f"{prefix}_StandStem", x, y + 0.02, z + 0.065, 0.012, 0.095, 10, M_SILVER_METAL)
    # Angled metallic smartphone body (0.078m x 0.009m x 0.162m)
    py = y - 0.005
    pz = z + 0.125
    add_box(f"{prefix}_Body", x, py, pz, 0.082, 0.011, 0.166, frame_mat, bevel=0.004, rot=(tilt, 0, yaw))
    if not show_back:
        # Vivid OLED screen facing street (-Y tilted up)
        add_panel(f"{prefix}_Scr", x, py - 0.007, pz + 0.002, 0.074, 0.154, M_SCR_PHONE, facing="-Y", rot=(tilt, 0, yaw))
    else:
        # Triple-lens camera island on rear
        add_box(f"{prefix}_CamIsland", x - 0.016, py - 0.008, pz + 0.042, 0.036, 0.005, 0.038, M_BLACK_ALU, bevel=0.002, rot=(tilt, 0, yaw))
        for lx, lz in ((-0.024, 0.050), (-0.024, 0.034), (-0.008, 0.042)):
            add_cyl(f"{prefix}_Lens_{lx}_{lz}", x + lx, py - 0.011, pz + lz, 0.0065, 0.005, 10, M_SILVER_METAL, rot=(math.pi / 2 + tilt, 0, yaw))
    # Small slanted spec/price info card in front of phone
    add_box(f"{prefix}_Card", x, y - 0.095, z + 0.028, 0.075, 0.004, 0.052, M_WHITE_WALL, rot=(math.radians(-35), 0, yaw))
    add_box(f"{prefix}_CardBar", x, y - 0.098, z + 0.045, 0.075, 0.005, 0.012, M_FPT_RED, rot=(math.radians(-35), 0, yaw))


def add_laptop(prefix, x, y, z, yaw=0.0, gaming=False):
    """Detailed open metallic laptop with keyboard deck, trackpad, hinge, and glowing screen."""
    body_mat = M_BLACK_ALU if gaming else M_SILVER_METAL
    w, d = (0.38, 0.26) if gaming else (0.34, 0.23)
    # Thin beveled chassis base
    add_box(f"{prefix}_Base", x, y, z + 0.012, w, d, 0.016, body_mat, bevel=0.003, rot=(0, 0, yaw))
    # Recessed keyboard deck & trackpad
    add_box(f"{prefix}_Keys", x, y + 0.015, z + 0.021, w * 0.84, d * 0.44, 0.004, M_KEYCAP, rot=(0, 0, yaw))
    add_box(f"{prefix}_Trackpad", x, y - d * 0.26, z + 0.021, w * 0.34, d * 0.26, 0.003, M_TITANIUM, rot=(0, 0, yaw))
    if gaming:
        # Red RGB rear light strip on gaming laptop
        add_box(f"{prefix}_RGB", x, y + d * 0.48, z + 0.014, w * 0.72, 0.012, 0.008, M_RGB_ACCENT, rot=(0, 0, yaw))
    # Metallic hinge barrel
    cos_y, sin_y = math.cos(yaw), math.sin(yaw)
    hy = y + d * 0.46 * cos_y
    hx = x - d * 0.46 * sin_y
    add_cyl(f"{prefix}_Hinge", hx, hy, z + 0.022, 0.009, w * 0.76, 10, M_TITANIUM, rot=(0, math.pi / 2, yaw))
    # Open display lid (tilted back ~18 deg from vertical so screen faces -Y street)
    lid_h = 0.23 if gaming else 0.21
    lid_tilt = math.radians(-16)
    ly = hy + 0.032 * cos_y
    lx = hx - 0.032 * sin_y
    lz = z + 0.024 + lid_h * 0.48
    add_box(f"{prefix}_Lid", lx, ly, lz, w, 0.009, lid_h, body_mat, bevel=0.003, rot=(lid_tilt, 0, yaw))
    add_panel(f"{prefix}_Scr", lx + 0.006 * sin_y, ly - 0.0065 * cos_y, lz, w * 0.92, lid_h * 0.88, M_SCR_LAPTOP, facing="-Y", rot=(lid_tilt, 0, yaw))


def add_tablet(prefix, x, y, z, yaw=0.0):
    """Thin metallic tablet on a brushed aluminum stand."""
    tilt = math.radians(-24)
    add_box(f"{prefix}_Stand", x, y, z + 0.012, 0.14, 0.12, 0.016, M_SILVER_METAL, bevel=0.003, rot=(0, 0, yaw))
    add_box(f"{prefix}_Body", x, y, z + 0.135, 0.24, 0.009, 0.175, M_SILVER_METAL, bevel=0.004, rot=(tilt, 0, yaw))
    add_panel(f"{prefix}_Scr", x, y - 0.006, z + 0.136, 0.222, 0.158, M_SCR_LAPTOP, facing="-Y", rot=(tilt, 0, yaw))


def add_smartwatch(prefix, x, y, z):
    """Smartwatch displayed on a minimalist cylindrical acrylic/aluminum riser."""
    add_cyl(f"{prefix}_Riser", x, y, z + 0.045, 0.038, 0.09, 14, M_WHITE_WALL)
    add_box(f"{prefix}_Strap", x, y, z + 0.115, 0.034, 0.072, 0.056, M_BLACK_ALU, bevel=0.004)
    add_box(f"{prefix}_Case", x, y - 0.004, z + 0.146, 0.046, 0.052, 0.014, M_TITANIUM, bevel=0.004)
    add_panel(f"{prefix}_Face", x, y - 0.004, z + 0.155, 0.036, 0.042, M_SCR_PHONE, facing="+Z")


def add_headphones(prefix, x, y, z):
    """Wireless over-ear headphones mounted on a sleek black aluminum T-stand."""
    add_cyl(f"{prefix}_Base", x, y, z + 0.010, 0.065, 0.020, 14, M_BLACK_ALU)
    add_cyl(f"{prefix}_Stem", x, y, z + 0.155, 0.012, 0.28, 10, M_SILVER_METAL)
    # Headband arch
    add_box(f"{prefix}_BandTop", x, y, z + 0.295, 0.16, 0.034, 0.022, M_BLACK_ALU, bevel=0.008)
    for sx in (-0.082, 0.082):
        add_box(f"{prefix}_Arm_{sx}", x + sx, y, z + 0.235, 0.018, 0.028, 0.11, M_SILVER_METAL, bevel=0.004)
        add_cyl(f"{prefix}_Cup_{sx}", x + sx * 0.92, y, z + 0.165, 0.046, 0.038, 14, M_BLACK_ALU, rot=(0, math.pi / 2, 0))
        add_cyl(f"{prefix}_Ring_{sx}", x + sx * 1.12, y, z + 0.165, 0.038, 0.008, 14, M_FPT_RED, rot=(0, math.pi / 2, 0))


def add_accessories_cluster(prefix, x, y, z):
    """Wireless earbuds case, GaN charger, phone case, and retail tech boxes."""
    # Earbuds case
    add_box(f"{prefix}_Buds", x - 0.12, y - 0.04, z + 0.025, 0.062, 0.028, 0.050, M_WHITE_WALL, bevel=0.009)
    # Compact GaN wall charger
    add_box(f"{prefix}_Charger", x - 0.02, y - 0.03, z + 0.026, 0.048, 0.048, 0.052, M_WHITE_WALL, bevel=0.005)
    # Protective phone case
    add_box(f"{prefix}_Case", x + 0.09, y - 0.03, z + 0.010, 0.082, 0.164, 0.016, M_FPT_RED, bevel=0.005)
    # Stacked retail boxes
    add_box(f"{prefix}_Box1", x + 0.24, y + 0.02, z + 0.045, 0.16, 0.11, 0.09, M_WHITE_WALL, bevel=0.004)
    add_box(f"{prefix}_Box1Band", x + 0.24, y - 0.036, z + 0.045, 0.162, 0.004, 0.022, M_FPT_RED)
    add_box(f"{prefix}_Box2", x + 0.24, y + 0.02, z + 0.120, 0.14, 0.095, 0.06, M_BLACK_ALU, bevel=0.004)


def build_fpt_shop():
    # =========================================================================
    # 1. MODERN TWO-STORY EXTERIOR ARCHITECTURE (X in [-3.60, +3.60], Z in [0..8.2])
    # =========================================================================
    # Clean entrance apron & showroom porcelain floor (flush at Z=0.012, zero sidewalk obstruction!)
    add_box("FPT_EntranceFloor", 0.0, -0.42, 0.012, 7.16, 0.88, 0.024, M_FLOOR)
    add_box("FPT_ShowroomFloor", 0.0, 3.30, 0.020, 7.00, 6.60, 0.040, M_FLOOR)
    # Subtle red welcome threshold strip flush at entrance doors
    add_box("FPT_DoorMat", 0.0, -0.18, 0.025, 1.92, 0.44, 0.008, M_BLACK_ALU)
    add_box("FPT_DoorMatTrim", 0.0, -0.39, 0.026, 1.92, 0.035, 0.008, M_FPT_RED)

    # Outer structural side & rear enclosure walls (Y in [0.0..10.18], Z in [0..8.15])
    add_box("FPT_SideWallL", -3.48, 5.09, 4.08, 0.24, 10.18, 8.16, M_DARK_WALL)
    add_box("FPT_SideWallR", 3.48, 5.09, 4.08, 0.24, 10.18, 8.16, M_DARK_WALL)
    add_box("FPT_RearWall", 0.0, 10.06, 4.08, 7.20, 0.24, 8.16, M_DARK_WALL)
    add_box("FPT_RoofSlab", 0.0, 5.09, 8.14, 7.20, 10.18, 0.24, M_ROOF)

    # Front architectural red-and-black vertical piers (leaving wide floor-to-ceiling glass bays!)
    for sx in (-3.44, 3.44):
        add_box(f"FPT_OuterPier_{sx}", sx, 0.08, 4.08, 0.32, 0.38, 8.16, M_BLACK_ALU, bevel=0.015)
        add_box(f"FPT_RedAccentFin_{sx}", sx, -0.115, 4.08, 0.10, 0.05, 7.90, M_FPT_RED, bevel=0.008)
    for mx in (-1.04, 1.04):
        add_box(f"FPT_DoorPier_{mx}", mx, 0.06, 1.78, 0.12, 0.20, 3.56, M_BLACK_ALU, bevel=0.008)

    # Floor-to-ceiling black aluminum storefront frames & realistic transparent glass
    # Left & Right large showcase windows (X in [-3.28..-1.10] and [+1.10..+3.28], Z in [0.16..3.46])
    for side_x in (-2.19, 2.19):
        add_box(f"FPT_WinBase_{side_x}", side_x, 0.05, 0.09, 2.18, 0.14, 0.18, M_BLACK_ALU)
        add_box(f"FPT_WinTop_{side_x}", side_x, 0.05, 3.48, 2.18, 0.14, 0.10, M_BLACK_ALU)
        add_box(f"FPT_GlassWin_{side_x}", side_x, 0.05, 1.80, 2.16, 0.03, 3.24, M_GLASS)

    # Modern double sliding glass entrance doors (X in [-0.98..+0.98], Z in [0.02..2.85])
    add_box("FPT_DoorTransom", 0.0, 0.05, 3.16, 1.98, 0.12, 0.62, M_BLACK_ALU)
    add_box("FPT_DoorRedBar", 0.0, -0.02, 2.86, 1.98, 0.06, 0.07, M_FPT_RED)
    for dx in (-0.48, 0.48):
        add_box(f"FPT_GlassDoor_{dx}", dx, 0.05, 1.43, 0.93, 0.03, 2.80, M_GLASS)
        add_box(f"FPT_DoorFrameB_{dx}", dx, 0.05, 0.06, 0.94, 0.06, 0.08, M_BLACK_ALU)
        add_box(f"FPT_DoorFrameT_{dx}", dx, 0.05, 2.81, 0.94, 0.06, 0.06, M_BLACK_ALU)
        # Brushed aluminum vertical door pull handles
        hx = -0.09 if dx < 0 else 0.09
        add_cyl(f"FPT_Handle_{dx}", hx, -0.02, 1.18, 0.015, 0.72, 10, M_SILVER_METAL)

    # Sleek Cantilevered Entrance Canopy (Y in [-0.92..0.05], Z in [3.50..3.88] — high & clear of sidewalk!)
    add_box("FPT_CanopyBody", 0.0, -0.44, 3.68, 7.06, 0.96, 0.34, M_BLACK_ALU, bevel=0.018)
    add_box("FPT_CanopyRedEdge", 0.0, -0.925, 3.68, 7.08, 0.04, 0.12, M_FPT_RED)
    # Recessed LED downlight strips under canopy
    for lx in (-2.2, 0.0, 2.2):
        add_box(f"FPT_CanopyLED_{lx}", lx, -0.46, 3.50, 1.25, 0.12, 0.02, M_LED_WHITE)

    # Main Illuminated Official FPT Shop Fascia Sign (X in [-3.30..+3.30], Z in [3.92..5.52])
    add_box("FPT_SignBox", 0.0, -0.18, 4.72, 6.66, 0.36, 1.62, M_BLACK_ALU, bevel=0.02)
    add_panel("FPT_MainSignFront", 0.0, -0.368, 4.72, 6.48, 1.54, M_MAIN_SIGN, facing="-Y")
    # Subtle glowing red architectural crown strip above main sign
    add_box("FPT_UpperCrown", 0.0, -0.12, 5.62, 6.80, 0.24, 0.14, M_FPT_RED)

    # Second-floor modern glass & black-aluminum architectural facade (Z in [5.70..7.95])
    add_box("FPT_UpperBackWall", 0.0, 0.38, 6.82, 6.70, 0.16, 2.24, M_WHITE_WALL)
    add_box("FPT_UpperGlow", 0.0, 0.28, 7.72, 6.20, 0.08, 0.12, M_LED_WHITE)
    add_box("FPT_GlassUpper", 0.0, 0.05, 6.82, 6.56, 0.03, 2.14, M_GLASS)
    for ux in (-2.18, 0.0, 2.18):
        add_box(f"FPT_UpperMullion_{ux}", ux, 0.04, 6.82, 0.08, 0.10, 2.20, M_BLACK_ALU)
    add_box("FPT_UpperHeader", 0.0, 0.02, 8.02, 7.16, 0.32, 0.28, M_BLACK_ALU, bevel=0.015)
    add_box("FPT_UpperRedLine", 0.0, -0.145, 8.02, 7.16, 0.03, 0.07, M_FPT_RED)

    # Double-Sided Projecting FPT Shop Blade Sign (mounted high at left pier, visible from both street directions!)
    add_box("FPT_BladeBracket1", -3.44, -0.30, 5.10, 0.06, 0.42, 0.06, M_BLACK_ALU)
    add_box("FPT_BladeBracket2", -3.44, -0.30, 4.15, 0.06, 0.42, 0.06, M_BLACK_ALU)
    add_box("FPT_BladeHousing", -3.44, -0.82, 4.62, 0.14, 0.72, 1.44, M_BLACK_ALU, bevel=0.012)
    add_panel("FPT_BladeFaceR", -3.366, -0.82, 4.62, 0.68, 1.38, M_BLADE_SIGN, facing="+X")
    add_panel("FPT_BladeFaceL", -3.514, -0.82, 4.62, 0.68, 1.38, M_BLADE_SIGN, facing="-X")

    # =========================================================================
    # 2. WINDOW DISPLAYS — ZERO GIFT BOXES, 100% REALISTIC ELECTRONICS
    # =========================================================================
    # --- LEFT WINDOW (X in [-3.15..-1.15], Y in [0.45..2.05]): SMARTPHONES ---
    # Modern white & oak smartphone experience table with glowing red/white accent strip
    add_box("FPT_PhoneTableTop", -2.18, 1.12, 0.88, 1.72, 0.78, 0.06, M_OAK_TOP, bevel=0.01)
    add_box("FPT_PhoneTableApron", -2.18, 1.12, 0.82, 1.66, 0.72, 0.05, M_WHITE_WALL)
    add_box("FPT_PhoneTableLED", -2.18, 0.75, 0.82, 1.60, 0.02, 0.022, M_RGB_ACCENT)
    for lx in (-2.94, -1.42):
        add_box(f"FPT_PhoneTableLeg_{lx}", lx, 1.12, 0.42, 0.08, 0.66, 0.82, M_BLACK_ALU, bevel=0.006)
    # 6 Detailed Flagship Smartphones on angled security stands (front row facing street, rear row showing cameras)
    add_smartphone("FPT_iPhone1", -2.76, 0.92, 0.91, frame_mat=M_TITANIUM, show_back=False)
    add_smartphone("FPT_iPhone2", -2.38, 0.92, 0.91, frame_mat=M_SILVER_METAL, show_back=False)
    add_smartphone("FPT_Samsung1", -2.00, 0.92, 0.91, frame_mat=M_BLACK_ALU, show_back=False)
    add_smartphone("FPT_Samsung2", -1.62, 0.92, 0.91, frame_mat=M_TITANIUM, show_back=False)
    add_smartphone("FPT_PhoneBack1", -2.56, 1.32, 0.91, frame_mat=M_TITANIUM, show_back=True)
    add_smartphone("FPT_PhoneBack2", -1.82, 1.32, 0.91, frame_mat=M_BLACK_ALU, show_back=True)
    # Suspended Smartphone LED Promotional Lightbox inside left window edge
    add_box("FPT_PromoPhoneFrame", -3.02, 0.34, 1.98, 0.82, 0.06, 1.24, M_BLACK_ALU, bevel=0.008)
    add_panel("FPT_PromoPhoneFace", -3.02, 0.305, 1.98, 0.76, 1.18, M_PROMO_PHONE, facing="-Y")

    # --- RIGHT WINDOW (X in [+1.15..+3.15], Y in [0.45..2.05]): LAPTOPS, TABLETS & AUDIO ---
    add_box("FPT_LaptopTableTop", 2.18, 1.12, 0.88, 1.72, 0.78, 0.06, M_WHITE_WALL, bevel=0.01)
    add_box("FPT_LaptopTableApron", 2.18, 1.12, 0.82, 1.66, 0.72, 0.05, M_BLACK_ALU)
    add_box("FPT_LaptopTableLED", 2.18, 0.75, 0.82, 1.60, 0.02, 0.022, M_RGB_ACCENT)
    for lx in (1.42, 2.94):
        add_box(f"FPT_LaptopTableLeg_{lx}", lx, 1.12, 0.42, 0.08, 0.66, 0.82, M_BLACK_ALU, bevel=0.006)
    # Open Ultrabook + RGB Gaming Laptop + Tablet + Smartwatches + Wireless Headphones + Accessories
    add_laptop("FPT_Ultrabook", 1.66, 1.02, 0.91, yaw=math.radians(8), gaming=False)
    add_laptop("FPT_GamingLap", 2.24, 1.02, 0.91, yaw=math.radians(-6), gaming=True)
    add_tablet("FPT_Tablet", 2.74, 0.96, 0.91, yaw=math.radians(-12))
    add_smartwatch("FPT_Watch1", 1.56, 1.38, 0.91)
    add_smartwatch("FPT_Watch2", 1.78, 1.38, 0.91)
    add_headphones("FPT_Headphones", 2.14, 1.38, 0.91)
    add_accessories_cluster("FPT_Acc", 2.58, 1.36, 0.91)
    # Suspended Laptop/Gaming LED Promotional Lightbox inside right window edge
    add_box("FPT_PromoLapFrame", 3.02, 0.34, 1.98, 0.82, 0.06, 1.24, M_BLACK_ALU, bevel=0.008)
    add_panel("FPT_PromoLapFace", 3.02, 0.305, 1.98, 0.76, 1.18, M_PROMO_LAPTOP, facing="-Y")

    # =========================================================================
    # 3. LIGHTWEIGHT SHOWROOM BACKGROUND (Visible through glass & entrance)
    # =========================================================================
    # Bright white interior ceiling with linear showroom LED strips
    add_box("FPT_ShowroomCeiling", 0.0, 3.30, 3.65, 6.80, 6.50, 0.08, M_WHITE_WALL)
    for ly in (1.2, 2.7, 4.2, 5.5):
        add_box(f"FPT_CeilLED_{ly}", 0.0, ly, 3.59, 4.80, 0.14, 0.02, M_LED_WHITE)

    # Interior showroom back wall (Y = 6.20) with official FPT Shop brand wall + red/black/white panels
    add_box("FPT_ShowroomBackWall", 0.0, 6.25, 1.85, 6.76, 0.18, 3.66, M_WHITE_WALL)
    add_panel("FPT_ShowroomBrandPanel", 0.0, 6.14, 2.22, 4.10, 2.05, M_WALL_BRAND, facing="-Y")
    # Flanking red & black vertical architectural feature panels
    for sx in (-2.75, 2.75):
        add_box(f"FPT_BackRedPanel_{sx}", sx, 6.12, 1.85, 1.10, 0.06, 3.50, M_FPT_RED)
        add_box(f"FPT_BackBlackStripe_{sx}", sx + (0.48 if sx < 0 else -0.48), 6.08, 1.85, 0.12, 0.06, 3.50, M_BLACK_ALU)

    # Customer Consultation Counter (Y = 4.35) with demo laptops
    add_box("FPT_CounterBody", 0.0, 4.35, 0.48, 3.20, 0.72, 0.96, M_WHITE_WALL, bevel=0.015)
    add_box("FPT_CounterTop", 0.0, 4.35, 0.98, 3.28, 0.78, 0.05, M_BLACK_ALU, bevel=0.008)
    add_box("FPT_CounterRedBar", 0.0, 3.98, 0.14, 3.12, 0.03, 0.16, M_FPT_RED)
    add_box("FPT_CounterLED", 0.0, 3.98, 0.92, 3.00, 0.02, 0.025, M_LED_WHITE)
    add_laptop("FPT_CounterLapL", -0.82, 4.30, 1.005, yaw=math.radians(10), gaming=False)
    add_laptop("FPT_CounterLapR", 0.82, 4.30, 1.005, yaw=math.radians(-10), gaming=True)

    # Side Electronics Display Shelves along left & right showroom walls (Y in [2.6..5.4])
    for side in (-1, 1):
        wx = side * 3.18
        add_box(f"FPT_ShelfBack_{side}", wx, 4.00, 1.65, 0.10, 2.90, 3.10, M_BLACK_ALU)
        add_box(f"FPT_ShelfHeader_{side}", wx - side * 0.16, 4.00, 3.05, 0.34, 2.90, 0.22, M_FPT_RED)
        for sz in (0.75, 1.38, 2.02, 2.62):
            add_box(f"FPT_ShelfTier_{side}_{sz}", wx - side * 0.18, 4.00, sz, 0.34, 2.82, 0.04, M_WHITE_WALL)
            # Stocked electronics retail boxes on each shelf tier
            for by in (3.0, 3.65, 4.35, 5.0):
                bmat = M_WHITE_WALL if int((by + sz) * 10) % 2 == 0 else M_BOX_BLUE
                add_box(f"FPT_ShelfBox_{side}_{sz}_{by}", wx - side * 0.20, by, sz + 0.14, 0.16, 0.24, 0.22, bmat, bevel=0.006)


def batch_by_material():
    """Merge meshes sharing the same material so the entire GLB renders in ~20 draw calls."""
    groups = {}
    for obj in created:
        if obj.type != "MESH" or not obj.data.materials:
            continue
        mat = obj.data.materials[0]
        groups.setdefault(mat.name, []).append(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for mat_name, objs in groups.items():
        if len(objs) == 1:
            objs[0].name = f"Batch_{mat_name}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = f"Batch_{mat_name}"


build_fpt_shop()
batch_by_material()

bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[fptshop-3d] Saved blend: {BLEND_OUT}")

bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    use_selection=False,
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
    export_apply=True,
)
print(f"[fptshop-3d] Exported GLB: {GLB_OUT} ({os.path.getsize(GLB_OUT):,} bytes)")
