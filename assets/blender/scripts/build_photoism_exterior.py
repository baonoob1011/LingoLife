"""
Headless Blender 5.2 script to build the modern Photoism Self-Photo Studio exterior
+ lightweight Korean photo-booth window showcase (EXTERIOR ONLY)
matching the exact footprint of Shop9.glb (flower-shop):
  glTF local bounds: X in [-3.62, +3.62], Y in [0.0, 8.445], Z in [-10.239, +1.26]
  (Blender Z-up:     X in [-3.62, +3.62], Y in [-1.26, +10.239], Z in [0.0, 8.445])
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Uses the official downloaded Photoism SVG/PNG logo (never redrawn or approximated):
  assets/brands/photoism/logo/photoism-1024.png
  assets/brands/photoism/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_photoism_exterior.py
"""

import math
import os
import bpy
import bmesh

REPO_ROOT = os.path.abspath(".")
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "photoism")
LOGO_DIR = os.path.join(BRAND_DIR, "logo")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "Photoism_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT,
    "src",
    "fe",
    "public",
    "assets",
    "3d",
    "previews",
    "flower-shop-exterior.glb",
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
    image_path,
    roughness=0.28,
    metallic=0.02,
    emission_strength=0.0,
    use_alpha=False,
):
    mat = bpy.data.materials.new(name)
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
# Shared PBR Materials (Concise set for Three.js material batching)
# ---------------------------------------------------------------------------
M_WHITE_PANEL = make_pbr("PH_WhitePanel", "#F4F5F8", roughness=0.38, metallic=0.04)
M_WARM_WALL = make_pbr("PH_WarmWall", "#F7F4F0", roughness=0.55, metallic=0.0)
M_STUDIO_FLOOR = make_pbr("PH_StudioFloor", "#ECECEF", roughness=0.30, metallic=0.04)
M_MATTE_BLACK = make_pbr("PH_MatteBlack", "#121318", roughness=0.34, metallic=0.65)
M_CHARCOAL = make_pbr("PH_Charcoal", "#242630", roughness=0.46, metallic=0.25)
M_CHROME = make_pbr("PH_BrushedSilver", "#D0D6E0", roughness=0.18, metallic=0.92)
M_MIRROR = make_pbr("PH_MirrorGlass", "#DCE8F5", roughness=0.05, metallic=0.96)
M_ROOF = make_pbr("PH_Roof", "#2C2E36", roughness=0.86)

# Pastel Korean Photo Studio Accents
M_PASTEL_PINK = make_pbr("PH_PastelPink", "#F9C6D4", roughness=0.52)
M_PASTEL_MINT = make_pbr("PH_PastelMint", "#BCEAD5", roughness=0.52)
M_PASTEL_SKY = make_pbr("PH_PastelSky", "#C5E1FB", roughness=0.52)
M_PASTEL_LAV = make_pbr("PH_PastelLavender", "#DDD0F8", roughness=0.52)
M_PASTEL_YEL = make_pbr("PH_PastelYellow", "#FDE68A", roughness=0.50)
M_PLUSH_BROWN = make_pbr("PH_PlushBear", "#C48A5A", roughness=0.78)
M_LENS_DARK = make_pbr("PH_SunglassLens", "#111827", roughness=0.08, metallic=0.40)

# Emissive Lighting (Baked-style glow, zero dynamic lights needed)
M_LED_WARM = make_pbr(
    "PH_WarmLED", "#FFF7ED", roughness=0.15, emission_hex="#FFE8CC", emission_strength=2.2
)
M_LED_PINK = make_pbr(
    "PH_PinkLED", "#F9C6D4", roughness=0.15, emission_hex="#F48FB1", emission_strength=2.0
)
M_LED_MINT = make_pbr(
    "PH_MintLED", "#BCEAD5", roughness=0.15, emission_hex="#6EE7B7", emission_strength=1.9
)
M_LED_WHITE = make_pbr(
    "PH_WhiteLED", "#FFFFFF", roughness=0.15, emission_hex="#FFFFFF", emission_strength=2.3
)
M_UPPER_GLOW = make_pbr(
    "PH_UpperWindowGlow", "#FFF2DF", roughness=0.25, emission_hex="#FFE3BE", emission_strength=0.85
)
M_UPPER_DARK = make_pbr("PH_UpperStudioDark", "#2A3447", roughness=0.35, metallic=0.15)
M_GLASS_WIN = make_pbr(
    "PH_GlassWindow", "#D8EEFF", roughness=0.06, metallic=0.18, alpha=0.18
)
M_GLASS_UPPER = make_pbr(
    "PH_GlassUpper", "#C8E0F4", roughness=0.07, metallic=0.28, alpha=0.34
)

