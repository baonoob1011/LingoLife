"""
Headless Blender 5.2 script to build the spacious 18m x 25m FPT Long Chau Pharmacy
INTERIOR ONLY + 8 realistic product packaging meshes for Three.js InstancedMesh
and 3D rotatable inspection.

Outputs:
  - assets/blender/buildings/LongChau_Interior.blend
  - src/fe/public/assets/3d/rooms/pharmacy-architecture.glb
  - src/fe/public/assets/3d/products/pharmacy-products.glb

Coordinate mapping:
  glTF:    X in [-9, +9], Y in [0, 4.2], Z in [-25, 0]  (entrance at Z = 0)
  Blender: X in [-9, +9], Y in [0, 25],  Z in [0, 4.2]  (Y_bl = -Z_gltf)

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_longchau_interior.py
"""

import math
import os
import bpy
import bmesh

REPO_ROOT = os.path.abspath(".")
TEX_DIR = os.path.join(REPO_ROOT, "assets", "brands", "longchau", "textures")
LOGO_DIR = os.path.join(REPO_ROOT, "assets", "brands", "longchau", "logo")
BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(BLEND_DIR, "LongChau_Interior.blend")
ARCH_GLB = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "rooms", "pharmacy-architecture.glb"
)
PROD_GLB = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "products", "pharmacy-products.glb"
)
os.makedirs(os.path.dirname(ARCH_GLB), exist_ok=True)
os.makedirs(os.path.dirname(PROD_GLB), exist_ok=True)


def srgb_to_linear(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(
        v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals
    ) + (1.0,)


def make_pbr(name, hex_color, roughness=0.45, metallic=0.0, emission_hex=None, emission_strength=0.0, alpha=1.0):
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


def make_tex_mat(name, image_path, roughness=0.4, metallic=0.05, emission_strength=0.0, use_alpha=False, repeat=(1.0, 1.0)):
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
    if use_alpha:
        links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_strength > 0:
        links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# ===========================================================================
# PART 1: BUILD 18m x 25m FPT LONG CHAU PHARMACY INTERIOR ARCHITECTURE
# ===========================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)

M_WHITE_WALL = make_pbr("LC_WhiteWall", "#F5F8FC", roughness=0.72)
M_CEILING = make_pbr("LC_Ceiling", "#EEF3F9", roughness=0.82)
M_LC_BLUE = make_pbr("LC_BrandBlue", "#1250DC", roughness=0.34, metallic=0.08)
M_LC_DEEP = make_pbr("LC_DeepBlue", "#0A369D", roughness=0.38, metallic=0.12)
M_LC_SKY = make_pbr("LC_SkyAccent", "#91CAFF", roughness=0.32, metallic=0.05)
M_SHELF_WHITE = make_pbr("LC_ShelfWhite", "#FFFFFF", roughness=0.36, metallic=0.18)
M_ALUMINUM = make_pbr("LC_Aluminum", "#C2CCD8", roughness=0.28, metallic=0.82)
M_DARK_TECH = make_pbr("LC_DarkTech", "#1E2532", roughness=0.35, metallic=0.55)
M_COUNTER_TOP = make_pbr("LC_CounterTop", "#FAFCFF", roughness=0.22, metallic=0.06)
M_LED_PANEL = make_pbr("LC_LEDWhite", "#FFFFFF", roughness=0.15, emission_hex="#F4F9FF", emission_strength=2.2)
M_GLASS = make_pbr("LC_Glass", "#B8D8F8", roughness=0.08, metallic=0.1, alpha=0.28)
M_SCREEN_GLOW = make_pbr("LC_ScreenGlow", "#DCEEFF", roughness=0.2, emission_hex="#B5D8FF", emission_strength=0.9)

M_TILE_FLOOR = make_tex_mat(
    "LC_CeramicFloor", os.path.join(TEX_DIR, "ceramic-tile.png"), roughness=0.24, metallic=0.04, repeat=(12.0, 16.0)
)
M_MAIN_WALL_SIGN = make_tex_mat(
    "LC_MainWallSign", os.path.join(TEX_DIR, "interior-main-wall.png"), roughness=0.28, emission_strength=0.55
)
M_CONSULT_HEADER = make_tex_mat(
    "LC_ConsultHeader", os.path.join(TEX_DIR, "consultation-header.png"), roughness=0.28, emission_strength=0.65
)
M_CHECKOUT_HEADER = make_tex_mat(
    "LC_CheckoutHeader", os.path.join(TEX_DIR, "checkout-header.png"), roughness=0.28, emission_strength=0.65
)
M_QUEUE_SCREEN = make_tex_mat(
    "LC_QueueDisplay", os.path.join(TEX_DIR, "queue-display.png"), roughness=0.2, emission_strength=0.95
)
M_HEALTH_POSTER = make_tex_mat(
    "LC_HealthPoster", os.path.join(TEX_DIR, "health-posters.png"), roughness=0.32, emission_strength=0.25
)
M_SHOPPING_BAG = make_tex_mat(
    "LC_ShoppingBag", os.path.join(TEX_DIR, "shopping-bag.png"), roughness=0.55
)
M_LOGO_ALPHA = make_tex_mat(
    "LC_LogoAlpha", os.path.join(LOGO_DIR, "longchau-1024.png"), roughness=0.25, emission_strength=0.45, use_alpha=True
)

arch_objs = []


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv].uv = (co.x / 18.0 + 0.5, co.y / 25.0)
            elif ax >= ay:
                loop[uv].uv = (co.y * 0.25, co.z * 0.25)
            else:
                loop[uv].uv = (co.x * 0.25, co.z * 0.25)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    arch_objs.append(obj)
    return obj


