"""
Headless Blender 5.2 script to build the modern CGV Cinemas exterior
for LifeLingo 3D (EXTERIOR ONLY) matching the exact footprint of cinema-exterior.glb:
  glTF local bounds: X in [-4.42, +4.42], Y in [0.0, 8.445], Z in [-10.239, +1.25]
  (Blender Z-up:     X in [-4.42, +4.42], Y in [-1.25, +10.239], Z in [0.0, 8.445])
  Front facade faces -Y in Blender (+Z in glTF toward the street).

Uses authentic CGV vector-rasterized logo PNGs and CC-BY open movie posters from:
  assets/brands/cgv/logo/
  assets/brands/cgv/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_cgv_exterior.py
"""

import os
import bpy
import bmesh

REPO_ROOT = os.path.abspath(".")
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "cgv")
LOGO_DIR = os.path.join(BRAND_DIR, "logo")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_BLEND_DIR = os.path.join(REPO_ROOT, "assets", "blender", "buildings")
os.makedirs(OUT_BLEND_DIR, exist_ok=True)

BLEND_OUT = os.path.join(OUT_BLEND_DIR, "CGV_Cinemas_Exterior.blend")
GLB_OUT = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "cinema-exterior.glb"
)

# Clear default scene
bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(
        v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals
    ) + (1.0,)


def make_pbr_mat(name, hex_color, roughness=0.5, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(
    name,
    image_path,
    roughness=0.38,
    metallic=0.05,
    emission_strength=0.0,
    use_alpha=False,
    repeat=(1.0, 1.0),
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex_node = nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path)
    img.pack()
    tex_node.image = img
    tex_node.interpolation = "Linear"

    if repeat != (1.0, 1.0):
        tc = nodes.new("ShaderNodeTexCoord")
        mp = nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (repeat[0], repeat[1], 1.0)
        links.new(tc.outputs["UV"], mp.inputs["Vector"])
        links.new(mp.outputs["Vector"], tex_node.inputs["Vector"])

    links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    if use_alpha:
        links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"

    if emission_strength > 0:
        links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


# ---------------------------------------------------------------------------
# Shared Materials (kept concise for optimal draw calls)
# ---------------------------------------------------------------------------
M_BLACK_METAL = make_pbr_mat("CGV_BlackMetal", "#141518", roughness=0.36, metallic=0.72)
M_DARK_STEEL = make_pbr_mat("CGV_DarkSteel", "#22252C", roughness=0.42, metallic=0.65)
M_ALUMINUM = make_pbr_mat("CGV_Aluminum", "#7F8692", roughness=0.30, metallic=0.85)
M_RED_ACCENT = make_pbr_mat("CGV_RedAccent", "#EE2E24", roughness=0.32, metallic=0.18)
M_RED_LED = make_pbr_mat(
    "CGV_RedLED", "#EE2E24", roughness=0.2, metallic=0.0, emission_hex="#EE2E24", emission_strength=2.2
)
M_WARM_LED = make_pbr_mat(
    "CGV_WarmLED", "#FFF1DC", roughness=0.2, metallic=0.0, emission_hex="#FFE2B8", emission_strength=1.8
)
M_GRANITE_FLOOR = make_pbr_mat("CGV_GraniteFloor", "#1B1D22", roughness=0.28, metallic=0.12)
M_ROOF = make_pbr_mat("CGV_Roof", "#26282E", roughness=0.88, metallic=0.05)

M_CONCRETE = make_tex_mat(
    "CGV_DarkConcrete", os.path.join(TEX_DIR, "dark-concrete.png"), roughness=0.78, metallic=0.04, repeat=(2.5, 2.0)
)
M_BRICK = make_tex_mat(
    "CGV_IndustrialBrick", os.path.join(TEX_DIR, "industrial-brick.png"), roughness=0.82, metallic=0.02, repeat=(2.0, 2.5)
)
M_UPPER_GLASS = make_tex_mat(
    "CGV_UpperGlass", os.path.join(TEX_DIR, "upper-window-glass.png"), roughness=0.14, metallic=0.25, emission_strength=0.18
)
M_MAIN_SIGN = make_tex_mat(
    "CGV_MainSign", os.path.join(TEX_DIR, "storefront-sign.png"), roughness=0.25, metallic=0.10, emission_strength=0.95
)
M_LOGO_ALPHA = make_tex_mat(
    "CGV_LogoAlpha", os.path.join(LOGO_DIR, "cgv-1024.png"), roughness=0.22, metallic=0.05, emission_strength=1.15, use_alpha=True
)
M_POSTER_LEFT = make_tex_mat(
    "CGV_PosterLeft", os.path.join(TEX_DIR, "poster-sprite-fright.png"), roughness=0.24, metallic=0.05, emission_strength=0.65
)
M_POSTER_RIGHT = make_tex_mat(
    "CGV_PosterRight", os.path.join(TEX_DIR, "poster-sintel.png"), roughness=0.24, metallic=0.05, emission_strength=0.65
)
M_UPPER_BANNER = make_tex_mat(
    "CGV_UpperBanner", os.path.join(TEX_DIR, "upper-banner.png"), roughness=0.28, metallic=0.05, emission_strength=0.55
)
M_ENTRANCE_INFO = make_tex_mat(
    "CGV_EntranceInfo", os.path.join(TEX_DIR, "entrance-info.png"), roughness=0.24, metallic=0.05, emission_strength=0.60
)

created_objects = []


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=2,
            affect="EDGES",
            clamp_overlap=True,
        )
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)

    # Box-project clean UVs so tiled brick/concrete textures never stretch
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * 0.25, co.y * 0.25)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * 0.25, co.z * 0.25)
            else:
                loop[uv_layer].uv = (co.x * 0.25, co.z * 0.25)

    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created_objects.append(obj)
    return obj


