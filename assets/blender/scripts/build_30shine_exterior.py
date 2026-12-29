"""
Headless Blender 5.2 script to build the modern 30Shine Men's Hair Salon exterior
for LifeLingo 3D (EXTERIOR ONLY) matching the exact footprint of barber-shop-exterior.glb:
  glTF local bounds: X in [-3.62, 3.62], Y in [0, 8.445], Z in [-10.239, 1.262]
  (Blender Z-up:     X in [-3.62, 3.62], Y in [-1.262, 10.239], Z in [0, 8.445])
  Front facade at Blender Y = 0.0 facing -Y (glTF +Z, rotated 180° by side=1 toward Maple Street).

Uses authentic unmodified official 30Shine logo from https://30shine.com/logo-new.png
packed via assets/brands/30shine/textures/.

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_30shine_exterior.py
"""

import math
import os
import bpy
import bmesh

BRAND_DIR = os.path.abspath("assets/brands/30shine")
SIGN_PNG = os.path.join(BRAND_DIR, "textures", "storefront-sign.png")
SERVICE_PNG = os.path.join(BRAND_DIR, "textures", "service-board.png")
POSTER_PNG = os.path.join(BRAND_DIR, "textures", "hairstyle-poster.png")
DECAL_PNG = os.path.join(BRAND_DIR, "textures", "entrance-decal.png")
PRODUCTS_PNG = os.path.join(BRAND_DIR, "textures", "salon-products.png")
UPPER_GLASS_PNG = os.path.join(BRAND_DIR, "textures", "upper-window-glass.png")

OUT_DIR = os.path.abspath("assets/blender/buildings")
BLEND_OUT = os.path.join(OUT_DIR, "30Shine_Exterior.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/previews/barber-shop-exterior.glb")
SIDE_EDGE_CLEARANCE = 0.006
FASCIA_SIDE_CLEARANCE = 0.012
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
        alpha,
    )