# Brand & Studio Textures (official Photoism SVG rasterized -> PNG)
M_MAIN_SIGN = make_tex_mat(
    "PH_MainSign", os.path.join(TEX_DIR, "storefront-sign.png"), roughness=0.22, emission_strength=0.95
)
M_LOGO_OFFICIAL = make_tex_mat(
    "PH_LogoOfficial",
    os.path.join(LOGO_DIR, "photoism-1024.png"),
    roughness=0.20,
    emission_strength=0.45,
    use_alpha=True,
)
M_ENTRANCE_HDR = make_tex_mat(
    "PH_EntranceHeader",
    os.path.join(TEX_DIR, "entrance-header.png"),
    roughness=0.24,
    emission_strength=0.88,
)
M_PRICING = make_tex_mat(
    "PH_PricingBoard",
    os.path.join(TEX_DIR, "pricing-board.png"),
    roughness=0.25,
    emission_strength=0.62,
)
M_INSTRUCT = make_tex_mat(
    "PH_InstructionsBoard",
    os.path.join(TEX_DIR, "instructions-board.png"),
    roughness=0.25,
    emission_strength=0.72,
)
M_STRIP_WALL = make_tex_mat(
    "PH_PhotoStripWall",
    os.path.join(TEX_DIR, "photo-strip-wall.png"),
    roughness=0.26,
    emission_strength=0.55,
)
M_PROMO_L = make_tex_mat(
    "PH_PromoLeft",
    os.path.join(TEX_DIR, "promo-poster-left.png"),
    roughness=0.28,
    emission_strength=0.52,
)
M_PROMO_R = make_tex_mat(
    "PH_PromoRight",
    os.path.join(TEX_DIR, "promo-poster-right.png"),
    roughness=0.28,
    emission_strength=0.52,
)
M_BOOTH_UI = make_tex_mat(
    "PH_BoothScreen",
    os.path.join(TEX_DIR, "booth-screen.png"),
    roughness=0.18,
    emission_strength=1.25,
)


created = []


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=2,
            affect="EDGES",
            clamp_overlap=True,
        )
    bm.to_mesh(mesh)
    bm.free()
    obj.location = (cx, cy, cz)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = bevel > 0.0
    created.append(obj)
    return obj