def add_front_quad(name, cx, cy, cz, w, h, mat, face_dir="-Y"):
    """Create a crisp UV-mapped quad with exact non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    hw, hh = w * 0.5, h * 0.5
    bm = bmesh.new()
    if face_dir == "-Y":
        # Facing street (-Y in Blender => +Z in glTF): left-to-right is -X to +X
        v0 = bm.verts.new((cx - hw, cy, cz - hh))
        v1 = bm.verts.new((cx + hw, cy, cz - hh))
        v2 = bm.verts.new((cx + hw, cy, cz + hh))
        v3 = bm.verts.new((cx - hw, cy, cz + hh))
    elif face_dir == "-X":
        # Facing left along street (-X): left-to-right is +Y to -Y
        v0 = bm.verts.new((cx, cy + hw, cz - hh))
        v1 = bm.verts.new((cx, cy - hw, cz - hh))
        v2 = bm.verts.new((cx, cy - hw, cz + hh))
        v3 = bm.verts.new((cx, cy + hw, cz + hh))
    elif face_dir == "+X":
        # Facing right along street (+X): left-to-right is -Y to +Y
        v0 = bm.verts.new((cx, cy - hw, cz - hh))
        v1 = bm.verts.new((cx, cy + hw, cz - hh))
        v2 = bm.verts.new((cx, cy + hw, cz + hh))
        v3 = bm.verts.new((cx, cy - hw, cz + hh))
    else:
        raise ValueError(face_dir)

    face = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv

    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    created_objects.append(obj)
    return obj


# ===========================================================================
# 1. STRUCTURAL SHELL (Preserves exact 8.84m x 10.24m x 8.445m footprint)
# ===========================================================================
# Side walls & rear wall (leaving front ground-floor bay open for ShopWindow preview)
add_box("Shell_LeftWall", -4.27, 5.20, 4.18, 0.30, 10.08, 8.36, M_CONCRETE)
add_box("Shell_RightWall", 4.27, 5.20, 4.18, 0.30, 10.08, 8.36, M_CONCRETE)
add_box("Shell_RearWall", 0.0, 10.09, 4.18, 8.84, 0.30, 8.36, M_CONCRETE)
add_box("Shell_RoofSlab", 0.0, 5.12, 8.20, 8.84, 10.24, 0.34, M_ROOF)
# Upper floor backing wall (behind upper facade)
add_box("Shell_UpperFrontWall", 0.0, 0.42, 6.45, 8.80, 0.56, 3.65, M_CONCRETE)
# Parapet walls
add_box("Parapet_Left", -4.32, 5.12, 8.38, 0.20, 10.24, 0.13, M_BLACK_METAL)
add_box("Parapet_Right", 4.32, 5.12, 8.38, 0.20, 10.24, 0.13, M_BLACK_METAL)
add_box("Parapet_Rear", 0.0, 10.14, 8.38, 8.84, 0.20, 0.13, M_BLACK_METAL)
# Rooftop HVAC units (modern cinema complex silhouette)
add_box("Roof_HVAC_1", -2.2, 5.5, 8.58, 1.8, 1.5, 0.48, M_DARK_STEEL, bevel=0.03)
add_box("Roof_HVAC_2", 1.8, 6.2, 8.55, 1.4, 1.2, 0.42, M_DARK_STEEL, bevel=0.03)

# ===========================================================================
# 2. GROUND FLOOR — MODERN CGV INDUSTRIAL LOFT & ENTRANCE (Z = 0 .. 3.10)
# ===========================================================================
# Industrial brick outer piers on left and right
add_box("GF_BrickPier_L", -4.06, 0.18, 1.55, 0.72, 0.52, 3.10, M_BRICK)
add_box("GF_BrickPier_R", 4.06, 0.18, 1.55, 0.72, 0.52, 3.10, M_BRICK)
# Matte black metal corner trims & vertical CGV red accent fins
add_box("GF_CornerTrim_L", -4.37, -0.04, 1.55, 0.10, 0.22, 3.10, M_BLACK_METAL, bevel=0.01)
add_box("GF_CornerTrim_R", 4.37, -0.04, 1.55, 0.10, 0.22, 3.10, M_BLACK_METAL, bevel=0.01)
add_box("GF_RedFin_L", -3.72, -0.10, 1.55, 0.09, 0.26, 3.10, M_RED_ACCENT, bevel=0.01)
add_box("GF_RedFin_R", 3.72, -0.10, 1.55, 0.09, 0.26, 3.10, M_RED_ACCENT, bevel=0.01)
add_box("GF_RedLED_L", -3.72, -0.235, 1.55, 0.03, 0.02, 2.90, M_RED_LED)
add_box("GF_RedLED_R", 3.72, -0.235, 1.55, 0.03, 0.02, 2.90, M_RED_LED)

# Lower base plinths & architectural dark storefront backing behind side poster bays
# (keeps central glass entrance X in [-1.20, +1.20] open for ShopWindow preview)
add_box("GF_Plinth_L", -2.55, 0.08, 0.22, 2.30, 0.32, 0.44, M_BLACK_METAL, bevel=0.015)
add_box("GF_Plinth_R", 2.55, 0.08, 0.22, 2.30, 0.32, 0.44, M_BLACK_METAL, bevel=0.015)
add_box("GF_SideBacking_L", -2.55, 0.24, 1.56, 2.50, 0.28, 3.06, M_DARK_STEEL)
add_box("GF_SideBacking_R", 2.55, 0.24, 1.56, 2.50, 0.28, 3.06, M_DARK_STEEL)

# Premium entrance portal framing around the existing animated glass doors (X in [-1.15, +1.15])
add_box("Entry_PortalPier_L", -1.24, -0.14, 1.52, 0.26, 0.48, 3.04, M_BLACK_METAL, bevel=0.018)
add_box("Entry_PortalPier_R", 1.24, -0.14, 1.52, 0.26, 0.48, 3.04, M_BLACK_METAL, bevel=0.018)
add_box("Entry_RedInnerTrim_L", -1.10, -0.24, 1.48, 0.045, 0.28, 2.92, M_RED_ACCENT)
add_box("Entry_RedInnerTrim_R", 1.10, -0.24, 1.48, 0.045, 0.28, 2.92, M_RED_ACCENT)
add_box("Entry_PortalHeader", 0.0, -0.18, 2.86, 2.74, 0.52, 0.38, M_BLACK_METAL, bevel=0.02)
add_box("Entry_HeaderRedStrip", 0.0, -0.445, 2.71, 2.48, 0.03, 0.05, M_RED_LED)
add_box("Entry_AluminumMullion_L", -1.40, 0.02, 1.52, 0.06, 0.14, 3.00, M_ALUMINUM)
add_box("Entry_AluminumMullion_R", 1.40, 0.02, 1.52, 0.06, 0.14, 3.00, M_ALUMINUM)

# Premium entrance threshold flooring (dark granite + subtle red accent inlay, flush with sidewalk)
add_box("Entry_GranitePad", 0.0, -0.35, 0.015, 2.72, 1.10, 0.03, M_GRANITE_FLOOR, bevel=0.008)
add_box("Entry_RedInlay_L", -1.22, -0.35, 0.032, 0.06, 1.02, 0.006, M_RED_ACCENT)
add_box("Entry_RedInlay_R", 1.22, -0.35, 0.032, 0.06, 1.02, 0.006, M_RED_ACCENT)

# Entrance Info & Opening Hours Sign (mounted on right entrance pier beside glass)
add_box("Info_Frame", 1.78, -0.10, 1.52, 0.72, 0.10, 0.72, M_BLACK_METAL, bevel=0.012)
add_front_quad("Info_Face", 1.78, -0.156, 1.52, 0.66, 0.66, M_ENTRANCE_INFO, "-Y")

# ===========================================================================
# 3. ILLUMINATED MOVIE POSTER LIGHTBOXES (Left & Right, exact 2:3 ratio)
# ===========================================================================
# Left lightbox: Sprite Fright (NOW SHOWING)
add_box("PosterBox_L_Housing", -2.62, -0.12, 1.62, 1.46, 0.16, 2.14, M_BLACK_METAL, bevel=0.016)
add_box("PosterBox_L_RedTop", -2.62, -0.202, 2.66, 1.42, 0.02, 0.035, M_RED_LED)
add_box("PosterBox_L_RedBot", -2.62, -0.202, 0.58, 1.42, 0.02, 0.035, M_RED_LED)
add_front_quad("PosterBox_L_Face", -2.62, -0.206, 1.62, 1.34, 2.01, M_POSTER_LEFT, "-Y")

# Right lightbox: Sintel (NOW SHOWING)
add_box("PosterBox_R_Housing", 2.94, -0.12, 1.62, 1.46, 0.16, 2.14, M_BLACK_METAL, bevel=0.016)
add_box("PosterBox_R_RedTop", 2.94, -0.202, 2.66, 1.42, 0.02, 0.035, M_RED_LED)
add_box("PosterBox_R_RedBot", 2.94, -0.202, 0.58, 1.42, 0.02, 0.035, M_RED_LED)
add_front_quad("PosterBox_R_Face", 2.94, -0.206, 1.62, 1.34, 2.01, M_POSTER_RIGHT, "-Y")

# ===========================================================================
# 4. MODERN CANTILEVERED CANOPY & HERO ILLUMINATED CGV FASCIA (Z = 3.05..4.66)
# ===========================================================================
# Cantilevered matte-black architectural canopy
add_box("Canopy_Slab", 0.0, -0.46, 3.16, 8.80, 1.18, 0.22, M_BLACK_METAL, bevel=0.02)
add_box("Canopy_FrontRedLED", 0.0, -1.06, 3.16, 8.76, 0.028, 0.055, M_RED_LED)
# Recessed warm-white soffit downlight strips under canopy (no dynamic pointLight needed!)
for lx in (-2.9, -1.1, 0.0, 1.1, 2.9):
    add_box(f"Canopy_Downlight_{lx:.1f}", lx, -0.62, 3.045, 0.72, 0.08, 0.018, M_WARM_LED)

# Main CGV CINEMAS architectural fascia sign box (exact 4:1 ratio for 2048x512 texture)
add_box("Fascia_BackPanel", 0.0, -0.22, 3.96, 8.82, 0.76, 1.42, M_DARK_STEEL, bevel=0.02)
add_box("Fascia_SignHousing", 0.0, -0.64, 3.96, 5.58, 0.24, 1.42, M_BLACK_METAL, bevel=0.02)
add_front_quad("Fascia_MainSignFace", 0.0, -0.766, 3.96, 5.44, 1.36, M_MAIN_SIGN, "-Y")

# Flanking vertical architectural metal louvers & red LED accent columns on fascia
for side in (-1, 1):
    for k in range(5):
        fx = side * (3.06 + k * 0.28)
        add_box(f"Fascia_Fin_{side}_{k}", fx, -0.62, 3.96, 0.07, 0.18, 1.34, M_BLACK_METAL, bevel=0.008)
    add_box(f"Fascia_RedBar_{side}", side * 2.90, -0.68, 3.96, 0.055, 0.08, 1.36, M_RED_LED)

# Double-sided projecting CGV Blade Sign on left corner (authentic transparent cgv-1024.png)
add_box("Blade_BracketTop", -4.44, -0.55, 4.30, 0.14, 0.06, 0.06, M_ALUMINUM)
add_box("Blade_BracketBot", -4.44, -0.55, 3.68, 0.14, 0.06, 0.06, M_ALUMINUM)
add_box("Blade_Housing", -4.42, -0.82, 3.99, 0.10, 0.88, 0.56, M_BLACK_METAL, bevel=0.015)
add_box("Blade_RedRimTop", -4.42, -0.82, 4.275, 0.11, 0.88, 0.03, M_RED_LED)
add_box("Blade_RedRimBot", -4.42, -0.82, 3.705, 0.11, 0.88, 0.03, M_RED_LED)
# Authentic CGV logo (2.2658:1 aspect ratio -> 0.78m x 0.344m)
add_front_quad("Blade_Logo_L", -4.476, -0.82, 3.99, 0.78, 0.344, M_LOGO_ALPHA, "-X")
add_front_quad("Blade_Logo_R", -4.364, -0.82, 3.99, 0.78, 0.344, M_LOGO_ALPHA, "+X")

# ===========================================================================
# 5. UPPER-FLOOR MODERN CINEMA COMPLEX REDESIGN (Z = 4.68 .. 8.445)
# ===========================================================================
# Industrial brick flanking feature bays + dark concrete center cladding
add_box("UF_BrickBay_L", -3.48, 0.14, 6.42, 1.84, 0.24, 3.44, M_BRICK)
add_box("UF_BrickBay_R", 3.48, 0.14, 6.42, 1.84, 0.24, 3.44, M_BRICK)

# Signature CGV Red vertical architectural accent panels framing the upper facade
add_box("UF_RedPanel_L", -4.22, -0.02, 6.42, 0.36, 0.26, 3.48, M_RED_ACCENT, bevel=0.015)
add_box("UF_RedPanel_R", 4.22, -0.02, 6.42, 0.36, 0.26, 3.48, M_RED_ACCENT, bevel=0.015)
add_box("UF_RedAccentLED_L", -4.02, -0.155, 6.42, 0.03, 0.025, 3.36, M_RED_LED)
add_box("UF_RedAccentLED_R", 4.02, -0.155, 6.42, 0.03, 0.025, 3.36, M_RED_LED)

# Decorative matte-black aluminum vertical structural mullions
for mx in (-2.52, 2.52):
    add_box(f"UF_Mullion_{mx:.2f}", mx, -0.02, 6.42, 0.16, 0.34, 3.52, M_BLACK_METAL, bevel=0.012)

# Center Hero Upper Promotional Banner (Tears of Steel · Grand Screening · CGV, exact 2:1 ratio)
add_box("UF_BannerFrame", 0.0, 0.00, 6.38, 4.66, 0.22, 2.38, M_BLACK_METAL, bevel=0.02)
add_box("UF_BannerRedLineTop", 0.0, -0.115, 7.56, 4.60, 0.025, 0.035, M_RED_LED)
add_box("UF_BannerRedLineBot", 0.0, -0.115, 5.20, 4.60, 0.025, 0.035, M_RED_LED)
add_front_quad("UF_BannerFace", 0.0, -0.118, 6.38, 4.50, 2.25, M_UPPER_BANNER, "-Y")

# Flanking Modern Reflective Upper-Floor Cinema Lounge Windows (NEVER flat black!)
for wx in (-3.28, 3.28):
    add_box(f"UF_WinFrame_{wx:.2f}", wx, 0.00, 6.38, 1.24, 0.18, 2.36, M_ALUMINUM, bevel=0.015)
    add_box(f"UF_WinInnerFrame_{wx:.2f}", wx, -0.03, 6.38, 1.14, 0.16, 2.26, M_BLACK_METAL)
    add_front_quad(f"UF_WinGlass_{wx:.2f}", wx, -0.115, 6.38, 1.08, 2.18, M_UPPER_GLASS, "-Y")
    # Modern horizontal architectural louver bar across window
    add_box(f"UF_WinTransom_{wx:.2f}", wx, -0.125, 6.38, 1.12, 0.05, 0.06, M_ALUMINUM)
    add_box(f"UF_WinSill_{wx:.2f}", wx, -0.08, 5.18, 1.32, 0.24, 0.08, M_ALUMINUM, bevel=0.01)

# Modern Cantilevered Roofline Crown & Illuminated Rooftop CGV Accent
add_box("Crown_Cornice", 0.0, -0.16, 8.24, 8.84, 0.64, 0.36, M_BLACK_METAL, bevel=0.02)
add_box("Crown_RedLED", 0.0, -0.49, 8.20, 8.78, 0.03, 0.06, M_RED_LED)
# Authentic CGV crown emblem plate centered above banner
add_box("Crown_LogoBack", 0.0, -0.14, 7.90, 1.84, 0.18, 0.62, M_DARK_STEEL, bevel=0.015)
add_front_quad("Crown_LogoFace", 0.0, -0.236, 7.90, 1.24, 0.547, M_LOGO_ALPHA, "-Y")

# ===========================================================================
# 6. STATIC BATCHING BY MATERIAL (Optimal draw calls for 20-player Three.js)
# ===========================================================================
by_mat = {}
for obj in created_objects:
    mat_name = obj.data.materials[0].name
    by_mat.setdefault(mat_name, []).append(obj)

batched = []
for mat_name, objs in sorted(by_mat.items()):
    if len(objs) == 1:
        objs[0].name = f"CGV_Batch_{mat_name}"
        batched.append(objs[0])
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = f"CGV_Batch_{mat_name}"
    batched.append(joined)

# Apply transforms and save .blend + export optimized GLB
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
print(f"Exported CGV Cinemas Exterior GLB -> {GLB_OUT}")
print(f"Batched meshes: {len(batched)}, approx tris: {total_tris}, size: {os.path.getsize(GLB_OUT)/1024:.1f} KB")
