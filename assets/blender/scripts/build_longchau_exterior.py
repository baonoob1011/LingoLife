"""
Headless Blender 5.2 script to build the authentic FPT Long Chau Pharmacy exterior
for LifeLingo 3D (EXTERIOR ONLY) matching the exact footprint of pharmacy-exterior.glb:
  glTF local bounds: X in [-4.42, 4.42], Y in [0, 8.445], Z in [-10.239, 1.262]
  (Blender Z-up:     X in [-4.42, 4.42], Y in [-1.262, 10.239], Z in [0, 8.445])
  Front storefront facade sits at Blender Y = 0.0 facing -Y (glTF +Z toward Maple Street).

Uses authentic official FPT Long Chau SVG/PNG textures rendered from:
  assets/brands/longchau/logo/longchau.svg (source: nhathuoclongchau.com.vn via Wikimedia Commons)

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_longchau_exterior.py
"""

import math
import os
import bpy
import bmesh

BRAND_DIR = os.path.abspath("assets/brands/longchau")
LOGO_PNG = os.path.join(BRAND_DIR, "logo", "longchau-1024.png")
SIGN_PNG = os.path.join(BRAND_DIR, "textures", "storefront-sign.png")
DECAL_PNG = os.path.join(BRAND_DIR, "textures", "window-decals.png")
POSTER_PNG = os.path.join(BRAND_DIR, "textures", "promotional-poster.png")
PRODUCTS_PNG = os.path.join(BRAND_DIR, "textures", "window-products.png")
UPPER_GLASS_PNG = os.path.join(BRAND_DIR, "textures", "upper-window-glass.png")

