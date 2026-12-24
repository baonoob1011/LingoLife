"""
Headless Blender 5.2 script to build the modern CITIGYM Fitness Center exterior
+ lightweight window-display gym equipment showcase (EXTERIOR ONLY)
matching the exact footprint of gym-exterior.glb:
  glTF local bounds: X in [-4.42, +4.42], Y in [0.0, 5.85], Z in [-10.239, +1.15]
  (Blender Z-up:     X in [-4.42, +4.42], Y in [-1.15, +10.239], Z in [0.0, 5.85])
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Uses the official downloaded CITIGYM PNG logo (never redrawn or approximated):
  assets/brands/citigym/logo/citigym-official.png
  assets/brands/citigym/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_citigym_exterior.py
"""

import math
import os
import bpy
import bmesh

REPO_ROOT = os.path.abspath(".")
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "citigym")
LOGO_DIR = os.path.join(BRAND_DIR, "logo")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "CITIGYM_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "gym-exterior.glb"
)

bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(
        v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals
    ) + (1.0,)


def make_pbr(name, hex_color, roughness=0.45, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(name, image_path, roughness=0.32, metallic=0.05, emission_strength=0.0, use_alpha=False, repeat=(1.0, 1.0)):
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


# ---------------------------------------------------------------------------
# Shared PBR Materials (Concise set for static material batching)
# ---------------------------------------------------------------------------
M_BLACK_METAL = make_pbr("CG_BlackMetal", "#121317", roughness=0.34, metallic=0.75)
M_CHARCOAL = make_pbr("CG_Charcoal", "#22252E", roughness=0.48, metallic=0.35)
M_CHROME = make_pbr("CG_Chrome", "#CDD4DF", roughness=0.20, metallic=0.90)
M_RED_ACCENT = make_pbr("CG_RedAccent", "#C41E25", roughness=0.30, metallic=0.20)
M_RED_LED = make_pbr("CG_RedLED", "#D9232B", roughness=0.18, emission_hex="#E5262E", emission_strength=2.3)
M_WARM_LED = make_pbr("CG_WarmLED", "#FFF2DF", roughness=0.18, emission_hex="#FFE4BE", emission_strength=2.1)
M_SCREEN_BLUE = make_pbr("CG_ScreenGlow", "#38BDF8", roughness=0.20, emission_hex="#38BDF8", emission_strength=1.2)
M_RUBBER = make_pbr("CG_RubberFloor", "#1D1F25", roughness=0.82, metallic=0.02)
M_WHITE_BACK = make_pbr("CG_WhiteBack", "#FFFFFF", roughness=0.25, emission_hex="#FFFFFF", emission_strength=0.45)
M_ROOF = make_pbr("CG_Roof", "#25272F", roughness=0.88)

M_CLADDING = make_tex_mat(
    "CG_DarkCladding", os.path.join(TEX_DIR, "dark-cladding.png"), roughness=0.45, metallic=0.35, repeat=(3.0, 2.0)
)
M_MAIN_SIGN = make_tex_mat(
    "CG_MainSign", os.path.join(TEX_DIR, "storefront-sign.png"), roughness=0.24, emission_strength=0.90
)
M_LOGO_OFFICIAL = make_tex_mat(
    "CG_LogoOfficial", os.path.join(LOGO_DIR, "citigym-official.png"), roughness=0.22, emission_strength=0.65, use_alpha=True
)
M_ENTRANCE_HDR = make_tex_mat(
    "CG_EntranceHeader", os.path.join(TEX_DIR, "entrance-header.png"), roughness=0.24, emission_strength=0.85
)
M_MEMBERSHIP = make_tex_mat(
    "CG_MembershipBoard", os.path.join(TEX_DIR, "membership-board.png"), roughness=0.26, emission_strength=0.55
)
M_POSTER_1 = make_tex_mat(
    "CG_PromoPoster1", os.path.join(TEX_DIR, "promo-poster-1.png"), roughness=0.28, emission_strength=0.45
)
M_POSTER_2 = make_tex_mat(
    "CG_PromoPoster2", os.path.join(TEX_DIR, "promo-poster-2.png"), roughness=0.28, emission_strength=0.45
)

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
        from mathutils import Euler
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


def add_cyl(name, cx, cy, cz, radius, depth, segs, mat, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=depth)
    if any(abs(r) > 1e-4 for r in rot):
        from mathutils import Euler
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix())
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created.append(obj)
    return obj