def add_cyl(name, cx, cy, cz, radius, depth, mat, segs=16, rot=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj.location = (cx, cy, cz)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    created.append(obj)
    return obj


def add_sphere(name, cx, cy, cz, radius, mat, scale=(1.0, 1.0, 1.0), segs=14, rings=10):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    bm.to_mesh(mesh)
    bm.free()
    obj.location = (cx, cy, cz)
    obj.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    created.append(obj)
    return obj


def add_quad(name, cx, cy, cz, w, h, mat, face_dir="-Y"):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    hw, hh = w * 0.5, h * 0.5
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
    elif face_dir == "+Y":
        verts = [
            bm.verts.new((cx + hw, cy, cz - hh)),
            bm.verts.new((cx - hw, cy, cz - hh)),
            bm.verts.new((cx - hw, cy, cz + hh)),
            bm.verts.new((cx + hw, cy, cz + hh)),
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
# 1. STRUCTURAL SHELL (Exact 7.24m x 10.24m footprint, H = 8.445m)
# ===========================================================================
add_box("Shell_LeftWall", -3.49, 5.12, 4.22, 0.26, 10.24, 8.44, M_WHITE_PANEL)
add_box("Shell_RightWall", 3.49, 5.12, 4.22, 0.26, 10.24, 8.44, M_WHITE_PANEL)
add_box("Shell_RearWall", 0.0, 10.10, 4.22, 7.24, 0.28, 8.44, M_WHITE_PANEL)
add_box("Shell_RoofSlab", 0.0, 5.12, 8.30, 7.24, 10.24, 0.29, M_ROOF)
add_box("Roof_ParapetFront", 0.0, -0.04, 8.36, 7.24, 0.34, 0.17, M_MATTE_BLACK, bevel=0.015)
add_box("Roof_ParapetLeft", -3.55, 5.12, 8.36, 0.14, 10.24, 0.17, M_MATTE_BLACK)
add_box("Roof_ParapetRight", 3.55, 5.12, 8.36, 0.14, 10.24, 0.17, M_MATTE_BLACK)
add_box("Roof_HVAC", 1.55, 6.20, 8.58, 1.35, 1.10, 0.36, M_CHARCOAL, bevel=0.02)

# Left corner street-facing architectural detail (since X=-3.62 faces the avenue!)
add_box("Corner_BasePlinth", -3.625, 5.12, 0.18, 0.05, 10.16, 0.36, M_MATTE_BLACK)
add_box("Corner_MidBand", -3.625, 5.12, 4.38, 0.06, 10.16, 0.14, M_MATTE_BLACK)
add_box("Corner_PinkAccent", -3.635, 2.25, 3.05, 0.03, 4.10, 0.04, M_LED_PINK)
# Corner Photo Strip Lightbox on Left Street Wall
add_box("Corner_StripBox", -3.64, 2.35, 1.75, 0.09, 1.56, 1.56, M_MATTE_BLACK, bevel=0.012)
add_quad("Corner_StripFace", -3.69, 2.35, 1.75, 1.44, 1.44, M_STRIP_WALL, "-X")
# Upper floor side windows on Left Corner Wall (Y = 2.6, 5.6)
for wy in (2.6, 5.6):
    add_box(f"Corner_WinBack_{wy}", -3.59, wy, 6.28, 0.04, 1.52, 1.88, M_UPPER_GLOW if wy < 4 else M_UPPER_DARK)
    add_box(f"Corner_WinFrameT_{wy}", -3.63, wy, 7.26, 0.10, 1.68, 0.09, M_MATTE_BLACK)
    add_box(f"Corner_WinFrameB_{wy}", -3.63, wy, 5.30, 0.10, 1.68, 0.09, M_MATTE_BLACK)
    add_box(f"Corner_WinFrameL_{wy}", -3.63, wy - 0.80, 6.28, 0.10, 0.09, 1.96, M_MATTE_BLACK)
    add_box(f"Corner_WinFrameR_{wy}", -3.63, wy + 0.80, 6.28, 0.10, 0.09, 1.96, M_MATTE_BLACK)
    add_quad(f"Corner_WinGlass_{wy}", -3.65, wy, 6.28, 1.52, 1.88, M_GLASS_UPPER, "-X")

# ===========================================================================
# 2. UPPER-FLOOR MODERN KOREAN STUDIO FACADE (Z = 4.45 .. 8.28)
# ===========================================================================
add_box("Upper_FacadeWall", 0.0, 0.08, 6.36, 7.22, 0.30, 3.82, M_WHITE_PANEL)
# Subtle black vertical architectural panel reveals
for rx in (-3.56, -1.16, 1.16, 3.56):
    add_box(f"Upper_Reveal_{rx:.2f}", rx, -0.07, 6.36, 0.08, 0.06, 3.78, M_MATTE_BLACK)
# Subtle pastel horizontal accent strip above 2nd-floor sill
add_box("Upper_SillBand", 0.0, -0.09, 4.52, 7.22, 0.10, 0.12, M_MATTE_BLACK)
add_box("Upper_PastelLineL", -2.36, -0.145, 4.52, 2.15, 0.02, 0.035, M_LED_PINK)
add_box("Upper_PastelLineC", 0.0, -0.145, 4.52, 2.15, 0.02, 0.035, M_LED_WHITE)
add_box("Upper_PastelLineR", 2.36, -0.145, 4.52, 2.15, 0.02, 0.035, M_LED_MINT)

# 3 Modern Framed 2nd-Floor Studio Windows (left & center illuminated warm, right dark studio)
for idx, wx in enumerate((-2.36, 0.0, 2.36)):
    back_mat = M_UPPER_GLOW if idx in (0, 1) else M_UPPER_DARK
    add_box(f"UWin_Back_{idx}", wx, -0.04, 6.32, 1.66, 0.04, 2.10, back_mat)
    # Minimalist interior window blinds / studio frame silhouette inside lit windows
    if idx in (0, 1):
        add_box(f"UWin_Shade_{idx}", wx, -0.065, 7.12, 1.62, 0.02, 0.42, M_WHITE_PANEL)
    # Outer black aluminum frame + clean horizontal transom
    add_box(f"UWin_FrameT_{idx}", wx, -0.11, 7.42, 1.82, 0.14, 0.10, M_MATTE_BLACK, bevel=0.008)
    add_box(f"UWin_FrameB_{idx}", wx, -0.12, 5.22, 1.86, 0.18, 0.10, M_MATTE_BLACK, bevel=0.008)
    add_box(f"UWin_FrameL_{idx}", wx - 0.86, -0.11, 6.32, 0.10, 0.14, 2.20, M_MATTE_BLACK)
    add_box(f"UWin_FrameR_{idx}", wx + 0.86, -0.11, 6.32, 0.10, 0.14, 2.20, M_MATTE_BLACK)
    add_box(f"UWin_Transom_{idx}", wx, -0.10, 6.72, 1.66, 0.06, 0.045, M_MATTE_BLACK)
    add_quad(f"UWin_Glass_{idx}", wx, -0.115, 6.32, 1.66, 2.10, M_GLASS_UPPER, "-Y")

# Minimalist top cornice LED wash
add_box("Upper_CorniceLED", 0.0, -0.19, 8.24, 6.80, 0.03, 0.03, M_LED_WARM)

# ===========================================================================
# 3. GROUND-FLOOR PHOTOISM FACADE, SIGNAGE & ENTRANCE (Z = 0.0 .. 4.45)
# ===========================================================================
# Outer architectural matte-white & black framing piers
add_box("Front_Pier_L", -3.42, -0.02, 1.60, 0.40, 0.42, 3.20, M_WHITE_PANEL, bevel=0.012)
add_box("Front_Pier_R", 3.42, -0.02, 1.60, 0.40, 0.42, 3.20, M_WHITE_PANEL, bevel=0.012)
add_box("Front_Trim_L", -3.22, -0.16, 1.60, 0.06, 0.18, 3.16, M_MATTE_BLACK)
add_box("Front_Trim_R", 3.22, -0.16, 1.60, 0.06, 0.18, 3.16, M_MATTE_BLACK)
add_box("Front_LED_L", -3.22, -0.255, 1.60, 0.024, 0.02, 2.98, M_LED_PINK)
add_box("Front_LED_R", 3.22, -0.255, 1.60, 0.024, 0.02, 2.98, M_LED_MINT)

# Cantilevered Minimalist Canopy + Pastel Pink Front Lip + Warm Soffit Downlights
add_box("Canopy_Slab", 0.0, -0.44, 3.18, 7.22, 1.04, 0.18, M_MATTE_BLACK, bevel=0.018)
add_box("Canopy_PastelLip", 0.0, -0.965, 3.18, 7.16, 0.025, 0.04, M_LED_PINK)
for lx in (-2.4, -0.9, 0.0, 0.9, 2.4):
    add_box(f"Canopy_Downlight_{lx:.1f}", lx, -0.56, 3.085, 0.56, 0.08, 0.016, M_LED_WARM)

# Hero Illuminated PHOTOISM Main Sign Fascia (Z = 3.27 .. 4.46)
add_box("Fascia_Backdrop", 0.0, -0.06, 3.87, 7.22, 0.46, 1.22, M_MATTE_BLACK, bevel=0.012)
# Main Sign Box (exact 4:1 aspect ratio -> 4.56m x 1.14m for 2048x512 storefront-sign.png)
add_box("MainSign_Housing", 0.0, -0.34, 3.86, 4.72, 0.18, 1.18, M_CHARCOAL, bevel=0.014)
add_quad("MainSign_Face", 0.0, -0.436, 3.86, 4.56, 1.14, M_MAIN_SIGN, "-Y")
# Flanking minimalist pastel vertical architectural fins on fascia
for sx, led_m in ((-1, M_LED_PINK), (1, M_LED_MINT)):
    add_box(f"Fascia_Panel_{sx}", sx * 2.96, -0.30, 3.86, 1.08, 0.14, 1.10, M_WHITE_PANEL, bevel=0.01)
    add_box(f"Fascia_LED_{sx}", sx * 2.40, -0.37, 3.86, 0.035, 0.05, 1.12, led_m)
    for k in range(3):
        add_box(f"Fascia_Rib_{sx}_{k}", sx * (2.68 + k * 0.28), -0.375, 3.86, 0.035, 0.04, 0.92, M_MATTE_BLACK)

# Double-sided Projecting Photoism Blade Sign on Left Street Corner (4.1538:1 ratio!)
add_box("Blade_BracketT", -3.64, -0.44, 4.08, 0.12, 0.05, 0.05, M_CHROME)
add_box("Blade_BracketB", -3.64, -0.44, 3.64, 0.12, 0.05, 0.05, M_CHROME)
add_box("Blade_Frame", -3.64, -0.84, 3.86, 0.11, 1.02, 0.36, M_MATTE_BLACK, bevel=0.012)
add_box("Blade_WhiteCore", -3.64, -0.84, 3.86, 0.12, 0.94, 0.28, M_LED_WHITE)
add_quad("Blade_Logo_L", -3.704, -0.84, 3.86, 0.86, 0.215, M_LOGO_OFFICIAL, "-X")
add_quad("Blade_Logo_R", -3.576, -0.84, 3.86, 0.86, 0.215, M_LOGO_OFFICIAL, "+X")

# Modern Entrance Portal (X in [-1.04, +1.04], preserves exact center entrance!)
add_box("Entry_Pier_L", -1.14, -0.10, 1.54, 0.20, 0.38, 3.08, M_MATTE_BLACK, bevel=0.012)
add_box("Entry_Pier_R", 1.14, -0.10, 1.54, 0.20, 0.38, 3.08, M_MATTE_BLACK, bevel=0.012)
add_box("Entry_HeaderBox", 0.0, -0.14, 2.82, 2.48, 0.40, 0.52, M_MATTE_BLACK, bevel=0.012)
add_quad("Entry_HeaderFace", 0.0, -0.346, 2.82, 2.00, 0.50, M_ENTRANCE_HDR, "-Y")
# Glass double entrance doors with brushed silver pull handles
add_box("Door_FrameL", -0.52, 0.02, 1.28, 0.98, 0.05, 2.54, M_MATTE_BLACK)
add_box("Door_FrameR", 0.52, 0.02, 1.28, 0.98, 0.05, 2.54, M_MATTE_BLACK)
# Hollow out visual door frames using clean slim rails instead of solid boxes!
bpy.data.objects.remove(bpy.data.objects["Door_FrameL"], do_unlink=True)
bpy.data.objects.remove(bpy.data.objects["Door_FrameR"], do_unlink=True)
created = created[:-2]
for side in (-1, 1):
    cx = side * 0.51
    add_box(f"Door_Top_{side}", cx, 0.02, 2.52, 0.98, 0.06, 0.07, M_MATTE_BLACK)
    add_box(f"Door_Bot_{side}", cx, 0.02, 0.06, 0.98, 0.06, 0.12, M_MATTE_BLACK)
    add_box(f"Door_Outer_{side}", cx + side * 0.46, 0.02, 1.29, 0.06, 0.06, 2.50, M_MATTE_BLACK)
    add_box(f"Door_Inner_{side}", cx - side * 0.46, 0.02, 1.29, 0.05, 0.06, 2.50, M_MATTE_BLACK)
    add_quad(f"Door_Glass_{side}", cx, 0.02, 1.29, 0.88, 2.38, M_GLASS_WIN, "-Y")
    # Vertical brushed silver pull handle
    add_cyl(f"Door_Handle_{side}", side * 0.12, -0.05, 1.15, 0.016, 0.56, M_CHROME)
    add_box(f"Door_HandleStandoffT_{side}", side * 0.12, -0.015, 1.38, 0.02, 0.06, 0.02, M_CHROME)
    add_box(f"Door_HandleStandoffB_{side}", side * 0.12, -0.015, 0.92, 0.02, 0.06, 0.02, M_CHROME)

# Clean minimalist entrance threshold mat
add_box("Entry_Mat", 0.0, -0.28, 0.012, 2.12, 0.86, 0.024, M_CHARCOAL, bevel=0.006)

# Instructions Board (Left of Entrance) & Pricing + Opening Hours Board (Right of Entrance)
add_box("Instruct_Frame", -1.48, -0.08, 1.48, 0.58, 0.07, 0.84, M_MATTE_BLACK, bevel=0.008)
add_quad("Instruct_Face", -1.48, -0.12, 1.48, 0.52, 0.78, M_INSTRUCT, "-Y")
add_box("Pricing_Frame", 1.48, -0.08, 1.48, 0.58, 0.07, 0.84, M_MATTE_BLACK, bevel=0.008)
add_quad("Pricing_Face", 1.48, -0.12, 1.48, 0.52, 0.78, M_PRICING, "-Y")

# Large Floor-to-Ceiling Display Windows (Left & Right)
for side in (-1, 1):
    wx = side * 2.22
    add_box(f"Win_Sill_{side}", wx, -0.02, 0.11, 2.02, 0.16, 0.22, M_WHITE_PANEL)
    add_box(f"Win_SillCap_{side}", wx, -0.02, 0.225, 2.04, 0.18, 0.03, M_MATTE_BLACK)
    add_box(f"Win_TopMullion_{side}", wx, -0.02, 3.04, 2.02, 0.10, 0.08, M_MATTE_BLACK)
    add_box(f"Win_MidMullion_{side}", wx + side * 0.36, -0.02, 1.62, 0.045, 0.08, 2.82, M_MATTE_BLACK)
    add_quad(f"Win_Glass_{side}", wx, -0.02, 1.63, 1.98, 2.76, M_GLASS_WIN, "-Y")

# ===========================================================================
# 4. LIGHTWEIGHT KOREAN PHOTO STUDIO WINDOW SHOWCASE (Y = 0.20 .. 3.55)
#    Conceals old flower-shop preview cleanly while keeping interior lazy-loaded!
# ===========================================================================
add_box("Studio_Floor", 0.0, 1.85, 0.02, 6.72, 3.55, 0.04, M_STUDIO_FLOOR)
add_box("Studio_Ceiling", 0.0, 1.85, 3.12, 6.72, 3.55, 0.08, M_WHITE_PANEL)
# Full-width minimalist studio back wall (cleanly blocks old flower shop preview!)
add_box("Studio_BackWall", 0.0, 3.55, 1.58, 6.72, 0.14, 3.12, M_WARM_WALL)
add_box("Studio_LeftInnerWall", -3.32, 1.85, 1.58, 0.08, 3.50, 3.12, M_WARM_WALL)
add_box("Studio_RightInnerWall", 3.32, 1.85, 1.58, 0.08, 3.50, 3.12, M_WARM_WALL)
# Ceiling recessed LED studio strips (warm glow visible through windows day & night)
for lx in (-2.2, 0.0, 2.2):
    add_box(f"Studio_CeilLED_{lx:.1f}", lx, 1.55, 3.065, 1.45, 0.14, 0.025, M_LED_WARM)

# --- CENTER ZONE: Photo Strip Display Wall + Waiting Bench ---
add_box("StripWall_Frame", 0.0, 3.45, 1.72, 1.74, 0.07, 1.74, M_MATTE_BLACK, bevel=0.01)
add_quad("StripWall_Face", 0.0, 3.41, 1.72, 1.64, 1.64, M_STRIP_WALL, "-Y")
add_box("StripWall_TopLED", 0.0, 3.36, 2.66, 1.68, 0.10, 0.03, M_LED_WARM)

# Minimalist Pastel Waiting Bench in Center Lobby
add_box("Bench_Seat", 0.0, 2.55, 0.44, 1.46, 0.46, 0.10, M_PASTEL_LAV, bevel=0.025)
add_box("Bench_Base", 0.0, 2.55, 0.37, 1.38, 0.38, 0.04, M_WHITE_PANEL)
for bx in (-0.60, 0.60):
    for by in (2.40, 2.70):
        add_cyl(f"Bench_Leg_{bx:.1f}_{by:.1f}", bx, by, 0.19, 0.024, 0.36, M_MATTE_BLACK)

# --- LEFT ZONE: Private Photo Booths with Pastel Curtains + Kiosk Machine ---
def add_photo_booth(prefix, cx, cy, frame_mat, curtain_mat, led_mat):
    # Booth cabin (1.18m W x 1.25m D x 2.38m H)
    add_box(f"{prefix}_Back", cx, cy + 0.58, 1.19, 1.18, 0.08, 2.38, frame_mat)
    add_box(f"{prefix}_SideL", cx - 0.56, cy, 1.19, 0.07, 1.22, 2.38, frame_mat)
    add_box(f"{prefix}_SideR", cx + 0.56, cy, 1.19, 0.07, 1.22, 2.38, frame_mat)
    add_box(f"{prefix}_Top", cx, cy, 2.36, 1.20, 1.24, 0.14, frame_mat, bevel=0.012)
    add_box(f"{prefix}_HeaderLED", cx, cy - 0.63, 2.36, 0.96, 0.03, 0.07, led_mat)
    # Interior softbox light glow
    add_box(f"{prefix}_Softbox", cx, cy + 0.52, 1.55, 0.66, 0.04, 0.52, M_LED_WHITE)
    # Pleated fabric privacy curtain (5 soft vertical cylinders for realistic drapery!)
    for p in range(5):
        px = cx - 0.40 + p * 0.16
        add_cyl(f"{prefix}_Curtain_{p}", px, cy - 0.55, 1.14, 0.082, 2.12, curtain_mat, segs=12)
    # Curtain rod
    add_cyl(f"{prefix}_Rod", cx, cy - 0.55, 2.22, 0.014, 1.10, M_CHROME, rot=(0.0, math.pi / 2, 0.0))

# Booth 1 (Matte Black + Pastel Pink Curtain) & Booth 2 (White + Pastel Sky Curtain)
add_photo_booth("Booth1", -2.58, 2.75, M_MATTE_BLACK, M_PASTEL_PINK, M_LED_PINK)
add_photo_booth("Booth2", -1.32, 2.75, M_WHITE_PANEL, M_PASTEL_SKY, M_LED_MINT)

# Modern Free-Standing Photo Booth Kiosk Machine visible right behind Left Window
kx, ky = -2.42, 1.08
add_box("Kiosk_Body", kx, ky, 1.05, 0.72, 0.52, 2.02, M_WHITE_PANEL, bevel=0.025)
add_box("Kiosk_Bezel", kx, ky - 0.255, 1.38, 0.62, 0.04, 0.50, M_MATTE_BLACK, bevel=0.01)
add_quad("Kiosk_Screen", kx, ky - 0.28, 1.38, 0.56, 0.42, M_BOOTH_UI, "-Y")
# Ring-light camera halo above screen
add_cyl("Kiosk_RingLight", kx, ky - 0.27, 1.82, 0.12, 0.03, M_LED_WHITE, segs=20, rot=(math.pi / 2, 0.0, 0.0))
add_cyl("Kiosk_Lens", kx, ky - 0.285, 1.82, 0.055, 0.04, M_MATTE_BLACK, segs=16, rot=(math.pi / 2, 0.0, 0.0))
# Print output tray & payment terminal
add_box("Kiosk_Tray", kx, ky - 0.28, 0.74, 0.34, 0.12, 0.12, M_MATTE_BLACK, bevel=0.008)
add_box("Kiosk_CardReader", kx + 0.22, ky - 0.28, 1.00, 0.14, 0.08, 0.18, M_CHARCOAL, bevel=0.006)
add_box("Kiosk_PinkStripe", kx, ky - 0.265, 0.28, 0.68, 0.02, 0.06, M_LED_PINK)

# Korean Promo Poster Left on Left Interior Wall
add_box("PromoL_Frame", -3.25, 1.25, 1.68, 0.06, 0.90, 1.32, M_MATTE_BLACK, bevel=0.008)
add_quad("PromoL_Face", -3.215, 1.25, 1.68, 0.84, 1.26, M_PROMO_L, "+X")

# --- RIGHT ZONE: Full-Body Mirrors + Prop Accessory Rack (Hats, Glasses, Headbands, Plush) ---
# Decorative Arched Full-Body Mirror against Right Back Wall
add_box("Mirror_FrameBack", 2.02, 3.42, 1.12, 0.86, 0.06, 2.02, M_CHROME, bevel=0.02)
add_quad("Mirror_Surface", 2.02, 3.385, 1.12, 0.76, 1.92, M_MIRROR, "-Y")
add_box("Mirror_LED_L", 1.56, 3.39, 1.12, 0.025, 0.03, 1.96, M_LED_WARM)
add_box("Mirror_LED_R", 2.48, 3.39, 1.12, 0.025, 0.03, 1.96, M_LED_WARM)
add_box("Mirror_LED_T", 2.02, 3.39, 2.13, 0.92, 0.03, 0.025, M_LED_WARM)

# Korean Promo Poster Right on Right Interior Wall
add_box("PromoR_Frame", 3.25, 1.45, 1.68, 0.06, 0.90, 1.32, M_MATTE_BLACK, bevel=0.008)
add_quad("PromoR_Face", 3.215, 1.45, 1.68, 0.84, 1.26, M_PROMO_R, "-X")

# Modern Minimalist Prop Display Shelf & Vanity Table right behind Right Window
px, py = 2.38, 1.18
add_box("PropTable_Top", px, py, 0.86, 1.36, 0.56, 0.06, M_WHITE_PANEL, bevel=0.01)
add_box("PropTable_Shelf", px, py, 0.34, 1.28, 0.48, 0.05, M_WHITE_PANEL, bevel=0.008)
for lx in (px - 0.62, px + 0.62):
    for ly in (py - 0.24, py + 0.24):
        add_cyl(f"PropTable_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.43, 0.02, 0.86, M_MATTE_BLACK)
# Tabletop Vanity Mirror with warm LED ring
add_cyl("Vanity_Base", px + 0.42, py + 0.05, 0.91, 0.11, 0.03, M_CHROME)
add_cyl("Vanity_Stem", px + 0.42, py + 0.05, 1.06, 0.016, 0.28, M_CHROME)
add_cyl("Vanity_Ring", px + 0.42, py + 0.05, 1.32, 0.22, 0.035, M_LED_WARM, segs=22, rot=(math.pi / 2, 0.0, 0.0))
add_cyl("Vanity_Glass", px + 0.42, py + 0.035, 1.32, 0.185, 0.02, M_MIRROR, segs=22, rot=(math.pi / 2, 0.0, 0.0))

# Sculpted Photography Accessories on Prop Table (Sunglasses, Funny Hats, Headbands, Plush!)
# 1) Funny Bear-Ear Bucket Hat (Pastel Yellow)
add_cyl("Hat_Brim", px - 0.42, py - 0.04, 0.92, 0.16, 0.025, M_PASTEL_YEL, segs=18)
add_cyl("Hat_Crown", px - 0.42, py - 0.04, 1.02, 0.115, 0.18, M_PASTEL_YEL, segs=18)
add_sphere("Hat_EarL", px - 0.50, py - 0.04, 1.13, 0.042, M_PASTEL_YEL)
add_sphere("Hat_EarR", px - 0.34, py - 0.04, 1.13, 0.042, M_PASTEL_YEL)

# 2) Cute Teddy Bear Plush Head Prop
add_sphere("Plush_Head", px - 0.06, py + 0.02, 1.03, 0.135, M_PLUSH_BROWN)
add_sphere("Plush_EarL", px - 0.16, py + 0.02, 1.15, 0.052, M_PLUSH_BROWN)
add_sphere("Plush_EarR", px + 0.04, py + 0.02, 1.15, 0.052, M_PLUSH_BROWN)
add_sphere("Plush_Snout", px - 0.06, py - 0.10, 1.01, 0.048, M_WARM_WALL, scale=(1.1, 0.7, 0.85))
add_sphere("Plush_Bow", px - 0.06, py - 0.06, 0.91, 0.036, M_PASTEL_PINK, scale=(1.6, 0.6, 0.7))

# 3) Bunny-Ear & Cat-Ear Headbands on Stand
add_cyl("Headband_Stand", px - 0.24, py + 0.12, 1.04, 0.012, 0.30, M_CHROME)
add_sphere("Headband_PinkEarL", px - 0.29, py + 0.12, 1.28, 0.035, M_PASTEL_PINK, scale=(0.8, 0.5, 2.3))
add_sphere("Headband_PinkEarR", px - 0.19, py + 0.12, 1.28, 0.035, M_PASTEL_PINK, scale=(0.8, 0.5, 2.3))
add_cyl("Headband_Band", px - 0.24, py + 0.12, 1.16, 0.095, 0.022, M_PASTEL_PINK, segs=18, rot=(math.pi / 2, 0.0, 0.0))

# 4) Oversized Party Sunglasses on Front Edge of Table
for sg_i, (sx, frame_m) in enumerate(((px + 0.12, M_PASTEL_PINK), (px + 0.30, M_PASTEL_MINT))):
    sy = py - 0.14
    sz = 0.92
    add_cyl(f"SG_LensL_{sg_i}", sx - 0.045, sy, sz, 0.034, 0.016, M_LENS_DARK, segs=14, rot=(math.pi / 2, 0.0, 0.0))
    add_cyl(f"SG_LensR_{sg_i}", sx + 0.045, sy, sz, 0.034, 0.016, M_LENS_DARK, segs=14, rot=(math.pi / 2, 0.0, 0.0))
    add_box(f"SG_Bridge_{sg_i}", sx, sy, sz + 0.012, 0.13, 0.018, 0.016, frame_m)
    add_box(f"SG_ArmL_{sg_i}", sx - 0.075, sy + 0.05, sz + 0.01, 0.012, 0.11, 0.012, frame_m)
    add_box(f"SG_ArmR_{sg_i}", sx + 0.075, sy + 0.05, sz + 0.01, 0.012, 0.11, 0.012, frame_m)

# 5) Pastel Props Basket on Lower Shelf
add_box("PropBasket", px - 0.20, py, 0.49, 0.44, 0.34, 0.24, M_PASTEL_MINT, bevel=0.02)
add_sphere("Basket_Plush1", px - 0.28, py - 0.02, 0.64, 0.09, M_PASTEL_PINK)
add_sphere("Basket_Plush2", px - 0.12, py + 0.02, 0.65, 0.085, M_PASTEL_SKY)
add_box("PropBasket2", px + 0.32, py, 0.49, 0.38, 0.34, 0.24, M_PASTEL_LAV, bevel=0.02)

# ---------------------------------------------------------------------------
# Static-batch meshes into 2 clean objects (Opaque + Transparent/Glass) for
# minimal WebGL draw calls while preserving all PBR materials and UVs.
# ---------------------------------------------------------------------------
def join_group(objs, final_name):
    if not objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = final_name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return res

transparent_mats = {M_GLASS_WIN, M_GLASS_UPPER, M_LOGO_OFFICIAL}
opaque_objs = [o for o in created if o.data.materials and o.data.materials[0] not in transparent_mats]
trans_objs = [o for o in created if o.data.materials and o.data.materials[0] in transparent_mats]

join_group(opaque_objs, "Photoism_Exterior")
join_group(trans_objs, "Photoism_GlassAndDecals")

# Save .blend and export optimized GLB
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    export_apply=True,
    export_yup=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_texcoords=True,
    export_normals=True,
)

tri_count = 0
for o in bpy.data.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tri_count += len(o.data.loop_triangles)

size_kb = os.path.getsize(GLB_OUT) / 1024.0
print(f"Exported Photoism Exterior GLB -> {GLB_OUT} ({size_kb:.1f} KB, ~{tri_count} tris)")