def make_pbr_mat(
    name,
    hex_color,
    roughness=0.45,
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


def make_textured_mat(name, image_path, roughness=0.30, metallic=0.0, emissive_strength=0.55):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing required 30Shine texture: {image_path}")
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
    return mat


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def remove_horizontal_cap(obj, z, normal_z):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    faces = [
        face
        for face in bm.faces
        if abs(face.normal.z - normal_z) < 1e-5
        and abs(face.calc_center_median().z - z) < 1e-5
    ]
    if not faces:
        bm.free()
        raise RuntimeError(f"Could not find cap face on {obj.name} at z={z}")
    bmesh.ops.delete(bm, geom=faces, context="FACES_ONLY")
    bm.to_mesh(obj.data)
    bm.free()


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0, rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz), rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    if bevel > 0.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
        bm.to_mesh(obj.data)
        bm.free()
    if smooth:
        set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, cx, cy, cz, radius, depth, verts, mat, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=(cx, cy, cz), rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    if smooth:
        set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_atlas_box(name, cx, cy, cz, sx, sy, sz, mat, tile_col, tile_row, cols=4, rows=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    u0 = tile_col / cols + 0.01
    u1 = (tile_col + 1) / cols - 0.01
    v1 = 1.0 - (tile_row / rows) - 0.01
    v0 = 1.0 - ((tile_row + 1) / rows) + 0.01
    uv_layer = obj.data.uv_layers.active.data
    for poly in obj.data.polygons:
        loops = list(poly.loop_indices)
        if len(loops) == 4:
            for li, uv in zip(loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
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
    obj.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def build_barber_chair(prefix, cx, cy, m_leather, m_chrome, m_black):
    """Build a recognizable hydraulic men's barber chair facing -Y (toward the street window)."""
    # Heavy circular chrome hydraulic base + pedestal
    add_cyl(f"{prefix}_Base", cx, cy, 0.03, 0.24, 0.04, 16, m_chrome)
    add_cyl(f"{prefix}_Stem", cx, cy, 0.24, 0.045, 0.40, 12, m_chrome)
    # Padded black leather seat & angled backrest
    add_box(f"{prefix}_Seat", cx, cy, 0.48, 0.44, 0.42, 0.11, m_leather, bevel=0.025, smooth=True)
    add_box(f"{prefix}_Back", cx, cy + 0.19, 0.78, 0.42, 0.11, 0.50, m_leather, bevel=0.025, rot=(0.14, 0, 0), smooth=True)
    add_box(f"{prefix}_Headrest", cx, cy + 0.23, 1.12, 0.22, 0.09, 0.15, m_leather, bevel=0.02, smooth=True)
    # Brushed chrome armrests & footrest bar
    for side in (-1, 1):
        add_box(f"{prefix}_Arm_{side}", cx + side * 0.23, cy, 0.64, 0.045, 0.36, 0.045, m_chrome, bevel=0.008)
    add_box(f"{prefix}_Footrest", cx, cy - 0.24, 0.22, 0.32, 0.08, 0.03, m_chrome)


def build_30shine_exterior():
    clear_scene()

    # Premium 30Shine Black, White & Royal-Blue Architectural PBR Materials
    m_black = make_pbr_mat("S30_MatteBlack", "#12151A", roughness=0.38, metallic=0.22)
    m_charcoal = make_pbr_mat("S30_Charcoal", "#1E232B", roughness=0.46, metallic=0.15)
    m_royal = make_pbr_mat("S30_RoyalBlue", "#15397F", roughness=0.34, metallic=0.18)
    m_white = make_pbr_mat("S30_WhitePanel", "#F3F5F8", roughness=0.42, metallic=0.05)
    m_side = make_pbr_mat("S30_SideWall", "#E5E9EF", roughness=0.72)
    m_alum = make_pbr_mat("S30_BrushedAlum", "#C8D1DC", roughness=0.24, metallic=0.82)
    m_chrome = make_pbr_mat("S30_Chrome", "#DFE6EE", roughness=0.14, metallic=0.92)
    m_floor = make_pbr_mat("S30_EntranceTile", "#2A303A", roughness=0.45)
    m_roof = make_pbr_mat("S30_Roof", "#3A424D", roughness=0.86)
    m_leather = make_pbr_mat("S30_LeatherBlack", "#181B20", roughness=0.48)
    m_ceramic = make_pbr_mat("S30_CeramicWhite", "#FFFFFF", roughness=0.18)
    m_mirror = make_pbr_mat("S30_MirrorGlass", "#DCE8F2", roughness=0.06, metallic=0.88, emission_hex="#EBF5FF", emission_strength=0.28)
    m_balcony_glass = make_pbr_mat("S30_BalconyGlass", "#243447", roughness=0.10, metallic=0.12, alpha=0.46)
    m_salon_back = make_pbr_mat("S30_SalonBackWall", "#F6F8FB", roughness=0.40, emission_hex="#EEF4FF", emission_strength=0.36)
    m_skin = make_pbr_mat("S30_BarberSkin", "#E2B28B", roughness=0.68)
    m_hair = make_pbr_mat("S30_BarberHair", "#1A1716", roughness=0.72)

    # Emissive Architectural & Mirror LED Strips (zero dynamic lights!)
    m_led_white = make_pbr_mat("S30_LEDWhite", "#FFFFFF", roughness=0.16, emission_hex="#FFF9EC", emission_strength=2.4)
    m_led_blue = make_pbr_mat("S30_LEDBlue", "#A0C9EB", roughness=0.18, emission_hex="#4A8FE7", emission_strength=1.9)

    # Authentic Brand Textures (never redrawn!)
    m_main_sign = make_textured_mat("S30_MainSign", SIGN_PNG, roughness=0.26, emissive_strength=0.68)
    m_service = make_textured_mat("S30_ServiceBoard", SERVICE_PNG, roughness=0.32, emissive_strength=0.42)
    m_poster = make_textured_mat("S30_HairstylePoster", POSTER_PNG, roughness=0.34, emissive_strength=0.38)
    m_decal = make_textured_mat("S30_EntranceDecal", DECAL_PNG, roughness=0.32, emissive_strength=0.42)
    m_products = make_textured_mat("S30_ProductAtlas", PRODUCTS_PNG, roughness=0.36, emissive_strength=0.22)
    m_upper_glass = make_textured_mat("S30_UpperGlass", UPPER_GLASS_PNG, roughness=0.12, metallic=0.08, emissive_strength=0.52)

    # -------------------------------------------------------------------------
    # 1. Main Building Shell (strictly inside X in [-3.62, 3.62], Y in [0, 10.239], Z in [0, 8.445])
    # -------------------------------------------------------------------------
    add_box("S30_RearWall", 0.0, 10.04, 4.08, 7.24, 0.39, 8.16, m_side)
    add_box("S30_LeftWall", -3.44, 5.12, 4.08, 0.36, 10.22, 8.16, m_side)
    add_box("S30_RightWall", 3.44, 5.12, 4.08, 0.36, 10.22, 8.16, m_side)
    add_box(
        "S30_RoofSlab",
        0.0,
        5.12,
        8.06,
        7.24 - 2 * SIDE_EDGE_CLEARANCE,
        10.22,
        0.28,
        m_roof,
    )
    # Premium matte-black architectural parapet & silver aluminum coping
    add_box(
        "S30_Parapet",
        0.0,
        0.14,
        8.24,
        7.24 - 2 * FASCIA_SIDE_CLEARANCE,
        0.32,
        0.36,
        m_black,
        bevel=0.02,
    )
    add_box("S30_ParapetCap", 0.0, 0.12, 8.42, 7.24, 0.36, 0.05, m_alum)
    add_box("S30_ParapetLED", 0.0, -0.04, 8.06, 6.84, 0.04, 0.03, m_led_blue)
    add_box("S30_HVAC", 1.2, 6.0, 8.32, 1.3, 1.1, 0.24, m_alum)

    # -------------------------------------------------------------------------
    # 2. Ground-Floor Modern 30Shine Black & White Storefront (Z = 0.0..3.04)
    #    Doorway X in [-0.90, +0.90], Z in [0, 2.66] stays open for Entrances.tsx!
    # -------------------------------------------------------------------------
    # Modern dark-stone entrance threshold pad
    add_box("S30_EntrancePad", 0.0, -0.05, 0.015, 2.16, 0.78, 0.03, m_floor)
    add_box("S30_EntranceStrip", 0.0, -0.43, 0.02, 2.16, 0.045, 0.035, m_royal)

    # Floor-to-ceiling low architectural plinths (very low 0.30m dark aluminum base so windows feel expansive!)
    for side, cx in (("Left", -2.14), ("Right", 2.14)):
        add_box(f"S30_BasePlinth_{side}", cx, 0.0, 0.15, 2.26, 0.22, 0.30, m_black, bevel=0.012)
        add_box(f"S30_WinSill_{side}", cx, -0.02, 0.32, 2.26, 0.20, 0.045, m_alum)
        add_box(f"S30_WinTop_{side}", cx, -0.02, 2.74, 2.26, 0.20, 0.18, m_black)
        add_box(f"S30_WinTopAlum_{side}", cx, -0.04, 2.64, 2.24, 0.12, 0.04, m_alum)
        add_box(f"S30_WinMullion_{side}", cx, -0.02, 1.48, 0.045, 0.08, 2.30, m_black)

    # Near-full-height matte-black architectural corner piers with brushed aluminum vertical trim & LED strip
    for side, px in (("Left", -3.40), ("Right", 3.40)):
        px += math.copysign(SIDE_EDGE_CLEARANCE, px)
        pier = add_box(
            f"S30_CornerPier_{side}", px, 0.02, 4.057, 0.44, 0.34, 8.114, m_black, bevel=0.02
        )
        remove_horizontal_cap(pier, 0.0, -1.0)
        inner_x = px + (0.20 if px < 0 else -0.20)
        add_box(f"S30_PierTrim_{side}", inner_x, -0.14, 4.06, 0.04, 0.05, 7.90, m_alum)
        add_box(f"S30_PierLED_{side}", px, -0.16, 1.65, 0.035, 0.025, 2.20, m_led_white)

    # Sleek modern black & aluminum entrance portal (X = +-0.96)
    for side, dx in (("Left", -0.96), ("Right", 0.96)):
        add_box(f"S30_DoorPier_{side}", dx, -0.04, 1.44, 0.16, 0.28, 2.88, m_black, bevel=0.012)
        add_box(f"S30_DoorAlum_{side}", dx + (0.09 if dx < 0 else -0.09), -0.06, 1.38, 0.035, 0.16, 2.76, m_alum)
    add_box("S30_DoorHeader", 0.0, -0.04, 2.76, 2.08, 0.24, 0.22, m_black, bevel=0.015)
    add_box("S30_DoorLED", 0.0, -0.16, 2.64, 1.84, 0.04, 0.025, m_led_white)

    # -------------------------------------------------------------------------
    # 3. Modern Cantilevered Entrance Canopy + Warm-White LED Soffit (Zero Striped Awnings!)
    # -------------------------------------------------------------------------
    add_box("S30_CanopyBody", 0.0, -0.44, 2.97, 7.16, 0.92, 0.13, m_black, bevel=0.02)
    add_box("S30_CanopyEdge", 0.0, -0.90, 2.97, 7.18, 0.045, 0.14, m_alum)
    add_box("S30_CanopySoffit", 0.0, -0.44, 2.90, 7.04, 0.84, 0.025, m_white)
    add_box("S30_CanopyLED", 0.0, -0.76, 2.885, 6.80, 0.045, 0.02, m_led_white)

    # -------------------------------------------------------------------------
    # 4. Illuminated 30SHINE Main Storefront Signage Fascia (Z = 3.04..4.34)
    #    storefront-sign.png is 2048x384 (exact 5.3333:1) -> 6.40m x 1.20m
    # -------------------------------------------------------------------------
    add_box("S30_FasciaPanel", 0.0, -0.10, 3.69, 7.20, 0.34, 1.30, m_black, bevel=0.02)
    add_box("S30_FasciaTopTrim", 0.0, -0.27, 4.34, 7.22, 0.05, 0.04, m_white)
    add_box("S30_FasciaBotTrim", 0.0, -0.27, 3.05, 7.22, 0.05, 0.04, m_royal)
    add_sign_plane("S30_MainSign", 0.0, -0.285, 3.69, 6.40, 1.20, m_main_sign, facing="-Y")

    # -------------------------------------------------------------------------
    # 5. Improved Second-Floor Architecture (Z = 4.36..8.06)
    #    Crisp off-white architectural panels + matte-black window frames +
    #    bright reflective glass (NEVER black!) + premium metal & glass balcony railing!
    # -------------------------------------------------------------------------
    add_box("S30_UpperFacade", 0.0, 0.14, 6.21, 7.20, 0.30, 3.70, m_white)
    # Sleek matte-black vertical geometric ribs between upper bays
    for idx, px in enumerate((-1.14, 1.14)):
        add_box(f"S30_UpperRib_{idx}", px, -0.02, 6.21, 0.16, 0.10, 3.62, m_charcoal)
    # Subtle horizontal architectural fascia accent at top of upper floor
    add_box("S30_UpperTopBand", 0.0, -0.03, 7.66, 7.16, 0.10, 0.54, m_charcoal, bevel=0.012)
    add_box("S30_UpperAccentBar", 0.0, -0.09, 7.38, 6.60, 0.03, 0.04, m_royal)

    # 3 Tall Modern Reflective Upper-Floor Windows (glass cleanly in front of frame!)
    for wi, wx in enumerate((-2.22, 0.0, 2.22)):
        add_box(f"S30_UpWinFrame_{wi}", wx, -0.01, 6.06, 1.66, 0.12, 2.02, m_black)
        add_sign_plane(f"S30_UpWinGlass_{wi}", wx, -0.078, 6.06, 1.52, 1.88, m_upper_glass, facing="-Y")
        add_box(f"S30_UpWinMullV_{wi}", wx, -0.095, 6.06, 0.04, 0.035, 1.90, m_black)
        add_box(f"S30_UpWinMullH_{wi}", wx, -0.095, 6.06, 1.54, 0.035, 0.04, m_black)
        add_box(f"S30_UpWinSill_{wi}", wx, -0.06, 5.02, 1.74, 0.14, 0.06, m_alum)

    # Modern Metal & Smoked-Glass Balcony Railing (retaining original balcony footprint)
    add_box("S30_BalconySlab", 0.0, -0.24, 4.82, 6.80, 0.48, 0.12, m_charcoal, bevel=0.015)
    add_box("S30_BalconyTrim", 0.0, -0.48, 4.82, 6.82, 0.04, 0.13, m_alum)
    add_box("S30_BalconyRailTop", 0.0, -0.45, 5.66, 6.78, 0.05, 0.05, m_black)
    add_box("S30_BalconyGlass", 0.0, -0.45, 5.26, 6.70, 0.025, 0.72, m_balcony_glass)
    for bi, bx in enumerate((-3.34, -1.67, 0.0, 1.67, 3.34)):
        add_box(f"S30_BalconyPost_{bi}", bx, -0.45, 5.26, 0.05, 0.05, 0.82, m_black)

    # -------------------------------------------------------------------------
    # 6. Exterior Service Board, Hairstyle Poster & Opening Hours / Reception Decal
    # -------------------------------------------------------------------------
    # Service Board (left window outer frame: 512x768 -> 0.48m x 0.72m, fully clear of corner pier)
    add_box("S30_ServiceFrame", -2.86, -0.04, 1.54, 0.52, 0.05, 0.76, m_black)
    add_sign_plane("S30_ServiceFace", -2.86, -0.072, 1.54, 0.48, 0.72, m_service, facing="-Y")

    # Hairstyle Promotional Poster (right window outer frame: 512x768 -> 0.48m x 0.72m, fully clear of corner pier)
    add_box("S30_PosterFrame", 2.86, -0.04, 1.54, 0.52, 0.05, 0.76, m_black)
    add_sign_plane("S30_PosterFace", 2.86, -0.072, 1.54, 0.48, 0.72, m_poster, facing="-Y")

    # Opening Hours & Reception Decal (beside entrance on right bay: 1024x512 -> 0.84m x 0.42m)
    add_box("S30_DecalFrame", 1.54, -0.04, 1.78, 0.88, 0.04, 0.46, m_black)
    add_sign_plane("S30_DecalFace", 1.54, -0.068, 1.78, 0.84, 0.42, m_decal, facing="-Y")

    # -------------------------------------------------------------------------
    # 7. Lightweight Realistic Men's Hair Salon Window Display Preview
    #    Positioned at Blender Y in [0.22, 0.78] (in front of previews/barber-shop.glb at Y>=0.835!)
    # -------------------------------------------------------------------------
    # Clean bright salon backdrop walls behind left & right window bays
    add_box("S30_SalonBackL", -2.06, 0.78, 1.48, 2.08, 0.04, 2.24, m_salon_back)
    add_box("S30_SalonBackR", 2.06, 0.78, 1.48, 2.08, 0.04, 2.24, m_salon_back)

    # LEFT BAY: 2 Barber Chairs + LED Styling Mirrors + Styling Counter + Tools + Barber NPC Preview
    for ci, cx in enumerate((-2.44, -1.58)):
        # Large vertical LED-framed styling mirror on backdrop
        add_box(f"S30_MirrorFrame_{ci}", cx, 0.74, 1.54, 0.68, 0.04, 1.12, m_black, bevel=0.01)
        add_box(f"S30_MirrorLED_{ci}", cx, 0.725, 1.54, 0.64, 0.02, 1.08, m_led_white)
        add_box(f"S30_MirrorGlass_{ci}", cx, 0.715, 1.54, 0.58, 0.02, 1.02, m_mirror)
        # Styling shelf below mirror with tools (hair dryer, clippers, scissors, comb, wax jars)
        add_box(f"S30_StationShelf_{ci}", cx, 0.64, 0.90, 0.70, 0.22, 0.04, m_black)
        # Hair dryer (barrel + handle)
        add_cyl(f"S30_DryerBarrel_{ci}", cx - 0.18, 0.60, 0.98, 0.026, 0.13, 10, m_black, rot=(0, math.pi / 2, 0.3))
        add_cyl(f"S30_DryerHandle_{ci}", cx - 0.18, 0.60, 0.93, 0.016, 0.08, 8, m_charcoal)
        # Electric hair clipper
        add_box(f"S30_Clipper_{ci}", cx - 0.02, 0.60, 0.94, 0.04, 0.11, 0.03, m_royal, bevel=0.008)
        # Scissors & comb
        add_box(f"S30_Comb_{ci}", cx + 0.10, 0.60, 0.93, 0.11, 0.025, 0.012, m_black)
        add_box(f"S30_Scissors_{ci}", cx + 0.10, 0.56, 0.93, 0.10, 0.02, 0.01, m_chrome, rot=(0, 0, 0.35))
        # Hair wax container & shampoo bottle
        add_cyl(f"S30_WaxJar_{ci}", cx + 0.22, 0.60, 0.95, 0.036, 0.055, 12, m_black)
        add_cyl(f"S30_Shampoo_{ci}", cx - 0.26, 0.64, 1.00, 0.030, 0.16, 12, m_royal)
        # Realistic hydraulic barber chair in front of mirror
        build_barber_chair(f"S30_Chair_{ci}", cx, 0.42, m_leather, m_chrome, m_black)

    # Barber NPC preview standing beside left styling chair in black 30Shine uniform
    add_box("S30_BarberLegs", -2.02, 0.52, 0.42, 0.20, 0.14, 0.84, m_black)
    add_box("S30_BarberTorso", -2.02, 0.52, 1.06, 0.30, 0.18, 0.48, m_charcoal, bevel=0.03, smooth=True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.11, location=(-2.02, 0.52, 1.44))
    b_head = bpy.context.active_object
    set_smooth(b_head)
    b_head.data.materials.append(m_skin)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.116, location=(-2.02, 0.54, 1.48))
    b_hair = bpy.context.active_object
    set_smooth(b_hair)
    b_hair.data.materials.append(m_hair)

    # RIGHT BAY: Hair Washing Station + Waiting Sofa + Reception Desk + Product Display Shelf
    # Hair washing station (reclining chair + white ceramic shampoo bowl + chrome faucet)
    add_box("S30_WashChairBase", 2.48, 0.44, 0.32, 0.46, 0.58, 0.30, m_leather, bevel=0.025, smooth=True)
    add_box("S30_WashChairBack", 2.48, 0.64, 0.60, 0.44, 0.14, 0.44, m_leather, bevel=0.025, rot=(-0.45, 0, 0), smooth=True)
    add_cyl("S30_WashPedestal", 2.48, 0.72, 0.40, 0.12, 0.72, 14, m_black)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.22, location=(2.48, 0.70, 0.82))
    bowl = bpy.context.active_object
    bowl.scale = (1.0, 0.9, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    set_smooth(bowl)
    bowl.data.materials.append(m_ceramic)
    add_cyl("S30_WashFaucet", 2.48, 0.74, 0.96, 0.018, 0.12, 10, m_chrome)

    # Modern Reception Counter + Monitor (inner right bay near entrance)
    add_box("S30_ReceptionDesk", 1.56, 0.52, 0.52, 0.88, 0.34, 0.96, m_black, bevel=0.015)
    add_box("S30_ReceptionTop", 1.56, 0.52, 1.01, 0.92, 0.38, 0.04, m_white)
    add_box("S30_ReceptionLED", 1.56, 0.345, 0.96, 0.82, 0.02, 0.025, m_led_blue)
    add_box("S30_ReceptionMon", 1.56, 0.54, 1.18, 0.30, 0.04, 0.22, m_charcoal)

    # Customer Waiting Sofa (sleek charcoal leather sofa along right window bay)
    add_box("S30_SofaSeat", 1.98, 0.36, 0.34, 0.94, 0.32, 0.16, m_leather, bevel=0.025, smooth=True)
    add_box("S30_SofaBack", 1.98, 0.48, 0.56, 0.94, 0.12, 0.36, m_leather, bevel=0.025, smooth=True)

    # Wall-Mounted Salon Product Retail Shelf (UV-mapped shampoo, wax, clay, pomade boxes & bottles)
    for tier_i, tz in enumerate((1.38, 1.78)):
        add_box(f"S30_ProdShelf_{tier_i}", 2.38, 0.68, tz, 1.10, 0.18, 0.03, m_black)
        add_box(f"S30_ProdLED_{tier_i}", 2.38, 0.74, tz + 0.34, 1.04, 0.02, 0.018, m_led_white)
        for bi, (dx, col) in enumerate(((-0.38, 0), (-0.14, 1), (0.12, 2), (0.36, 3))):
            add_atlas_box(
                f"S30_ProdBox_{tier_i}_{bi}",
                2.38 + dx,
                0.68,
                tz + 0.12,
                0.15,
                0.10,
                0.20,
                m_products,
                col,
                tier_i,
            )

    # Save editable Blender source
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Static-batch all meshes by material for minimal Three.js draw calls!
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = "30Shine_Exterior"

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported 30Shine exterior GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_30shine_exterior()