def add_quad(name, cx, cy, cz, w, h, mat, face_dir="-Y"):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    hw, hh = w * 0.5, h * 0.5
    bm = bmesh.new()
    if face_dir == "-Y":
        verts = [
            bm.verts.new((cx - hw, cy, cz - hh)),
            bm.verts.new((cx + hw, cy, cz - hh)),
            bm.verts.new((cx + hw, cy, cz + hh)),
            bm.verts.new((cx - hw, cy, cz + hh)),
        ]
    elif face_dir == "-X":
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
    created.append(obj)
    return obj


# ===========================================================================
# 1. STRUCTURAL SHELL (Preserves exact 8.84m x 10.24m footprint, H = 5.65m)
# ===========================================================================
add_box("Shell_LeftWall", -4.28, 5.12, 2.80, 0.28, 10.24, 5.60, M_CLADDING)
add_box("Shell_RightWall", 4.28, 5.12, 2.80, 0.28, 10.24, 5.60, M_CLADDING)
add_box("Shell_RearWall", 0.0, 10.10, 2.80, 8.84, 0.28, 5.60, M_CLADDING)
add_box("Shell_RoofSlab", 0.0, 5.12, 5.45, 8.84, 10.24, 0.30, M_ROOF)
add_box("Roof_HVAC", -1.8, 5.8, 5.80, 1.6, 1.3, 0.44, M_CHARCOAL, bevel=0.03)

# Showcase interior stage floor, ceiling & dark feature back wall (at Y = 3.45, lightweight!)
add_box("Stage_RubberFloor", 0.0, 1.75, 0.02, 8.30, 3.50, 0.04, M_RUBBER)
add_box("Stage_Ceiling", 0.0, 1.75, 3.12, 8.30, 3.50, 0.08, M_CHARCOAL)
# Warm emissive interior gym ceiling light bars (glows cleanly through windows at night!)
for lx in (-2.6, 0.0, 2.6):
    add_box(f"Stage_LightBar_{lx}", lx, 1.45, 3.06, 1.85, 0.14, 0.03, M_WARM_LED)
# Showcase back wall behind left & right window displays (leaves center open for ShopWindow!)
add_box("Stage_BackWall_L", -2.75, 3.35, 1.56, 2.85, 0.14, 3.10, M_CHARCOAL)
add_box("Stage_BackWall_R", 2.75, 3.35, 1.56, 2.85, 0.14, 3.10, M_CHARCOAL)
add_box("Stage_RedStripe_L", -2.75, 3.27, 2.65, 2.60, 0.02, 0.05, M_RED_LED)
add_box("Stage_RedStripe_R", 2.75, 3.27, 2.65, 2.60, 0.02, 0.05, M_RED_LED)
# Backlit Fitness Promotional Posters on interior feature walls visible through glass
add_box("Poster1_Frame", -2.65, 3.25, 1.65, 1.12, 0.06, 1.64, M_BLACK_METAL)
add_quad("Poster1_Face", -2.65, 3.215, 1.65, 1.04, 1.56, M_POSTER_1, "-Y")
add_box("Poster2_Frame", 2.35, 3.25, 1.65, 1.12, 0.06, 1.64, M_BLACK_METAL)
add_quad("Poster2_Face", 2.35, 3.215, 1.65, 1.04, 1.56, M_POSTER_2, "-Y")

