"""
Headless Blender 5.2 script to build the modern MIXUE Ice Cream & Tea storefront
+ official Snow King mascot display + lightweight window-display counter & products
matching the exact footprint of ice-cream-shop-exterior.glb:
  glTF local bounds: X in [-4.42, +4.42], Y in [0.0, 6.15], Z in [-10.24, +1.26]
  (Blender Z-up:     X in [-4.42, +4.42], Y in [-1.26, +10.24], Z in [0.0, 6.15])
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Uses official downloaded MIXUE logo & Snow King textures from:
  assets/brands/mixue/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_mixue_exterior.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler

REPO_ROOT = os.path.abspath(".")
TEX_DIR = os.path.join(REPO_ROOT, "assets", "brands", "mixue", "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "MIXUE_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "ice-cream-shop-exterior.glb"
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
    roughness=0.40,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
    coat=0.0,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(name, filename, roughness=0.26, metallic=0.0, emission_strength=0.0, repeat=(1.0, 1.0)):
    image_path = os.path.join(TEX_DIR, filename)
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing MIXUE texture: {image_path}")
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
        links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# ---------------------------------------------------------------------------
# Shared PBR Materials (Concise set for static material batching)
# ---------------------------------------------------------------------------
M_RED = make_pbr("MX_MixueRed", "#E60012", roughness=0.22, metallic=0.06, coat=0.55)
M_WHITE = make_pbr("MX_CleanWhite", "#F8FAFC", roughness=0.28, coat=0.25)
M_METAL = make_pbr("MX_BrushedMetal", "#CBD5E1", roughness=0.26, metallic=0.85)
M_DARK_TRIM = make_pbr("MX_DarkTrim", "#1E293B", roughness=0.45, metallic=0.35)
M_GLASS = make_pbr("MX_StoreGlass", "#CFE6F5", roughness=0.06, metallic=0.10, alpha=0.26)
M_LED = make_pbr("MX_WarmLED", "#FFFDF7", roughness=0.18, emission_hex="#FFF3DC", emission_strength=2.2)
M_ROOF = make_pbr("MX_Roof", "#475569", roughness=0.86)

# Product & preview materials
M_WAFFLE = make_pbr("MX_WaffleCone", "#D99B43", roughness=0.68)
M_VANILLA = make_pbr("MX_Vanilla", "#FFF8E7", roughness=0.38)
M_STRAWBERRY = make_pbr("MX_Strawberry", "#FF8FA3", roughness=0.36)
M_CHOCO = make_pbr("MX_Chocolate", "#5C3317", roughness=0.38)
M_LEMON = make_pbr("MX_LemonTea", "#FDE047", roughness=0.20, alpha=0.85)
M_MILKTEA = make_pbr("MX_MilkTea", "#C69363", roughness=0.25)
M_SKIN = make_pbr("MX_NpcSkin", "#E2B28B", roughness=0.68)

# Official Brand & Signage Textures
M_TILE = make_tex_mat("MX_TileFloor", "mixue-tile-floor.png", roughness=0.28, repeat=(2.5, 2.5))
M_MAIN_SIGN = make_tex_mat("MX_MainSign", "mixue-main-sign.png", roughness=0.20, emission_strength=0.95)
M_CANOPY_SIGN = make_tex_mat("MX_CanopySign", "mixue-canopy-fascia.png", roughness=0.22, emission_strength=0.65)
M_SNOWKING = make_tex_mat("MX_SnowKing", "mixue-snowking-standee.png", roughness=0.24, emission_strength=0.55)
M_POSTER_IC = make_tex_mat("MX_PosterIceCream", "mixue-poster-icecream.png", roughness=0.24, emission_strength=0.45)
M_POSTER_FT = make_tex_mat("MX_PosterFruitTea", "mixue-poster-fruittea.png", roughness=0.24, emission_strength=0.45)
M_MENU = make_tex_mat("MX_DigitalMenu", "mixue-digital-menu.png", roughness=0.20, emission_strength=0.85)
M_HOURS = make_tex_mat("MX_HoursSign", "mixue-hours-sign.png", roughness=0.22, emission_strength=0.45)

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


def add_cone_cyl(name, cx, cy, cz, r1, r2, h, segs, mat, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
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


def add_sphere(name, cx, cy, cz, r, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


def add_panel(name, cx, cy, cz, w, h, mat, facing="-Y"):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    hw, hh = w * 0.5, h * 0.5
    if facing == "-Y":
        coords = [(cx - hw, cy, cz - hh), (cx + hw, cy, cz - hh), (cx + hw, cy, cz + hh), (cx - hw, cy, cz + hh)]
    elif facing == "+Y":
        coords = [(cx + hw, cy, cz - hh), (cx - hw, cy, cz - hh), (cx - hw, cy, cz + hh), (cx + hw, cy, cz + hh)]
    elif facing == "+X":
        coords = [(cx, cy - hw, cz - hh), (cx, cy + hw, cz - hh), (cx, cy + hw, cz + hh), (cx, cy - hw, cz + hh)]
    else:
        coords = [(cx, cy + hw, cz - hh), (cx, cy - hw, cz - hh), (cx, cy - hw, cz + hh), (cx, cy + hw, cz + hh)]
    verts = [bm.verts.new(c) for c in coords]
    f = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, uvc in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = uvc
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


def add_soft_serve_cone(prefix, x, y, z_base, swirl_mat):
    """Recognizable waffle cone + 3-tier soft-serve swirl peak."""
    add_cone_cyl(f"{prefix}_Stand", x, y, z_base + 0.02, 0.045, 0.035, 0.04, 10, M_RED)
    add_cone_cyl(f"{prefix}_Cone", x, y, z_base + 0.11, 0.012, 0.055, 0.16, 12, M_WAFFLE)
    add_sphere(f"{prefix}_Swirl1", x, y, z_base + 0.20, 0.056, swirl_mat)
    add_sphere(f"{prefix}_Swirl2", x, y, z_base + 0.255, 0.042, swirl_mat)
    add_cone_cyl(f"{prefix}_Peak", x, y, z_base + 0.30, 0.030, 0.004, 0.06, 10, swirl_mat)


def add_beverage_cup(prefix, x, y, z_base, drink_mat, has_boba=False):
    """Tapered MIXUE takeaway cup with beverage fill, lid, and red straw."""
    add_cone_cyl(f"{prefix}_Cup", x, y, z_base + 0.09, 0.036, 0.050, 0.18, 12, drink_mat)
    if has_boba:
        add_cone_cyl(f"{prefix}_Boba", x, y, z_base + 0.03, 0.037, 0.040, 0.05, 10, M_CHOCO)
    add_cone_cyl(f"{prefix}_Band", x, y, z_base + 0.11, 0.045, 0.047, 0.045, 12, M_RED)
    add_cone_cyl(f"{prefix}_Lid", x, y, z_base + 0.185, 0.053, 0.048, 0.018, 12, M_WHITE)
    add_cone_cyl(f"{prefix}_Straw", x + 0.01, y, z_base + 0.23, 0.006, 0.006, 0.10, 8, M_RED, rot=(0, 0.12, 0))


def add_soft_serve_machine(prefix, x, y, z_base):
    """Commercial stainless-steel dual-flavor soft-serve ice cream machine."""
    add_box(f"{prefix}_Body", x, y, z_base + 0.42, 0.56, 0.58, 0.84, M_METAL, bevel=0.025)
    add_box(f"{prefix}_RedBand", x, y - 0.295, z_base + 0.72, 0.52, 0.02, 0.16, M_RED)
    add_box(f"{prefix}_Hopper", x, y + 0.02, z_base + 0.87, 0.50, 0.46, 0.07, M_WHITE, bevel=0.015)
    add_box(f"{prefix}_DripTray", x, y - 0.34, z_base + 0.12, 0.48, 0.14, 0.05, M_DARK_TRIM, bevel=0.01)
    for hx in (-0.14, 0.0, 0.14):
        add_cone_cyl(f"{prefix}_Nozzle_{hx}", x + hx, y - 0.33, z_base + 0.36, 0.022, 0.026, 0.12, 10, M_WHITE)
        add_cone_cyl(f"{prefix}_Lever_{hx}", x + hx, y - 0.37, z_base + 0.52, 0.012, 0.012, 0.16, 8, M_DARK_TRIM, rot=(-0.35, 0, 0))


def build_mixue_store():
    # =========================================================================
    # 1. MODERN BRIGHT RED & WHITE MIXUE STOREFRONT SHELL (X in [-4.41, +4.41])
    # =========================================================================
    # Clean tiled entrance apron (Y in [-1.22, 0.02])
    add_box("MX_EntranceFloor", 0.0, -0.60, 0.012, 8.76, 1.24, 0.024, M_TILE)

    # Structural side, rear & roof shell (Y in [0.0, 10.22], Z in [0.0, 6.05])
    add_box("MX_WallL", -4.28, 5.11, 3.00, 0.26, 10.22, 6.00, M_WHITE)
    add_box("MX_WallR", 4.28, 5.11, 3.00, 0.26, 10.22, 6.00, M_WHITE)
    add_box("MX_WallRear", 0.0, 10.08, 3.00, 8.80, 0.28, 6.00, M_WHITE)
    add_box("MX_RoofSlab", 0.0, 5.11, 5.95, 8.82, 10.24, 0.20, M_ROOF)
    # Bright MIXUE red upper crown band wrapping around front & corner right side
    add_box("MX_UpperRedFront", 0.0, 0.16, 4.78, 8.82, 0.42, 2.34, M_RED, bevel=0.03)
    add_box("MX_UpperRedRight", 4.30, 5.11, 4.78, 0.24, 10.22, 2.34, M_RED)
    add_box("MX_TopTrimWhite", 0.0, 0.12, 5.98, 8.86, 0.48, 0.12, M_WHITE, bevel=0.02)
    add_box("MX_TopLED", 0.0, -0.06, 5.86, 8.60, 0.04, 0.05, M_LED)

    # Large Illuminated Official MIXUE Main Sign (4:1 aspect -> 7.00m x 1.75m)
    add_box("MX_MainSignBack", 0.0, -0.06, 4.78, 7.16, 0.12, 1.88, M_WHITE, bevel=0.02)
    add_panel("MX_MainSignFace", 0.0, -0.128, 4.78, 7.00, 1.75, M_MAIN_SIGN, facing="-Y")
    # Secondary illuminated MIXUE sign on corner +X wall facing Avenue
    add_panel("MX_SideSignFace", 4.428, 3.80, 4.78, 4.80, 1.20, M_MAIN_SIGN, facing="+X")

    # Red & White Entrance Canopy (Y in [-1.14, 0.04], Z in [3.05, 3.60])
    add_box("MX_CanopyBody", 0.0, -0.55, 3.32, 8.68, 1.18, 0.54, M_RED, bevel=0.025)
    add_box("MX_CanopyWhiteTop", 0.0, -0.55, 3.60, 8.74, 1.24, 0.06, M_WHITE)
    add_panel("MX_CanopySignFront", 0.0, -1.148, 3.32, 4.16, 0.52, M_CANOPY_SIGN, facing="-Y")
    # Recessed warm canopy LED bars
    for lx in (-2.7, 0.0, 2.7):
        add_box(f"MX_CanopyLED_{lx}", lx, -0.58, 3.04, 1.45, 0.14, 0.02, M_LED)

    # Clean White Storefront Columns & Floor-to-Ceiling Glass Windows (Center X in [-1.05, +1.05] open for sliding doors!)
    for cx in (-4.24, -1.24, 1.24, 4.24):
        add_box(f"MX_Col_{cx}", cx, 0.12, 1.65, 0.34, 0.38, 3.30, M_WHITE, bevel=0.02)
        add_box(f"MX_ColBase_{cx}", cx, 0.12, 0.16, 0.38, 0.42, 0.32, M_RED, bevel=0.015)

    # Door transom header
    add_box("MX_DoorHeader", 0.0, 0.10, 2.94, 2.20, 0.22, 0.34, M_RED)
    add_box("MX_DoorTrim", 0.0, 0.06, 2.76, 2.22, 0.10, 0.06, M_WHITE)

    # Left & Right Floor-to-Ceiling Display Windows with white/metal frames
    for sx in (-2.74, 2.74):
        add_box(f"MX_WinGlass_{sx}", sx, 0.10, 1.62, 2.66, 0.04, 2.95, M_GLASS)
        add_box(f"MX_WinKick_{sx}", sx, 0.10, 0.14, 2.72, 0.16, 0.28, M_RED)
        add_box(f"MX_WinSill_{sx}", sx, 0.10, 0.30, 2.72, 0.18, 0.06, M_WHITE)
        add_box(f"MX_WinTop_{sx}", sx, 0.10, 3.08, 2.72, 0.16, 0.12, M_METAL)
        add_box(f"MX_WinMull_{sx}", sx, 0.08, 1.62, 0.06, 0.08, 2.85, M_METAL)

    # Official Snow King Mascot Illuminated Display Standee (left of entrance, clear of door & sidewalk!)
    add_box("MX_SKBase", -1.88, -0.74, 0.08, 0.96, 0.44, 0.16, M_RED, bevel=0.02)
    add_box("MX_SKFrame", -1.88, -0.74, 0.96, 0.94, 0.12, 1.24, M_WHITE, bevel=0.02)
    add_panel("MX_SKFront", -1.88, -0.806, 0.96, 0.90, 1.20, M_SNOWKING, facing="-Y")
    add_panel("MX_SKBack", -1.88, -0.674, 0.96, 0.90, 1.20, M_SNOWKING, facing="+Y")

    # Ice Cream & Fruit Tea Promotional Poster Lightboxes mounted neatly on outer piers
    add_box("MX_PostFrameL", -3.55, 0.02, 1.68, 0.98, 0.08, 1.28, M_WHITE, bevel=0.015)
    add_panel("MX_PostFaceL", -3.55, -0.026, 1.68, 0.90, 1.20, M_POSTER_IC, facing="-Y")

    add_box("MX_PostFrameR", 3.55, 0.02, 1.68, 0.98, 0.08, 1.28, M_WHITE, bevel=0.015)
    add_panel("MX_PostFaceR", 3.55, -0.026, 1.68, 0.90, 1.20, M_POSTER_FT, facing="-Y")

    # Opening Hours Decal beside entrance on right glass
    add_box("MX_HoursBack", 1.72, 0.04, 1.56, 0.56, 0.04, 0.56, M_WHITE)
    add_panel("MX_HoursFace", 1.72, 0.014, 1.56, 0.52, 0.52, M_HOURS, facing="-Y")

    # =========================================================================
    # 2. LIGHTWEIGHT MIXUE WINDOW DISPLAY PREVIEW (Visible through glass, Y in [0.3..5.2])
    # =========================================================================
    add_box("MX_ShopFloor", 0.0, 2.75, 0.03, 8.28, 5.10, 0.06, M_TILE)
    add_box("MX_ShopCeiling", 0.0, 2.75, 3.50, 8.28, 5.10, 0.10, M_WHITE)
    add_box("MX_ShopBackWall", 0.0, 5.25, 1.76, 8.28, 0.16, 3.50, M_WHITE)
    add_box("MX_ShopBackRed", 0.0, 5.15, 0.52, 8.24, 0.06, 1.04, M_RED)
    # Bright warm interior ceiling light panels
    for lx in (-2.5, 0.0, 2.5):
        add_box(f"MX_IntLED_{lx}", lx, 2.20, 3.43, 1.80, 0.32, 0.03, M_LED)

    # Illuminated Digital Menu Board behind ordering counter (2:1 -> 3.60m x 1.80m)
    add_box("MX_MenuFrame", 0.0, 5.12, 2.38, 3.74, 0.10, 1.92, M_DARK_TRIM, bevel=0.02)
    add_panel("MX_MenuFace", 0.0, 5.06, 2.38, 3.60, 1.80, M_MENU, facing="-Y")

    # Customer Ordering Counter (Y = 2.45, clean white with MIXUE red stripe)
    add_box("MX_CounterBase", 0.0, 2.45, 0.50, 5.80, 0.82, 0.96, M_WHITE, bevel=0.02)
    add_box("MX_CounterStripe", 0.0, 2.03, 0.52, 5.82, 0.04, 0.24, M_RED)
    add_box("MX_CounterTop", 0.0, 2.45, 1.01, 5.90, 0.88, 0.06, M_WHITE, bevel=0.01)

    # MIXUE Employee NPC Preview behind counter (red uniform & cap)
    add_box("MX_StaffTorso", 0.25, 3.35, 1.15, 0.36, 0.22, 0.54, M_RED, bevel=0.03)
    add_sphere("MX_StaffHead", 0.25, 3.35, 1.56, 0.14, M_SKIN)
    add_cone_cyl("MX_StaffCap", 0.25, 3.35, 1.68, 0.15, 0.13, 0.08, 12, M_RED)

    # Soft-Serve Ice Cream Machines (left side of counter, clearly visible through left window!)
    add_soft_serve_machine("MX_Machine1", -2.25, 2.52, 1.04)
    add_soft_serve_machine("MX_Machine2", -1.52, 2.52, 1.04)

    # Cup Sealing Machine (right side of counter)
    add_box("MX_SealerBase", 2.25, 2.50, 1.24, 0.40, 0.42, 0.40, M_METAL, bevel=0.02)
    add_box("MX_SealerHead", 2.25, 2.50, 1.56, 0.42, 0.44, 0.24, M_RED, bevel=0.02)
    add_cone_cyl("MX_SealerRoll", 2.25, 2.34, 1.56, 0.07, 0.07, 0.28, 12, M_WHITE, rot=(0, math.pi / 2, 0))

    # Syrup Dispensers & Ingredient Containers along counter back
    for i, (sx, mat) in enumerate([
        (-0.85, M_STRAWBERRY),
        (-0.62, M_LEMON),
        (-0.39, M_CHOCO),
        (-0.16, M_MILKTEA),
    ]):
        add_cone_cyl(f"MX_Syrup_{i}", sx, 2.68, 1.18, 0.055, 0.048, 0.26, 10, mat)
        add_cone_cyl(f"MX_Pump_{i}", sx, 2.68, 1.34, 0.016, 0.016, 0.08, 8, M_WHITE)

    # Window Display Showcase Products on Front Counter (Vanilla, Strawberry, Chocolate Cones + Lemon/Fruit/Bubble Tea Cups!)
    add_soft_serve_cone("MX_ConeVan", -0.92, 2.18, 1.04, M_VANILLA)
    add_soft_serve_cone("MX_ConeStr", -0.68, 2.18, 1.04, M_STRAWBERRY)
    add_soft_serve_cone("MX_ConeCho", -0.44, 2.18, 1.04, M_CHOCO)

    add_beverage_cup("MX_LemonCup1", 0.92, 2.18, 1.04, M_LEMON, has_boba=False)
    add_beverage_cup("MX_FruitCup2", 1.18, 2.18, 1.04, M_STRAWBERRY, has_boba=False)
    add_beverage_cup("MX_BobaCup3", 1.44, 2.18, 1.04, M_MILKTEA, has_boba=True)
    add_beverage_cup("MX_BobaCup4", 1.70, 2.18, 1.04, M_MILKTEA, has_boba=True)

    # Window display pedestal tables right behind front glass for instant street visibility
    for tx, is_left in ((-2.45, True), (2.45, False)):
        add_box(f"MX_DispTbl_{tx}", tx, 0.88, 0.44, 1.10, 0.56, 0.86, M_WHITE, bevel=0.02)
        add_box(f"MX_DispTop_{tx}", tx, 0.88, 0.88, 1.16, 0.62, 0.05, M_RED, bevel=0.01)
        if is_left:
            add_soft_serve_cone(f"MX_DispC1_{tx}", tx - 0.30, 0.85, 0.905, M_VANILLA)
            add_soft_serve_cone(f"MX_DispC2_{tx}", tx, 0.85, 0.905, M_STRAWBERRY)
            add_soft_serve_cone(f"MX_DispC3_{tx}", tx + 0.30, 0.85, 0.905, M_CHOCO)
        else:
            add_beverage_cup(f"MX_DispB1_{tx}", tx - 0.30, 0.85, 0.905, M_LEMON, has_boba=False)
            add_beverage_cup(f"MX_DispB2_{tx}", tx, 0.85, 0.905, M_STRAWBERRY, has_boba=False)
            add_beverage_cup(f"MX_DispB3_{tx}", tx + 0.30, 0.85, 0.905, M_MILKTEA, has_boba=True)

    # =========================================================================
    # 3. STATIC MATERIAL BATCHING (1 mesh per shared material -> minimal draw calls)
    # =========================================================================
    by_mat = {}
    for obj in created:
        m = obj.data.materials[0]
        by_mat.setdefault(m.name, []).append(obj)

    total_tris = 0
    for mat_name, objs in by_mat.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        merged = bpy.context.active_object
        merged.name = f"MX_Batch_{mat_name}"
        merged.data.calc_loop_triangles()
        total_tris += len(merged.data.loop_triangles)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(
        f"[mixue] Exported {GLB_OUT} ({len(by_mat)} batched meshes / draw calls, {total_tris} tris) and saved {BLEND_OUT}"
    )


if __name__ == "__main__":
    build_mixue_store()