def add_quad(name, cx, cy, cz, w, h, mat, face_dir="-Y"):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    hw, hh = w * 0.5, h * 0.5
    bm = bmesh.new()
    if face_dir == "-Y":
        # Facing entrance (-Y in Blender => +Z in glTF): left-to-right is -X to +X
        verts = [
            bm.verts.new((cx - hw, cy, cz - hh)),
            bm.verts.new((cx + hw, cy, cz - hh)),
            bm.verts.new((cx + hw, cy, cz + hh)),
            bm.verts.new((cx - hw, cy, cz + hh)),
        ]
    elif face_dir == "+Y":
        verts = [
            bm.verts.new((cx + hw, cy, cz - hh)),
            bm.verts.new((cx - hw, cy, cz - hh)),
            bm.verts.new((cx - hw, cy, cz + hh)),
            bm.verts.new((cx + hw, cy, cz + hh)),
        ]
    elif face_dir == "-X":
        # Facing left (-X): left-to-right is +Y to -Y
        verts = [
            bm.verts.new((cx, cy + hw, cz - hh)),
            bm.verts.new((cx, cy - hw, cz - hh)),
            bm.verts.new((cx, cy - hw, cz + hh)),
            bm.verts.new((cx, cy + hw, cz + hh)),
        ]
    elif face_dir == "+X":
        verts = [
            bm.verts.new((cx, cy - hw, cz - hh)),
            bm.verts.new((cx, cy + hw, cz - hh)),
            bm.verts.new((cx, cy + hw, cz + hh)),
            bm.verts.new((cx, cy - hw, cz + hh)),
        ]
    else:
        raise ValueError(face_dir)
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, coord in zip(face.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = coord
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    arch_objs.append(obj)
    return obj


# ---------------------------------------------------------------------------
# 1. Room Shell: 18m (X in [-9, 9]) x 25m (Y in [0, 25]) x 4.2m (Z in [0, 4.2])
# ---------------------------------------------------------------------------
add_box("Floor_Tile", 0.0, 12.5, -0.05, 18.2, 25.2, 0.10, M_TILE_FLOOR)
add_box("Ceiling_Slab", 0.0, 12.5, 4.28, 18.2, 25.2, 0.16, M_CEILING)
add_box("Wall_Left", -9.08, 12.5, 2.1, 0.16, 25.2, 4.2, M_WHITE_WALL)
add_box("Wall_Right", 9.08, 12.5, 2.1, 0.16, 25.2, 4.2, M_WHITE_WALL)
add_box("Wall_Back", 0.0, 25.08, 2.1, 18.2, 0.16, 4.2, M_WHITE_WALL)
# Front entrance wall (leaves wide glass entrance opening X in [-1.8, +1.8])
add_box("Wall_Front_L", -5.4, -0.08, 2.1, 7.2, 0.16, 4.2, M_WHITE_WALL)
add_box("Wall_Front_R", 5.4, -0.08, 2.1, 7.2, 0.16, 4.2, M_WHITE_WALL)
add_box("Wall_Front_Header", 0.0, -0.08, 3.55, 3.6, 0.16, 1.3, M_LC_BLUE)
add_box("Door_Glass_L", -0.9, 0.02, 1.45, 1.72, 0.04, 2.9, M_GLASS)
add_box("Door_Glass_R", 0.9, 0.02, 1.45, 1.72, 0.04, 2.9, M_GLASS)
add_box("Door_Frame_L", -1.8, 0.02, 1.45, 0.08, 0.14, 2.9, M_ALUMINUM)
add_box("Door_Frame_R", 1.8, 0.02, 1.45, 0.08, 0.14, 2.9, M_ALUMINUM)
add_box("Door_Frame_Mid", 0.0, 0.02, 1.45, 0.06, 0.10, 2.9, M_ALUMINUM)
# Blue entrance welcome mat
add_box("Entry_Mat", 0.0, 1.15, 0.008, 3.6, 1.9, 0.016, M_LC_DEEP)

# Blue architectural crown frieze & vertical accent pilasters along side walls
add_box("Frieze_Left", -8.96, 12.5, 3.92, 0.08, 25.0, 0.36, M_LC_BLUE)
add_box("Frieze_Right", 8.96, 12.5, 3.92, 0.08, 25.0, 0.36, M_LC_BLUE)
for py in (3.5, 8.5, 13.5, 18.5, 23.0):
    add_box(f"Pilaster_L_{py}", -8.94, py, 2.0, 0.14, 0.32, 4.0, M_LC_BLUE)
    add_box(f"Pilaster_R_{py}", 8.94, py, 2.0, 0.14, 0.32, 4.0, M_LC_BLUE)

# Modern suspended ceiling grid with recessed LED light panels (emissive!)
for gy in (3.2, 7.6, 12.0, 16.4, 20.8):
    for gx in (-5.4, 0.0, 5.4):
        add_box(f"LED_Frame_{gx}_{gy}", gx, gy, 4.17, 1.56, 0.72, 0.06, M_ALUMINUM)
        add_box(f"LED_Glow_{gx}_{gy}", gx, gy, 4.135, 1.46, 0.62, 0.02, M_LED_PANEL)

# ---------------------------------------------------------------------------
# 2. Main Back Wall Authentic FPT Long Chau Hero Branding + Rx Cabinets
# ---------------------------------------------------------------------------
add_box("Back_BluePanel", -2.2, 24.94, 3.25, 11.4, 0.12, 1.85, M_LC_BLUE)
add_quad("Back_MainLogoSign", -2.2, 24.86, 3.28, 8.8, 2.2, M_MAIN_WALL_SIGN, "-Y")

# Prescription Medicine Storage Cabinets behind Consultation Counter (Y = 24.0)
for cx in (-6.6, -4.4, -2.2, 0.0, 2.2):
    add_box(f"RxCab_Body_{cx}", cx, 24.35, 1.15, 2.05, 0.65, 2.30, M_SHELF_WHITE, bevel=0.01)
    add_box(f"RxCab_Header_{cx}", cx, 24.02, 2.26, 2.05, 0.08, 0.18, M_LC_BLUE)
    for sz in (0.45, 0.90, 1.35, 1.80):
        add_box(f"RxCab_Shelf_{cx}_{sz}", cx, 24.22, sz, 1.94, 0.48, 0.035, M_ALUMINUM)
    # Glass cabinet doors framing the prescription storage
    add_box(f"RxCab_Glass_{cx}", cx, 24.00, 1.12, 1.92, 0.02, 2.05, M_GLASS)

# ---------------------------------------------------------------------------
# 3. Large Pharmacist Consultation & Prescription Counter (Y = 20.4, X in [-7.8, 3.4])
# ---------------------------------------------------------------------------
add_box("Consult_Base", -2.2, 20.4, 0.50, 11.2, 0.92, 1.00, M_SHELF_WHITE, bevel=0.015)
add_box("Consult_BlueFront", -2.2, 19.93, 0.46, 11.1, 0.04, 0.72, M_LC_BLUE)
add_box("Consult_Top", -2.2, 20.4, 1.03, 11.32, 1.04, 0.07, M_COUNTER_TOP, bevel=0.015)
# Authentic FPT Long Chau Logo centered on the front of the consultation counter (aspect ~3.6:1)
add_quad("Consult_FrontLogo", -2.2, 19.90, 0.50, 2.16, 0.60, M_LOGO_ALPHA, "-Y")
# Overhead suspended service header fascia (PHARMACIST CONSULTATION | PRESCRIPTIONS | CUSTOMER SERVICE)
add_box("Consult_OverheadBox", -2.2, 20.0, 3.12, 11.2, 0.24, 1.08, M_LC_DEEP, bevel=0.015)
add_quad("Consult_OverheadFace", -2.2, 19.87, 3.12, 10.8, 1.02, M_CONSULT_HEADER, "-Y")
for rx in (-6.8, -2.2, 2.4):
    add_box(f"Consult_Rod_{rx}", rx, 20.0, 3.88, 0.06, 0.06, 0.64, M_ALUMINUM)

# 3 Pharmacist Workstations on Counter (Monitor, Keyboard, Barcode Scanner, POS, Printer)
for wx in (-5.6, -2.2, 1.2):
    add_box(f"WS_MonStand_{wx}", wx, 20.55, 1.16, 0.14, 0.14, 0.18, M_DARK_TECH)
    add_box(f"WS_MonBody_{wx}", wx, 20.55, 1.42, 0.54, 0.05, 0.34, M_DARK_TECH, bevel=0.008)
    add_box(f"WS_MonScreen_{wx}", wx, 20.58, 1.42, 0.48, 0.01, 0.28, M_SCREEN_GLOW)
    add_box(f"WS_Keyboard_{wx}", wx, 20.72, 1.08, 0.42, 0.16, 0.025, M_DARK_TECH)
    add_box(f"WS_POS_{wx}", wx + 0.52, 20.22, 1.14, 0.20, 0.22, 0.14, M_DARK_TECH, bevel=0.008)
    add_box(f"WS_Scanner_{wx}", wx - 0.44, 20.24, 1.12, 0.09, 0.14, 0.12, M_LC_BLUE)
    add_box(f"WS_Printer_{wx}", wx + 0.84, 20.42, 1.14, 0.18, 0.20, 0.14, M_SHELF_WHITE)

# Digital Queue Display mounted on right end of Consultation Counter
add_box("Queue_ConsultFrame", 3.1, 19.95, 2.15, 1.24, 0.12, 0.66, M_DARK_TECH, bevel=0.01)
add_quad("Queue_ConsultFace", 3.1, 19.88, 2.15, 1.16, 0.58, M_QUEUE_SCREEN, "-Y")

# ---------------------------------------------------------------------------
# 4. Separate Checkout Counter (Front-Left: X in [-7.8, -3.2], Y in [2.4, 3.4])
# ---------------------------------------------------------------------------
add_box("Checkout_Base", -5.5, 2.9, 0.48, 4.6, 0.90, 0.96, M_SHELF_WHITE, bevel=0.015)
add_box("Checkout_BlueFront", -5.5, 3.36, 0.46, 4.5, 0.04, 0.70, M_LC_BLUE)
add_box("Checkout_Top", -5.5, 2.9, 1.00, 4.72, 1.02, 0.07, M_COUNTER_TOP, bevel=0.015)
add_quad("Checkout_FrontLogo", -5.5, 3.39, 0.48, 1.62, 0.45, M_LOGO_ALPHA, "+Y")
# Overhead CHECKOUT sign
add_box("Checkout_OverheadBox", -5.5, 2.9, 3.12, 4.4, 0.20, 0.96, M_LC_DEEP, bevel=0.015)
add_quad("Checkout_OverheadFace", -5.5, 3.01, 3.12, 4.2, 0.90, M_CHECKOUT_HEADER, "+Y")
add_quad("Checkout_OverheadBack", -5.5, 2.79, 3.12, 4.2, 0.90, M_CHECKOUT_HEADER, "-Y")
for rx in (-7.2, -3.8):
    add_box(f"Checkout_Rod_{rx}", rx, 2.9, 3.86, 0.06, 0.06, 0.62, M_ALUMINUM)
# Dual Checkout POS & Shopping Bag Stack
for cx in (-6.4, -4.6):
    add_box(f"CO_Mon_{cx}", cx, 2.86, 1.32, 0.44, 0.06, 0.30, M_DARK_TECH, bevel=0.008)
    add_box(f"CO_POS_{cx}", cx + 0.42, 3.08, 1.12, 0.18, 0.20, 0.12, M_DARK_TECH)
    add_box(f"CO_Printer_{cx}", cx - 0.38, 2.95, 1.12, 0.16, 0.18, 0.12, M_SHELF_WHITE)
# Branded Long Chau Shopping Bags on Checkout Counter
for bx in (-3.6, -3.35):
    add_box(f"CO_Bag_{bx}", bx, 3.02, 1.20, 0.20, 0.12, 0.32, M_SHOPPING_BAG)

# Shopping Basket Stand near entrance (X = -2.2, Y = 1.6)
add_box("BasketStand_Base", -2.2, 1.6, 0.08, 0.56, 0.44, 0.16, M_ALUMINUM, bevel=0.01)
for bz in (0.24, 0.36, 0.48, 0.60):
    add_box(f"Basket_Stack_{bz}", -2.2, 1.6, bz, 0.48, 0.36, 0.10, M_LC_BLUE, bevel=0.01)

# ---------------------------------------------------------------------------
# 5. Customer Waiting Area (Front-Right: X in [3.4, 8.6], Y in [1.8, 6.2])
# ---------------------------------------------------------------------------
# 4 Modern Blue & White Waiting Chairs along X = 7.4 facing -X
for wy in (2.4, 3.4, 4.4, 5.4):
    add_box(f"Chair_Seat_{wy}", 7.4, wy, 0.44, 0.54, 0.52, 0.08, M_LC_BLUE, bevel=0.015)
    add_box(f"Chair_Back_{wy}", 7.66, wy, 0.76, 0.08, 0.52, 0.58, M_LC_BLUE, bevel=0.015)
    add_box(f"Chair_Frame_{wy}", 7.4, wy, 0.22, 0.48, 0.44, 0.40, M_ALUMINUM)
# 2 Small Waiting Area Tables
for ty in (2.9, 4.9):
    add_box(f"WaitTable_Top_{ty}", 5.9, ty, 0.52, 0.62, 0.62, 0.05, M_COUNTER_TOP, bevel=0.012)
    add_box(f"WaitTable_Leg_{ty}", 5.9, ty, 0.26, 0.08, 0.08, 0.48, M_ALUMINUM)
    add_box(f"WaitTable_Base_{ty}", 5.9, ty, 0.02, 0.42, 0.42, 0.04, M_ALUMINUM)
# Water Dispenser at (8.2, 1.6)
add_box("WaterDisp_Body", 8.2, 1.6, 0.54, 0.42, 0.42, 1.08, M_SHELF_WHITE, bevel=0.015)
add_box("WaterDisp_Bottle", 8.2, 1.6, 1.28, 0.28, 0.28, 0.42, M_GLASS)
add_box("WaterDisp_Tap", 7.98, 1.6, 0.84, 0.06, 0.16, 0.14, M_LC_BLUE)
# Healthcare Info Posters & Queue Display on Right Wall (X = 8.95)
add_box("Wait_PosterFrame", 8.95, 4.0, 1.95, 0.08, 2.48, 1.28, M_ALUMINUM, bevel=0.01)
add_quad("Wait_PosterFace", 8.90, 4.0, 1.95, 2.40, 1.20, M_HEALTH_POSTER, "-X")
add_box("Wait_QueueFrame", 8.95, 2.1, 2.25, 0.10, 1.08, 0.58, M_DARK_TECH, bevel=0.01)
add_quad("Wait_QueueFace", 8.89, 2.1, 2.25, 1.00, 0.50, M_QUEUE_SCREEN, "-X")

# ---------------------------------------------------------------------------
# 6. Staff-Only Storage Room Partition (Back-Right: X in [4.4, 9.0], Y in [20.2, 25.0])
# ---------------------------------------------------------------------------
add_box("StaffRoom_WallFrontL", 5.2, 20.2, 2.05, 1.6, 0.14, 4.1, M_WHITE_WALL)
add_box("StaffRoom_WallFrontR", 8.2, 20.2, 2.05, 1.6, 0.14, 4.1, M_WHITE_WALL)
add_box("StaffRoom_Header", 6.7, 20.2, 3.25, 1.6, 0.16, 1.7, M_LC_DEEP)
add_box("StaffRoom_DoorGlass", 6.7, 20.2, 1.20, 1.48, 0.06, 2.38, M_GLASS)
add_box("StaffRoom_DoorFrame", 6.7, 20.2, 2.40, 1.56, 0.12, 0.08, M_ALUMINUM)
add_box("StaffRoom_SideWall", 4.42, 22.6, 2.05, 0.14, 4.8, 4.1, M_WHITE_WALL)
# Internal stock rack visible through frosted glass
add_box("StaffRoom_StockRack", 7.2, 23.8, 1.15, 2.6, 0.65, 2.3, M_ALUMINUM)

# ---------------------------------------------------------------------------
# 7. White Metal Gondola Shelving (6 Double-Sided Aisles + Medical Equipment Cabinet)
# ---------------------------------------------------------------------------
GONDOLAS = [
    ("Vitamins", -4.5, 7.6, 4.8),
    ("OralCare", -4.5, 11.4, 4.8),
    ("MotherBaby", -4.5, 15.2, 4.8),
    ("PersonalCare", 4.5, 9.2, 4.8),
    ("Skincare", 4.5, 12.6, 4.8),
    ("FirstAid", 4.5, 16.0, 4.8),
]

for gname, gx, gy, gw in GONDOLAS:
    # Center backplane + base kickplate
    add_box(f"Gond_{gname}_Back", gx, gy, 0.96, gw, 0.08, 1.92, M_SHELF_WHITE)
    add_box(f"Gond_{gname}_Base", gx, gy, 0.09, gw, 0.90, 0.18, M_LC_DEEP, bevel=0.01)
    # 4 Shelf tiers (both sides) + blue shelf edge label strips
    for sz in (0.48, 0.94, 1.40, 1.84):
        add_box(f"Gond_{gname}_Tier_{sz}", gx, gy, sz, gw - 0.04, 0.86, 0.035, M_SHELF_WHITE)
        add_box(f"Gond_{gname}_StripF_{sz}", gx, gy - 0.435, sz, gw - 0.04, 0.015, 0.045, M_LC_BLUE)
        add_box(f"Gond_{gname}_StripB_{sz}", gx, gy + 0.435, sz, gw - 0.04, 0.015, 0.045, M_LC_BLUE)
    # End caps & top blue department header beam
    add_box(f"Gond_{gname}_EndL", gx - gw / 2, gy, 0.98, 0.06, 0.92, 1.96, M_ALUMINUM)
    add_box(f"Gond_{gname}_EndR", gx + gw / 2, gy, 0.98, 0.06, 0.92, 1.96, M_ALUMINUM)
    add_box(f"Gond_{gname}_TopSign", gx, gy, 2.08, gw + 0.04, 0.16, 0.24, M_LC_BLUE, bevel=0.01)

# Medical Equipment Glass Display Cabinet along Right Wall (X = 8.45, Y = 10.5 .. 15.5)
add_box("MedEquip_Back", 8.85, 13.0, 1.15, 0.12, 5.2, 2.30, M_SHELF_WHITE)
add_box("MedEquip_Base", 8.50, 13.0, 0.14, 0.78, 5.2, 0.28, M_LC_DEEP, bevel=0.01)
add_box("MedEquip_Top", 8.50, 13.0, 2.26, 0.82, 5.24, 0.18, M_LC_BLUE, bevel=0.01)
for sz in (0.62, 1.12, 1.62):
    add_box(f"MedEquip_Shelf_{sz}", 8.50, 13.0, sz, 0.70, 5.08, 0.03, M_ALUMINUM)
add_box("MedEquip_GlassFront", 8.12, 13.0, 1.22, 0.03, 5.10, 1.88, M_GLASS)

# Left Wall Healthcare Poster & Promotional Displays
for py in (6.5, 13.5):
    add_box(f"Left_PosterFrame_{py}", -8.95, py, 2.05, 0.08, 2.48, 1.28, M_ALUMINUM, bevel=0.01)
    add_quad(f"Left_PosterFace_{py}", -8.90, py, 2.05, 2.40, 1.20, M_HEALTH_POSTER, "+X")

# Static Batching by Material for optimal draw calls
by_mat = {}
for o in arch_objs:
    by_mat.setdefault(o.data.materials[0].name, []).append(o)

batched_arch = []
for mname, objs in sorted(by_mat.items()):
    if len(objs) == 1:
        objs[0].name = f"LC_Arch_{mname}"
        batched_arch.append(objs[0])
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = f"LC_Arch_{mname}"
    batched_arch.append(j)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(
    filepath=ARCH_GLB,
    export_format="GLB",
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_yup=True,
)
print(f"Exported Pharmacy Architecture GLB -> {ARCH_GLB} ({len(batched_arch)} meshes, {os.path.getsize(ARCH_GLB)/1024:.1f} KB)")

# ===========================================================================
# PART 2: BUILD 8 REALISTIC PHARMACY PRODUCT PACKAGING MESHES (SHARED GEOMETRY)
# Each mesh has clean [0..1] UVs so InstancedMesh can map any of the 192 atlas cells!
# Origin at bottom center (0, 0, 0) in Blender Z-up -> sits cleanly on shelves!
# ===========================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
M_PROD = make_pbr("LC_ProductBase", "#FFFFFF", roughness=0.35, metallic=0.05)


def finish_product(name, bm):
    uv = bm.loops.layers.uv.new("UVMap")
    # Compute bounding box for clean front/wrap UV projection
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    min_x, max_x = min(xs), max(xs)
    min_z, max_z = min(zs), max(zs)
    dx = max(max_x - min_x, 1e-4)
    dz = max(max_z - min_z, 1e-4)
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u = (co.x - min_x) / dx
            v = (co.z - min_z) / dz
            loop[uv].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, v)))
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(M_PROD)
    return obj