# ===========================================================================
# 2. MODERN COMMERCIAL CITIGYM FACADE (Black, Charcoal, Red Accents, Glass)
# ===========================================================================
# Outer vertical architectural piers with red accent fins & LED strips
add_box("Front_Pier_L", -4.12, 0.02, 2.82, 0.60, 0.42, 5.64, M_BLACK_METAL, bevel=0.015)
add_box("Front_Pier_R", 4.12, 0.02, 2.82, 0.60, 0.42, 5.64, M_BLACK_METAL, bevel=0.015)
add_box("Front_RedFin_L", -3.86, -0.14, 2.82, 0.09, 0.24, 5.56, M_RED_ACCENT, bevel=0.01)
add_box("Front_RedFin_R", 3.86, -0.14, 2.82, 0.09, 0.24, 5.56, M_RED_ACCENT, bevel=0.01)
add_box("Front_RedLED_L", -3.86, -0.265, 2.82, 0.03, 0.02, 5.38, M_RED_LED)
add_box("Front_RedLED_R", 3.86, -0.265, 2.82, 0.03, 0.02, 5.38, M_RED_LED)

# Floor-to-ceiling black aluminum window mullions (left & right showcase windows)
add_box("Win_BaseSill_L", -2.52, -0.02, 0.09, 2.66, 0.16, 0.18, M_BLACK_METAL)
add_box("Win_BaseSill_R", 2.52, -0.02, 0.09, 2.66, 0.16, 0.18, M_BLACK_METAL)
add_box("Win_Mullion_L", -2.52, -0.02, 1.58, 0.06, 0.12, 3.00, M_BLACK_METAL)
add_box("Win_Mullion_R", 2.52, -0.02, 1.58, 0.06, 0.12, 3.00, M_BLACK_METAL)

# Premium Entrance Portal surrounding the existing glass doors (X in [-1.18, +1.18])
add_box("Entry_Pier_L", -1.24, -0.14, 1.55, 0.22, 0.44, 3.10, M_BLACK_METAL, bevel=0.015)
add_box("Entry_Pier_R", 1.24, -0.14, 1.55, 0.22, 0.44, 3.10, M_BLACK_METAL, bevel=0.015)
add_box("Entry_RedTrim_L", -1.12, -0.24, 1.50, 0.04, 0.24, 2.98, M_RED_ACCENT)
add_box("Entry_RedTrim_R", 1.12, -0.24, 1.50, 0.04, 0.24, 2.98, M_RED_ACCENT)
add_box("Entry_HeaderBox", 0.0, -0.18, 2.86, 2.70, 0.46, 0.42, M_BLACK_METAL, bevel=0.015)
add_quad("Entry_HeaderFace", 0.0, -0.415, 2.86, 2.38, 0.44, M_ENTRANCE_HDR, "-Y")
add_box("Entry_ThresholdPad", 0.0, -0.34, 0.015, 2.66, 1.05, 0.03, M_BLACK_METAL, bevel=0.008)
add_box("Entry_RedInlay_L", -1.20, -0.34, 0.032, 0.05, 0.96, 0.006, M_RED_ACCENT)
add_box("Entry_RedInlay_R", 1.20, -0.34, 0.032, 0.05, 0.96, 0.006, M_RED_ACCENT)

# Membership & Opening Hours Info Board mounted neatly beside right entrance pier
add_box("Member_Frame", 1.62, -0.08, 1.48, 0.68, 0.08, 0.98, M_BLACK_METAL, bevel=0.01)
add_quad("Member_Face", 1.62, -0.125, 1.48, 0.62, 0.93, M_MEMBERSHIP, "-Y")

# Cantilevered Entrance Canopy + Red LED Lip + Warm Soffit Downlights
add_box("Canopy_Slab", 0.0, -0.46, 3.18, 8.80, 1.16, 0.20, M_BLACK_METAL, bevel=0.02)
add_box("Canopy_RedLED", 0.0, -1.045, 3.18, 8.76, 0.028, 0.05, M_RED_LED)
for lx in (-2.8, -1.0, 0.0, 1.0, 2.8):
    add_box(f"Canopy_Downlight_{lx:.1f}", lx, -0.60, 3.075, 0.72, 0.08, 0.018, M_WARM_LED)

