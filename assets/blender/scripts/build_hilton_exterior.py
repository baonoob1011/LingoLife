"""
Headless Blender 5.2 script to build the 8-story luxury Hilton Hotel exterior
+ lightweight ground-floor lobby preview + covered taxi drop-off plaza
matching the exact lot footprint of hotel-exterior.glb:
  glTF local bounds: X in [-3.62, +3.62], Y in [0.0, ~26.5], Z in [-10.24, +2.38]
  (Blender Z-up:     X in [-3.62, +3.62], Y in [-2.38, +10.24], Z in [0.0, ~26.5])
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Uses official downloaded Hilton logo composited into textures in:
  assets/brands/hilton/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_hilton_exterior.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler

REPO_ROOT = os.path.abspath(".")
TEX_DIR = os.path.join(REPO_ROOT, "assets", "brands", "hilton", "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "Hilton_Hotel_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "hotel-exterior.glb"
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
    roughness=0.45,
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
    roughness=0.35,
    metallic=0.05,
    emission_strength=0.0,
    repeat=(1.0, 1.0),
):
    image_path = os.path.join(TEX_DIR, filename)
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing Hilton texture: {image_path}")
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
# Shared PBR Materials (Batched into ~16 draw calls total)
# ---------------------------------------------------------------------------
M_STONE = make_tex_mat("HT_Limestone", "hilton-stone-facade.png", roughness=0.58, repeat=(1.5, 1.5))
M_MARBLE = make_tex_mat("HT_MarbleFloor", "hilton-marble-floor.png", roughness=0.22, repeat=(2.0, 2.0))
M_NAVY = make_pbr("HT_HiltonNavy", "#0B2540", roughness=0.32, metallic=0.28)
M_DARK_METAL = make_pbr("HT_DarkMetal", "#1A222C", roughness=0.34, metallic=0.78)
M_GOLD = make_pbr("HT_ChampagneGold", "#C5A56A", roughness=0.24, metallic=0.88)
M_WARM_LED = make_pbr("HT_WarmLED", "#FFF3D6", roughness=0.18, emission_hex="#FFE2A8", emission_strength=2.4)
M_LOBBY_GLASS = make_pbr("HT_LobbyGlass", "#9EC2D8", roughness=0.06, metallic=0.15, alpha=0.28)
M_ROOF = make_pbr("HT_RoofConcrete", "#363D47", roughness=0.86)
M_FOLIAGE = make_pbr("HT_Foliage", "#2E6F3A", roughness=0.72)
M_FLOWERS = make_pbr("HT_Flowers", "#D4A017", roughness=0.65)
M_UPHOLSTERY = make_pbr("HT_LobbySofa", "#D8CFC0", roughness=0.75)
M_WOOD = make_pbr("HT_WalnutWood", "#4A3222", roughness=0.45)
M_UNIFORM_BELL = make_pbr("HT_BellboyUniform", "#6E1D2A", roughness=0.62)
M_SKIN = make_pbr("HT_NpcSkin", "#E2B28B", roughness=0.68)
M_ROAD_MARK = make_pbr("HT_RoadMarkGold", "#E6B84C", roughness=0.55)

M_WIN_LIT = make_tex_mat("HT_WinLit", "hilton-window-warm.png", roughness=0.22, metallic=0.05, emission_strength=0.38)
M_WIN_DAY = make_tex_mat("HT_WinDay", "hilton-window-day.png", roughness=0.20, metallic=0.12, emission_strength=0.0)
M_SIGN_ROOF = make_tex_mat("HT_RooftopSign", "hilton-rooftop-sign.png", roughness=0.20, emission_strength=1.25)
M_SIGN_CANOPY = make_tex_mat("HT_CanopySign", "hilton-canopy-sign.png", roughness=0.22, emission_strength=0.95)
M_INFO_BOARD = make_tex_mat("HT_InfoBoard", "hilton-info-board.png", roughness=0.24, emission_strength=0.55)
M_DROPOFF_SIGN = make_tex_mat("HT_DropoffSign", "hilton-dropoff-sign.png", roughness=0.24, emission_strength=0.65)
M_FLAG = make_tex_mat("HT_Flag", "hilton-flag.png", roughness=0.55, emission_strength=0.15)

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
    """Single-quad UV-mapped signage or window plane (0..1 exact UVs, zero distortion)."""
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
    else:  # -X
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


def add_npc_preview(prefix, x, y, coat_mat, has_hat=False):
    """Lightweight stylized NPC preview (Bellboy / Security / Receptionist)."""
    add_box(f"{prefix}_Legs", x, y, 0.42, 0.28, 0.18, 0.84, M_DARK_METAL, bevel=0.02)
    add_box(f"{prefix}_Torso", x, y, 1.08, 0.36, 0.22, 0.54, coat_mat, bevel=0.03)
    add_sphere(f"{prefix}_Head", x, y, 1.50, 0.14, M_SKIN)
    if has_hat:
        add_cyl(f"{prefix}_Hat", x, y, 1.63, 0.12, 0.10, 12, coat_mat)
        add_cyl(f"{prefix}_HatTrim", x, y, 1.59, 0.125, 0.02, 12, M_GOLD)


def add_luggage_trolley(prefix, x, y):
    """Classic luxury hotel brass birdcage luggage trolley with suitcases."""
    add_box(f"{prefix}_Deck", x, y, 0.14, 0.78, 0.48, 0.06, M_UNIFORM_BELL, bevel=0.01)
    add_box(f"{prefix}_Rim", x, y, 0.11, 0.82, 0.52, 0.04, M_GOLD, bevel=0.01)
    for sx in (-0.34, 0.34):
        add_cyl(f"{prefix}_Post_{sx}", x + sx, y, 0.82, 0.022, 1.32, 8, M_GOLD)
        add_cyl(f"{prefix}_Wheel_{sx}", x + sx, y, 0.05, 0.05, 0.46, 10, M_DARK_METAL, rot=(math.pi / 2, 0, 0))
    add_cyl(f"{prefix}_TopBar", x, y, 1.48, 0.024, 0.72, 8, M_GOLD, rot=(0, math.pi / 2, 0))
    add_sphere(f"{prefix}_Finial", x, y, 1.55, 0.045, M_GOLD)
    # Two suitcases stacked on trolley
    add_box(f"{prefix}_Bag1", x - 0.12, y, 0.36, 0.42, 0.28, 0.38, M_NAVY, bevel=0.02)
    add_box(f"{prefix}_Bag2", x + 0.18, y, 0.30, 0.28, 0.24, 0.26, M_WOOD, bevel=0.02)


def add_planter(prefix, x, y, tall=True):
    """Natural stone planter with decorative tree/shrub and golden flowers."""
    add_box(f"{prefix}_Pot", x, y, 0.28, 0.56, 0.56, 0.56, M_STONE, bevel=0.02)
    add_box(f"{prefix}_Rim", x, y, 0.57, 0.60, 0.60, 0.05, M_GOLD, bevel=0.01)
    if tall:
        add_cyl(f"{prefix}_Trunk", x, y, 0.92, 0.05, 0.70, 8, M_WOOD)
        add_sphere(f"{prefix}_Leaf1", x, y, 1.42, 0.34, M_FOLIAGE)
        add_sphere(f"{prefix}_Leaf2", x + 0.14, y - 0.08, 1.26, 0.22, M_FOLIAGE)
    else:
        add_sphere(f"{prefix}_Bush", x, y, 0.74, 0.26, M_FOLIAGE)
        add_sphere(f"{prefix}_Flw", x - 0.08, y - 0.12, 0.86, 0.10, M_FLOWERS)


def build_hilton_hotel():
    # =========================================================================
    # 1. GROUND-FLOOR LUXURY ENTRANCE PLAZA, TAXI PICK-UP BAY & LOBBY (Z=0..4.40)
    # =========================================================================
    # Polished marble plaza + sidewalk extension (Y in [-2.36, 0.02])
    add_box("HT_PlazaFloor", 0.0, -1.18, 0.012, 7.18, 2.36, 0.024, M_MARBLE)
    # Accessible entrance ramp flush at main doors
    add_box("HT_Ramp", 0.0, -0.45, 0.025, 1.88, 0.86, 0.03, M_STONE, rot=(0.035, 0, 0))
    # Taxi pick-up / drop-off lane markings & pedestrian crossing stripes along curb (Y = -2.05..-2.34)
    add_box("HT_CurbStripe", 0.0, -2.32, 0.026, 6.80, 0.09, 0.008, M_ROAD_MARK)
    for cx in (-1.05, -0.55, 0.55, 1.05):
        add_box(f"HT_Cross_{cx}", cx, -2.06, 0.026, 0.24, 0.42, 0.008, M_ROAD_MARK)
    # Protective bronze-capped bollards at driveway corners
    for bx in (-3.32, -2.15, 2.15, 3.32):
        add_cyl(f"HT_Bollard_{bx}", bx, -2.16, 0.36, 0.055, 0.72, 10, M_DARK_METAL)
        add_cyl(f"HT_BollardCap_{bx}", bx, -2.16, 0.73, 0.058, 0.04, 10, M_GOLD)

    # Structural side & rear ground-floor walls (enclosing lobby preview box Y in [0, 10.22])
    add_box("HT_GroundWallL", -3.48, 5.11, 2.20, 0.26, 10.22, 4.40, M_STONE)
    add_box("HT_GroundWallR", 3.48, 5.11, 2.20, 0.26, 10.22, 4.40, M_STONE)
    add_box("HT_GroundWallRear", 0.0, 10.08, 2.20, 7.20, 0.28, 4.40, M_STONE)

    # Ground-floor front natural stone columns (leaving center X in [-0.98, +0.98] open for sliding doors!)
    for cx in (-3.38, -1.16, 1.16, 3.38):
        add_box(f"HT_FrontCol_{cx}", cx, 0.14, 2.20, 0.40, 0.46, 4.40, M_STONE, bevel=0.025)
        add_box(f"HT_FrontColBase_{cx}", cx, 0.14, 0.16, 0.44, 0.50, 0.32, M_DARK_METAL, bevel=0.015)
        add_box(f"HT_FrontColCap_{cx}", cx, 0.14, 4.22, 0.44, 0.50, 0.16, M_GOLD, bevel=0.01)

    # Door transom & dark metal frame around main automatic sliding glass entrance
    add_box("HT_DoorTransom", 0.0, 0.08, 3.65, 2.10, 0.20, 1.50, M_DARK_METAL)
    add_box("HT_DoorHeaderGold", 0.0, -0.02, 2.94, 2.10, 0.08, 0.10, M_GOLD)

    # Floor-to-ceiling storefront glass windows left & right of entrance
    for sx in (-2.27, 2.27):
        add_box(f"HT_LobbyGlass_{sx}", sx, 0.10, 2.15, 1.82, 0.04, 3.90, M_LOBBY_GLASS)
        add_box(f"HT_LobbySill_{sx}", sx, 0.10, 0.14, 1.88, 0.16, 0.28, M_DARK_METAL)
        add_box(f"HT_LobbyTopBar_{sx}", sx, 0.10, 4.18, 1.88, 0.16, 0.16, M_DARK_METAL)
        add_box(f"HT_LobbyMullion_{sx}", sx, 0.08, 2.15, 0.06, 0.08, 3.90, M_DARK_METAL)

    # Grand Covered Entrance Canopy (X in [-3.46, +3.46], Y in [-1.72, 0.05], Z in [3.28, 4.18])
    add_box("HT_CanopySlab", 0.0, -0.84, 3.74, 6.92, 1.78, 0.88, M_NAVY, bevel=0.03)
    add_box("HT_CanopyTopTrim", 0.0, -0.84, 4.19, 6.98, 1.84, 0.06, M_GOLD)
    add_box("HT_CanopyBotTrim", 0.0, -0.84, 3.29, 6.98, 1.84, 0.06, M_GOLD)
    # Recessed warm ceiling light strips under canopy
    for lx in (-2.0, 0.0, 2.0):
        add_box(f"HT_CanopyLight_{lx}", lx, -0.85, 3.255, 1.15, 0.18, 0.02, M_WARM_LED)
    # Secondary Hilton Entrance Sign on Canopy Front (4:1 aspect -> 3.40m x 0.85m)
    add_panel("HT_CanopySignFront", 0.0, -1.745, 3.74, 3.40, 0.85, M_SIGN_CANOPY, facing="-Y")
    # Canopy front support columns at far corners (clear of walking paths)
    for cx in (-3.22, 3.22):
        add_cyl(f"HT_CanopyCol_{cx}", cx, -1.55, 1.66, 0.14, 3.30, 14, M_STONE)
        add_cyl(f"HT_CanopyColBase_{cx}", cx, -1.55, 0.12, 0.18, 0.24, 14, M_DARK_METAL)
        add_cyl(f"HT_CanopyColRing_{cx}", cx, -1.55, 3.22, 0.17, 0.10, 14, M_GOLD)

    # Ceremonial Hilton Flags mounted cleanly above canopy corners
    for sx in (-3.22, 3.22):
        add_cyl(f"HT_FlagPole_{sx}", sx, -1.62, 5.55, 0.028, 2.75, 8, M_GOLD)
        add_sphere(f"HT_FlagFinial_{sx}", sx, -1.62, 6.95, 0.055, M_GOLD)
        add_panel(f"HT_FlagFront_{sx}", sx, -1.66, 5.95, 0.72, 1.44, M_FLAG, facing="-Y")
        add_panel(f"HT_FlagBack_{sx}", sx, -1.58, 5.95, 0.72, 1.44, M_FLAG, facing="+Y")

    # Street-level exterior props: Info Board, Taxi Drop-off Sign, Bellboy + Trolley, Security, Planters, Bench
    # Hotel Information Board pedestal (left of entrance)
    add_box("HT_InfoPedestal", -2.42, -0.68, 0.58, 0.14, 0.14, 1.16, M_DARK_METAL)
    add_box("HT_InfoFrame", -2.42, -0.68, 1.56, 0.96, 0.10, 1.18, M_NAVY, bevel=0.02)
    add_panel("HT_InfoFace", -2.42, -0.736, 1.56, 0.88, 1.10, M_INFO_BOARD, facing="-Y")

    # Taxi Pick-up & Valet Directional Sign (right near curb)
    add_cyl("HT_DropPost", 2.68, -1.96, 0.80, 0.035, 1.60, 8, M_DARK_METAL)
    add_box("HT_DropFrame", 2.68, -1.96, 1.78, 1.10, 0.08, 0.56, M_NAVY, bevel=0.015)
    add_panel("HT_DropFaceF", 2.68, -2.005, 1.78, 1.04, 0.52, M_DROPOFF_SIGN, facing="-Y")
    add_panel("HT_DropFaceB", 2.68, -1.915, 1.78, 1.04, 0.52, M_DROPOFF_SIGN, facing="+Y")

    # Bellboy + Luggage Trolley + Security NPC preview
    add_npc_preview("HT_Bellboy", -1.52, -0.82, M_UNIFORM_BELL, has_hat=True)
    add_luggage_trolley("HT_TrolleyExt", -1.92, -1.24)
    add_npc_preview("HT_Security", 1.56, -0.82, M_NAVY, has_hat=False)

    # Outdoor Luxury Bench + Stone Planters with trees/flowers
    add_box("HT_BenchSeat", 2.48, -0.58, 0.44, 1.18, 0.42, 0.07, M_WOOD, bevel=0.01)
    add_box("HT_BenchBack", 2.48, -0.39, 0.72, 1.18, 0.06, 0.36, M_WOOD, bevel=0.01)
    for bx in (1.98, 2.98):
        add_box(f"HT_BenchLeg_{bx}", bx, -0.58, 0.22, 0.07, 0.38, 0.44, M_DARK_METAL)
    add_planter("HT_PlantL", -3.15, -0.55, tall=True)
    add_planter("HT_PlantR", 3.15, -0.55, tall=True)
    add_planter("HT_FlowerL", -1.24, -1.42, tall=False)
    add_planter("HT_FlowerR", 1.24, -1.42, tall=False)

    # =========================================================================
    # 2. LIGHTWEIGHT LUXURY LOBBY WINDOW PREVIEW (Visible through glass, Y in [0.2..5.5])
    # =========================================================================
    add_box("HT_LobbyFloor", 0.0, 3.0, 0.03, 6.72, 5.80, 0.06, M_MARBLE)
    add_box("HT_LobbyCeiling", 0.0, 3.0, 4.25, 6.72, 5.80, 0.10, M_STONE)
    add_box("HT_LobbyBackWall", 0.0, 5.85, 2.15, 6.72, 0.18, 4.20, M_WOOD)
    # Illuminated Hilton brand wall behind reception counter
    add_panel("HT_LobbyBrandWall", 0.0, 5.74, 2.65, 2.60, 1.30, M_SIGN_ROOF, facing="-Y")
    # Reception marble & walnut counter + reception NPC preview
    add_box("HT_ReceptionDesk", 0.0, 4.05, 0.56, 3.10, 0.72, 1.12, M_WOOD, bevel=0.02)
    add_box("HT_ReceptionTop", 0.0, 4.05, 1.14, 3.18, 0.78, 0.06, M_MARBLE, bevel=0.01)
    add_box("HT_ReceptionGlow", 0.0, 3.68, 0.14, 2.90, 0.04, 0.06, M_WARM_LED)
    add_npc_preview("HT_Receptionist", 0.0, 4.62, M_NAVY, has_hat=False)
    # Digital info display inside lobby
    add_box("HT_LobbyScreenFrame", -2.35, 4.85, 1.85, 1.10, 0.08, 1.32, M_DARK_METAL)
    add_panel("HT_LobbyScreen", -2.35, 4.80, 1.85, 1.00, 1.24, M_INFO_BOARD, facing="-Y")
    # Lobby lounge sofas, armchairs, coffee tables & luggage trolley
    for sx in (-2.25, 2.25):
        add_box(f"HT_SofaBase_{sx}", sx, 2.35, 0.34, 1.35, 0.68, 0.44, M_UPHOLSTERY, bevel=0.04)
        add_box(f"HT_SofaBack_{sx}", sx, 2.62, 0.66, 1.35, 0.16, 0.42, M_UPHOLSTERY, bevel=0.03)
        add_box(f"HT_CoffeeTbl_{sx}", sx, 1.52, 0.36, 0.88, 0.48, 0.05, M_MARBLE, bevel=0.01)
        add_box(f"HT_CoffeeLeg_{sx}", sx, 1.52, 0.18, 0.72, 0.34, 0.32, M_GOLD)
        add_planter(f"HT_LobbyPlant_{sx}", sx * 1.28, 3.60, tall=True)
    add_luggage_trolley("HT_LobbyTrolley", 2.35, 4.55)
    # Warm glowing pendant chandeliers in lobby ceiling
    for px in (-1.90, 0.0, 1.90):
        add_cyl(f"HT_PendStem_{px}", px, 2.10, 3.80, 0.018, 0.85, 8, M_GOLD)
        add_cyl(f"HT_PendRing_{px}", px, 2.10, 3.35, 0.36, 0.14, 16, M_WARM_LED)

    # =========================================================================
    # 3. UPPER-FLOOR 8-STORY TOWER ARCHITECTURE (Floors 2..8: Z = 4.40 .. 24.00)
    # =========================================================================
    FLOOR_H = 2.80
    BASE_Z = 4.40
    NUM_UPPER_FLOORS = 7  # Floors 2..8
    TOWER_TOP_Z = BASE_Z + NUM_UPPER_FLOORS * FLOOR_H  # 24.00m

    # Main structural limestone tower core (recessed slightly at front for deep window mullions)
    add_box(
        "HT_TowerCore",
        0.0,
        5.26,
        BASE_Z + (TOWER_TOP_Z - BASE_Z) * 0.5,
        7.12,
        9.92,
        TOWER_TOP_Z - BASE_Z,
        M_STONE,
    )

    # 4 Continuous Vertical Architectural Limestone Fins + Warm Accent LED Reveals
    for fx in (-3.48, -1.16, 1.16, 3.48):
        add_box(f"HT_FrontFin_{fx}", fx, 0.18, BASE_Z + (TOWER_TOP_Z - BASE_Z) * 0.5, 0.24, 0.38, TOWER_TOP_Z - BASE_Z + 0.5, M_STONE, bevel=0.02)
        add_box(f"HT_FrontFinTrim_{fx}", fx, -0.015, BASE_Z + (TOWER_TOP_Z - BASE_Z) * 0.5, 0.05, 0.03, TOWER_TOP_Z - BASE_Z + 0.4, M_GOLD)
    # Vertical warm architectural accent glow strips on outer tower edges
    for lx in (-3.34, 3.34):
        add_box(f"HT_TowerLED_{lx}", lx, 0.06, BASE_Z + (TOWER_TOP_Z - BASE_Z) * 0.5, 0.035, 0.035, TOWER_TOP_Z - BASE_Z - 0.6, M_WARM_LED)

    # Floor-by-floor architectural spandrel bands + realistic recessed hotel guest-room windows
    lit_pattern = {
        (0, 0), (0, 2), (1, 1), (2, 0), (2, 1),
        (3, 2), (4, 0), (4, 2), (5, 1), (6, 0), (6, 2),
    }
    bay_xs = (-2.32, 0.0, 2.32)
    for fl in range(NUM_UPPER_FLOORS):
        z0 = BASE_Z + fl * FLOOR_H
        z_mid = z0 + FLOOR_H * 0.52
        # Horizontal limestone & dark metal spandrel band
        add_box(f"HT_Spandrel_{fl}", 0.0, 0.12, z0 + 0.22, 7.20, 0.30, 0.44, M_STONE, bevel=0.015)
        add_box(f"HT_SpandrelMetal_{fl}", 0.0, 0.00, z0 + 0.44, 7.16, 0.12, 0.06, M_DARK_METAL)

        # Front 3 guest room window bays (floor-to-ceiling feel inside dark metal frames)
        for bi, bx in enumerate(bay_xs):
            w_mat = M_WIN_LIT if (fl, bi) in lit_pattern else M_WIN_DAY
            add_panel(f"HT_WinF_{fl}_{bi}", bx, 0.18, z_mid, 1.96, 2.12, w_mat, facing="-Y")
            # Dark metal frame & center transom bar
            add_box(f"HT_WinF_Top_{fl}_{bi}", bx, 0.14, z_mid + 1.07, 2.02, 0.10, 0.07, M_DARK_METAL)
            add_box(f"HT_WinF_Mid_{fl}_{bi}", bx, 0.15, z_mid - 0.30, 2.00, 0.06, 0.05, M_DARK_METAL)
            add_box(f"HT_WinF_Vert_{fl}_{bi}", bx, 0.15, z_mid, 0.05, 0.06, 2.12, M_DARK_METAL)

        # Upper-floor side windows (floors 4..8, Z >= 10.0m, cleanly above 2-story neighbors!)
        if fl >= 2:
            for side_x, face in ((-3.575, "-X"), (3.575, "+X")):
                for si, sy in enumerate((2.20, 5.15, 8.10)):
                    w_mat = M_WIN_LIT if ((fl + si) % 3 == 0) else M_WIN_DAY
                    add_panel(f"HT_WinS_{fl}_{face}_{si}", side_x, sy, z_mid, 1.95, 1.95, w_mat, facing=face)
                    add_box(f"HT_WinS_Bar_{fl}_{face}_{si}", side_x, sy, z_mid - 0.28, 0.06, 2.00, 0.05, M_DARK_METAL)

        # Rear facade guest room windows
        for bi, bx in enumerate(bay_xs):
            w_mat = M_WIN_LIT if ((fl + bi) % 2 == 1) else M_WIN_DAY
            add_panel(f"HT_WinR_{fl}_{bi}", bx, 10.235, z_mid, 1.90, 2.00, w_mat, facing="+Y")

    # =========================================================================
    # 4. ROOFTOP ARCHITECTURAL CROWN, HILTON SIGNAGE & MECHANICAL SCREEN (Z=24.0..26.6)
    # =========================================================================
    add_box("HT_RoofDeck", 0.0, 5.12, TOWER_TOP_Z + 0.12, 7.20, 10.20, 0.24, M_ROOF)
    # Stepped luxury parapet crown + gold cornice
    add_box("HT_CrownBand", 0.0, 5.12, TOWER_TOP_Z + 0.85, 7.22, 10.22, 1.25, M_NAVY, bevel=0.03)
    add_box("HT_CrownCorniceBot", 0.0, 5.12, TOWER_TOP_Z + 0.24, 7.24, 10.24, 0.12, M_GOLD)
    add_box("HT_CrownCorniceTop", 0.0, 5.12, TOWER_TOP_Z + 1.50, 7.24, 10.24, 0.12, M_GOLD)
    add_box("HT_CrownLEDFront", 0.0, -0.02, TOWER_TOP_Z + 0.20, 7.04, 0.05, 0.05, M_WARM_LED)

    # Prominent Illuminated Rooftop Hilton Signage (2:1 aspect -> 4.60m x 2.30m)
    add_box("HT_RoofSignBox", 0.0, 0.20, TOWER_TOP_Z + 1.48, 4.78, 0.42, 2.44, M_NAVY, bevel=0.03)
    add_box("HT_RoofSignGold", 0.0, 0.18, TOWER_TOP_Z + 2.71, 4.82, 0.46, 0.06, M_GOLD)
    add_panel("HT_RoofSignFront", 0.0, -0.025, TOWER_TOP_Z + 1.48, 4.60, 2.30, M_SIGN_ROOF, facing="-Y")
    # Secondary rear rooftop Hilton sign for skyline visibility from behind
    add_panel("HT_RoofSignRear", 0.0, 10.25, TOWER_TOP_Z + 0.90, 3.20, 1.60, M_SIGN_ROOF, facing="+Y")

    # Recessed Rooftop Mechanical Screen (hiding HVAC chillers behind architectural louvers)
    add_box("HT_MechScreen", 0.0, 6.20, TOWER_TOP_Z + 1.05, 5.10, 4.80, 1.55, M_DARK_METAL, bevel=0.02)
    add_box("HT_MechCap", 0.0, 6.20, TOWER_TOP_Z + 1.85, 5.20, 4.90, 0.08, M_NAVY)

    # =========================================================================
    # 5. STATIC MATERIAL BATCHING (1 mesh per shared material -> minimal draw calls)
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
        merged.name = f"HT_Batch_{mat_name}"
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
        f"[hilton] Exported {GLB_OUT} ({len(by_mat)} batched meshes / draw calls, {total_tris} tris) and saved {BLEND_OUT}"
    )


if __name__ == "__main__":
    build_hilton_hotel()