# 1. med_box: Cardboard medicine box (0.13 x 0.055 x 0.17m) with crisp beveled edges
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.13, 0.055, 0.17), verts=bm.verts)
bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, segments=2, affect="EDGES", clamp_overlap=True)
bmesh.ops.translate(bm, vec=(0, 0, 0.085), verts=bm.verts)
finish_product("med_box", bm)

# 2. blister_pack: Slim pharmacy box + angled blister sleeve silhouette (0.12 x 0.032 x 0.16m)
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.12, 0.028, 0.155), verts=bm.verts)
bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.003, segments=2, affect="EDGES", clamp_overlap=True)
bmesh.ops.translate(bm, vec=(0, 0, 0.0775), verts=bm.verts)
finish_product("blister_pack", bm)

# 3. vitamin_bottle: Cylindrical supplement bottle with tapered shoulder & screw cap
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.044, radius2=0.044, depth=0.13)
bmesh.ops.translate(bm, vec=(0, 0, 0.065), verts=bm.verts)
ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.044, radius2=0.028, depth=0.024)
bmesh.ops.translate(bm, vec=(0, 0, 0.142), verts=ret["verts"])
ret2 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.031, radius2=0.031, depth=0.028)
bmesh.ops.translate(bm, vec=(0, 0, 0.168), verts=ret2["verts"])
finish_product("vitamin_bottle", bm)