# Upper Architectural Fascia & Hero Illuminated CITIGYM Main Sign (Z = 3.28 .. 5.65)
add_box("Fascia_Backdrop", 0.0, -0.06, 4.46, 8.82, 0.56, 2.38, M_CLADDING, bevel=0.015)
add_box("Fascia_CrownCap", 0.0, -0.22, 5.68, 8.84, 0.72, 0.24, M_BLACK_METAL, bevel=0.02)
add_box("Fascia_CrownRedLED", 0.0, -0.585, 5.66, 8.78, 0.03, 0.055, M_RED_LED)
# Hero Sign Box (exact 4:1 aspect ratio -> 5.68m x 1.42m for 2048x512 storefront-sign.png)
add_box("MainSign_Housing", 0.0, -0.40, 4.42, 5.82, 0.22, 1.50, M_BLACK_METAL, bevel=0.018)
add_quad("MainSign_Face", 0.0, -0.516, 4.42, 5.68, 1.42, M_MAIN_SIGN, "-Y")
# Flanking Metallic Architectural Louver Fins on Upper Fascia
for side in (-1, 1):
    for k in range(4):
        fx = side * (3.12 + k * 0.24)
        add_box(f"Fascia_Louver_{side}_{k}", fx, -0.38, 4.42, 0.06, 0.16, 1.46, M_CHROME, bevel=0.006)
    add_box(f"Fascia_RedAccent_{side}", side * 2.96, -0.44, 4.42, 0.045, 0.08, 1.48, M_RED_LED)

# Double-sided Projecting CITIGYM Blade Sign on Right Corner (official logo 4.329:1!)
add_box("Blade_BracketTop", 4.44, -0.45, 4.72, 0.14, 0.06, 0.06, M_CHROME)
add_box("Blade_BracketBot", 4.44, -0.45, 4.16, 0.14, 0.06, 0.06, M_CHROME)
add_box("Blade_Frame", 4.42, -0.78, 4.44, 0.12, 1.04, 0.42, M_BLACK_METAL, bevel=0.015)
add_box("Blade_WhiteBox", 4.42, -0.78, 4.44, 0.13, 0.96, 0.34, M_WHITE_BACK)
add_box("Blade_RedTop", 4.42, -0.78, 4.655, 0.13, 1.04, 0.03, M_RED_LED)
add_box("Blade_RedBot", 4.42, -0.78, 4.225, 0.13, 1.04, 0.03, M_RED_LED)
add_quad("Blade_Logo_L", 4.352, -0.78, 4.44, 0.88, 0.203, M_LOGO_OFFICIAL, "-X")
add_quad("Blade_Logo_R", 4.488, -0.78, 4.44, 0.88, 0.203, M_LOGO_OFFICIAL, "+X")

# ===========================================================================
# 3. LIGHTWEIGHT WINDOW DISPLAY GYM EQUIPMENT (Recognizable Real Proportions!)
# ===========================================================================
# 3A. Two Commercial Treadmills (Left Window Showcase, facing street -Y!)
for idx, tx in enumerate((-3.25, -2.30)):
    ty = 1.40
    # Running deck + black belt + red side accent rail
    add_box(f"TM_{idx}_Deck", tx, ty, 0.16, 0.72, 1.65, 0.14, M_BLACK_METAL, bevel=0.015)
    add_box(f"TM_{idx}_Belt", tx, ty + 0.05, 0.235, 0.56, 1.38, 0.02, M_RUBBER)
    add_box(f"TM_{idx}_RedRailL", tx - 0.36, ty, 0.18, 0.03, 1.56, 0.04, M_RED_ACCENT)
    add_box(f"TM_{idx}_RedRailR", tx + 0.36, ty, 0.18, 0.03, 1.56, 0.04, M_RED_ACCENT)
    # Motor hood at front (-Y)
    add_box(f"TM_{idx}_Hood", tx, ty - 0.66, 0.24, 0.70, 0.34, 0.18, M_CHARCOAL, bevel=0.02)
    # Twin upright columns + side handrails
    add_box(f"TM_{idx}_ColL", tx - 0.32, ty - 0.62, 0.78, 0.07, 0.09, 1.12, M_BLACK_METAL, rot=(0.12, 0, 0))
    add_box(f"TM_{idx}_ColR", tx + 0.32, ty - 0.62, 0.78, 0.07, 0.09, 1.12, M_BLACK_METAL, rot=(0.12, 0, 0))
    add_box(f"TM_{idx}_RailL", tx - 0.32, ty - 0.22, 1.02, 0.05, 0.68, 0.05, M_CHROME)
    add_box(f"TM_{idx}_RailR", tx + 0.32, ty - 0.22, 1.02, 0.05, 0.68, 0.05, M_CHROME)
    # Console & glowing digital touchscreen
    add_box(f"TM_{idx}_Console", tx, ty - 0.56, 1.32, 0.74, 0.22, 0.30, M_BLACK_METAL, bevel=0.015, rot=(-0.38, 0, 0))
    add_box(f"TM_{idx}_Screen", tx, ty - 0.46, 1.34, 0.44, 0.02, 0.20, M_SCREEN_BLUE, rot=(-0.38, 0, 0))