OUT_DIR = os.path.abspath("assets/blender/buildings")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/previews/pharmacy-exterior.glb")
BLEND_OUT = os.path.join(OUT_DIR, "LongChau_Exterior.blend")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_pbr_mat(
    name,
    hex_color,
    roughness=0.5,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(
    name,
    image_path,
    roughness=0.32,
    metallic=0.0,
    emissive_strength=0.55,
    transparent=False,
):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Required brand texture missing: {image_path}")
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()
    tex.image = img
    tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    if transparent:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "BLEND"
    return mat


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
        bm.to_mesh(obj.data)
        bm.free()
    obj.data.materials.append(mat)
    return obj


def add_atlas_box(name, cx, cy, cz, sx, sy, sz, mat, tile_col, tile_row, cols=4, rows=2):
    """Add a 3D product packaging box whose faces UV-map to one tile in the shared packaging atlas."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)

    u0 = tile_col / cols + 0.008
    u1 = (tile_col + 1) / cols - 0.008
    # Blender UV v=0 is bottom of image, row=0 is top row in our HTML grid
    v1 = 1.0 - (tile_row / rows) - 0.008
    v0 = 1.0 - ((tile_row + 1) / rows) + 0.008

    mesh = obj.data
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        loops = list(poly.loop_indices)
        if len(loops) == 4:
            # Map quad cleanly upright
            coords = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            for li, uv in zip(loops, coords):
                uv_layer[li].uv = uv
    obj.data.materials.append(mat)
    return obj


def add_sign_plane(name, cx, cy, cz, w, h, mat, facing="-Y"):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    if facing == "-Y":
        obj.rotation_euler = (math.pi / 2, 0, 0)
    elif facing == "+X":
        obj.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    elif facing == "-X":
        obj.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    elif facing == "+Y":
        obj.rotation_euler = (math.pi / 2, 0, math.pi)
    obj.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, cx, cy, cz, radius, depth, verts, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=(cx, cy, cz), rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    obj.data.materials.append(mat)
    return obj


def build_longchau_exterior():
    clear_scene()

    # Official FPT Long Chau PBR Materials
    m_lc_blue = make_pbr_mat("LC_BrandBlue", "#1250DC", roughness=0.34, metallic=0.18)
    m_lc_deep = make_pbr_mat("LC_DeepBlue", "#0A369D", roughness=0.38, metallic=0.22)
    m_lc_sky = make_pbr_mat("LC_SkyAccent", "#91CAFF", roughness=0.30, metallic=0.10)
    m_white = make_pbr_mat("LC_WhitePanel", "#F5F8FC", roughness=0.42, metallic=0.05)
    m_clean_wall = make_pbr_mat("LC_SideWall", "#E8EEF5", roughness=0.72)
    m_aluminum = make_pbr_mat("LC_Aluminum", "#C8D3DF", roughness=0.26, metallic=0.78)
    m_dark_alum = make_pbr_mat("LC_DarkAluminum", "#2B3C52", roughness=0.32, metallic=0.68)
    m_floor = make_pbr_mat("LC_EntranceFloor", "#DCE5F0", roughness=0.55)
    m_roof = make_pbr_mat("LC_Roof", "#4A5668", roughness=0.86)
    m_balcony_glass = make_pbr_mat(
        "LC_BalconyGlass", "#B8DCF8", roughness=0.10, metallic=0.05, alpha=0.42
    )
    m_fpt_orange = make_pbr_mat("LC_FptOrange", "#F37021", roughness=0.35)
    m_fpt_green = make_pbr_mat("LC_FptGreen", "#51B848", roughness=0.35)
    m_bottle_white = make_pbr_mat("LC_BottleWhite", "#FFFFFF", roughness=0.25)

    # Emissive architectural lighting (no extra dynamic lights!)
    m_led_white = make_pbr_mat(
        "LC_LEDWhite", "#FFFFFF", roughness=0.18, emission_hex="#F0F7FF", emission_strength=2.2
    )
    m_led_blue = make_pbr_mat(
        "LC_LEDBlue", "#91CAFF", roughness=0.20, emission_hex="#3B82F6", emission_strength=1.8
    )

    # Shared Authentic Brand Texture Materials (single texture reused across all instances!)
    m_logo = make_textured_mat(
        "LC_AuthenticLogo", LOGO_PNG, roughness=0.25, emissive_strength=0.72, transparent=True
    )
    m_main_sign = make_textured_mat(
        "LC_MainSign", SIGN_PNG, roughness=0.28, emissive_strength=0.62
    )
    m_decals = make_textured_mat(
        "LC_EntranceDecal", DECAL_PNG, roughness=0.32, emissive_strength=0.38
    )
    m_poster = make_textured_mat(
        "LC_PromoPoster", POSTER_PNG, roughness=0.36, emissive_strength=0.34
    )
    m_products = make_textured_mat(
        "LC_ProductAtlas", PRODUCTS_PNG, roughness=0.38, emissive_strength=0.18
    )
    m_upper_glass = make_textured_mat(
        "LC_UpperWindowGlass", UPPER_GLASS_PNG, roughness=0.12, metallic=0.08, emissive_strength=0.52
    )
    m_shelf_back = make_pbr_mat(
        "LC_ShelfBack", "#F5F9FF", roughness=0.40, emission_hex="#E6F2FF", emission_strength=0.32
    )

    # -------------------------------------------------------------------------
    # 1. Main Building Shell (strictly inside X in [-4.42, 4.42], Y in [0, 10.239], Z in [0, 8.44])
    # -------------------------------------------------------------------------
    add_box("LC_RearWall", 0.0, 10.04, 4.08, 8.84, 0.39, 8.16, m_clean_wall)
    add_box("LC_LeftWall", -4.24, 5.12, 4.08, 0.36, 10.22, 8.16, m_clean_wall)
    add_box("LC_RightWall", 4.24, 5.12, 4.08, 0.36, 10.22, 8.16, m_clean_wall)
    add_box("LC_RoofSlab", 0.0, 5.12, 8.06, 8.84, 10.22, 0.28, m_roof)
    # Modern royal-blue commercial parapet & brushed aluminum coping
    add_box("LC_ParapetFront", 0.0, 0.14, 8.24, 8.84, 0.32, 0.36, m_lc_blue, bevel=0.02)
    add_box("LC_ParapetCap", 0.0, 0.12, 8.42, 8.84, 0.36, 0.05, m_aluminum)
    add_box("LC_ParapetLED", 0.0, -0.04, 8.07, 8.40, 0.04, 0.03, m_led_blue)
    add_box("LC_HVAC", -1.8, 6.2, 8.32, 1.5, 1.2, 0.24, m_aluminum)

    # -------------------------------------------------------------------------
    # 2. Ground-Floor Modern FPT Long Chau Storefront (Z = 0.0 .. 3.04)
    #    Central doorway X in [-0.92, +0.92], Z in [0, 2.66] stays completely open
    #    for Entrances.tsx sliding glass doors!
    # -------------------------------------------------------------------------
    # Clean entrance floor threshold pad
    add_box("LC_EntrancePad", 0.0, -0.05, 0.015, 2.24, 0.78, 0.03, m_floor)
    add_box("LC_EntranceStrip", 0.0, -0.43, 0.02, 2.24, 0.05, 0.035, m_lc_blue)

    # Crisp white architectural lower wall plinths under left & right display windows (Z = 0..0.68)
    for side, cx in (("Left", -2.56), ("Right", 2.56)):
        add_box(f"LC_BaseTrim_{side}", cx, -0.02, 0.07, 3.04, 0.26, 0.14, m_lc_deep)
        add_box(f"LC_PlinthWhite_{side}", cx, 0.0, 0.41, 3.02, 0.24, 0.54, m_white, bevel=0.015)
        add_box(f"LC_WinSill_{side}", cx, -0.03, 0.69, 3.04, 0.24, 0.06, m_aluminum)

    # Full-height signature royal-blue architectural corner piers (X = +-4.18) with FPT accent stripe
    for side, px in (("Left", -4.18), ("Right", 4.18)):
        add_box(f"LC_CornerPier_{side}", px, 0.02, 4.06, 0.48, 0.34, 8.12, m_lc_blue, bevel=0.02)
        # Subtle white vertical channel reveal
        inner_x = px + (0.22 if px < 0 else -0.22)
        add_box(f"LC_PierReveal_{side}", inner_x, -0.14, 4.06, 0.04, 0.06, 7.92, m_white)
        # Subtle FPT tri-color vertical brand accent near ground pier top
        add_box(f"LC_FptBarBlue_{side}", px - 0.08, -0.16, 2.74, 0.06, 0.03, 0.22, m_lc_deep)
        add_box(f"LC_FptBarOrange_{side}", px, -0.16, 2.74, 0.06, 0.03, 0.22, m_fpt_orange)
        add_box(f"LC_FptBarGreen_{side}", px + 0.08, -0.16, 2.74, 0.06, 0.03, 0.22, m_fpt_green)

    # Modern blue & aluminum entrance portal framing the glass sliding doors (X = +-0.98)
    for side, dx in (("Left", -1.00), ("Right", 1.00)):
        add_box(f"LC_DoorPier_{side}", dx, -0.04, 1.44, 0.18, 0.30, 2.88, m_lc_blue, bevel=0.015)
        add_box(f"LC_DoorAlum_{side}", dx + (0.10 if dx < 0 else -0.10), -0.06, 1.38, 0.04, 0.18, 2.76, m_aluminum)

    # Door header transom & clean illuminated entrance header strip
    add_box("LC_DoorHeader", 0.0, -0.04, 2.76, 2.18, 0.24, 0.24, m_lc_blue, bevel=0.015)
    add_box("LC_DoorHeaderTrim", 0.0, -0.15, 2.66, 2.02, 0.06, 0.04, m_aluminum)
    add_box("LC_DoorHeaderLED", 0.0, -0.16, 2.63, 1.88, 0.04, 0.025, m_led_white)

    # Wide storefront aluminum window frames & slim vertical mullions (Left & Right bays)
    for side, cx in (("Left", -2.56), ("Right", 2.56)):
        add_box(f"LC_WinTop_{side}", cx, -0.02, 2.78, 3.04, 0.22, 0.22, m_white)
        add_box(f"LC_WinTopAlum_{side}", cx, -0.04, 2.65, 3.00, 0.14, 0.05, m_aluminum)
        add_box(f"LC_WinMullion_{side}", cx, -0.03, 1.67, 0.055, 0.10, 1.94, m_aluminum)

    # -------------------------------------------------------------------------
    # 3. Premium Cantilevered Entrance Canopy + Clean White Soffit + Cool-White LED
    #    (Z = 2.86..3.04, Y in [-0.94, 0.0], zero striped awnings!)
    # -------------------------------------------------------------------------
    add_box("LC_CanopyBody", 0.0, -0.46, 2.97, 8.76, 0.96, 0.14, m_lc_deep, bevel=0.02)
    add_box("LC_CanopyFrontTrim", 0.0, -0.94, 2.97, 8.78, 0.05, 0.15, m_aluminum)
    add_box("LC_CanopySoffit", 0.0, -0.46, 2.89, 8.64, 0.88, 0.03, m_white)
    add_box("LC_CanopyLED", 0.0, -0.78, 2.875, 8.40, 0.05, 0.02, m_led_white)

    # -------------------------------------------------------------------------
    # 4. Main Illuminated FPT LONG CHAU Storefront Fascia Sign (Z = 3.04..4.42)
    #    storefront-sign.png is 2048x384 (exact aspect 5.3333)
    #    Sign plane: w = 7.4667m, h = 1.40m? Keep height = 1.24m -> w = 6.613m (or h=1.32m -> w=7.04m)
    #    Wait: full fascia width is 8.76m! Let's make sign h = 1.32m, w = 7.04m (exact 2048:384!)
    #    framed seamlessly on matching #1250DC royal-blue aluminum composite cladding!
    # -------------------------------------------------------------------------
    add_box("LC_FasciaPanel", 0.0, -0.10, 3.74, 8.80, 0.34, 1.40, m_lc_blue, bevel=0.02)
    add_box("LC_FasciaTopTrim", 0.0, -0.26, 4.44, 8.82, 0.06, 0.05, m_lc_sky)
    add_box("LC_FasciaBotTrim", 0.0, -0.26, 3.05, 8.82, 0.06, 0.06, m_white)
    # Exact 2048:384 (5.3333:1) aspect ratio -> 7.36m x 1.38m!
    add_sign_plane("LC_MainStorefrontSign", 0.0, -0.285, 3.74, 7.36, 1.38, m_main_sign, facing="-Y")

    # -------------------------------------------------------------------------
    # 5. Coordinated Upper-Floor Commercial Architecture (Z = 4.46..8.06)
    #    Clean white composite facade + royal-blue vertical pilasters + reflective glass
    #    + integrated modern glass-and-aluminum balcony!
    # -------------------------------------------------------------------------
    add_box("LC_UpperFacade", 0.0, 0.14, 6.26, 8.80, 0.30, 3.60, m_white)
    # Coordinated royal-blue vertical pilasters dividing the upper commercial bays
    for idx, px in enumerate((-2.16, 0.0, 2.16)):
        add_box(f"LC_UpperPilaster_{idx}", px, -0.02, 6.26, 0.22, 0.10, 3.54, m_lc_blue)
    # Horizontal blue architectural header band at top of upper floor (Z = 7.30..8.04)
    add_box("LC_UpperHeaderBand", 0.0, -0.04, 7.66, 8.76, 0.12, 0.72, m_lc_deep, bevel=0.015)
    # Crown authentic FPT Long Chau logo centered on upper header band (exact 1024:224 = 4.5714 ratio)
    add_sign_plane("LC_CrownLogo", 0.0, -0.115, 7.66, 2.56, 0.56, m_logo, facing="-Y")

    # 4 Modern Reflective Commercial Upper-Floor Windows (bright sky reflection, NEVER black!)
    for wi, wx in enumerate((-3.16, -1.08, 1.08, 3.16)):
        add_box(f"LC_UpWinFrame_{wi}", wx, -0.01, 6.08, 1.54, 0.12, 1.98, m_dark_alum)
        add_sign_plane(f"LC_UpWinGlass_{wi}", wx, -0.078, 6.08, 1.40, 1.84, m_upper_glass, facing="-Y")
        # Clean silver aluminum mullions
        add_box(f"LC_UpWinMullionV_{wi}", wx, -0.095, 6.08, 0.04, 0.035, 1.86, m_aluminum)
        add_box(f"LC_UpWinMullionH_{wi}", wx, -0.095, 6.08, 1.42, 0.035, 0.04, m_aluminum)
        add_box(f"LC_UpWinSill_{wi}", wx, -0.06, 5.06, 1.62, 0.14, 0.07, m_aluminum)

    # Visually Integrated Modern Commercial Balcony (retaining original balcony footprint in Long Chau style)
    add_box("LC_BalconySlab", 0.0, -0.24, 4.86, 8.36, 0.48, 0.12, m_white, bevel=0.015)
    add_box("LC_BalconyEdgeTrim", 0.0, -0.48, 4.86, 8.38, 0.04, 0.13, m_lc_blue)
    add_box("LC_BalconyRailTop", 0.0, -0.45, 5.66, 8.34, 0.05, 0.05, m_aluminum)
    add_box("LC_BalconyGlass", 0.0, -0.45, 5.28, 8.26, 0.025, 0.72, m_balcony_glass)
    for bi, bx in enumerate((-4.12, -2.06, 0.0, 2.06, 4.12)):
        add_box(f"LC_BalconyPost_{bi}", bx, -0.45, 5.28, 0.05, 0.05, 0.80, m_dark_alum)

    # -------------------------------------------------------------------------
    # 6. Double-Sided Projecting Illuminated FPT Long Chau Blade Sign (Right Corner)
    #    Uses shared LC_AuthenticLogo material at exact 1024:224 aspect ratio!
    # -------------------------------------------------------------------------
    add_box("LC_BladeBracketTop", 4.30, -0.44, 4.86, 0.06, 0.68, 0.05, m_dark_alum)
    add_box("LC_BladeBracketBot", 4.30, -0.44, 4.46, 0.06, 0.68, 0.05, m_dark_alum)
    add_box("LC_BladeBox", 4.30, -0.78, 4.66, 0.12, 1.24, 0.36, m_lc_blue, bevel=0.015)
    # Exact 1024:224 (4.5714) ratio -> 1.14m x 0.25m on both +X and -X faces
    add_sign_plane("LC_BladeLogoR", 4.37, -0.78, 4.66, 1.14, 0.25, m_logo, facing="+X")
    add_sign_plane("LC_BladeLogoL", 4.23, -0.78, 4.66, 1.14, 0.25, m_logo, facing="-X")

    # -------------------------------------------------------------------------
    # 7. Exterior Promotional Posters & Entrance Service/Hours Panel
    #    - promotional-poster.png: 512x768 (aspect 2:3) -> 0.56m x 0.84m
    #    - window-decals.png: 1024x512 (aspect 2:1) -> 0.96m x 0.48m
    # -------------------------------------------------------------------------
    # Left & Right promotional poster lightboxes mounted cleanly on outer window piers
    for side, px in (("Left", -3.65), ("Right", 3.65)):
        add_box(f"LC_PosterFrame_{side}", px, -0.05, 1.62, 0.62, 0.06, 0.90, m_lc_deep, bevel=0.01)
        add_sign_plane(f"LC_PosterFace_{side}", px, -0.088, 1.62, 0.56, 0.84, m_poster, facing="-Y")

    # Entrance Opening Hours & Pharmacy Services Panel (right beside entrance on lower right window bay)
    add_box("LC_DecalFrame", 1.68, -0.05, 1.72, 1.02, 0.05, 0.54, m_aluminum)
    add_sign_plane("LC_DecalFace", 1.68, -0.082, 1.72, 0.96, 0.48, m_decals, facing="-Y")

    # -------------------------------------------------------------------------
    # 8. Lightweight Exterior-Facing Pharmacy Window Displays
    #    (Placed at Blender Y in [0.22, 0.62], right behind the transparent display glass,
    #     well in front of previews/pharmacy.glb at Y >= 0.875 — zero interior changes!)
    # -------------------------------------------------------------------------
    for side_idx, (side, cx) in enumerate((("Left", -2.28), ("Right", 2.48))):
        # Clean white pharmacy display shelving unit (3 tiers)
        shelf_w = 1.92
        add_box(f"LC_ShelfBack_{side}", cx, 0.62, 1.42, shelf_w, 0.04, 1.44, m_shelf_back)
        add_box(f"LC_ShelfHeader_{side}", cx, 0.46, 2.18, shelf_w, 0.34, 0.12, m_lc_blue)
        for tier_i, tz in enumerate((0.76, 1.24, 1.72)):
            add_box(f"LC_ShelfBoard_{side}_{tier_i}", cx, 0.44, tz, shelf_w, 0.36, 0.035, m_white)
            # Subtle emissive under-shelf retail light bar
            add_box(f"LC_ShelfLED_{side}_{tier_i}", cx, 0.30, tz + 0.44, shelf_w - 0.12, 0.02, 0.015, m_led_white)

        # Tier 0 (Z=0.76): Medical equipment boxes & First Aid kits (atlas tiles 2, 3, 7)
        for bi, (dx, sx, sz, col, row) in enumerate(
            [
                (-0.68, 0.28, 0.24, 2, 0),  # First Aid Kit
                (-0.34, 0.26, 0.28, 7, 1),  # Home Health Monitor
                (0.02, 0.24, 0.24, 3, 0),   # Digital Thermometer
                (0.36, 0.28, 0.24, 2, 0),   # First Aid Kit
                (0.68, 0.24, 0.28, 7, 1),   # Blood Pressure Monitor
            ]
        ):
            add_atlas_box(
                f"LC_BoxT0_{side}_{bi}",
                cx + dx,
                0.42,
                0.78 + sz / 2,
                sx,
                0.16,
                sz,
                m_products,
                col,
                row,
            )

        # Tier 1 (Z=1.24): Medicine & Wellness Packaging Boxes (atlas tiles 0, 1, 5, 6)
        for bi, (dx, sx, sz, col, row) in enumerate(
            [
                (-0.70, 0.20, 0.26, 0, 0),  # Vitamin C box
                (-0.44, 0.20, 0.26, 1, 0),  # Omega-3 box
                (-0.18, 0.22, 0.24, 5, 1),  # Multivitamin box
                (0.10, 0.20, 0.26, 6, 1),   # Herbal Wellness box
                (0.38, 0.22, 0.26, 1, 0),   # Omega-3 box
                (0.66, 0.20, 0.26, 0, 0),   # Vitamin C box
            ]
        ):
            add_atlas_box(
                f"LC_BoxT1_{side}_{bi}",
                cx + dx,
                0.42,
                1.26 + sz / 2,
                sx,
                0.14,
                sz,
                m_products,
                col,
                row,
            )

        # Tier 2 (Z=1.72): Vitamin Bottles & Personal Care Bottles (cylinders with caps + textured boxes)
        for bi, (dx, cap_mat) in enumerate(
            [
                (-0.66, m_fpt_orange),
                (-0.42, m_lc_blue),
                (-0.18, m_fpt_green),
                (0.06, m_lc_blue),
                (0.30, m_fpt_orange),
                (0.56, m_lc_deep),
            ]
        ):
            add_cylinder(
                f"LC_VitBottle_{side}_{bi}", cx + dx, 0.42, 1.85, 0.055, 0.22, 12, m_bottle_white
            )
            add_cylinder(
                f"LC_VitLabel_{side}_{bi}", cx + dx, 0.42, 1.84, 0.057, 0.11, 12, cap_mat
            )
            add_cylinder(
                f"LC_VitCap_{side}_{bi}", cx + dx, 0.42, 1.98, 0.042, 0.045, 12, cap_mat
            )

    # Save editable Blender source (unjoined objects)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Static-batch all meshes by material for minimal Three.js draw calls (1 draw call per material!)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = "LongChau_Exterior"

    # Export optimized GLB
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported FPT Long Chau exterior GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_longchau_exterior()