# 4. glass_bottle: Sleek dropper/serum glass bottle with narrow neck & cap
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.034, radius2=0.034, depth=0.11)
bmesh.ops.translate(bm, vec=(0, 0, 0.055), verts=bm.verts)
ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.034, radius2=0.016, depth=0.025)
bmesh.ops.translate(bm, vec=(0, 0, 0.1225), verts=ret["verts"])
ret2 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.019, radius2=0.017, depth=0.038)
bmesh.ops.translate(bm, vec=(0, 0, 0.154), verts=ret2["verts"])
finish_product("glass_bottle", bm)

# 5. syrup_bottle: Tall personal-care / syrup bottle with shoulder & pump/cap
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.042, radius2=0.040, depth=0.175)
bmesh.ops.translate(bm, vec=(0, 0, 0.0875), verts=bm.verts)
ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.040, radius2=0.022, depth=0.028)
bmesh.ops.translate(bm, vec=(0, 0, 0.189), verts=ret["verts"])
ret2 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.024, radius2=0.024, depth=0.032)
bmesh.ops.translate(bm, vec=(0, 0, 0.219), verts=ret2["verts"])
finish_product("syrup_bottle", bm)

# 6. cream_tube: Standing skincare/toothpaste tube (wider crimped top, flip cap at bottom)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=0.022, radius2=0.022, depth=0.026)
bmesh.ops.translate(bm, vec=(0, 0, 0.013), verts=bm.verts)
ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=0.022, radius2=0.034, depth=0.145)
for v in ret["verts"]:
    v.co.y *= 0.62
bmesh.ops.translate(bm, vec=(0, 0, 0.098), verts=ret["verts"])
finish_product("cream_tube", bm)

# 7. device_box: Larger medical equipment / first aid retail carton (0.21 x 0.09 x 0.22m)
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.21, 0.09, 0.22), verts=bm.verts)
bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.005, segments=2, affect="EDGES", clamp_overlap=True)
bmesh.ops.translate(bm, vec=(0, 0, 0.11), verts=bm.verts)
finish_product("device_box", bm)

# 8. shopping_bag: FPT Long Chau paper pharmacy bag
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(0.20, 0.10, 0.28), verts=bm.verts)
bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, segments=2, affect="EDGES", clamp_overlap=True)
bmesh.ops.translate(bm, vec=(0, 0, 0.14), verts=bm.verts)
finish_product("shopping_bag", bm)

bpy.ops.export_scene.gltf(
    filepath=PROD_GLB,
    export_format="GLB",
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_yup=True,
)
print(f"Exported Pharmacy Products GLB -> {PROD_GLB} ({os.path.getsize(PROD_GLB)/1024:.1f} KB)")