# 3B. Commercial Spin / Exercise Bicycle (Left Window Front)
bx, by = -1.62, 1.05
add_box("Bike_Base", bx, by, 0.06, 0.48, 1.05, 0.06, M_BLACK_METAL)
add_cyl("Bike_Flywheel", bx, by - 0.32, 0.42, 0.24, 0.08, 18, M_CHROME, rot=(0, math.pi / 2, 0))
add_cyl("Bike_FlywheelRed", bx, by - 0.32, 0.42, 0.16, 0.09, 14, M_RED_ACCENT, rot=(0, math.pi / 2, 0))
add_box("Bike_FrameDiag", bx, by, 0.46, 0.06, 0.72, 0.08, M_BLACK_METAL, rot=(0.35, 0, 0))
add_box("Bike_SeatPost", bx, by + 0.30, 0.58, 0.05, 0.06, 0.64, M_CHROME, rot=(-0.18, 0, 0))
add_box("Bike_Saddle", bx, by + 0.35, 0.90, 0.16, 0.26, 0.07, M_RED_ACCENT, bevel=0.015)
add_box("Bike_Stem", bx, by - 0.30, 0.72, 0.05, 0.06, 0.56, M_CHROME, rot=(0.20, 0, 0))
add_box("Bike_Handlebar", bx, by - 0.34, 0.98, 0.46, 0.06, 0.05, M_BLACK_METAL, bevel=0.01)

# 3C. Reception Desk Preview (Rear of Left Showcase Bay)
add_box("Recep_Desk", -2.55, 2.65, 0.52, 1.85, 0.62, 1.04, M_BLACK_METAL, bevel=0.015)
add_box("Recep_Top", -2.55, 2.65, 1.06, 1.92, 0.68, 0.05, M_CHROME)
add_box("Recep_RedLED", -2.55, 2.33, 0.14, 1.78, 0.02, 0.05, M_RED_LED)
add_box("Recep_Monitor", -2.55, 2.68, 1.30, 0.48, 0.05, 0.30, M_BLACK_METAL)

# 3D. 2-Tier Dumbbell Rack with Graduated Chrome + Rubber Dumbbells (Right Window)
rx, ry = 3.12, 1.35
add_box("DBRack_LegL", rx - 0.62, ry, 0.42, 0.07, 0.48, 0.84, M_BLACK_METAL)
add_box("DBRack_LegR", rx + 0.62, ry, 0.42, 0.07, 0.48, 0.84, M_BLACK_METAL)
add_box("DBRack_Tier1", rx, ry - 0.04, 0.42, 1.34, 0.28, 0.05, M_CHARCOAL, rot=(0.18, 0, 0))
add_box("DBRack_Tier2", rx, ry + 0.04, 0.76, 1.34, 0.28, 0.05, M_CHARCOAL, rot=(0.18, 0, 0))
for tier_z, tier_y, rad in ((0.49, ry - 0.04, 0.055), (0.83, ry + 0.04, 0.045)):
    for k in range(5):
        dx = rx - 0.48 + k * 0.24
        add_cyl(f"DB_Bar_{tier_z}_{k}", dx, tier_y, tier_z, 0.016, 0.18, 8, M_CHROME, rot=(math.pi / 2, 0, 0))
        add_cyl(f"DB_EndF_{tier_z}_{k}", dx, tier_y - 0.09, tier_z, rad, 0.05, 10, M_BLACK_METAL, rot=(math.pi / 2, 0, 0))
        add_cyl(f"DB_EndB_{tier_z}_{k}", dx, tier_y + 0.09, tier_z, rad, 0.05, 10, M_BLACK_METAL, rot=(math.pi / 2, 0, 0))

# 3E. Adjustable Weight Bench + Olympic Barbell Rack (Right Window Front)
wx, wy = 2.15, 1.25
add_box("Bench_Frame", wx, wy, 0.22, 0.36, 1.18, 0.08, M_BLACK_METAL)
add_box("Bench_LegF", wx, wy - 0.46, 0.22, 0.44, 0.07, 0.40, M_BLACK_METAL)
add_box("Bench_LegB", wx, wy + 0.46, 0.22, 0.44, 0.07, 0.40, M_BLACK_METAL)
add_box("Bench_Seat", wx, wy - 0.24, 0.46, 0.30, 0.42, 0.07, M_RED_ACCENT, bevel=0.015)
add_box("Bench_Back", wx, wy + 0.28, 0.68, 0.30, 0.72, 0.07, M_RED_ACCENT, bevel=0.015, rot=(0.55, 0, 0))
# Barbell Rack Uprights + Loaded Olympic Barbell
add_box("Rack_PostL", wx - 0.48, wy + 0.52, 0.64, 0.06, 0.06, 1.24, M_BLACK_METAL)
add_box("Rack_PostR", wx + 0.48, wy + 0.52, 0.64, 0.06, 0.06, 1.24, M_BLACK_METAL)
add_cyl("Barbell_Shaft", wx, wy + 0.52, 1.14, 0.018, 1.56, 10, M_CHROME, rot=(0, math.pi / 2, 0))
for side in (-1, 1):
    add_cyl(f"Plate_Red_{side}", wx + side * 0.64, wy + 0.52, 1.14, 0.21, 0.045, 16, M_RED_ACCENT, rot=(0, math.pi / 2, 0))
    add_cyl(f"Plate_Blk_{side}", wx + side * 0.70, wy + 0.52, 1.14, 0.17, 0.04, 16, M_BLACK_METAL, rot=(0, math.pi / 2, 0))

# 3F. Strength Cable Tower / Lat Pulldown Machine (Right Showcase Rear)
mx, my = 3.25, 2.55
add_box("Mach_Base", mx, my, 0.06, 0.96, 1.10, 0.08, M_BLACK_METAL)
add_box("Mach_ColL", mx - 0.38, my + 0.24, 1.10, 0.08, 0.08, 2.12, M_BLACK_METAL)
add_box("Mach_ColR", mx + 0.38, my + 0.24, 1.10, 0.08, 0.08, 2.12, M_BLACK_METAL)
add_box("Mach_TopBeam", mx, my, 2.14, 0.88, 0.82, 0.09, M_BLACK_METAL)
add_box("Mach_WeightStack", mx, my + 0.24, 0.78, 0.44, 0.16, 1.05, M_CHARCOAL, bevel=0.01)
add_box("Mach_StackAccent", mx, my + 0.15, 1.32, 0.44, 0.04, 0.10, M_RED_ACCENT)
add_cyl("Mach_LatBar", mx, my - 0.28, 1.88, 0.018, 0.92, 10, M_CHROME, rot=(0, math.pi / 2, 0))
add_box("Mach_Seat", mx, my - 0.28, 0.48, 0.34, 0.36, 0.08, M_RED_ACCENT, bevel=0.015)

# ===========================================================================
# 4. STATIC MATERIAL BATCHING (Optimal draw calls for 20-player multiplayer!)
# ===========================================================================
by_mat = {}
for o in created:
    by_mat.setdefault(o.data.materials[0].name, []).append(o)

batched = []
for mname, objs in sorted(by_mat.items()):
    if len(objs) == 1:
        objs[0].name = f"CG_Batch_{mname}"
        batched.append(objs[0])
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = f"CG_Batch_{mname}"
    batched.append(j)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_yup=True,
)
total_tris = sum(len(o.data.polygons) * 2 for o in batched if o.type == "MESH")
print(f"Exported CITIGYM Exterior GLB -> {GLB_OUT} ({len(batched)} meshes, ~{total_tris} tris, {os.path.getsize(GLB_OUT)/1024:.1f} KB)")
