"""
Headless Blender 5.2 script to build the modern Honda HEAD Motorcycle Showroom & Service Center
exterior for LifeLingo 3D (EXTERIOR ONLY) matching the exact footprint of auto-repair-exterior.glb:
  glTF local bounds: X in [-3.62, 3.62], Y in [0, 5.535], Z in [-10.239, 1.262]
  (Blender Z-up:     X in [-3.62, 3.62], Y in [-1.262, 10.239], Z in [0, 5.535])
  Front facade at Blender Y = 0.0 facing -Y (glTF +Z, rotated 180° by side=1 toward Maple Street).

Uses authentic unmodified official Honda Wing & Wordmark SVGs via assets/brands/honda/textures/.

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_honda_head_exterior.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

BRAND_DIR = os.path.abspath("assets/brands/honda")
SIGN_PNG = os.path.join(BRAND_DIR, "textures", "storefront-sign.png")
POSTER_PNG = os.path.join(BRAND_DIR, "textures", "showroom-poster.png")
SERVICE_PNG = os.path.join(BRAND_DIR, "textures", "service-board.png")
RECEPTION_PNG = os.path.join(BRAND_DIR, "textures", "reception-decal.png")
SPEC_PNG = os.path.join(BRAND_DIR, "textures", "bike-spec-stand.png")
PARTS_PNG = os.path.join(BRAND_DIR, "textures", "honda-parts-atlas.png")

OUT_DIR = os.path.abspath("assets/blender/buildings")
BLEND_OUT = os.path.join(OUT_DIR, "Honda_HEAD_Exterior.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/previews/auto-repair-exterior.glb")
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
    roughness=0.42,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    coat=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(name, image_path, roughness=0.30, emissive_strength=0.55):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing required Honda HEAD texture: {image_path}")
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


def build_honda_motorcycle(prefix, cx, cy, cz, yaw_rad, style, body_mat, mats):
    """
    Build a recognizable, connected, non-blocky Honda motorcycle/scooter in local +X forward space,
    then rotate by yaw_rad and translate to (cx, cy, cz) with exact wheel-ground contact at Z = cz!
    """
    m_tire, m_alloy, m_brake, m_chrome, m_black, m_leather, m_hl, m_tl = mats
    parts = []

    wheel_r = 0.25 if style in ("sh", "winnerx") else 0.22
    wheelbase_half = 0.56 if style in ("sh", "winnerx") else 0.50

    # 1. Front & Rear Perfectly Circular Tires + Alloy Rims + Brake Discs (grounded at z = 0)
    for wtag, wx in (("F", wheelbase_half), ("R", -wheelbase_half)):
        # Beveled circular rubber tire
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=24, radius=wheel_r, depth=0.095, location=(wx, 0, wheel_r), rotation=(math.pi / 2, 0, 0)
        )
        tire = bpy.context.active_object
        bpy.ops.object.transform_apply(rotation=True)
        bm = bmesh.new()
        bm.from_mesh(tire.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.022, segments=2, affect="EDGES")
        bm.to_mesh(tire.data)
        bm.free()
        set_smooth(tire)
        tire.data.materials.append(m_tire)
        parts.append(tire)
        # Alloy rim & brake disc
        parts.append(add_cyl(f"{prefix}_Rim{wtag}", wx, 0, wheel_r, wheel_r * 0.66, 0.10, 18, m_alloy, rot=(math.pi / 2, 0, 0)))
        parts.append(add_cyl(f"{prefix}_Disc{wtag}", wx, 0.055, wheel_r, wheel_r * 0.44, 0.012, 16, m_brake, rot=(math.pi / 2, 0, 0)))

    # 2. Front Telescopic Fork, Steering Stem, Front Fender & Rear Swingarm/Shocks
    for sy in (-0.065, 0.065):
        parts.append(add_cyl(f"{prefix}_Fork_{sy}", wheelbase_half - 0.10, sy, wheel_r + 0.28, 0.018, 0.58, 10, m_chrome, rot=(0, -0.34, 0)))
        parts.append(add_cyl(f"{prefix}_Shock_{sy}", -wheelbase_half + 0.08, sy * 1.4, wheel_r + 0.16, 0.016, 0.30, 8, m_chrome, rot=(0, 0.22, 0)))
    parts.append(add_box(f"{prefix}_FenderF", wheelbase_half + 0.02, 0, wheel_r * 1.98, 0.30, 0.13, 0.05, body_mat, bevel=0.015, rot=(0, -0.22, 0), smooth=True))
    parts.append(add_box(f"{prefix}_Swingarm", -0.26, 0, wheel_r + 0.02, 0.62, 0.16, 0.08, m_black, bevel=0.01))

    # 3. Sculpted Honda Bodywork (Front Shield/Fairing, Floorboard/Spine, Side Panels, Tail)
    # Front fairing / apron
    parts.append(add_box(f"{prefix}_FrontShield", wheelbase_half - 0.12, 0, wheel_r + 0.44, 0.24, 0.36, 0.56, body_mat, bevel=0.035, rot=(0, -0.30, 0), smooth=True))
    # Lower floorboard / sporty center spine
    spine_h = 0.26 if style in ("airblade", "winnerx") else 0.12
    parts.append(add_box(f"{prefix}_Floor", 0.0, 0, wheel_r + 0.08, 0.72, 0.34, 0.10, m_black, bevel=0.015))
    if style in ("airblade", "winnerx"):
        parts.append(add_box(f"{prefix}_Spine", 0.02, 0, wheel_r + 0.22, 0.56, 0.18, spine_h, body_mat, bevel=0.025, smooth=True))
    # Rear sculpted body panels
    parts.append(add_box(f"{prefix}_RearBody", -0.34, 0, wheel_r + 0.34, 0.78, 0.34, 0.28, body_mat, bevel=0.04, rot=(0, -0.10, 0), smooth=True))
    parts.append(add_box(f"{prefix}_TailFender", -wheelbase_half - 0.18, 0, wheel_r + 0.22, 0.18, 0.14, 0.18, m_black, rot=(0, 0.45, 0)))

    # 4. Contoured Leather Seat + Rear Grab Rail + Exhaust Muffler
    parts.append(add_box(f"{prefix}_Seat", -0.22, 0, wheel_r + 0.50, 0.70, 0.28, 0.12, m_leather, bevel=0.035, rot=(0, -0.05, 0), smooth=True))
    parts.append(add_box(f"{prefix}_GrabRail", -0.64, 0, wheel_r + 0.54, 0.18, 0.26, 0.035, m_alloy, bevel=0.01))
    # Upswept black & chrome exhaust muffler (right side)
    parts.append(add_cyl(f"{prefix}_Exhaust", -0.38, -0.17, wheel_r + 0.12, 0.048, 0.48, 12, m_black, rot=(0, math.pi / 2 - 0.22, 0)))
    parts.append(add_cyl(f"{prefix}_ExhaustTip", -0.61, -0.17, wheel_r + 0.17, 0.032, 0.06, 10, m_chrome, rot=(0, math.pi / 2 - 0.22, 0)))

    # 5. Headlight Cowl, Handlebars, Digital Dashboard & Dual Rearview Mirrors
    hb_x = wheelbase_half - 0.24
    hb_z = wheel_r + 0.74
    parts.append(add_box(f"{prefix}_HeadCowl", hb_x + 0.06, 0, hb_z + 0.02, 0.22, 0.26, 0.16, body_mat, bevel=0.03, smooth=True))
    parts.append(add_box(f"{prefix}_Dash", hb_x - 0.02, 0, hb_z + 0.08, 0.08, 0.16, 0.04, m_black, rot=(0, 0.35, 0)))
    # Handlebars & grips
    parts.append(add_cyl(f"{prefix}_Handlebar", hb_x, 0, hb_z, 0.018, 0.62, 10, m_black, rot=(math.pi / 2, 0, 0)))
    # Dual rearview mirrors on stalks
    for sy in (-1, 1):
        parts.append(add_cyl(f"{prefix}_MirStem_{sy}", hb_x, sy * 0.22, hb_z + 0.10, 0.008, 0.18, 8, m_black, rot=(sy * 0.25, 0, 0)))
        parts.append(add_box(f"{prefix}_MirHead_{sy}", hb_x, sy * 0.28, hb_z + 0.19, 0.04, 0.11, 0.065, m_black, bevel=0.012, smooth=True))

    # 6. Emissive LED Headlight & Taillight
    parts.append(add_box(f"{prefix}_Headlight", wheelbase_half + 0.01, 0, wheel_r + 0.56, 0.05, 0.20, 0.10, m_hl, bevel=0.012))
    parts.append(add_box(f"{prefix}_Taillight", -wheelbase_half - 0.16, 0, wheel_r + 0.44, 0.05, 0.18, 0.08, m_tl, bevel=0.01))

    # Join bike parts into one temporary object, rotate & position at (cx, cy, cz)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bike = bpy.context.active_object
    bike.name = prefix
    bike.rotation_euler = (0, 0, yaw_rad)
    bike.location = (cx, cy, cz)
    bpy.ops.object.transform_apply(location=True, rotation=True)
    return bike


def build_honda_head_exterior():
    clear_scene()

    # Official Honda HEAD PBR Materials
    m_red = make_pbr_mat("Honda_Red", "#CC0000", roughness=0.28, metallic=0.18, coat=0.55)
    m_deep_red = make_pbr_mat("Honda_DeepRed", "#990000", roughness=0.35, metallic=0.15)
    m_white = make_pbr_mat("Honda_White", "#F6F8FA", roughness=0.36, metallic=0.05, coat=0.25)
    m_side = make_pbr_mat("Honda_SideWall", "#E8ECF0", roughness=0.72)
    m_silver = make_pbr_mat("Honda_Aluminum", "#CBD3DC", roughness=0.24, metallic=0.82)
    m_chrome = make_pbr_mat("Honda_Chrome", "#E2E8F0", roughness=0.14, metallic=0.92)
    m_charcoal = make_pbr_mat("Honda_Charcoal", "#1A1E24", roughness=0.44, metallic=0.20)
    m_floor = make_pbr_mat("Honda_TileGray", "#C6CDD6", roughness=0.48)
    m_roof = make_pbr_mat("Honda_Roof", "#434C56", roughness=0.86)
    m_tire = make_pbr_mat("Honda_Tire", "#14171B", roughness=0.82)
    m_brake = make_pbr_mat("Honda_BrakeDisc", "#64748B", roughness=0.34, metallic=0.78)
    m_leather = make_pbr_mat("Honda_SeatLeather", "#181B20", roughness=0.52)
    m_navy = make_pbr_mat("Honda_MotoNavy", "#1D3B72", roughness=0.22, metallic=0.30, coat=0.65)
    m_pearl = make_pbr_mat("Honda_MotoPearl", "#F8FAFC", roughness=0.18, metallic=0.15, coat=0.75)
    m_showroom_back = make_pbr_mat("Honda_ShowroomBack", "#F5F7FA", roughness=0.40, emission_hex="#F0F4F8", emission_strength=0.35)
    m_skin = make_pbr_mat("Honda_NpcSkin", "#E2B28B", roughness=0.68)
    m_hair = make_pbr_mat("Honda_NpcHair", "#1B1817", roughness=0.72)

    # Emissive Lighting (zero dynamic lights!)
    m_led_white = make_pbr_mat("Honda_LEDWhite", "#FFFFFF", roughness=0.16, emission_hex="#FFFFFF", emission_strength=2.3)
    m_led_red = make_pbr_mat("Honda_LEDRed", "#FF3333", roughness=0.18, emission_hex="#EF4444", emission_strength=1.9)

    # Authentic Official Brand Textures
    m_main_sign = make_textured_mat("Honda_MainSign", SIGN_PNG, roughness=0.26, emissive_strength=0.68)
    m_poster = make_textured_mat("Honda_ShowroomPoster", POSTER_PNG, roughness=0.32, emissive_strength=0.40)
    m_service = make_textured_mat("Honda_ServiceBoard", SERVICE_PNG, roughness=0.32, emissive_strength=0.40)
    m_reception = make_textured_mat("Honda_ReceptionDecal", RECEPTION_PNG, roughness=0.32, emissive_strength=0.40)
    m_spec = make_textured_mat("Honda_SpecStand", SPEC_PNG, roughness=0.32, emissive_strength=0.32)
    m_parts = make_textured_mat("Honda_PartsAtlas", PARTS_PNG, roughness=0.36, emissive_strength=0.20)

    moto_mats = (m_tire, m_silver, m_brake, m_chrome, m_charcoal, m_leather, m_led_white, m_led_red)

    # -------------------------------------------------------------------------
    # 1. Main Building Shell (strictly inside X in [-3.62, 3.62], Y in [0, 10.239], Z in [0, 5.535])
    # -------------------------------------------------------------------------
    add_box("HD_RearWall", 0.0, 10.04, 2.65, 7.24, 0.39, 5.30, m_side)
    add_box("HD_LeftWall", -3.44, 5.12, 2.65, 0.36, 10.22, 5.30, m_side)
    add_box("HD_RightWall", 3.44, 5.12, 2.65, 0.36, 10.22, 5.30, m_side)
    add_box(
        "HD_RoofSlab",
        0.0,
        5.12,
        5.18,
        7.24 - 2 * SIDE_EDGE_CLEARANCE,
        10.22,
        0.28,
        m_roof,
    )
    # Modern red & silver architectural parapet cornice
    add_box(
        "HD_Parapet",
        0.0,
        0.14,
        5.36,
        7.24 - 2 * FASCIA_SIDE_CLEARANCE,
        0.32,
        0.30,
        m_red,
        bevel=0.02,
    )
    add_box("HD_ParapetCap", 0.0, 0.12, 5.51, 7.24, 0.36, 0.05, m_silver)
    add_box("HD_ParapetLED", 0.0, -0.04, 5.20, 6.84, 0.04, 0.025, m_led_white)

    # -------------------------------------------------------------------------
    # 2. Ground-Floor Modern Honda HEAD Red & White Showroom Storefront (Z = 0.0..3.04)
    #    Central doorway X in [-0.90, +0.90], Z in [0, 2.66] stays open for Entrances.tsx!
    # -------------------------------------------------------------------------
    # Clean gray tiled entrance flooring pad extending across the front threshold
    add_box("HD_EntranceFloor", 0.0, -0.34, 0.015, 7.12, 1.04, 0.03, m_floor)
    add_box("HD_EntranceStrip", 0.0, -0.85, 0.02, 2.24, 0.05, 0.035, m_red)

    # Low sleek architectural showroom window base (0.24m) for maximum floor-to-ceiling glass visibility
    for side, cx in (("Left", -2.14), ("Right", 2.14)):
        add_box(f"HD_BasePlinth_{side}", cx, 0.0, 0.12, 2.26, 0.22, 0.24, m_charcoal, bevel=0.01)
        add_box(f"HD_WinSill_{side}", cx, -0.02, 0.26, 2.26, 0.20, 0.04, m_silver)
        add_box(f"HD_WinTop_{side}", cx, -0.02, 2.74, 2.26, 0.20, 0.18, m_white)
        add_box(f"HD_WinTopAlum_{side}", cx, -0.04, 2.64, 2.24, 0.12, 0.04, m_silver)
        add_box(f"HD_WinMullion_{side}", cx, -0.02, 1.45, 0.045, 0.08, 2.36, m_silver)

    # Signature Honda Red Corner Architectural Cladding Piers (near-full height, Z = 0..5.314)
    for side, px in (("Left", -3.40), ("Right", 3.40)):
        px += math.copysign(SIDE_EDGE_CLEARANCE, px)
        pier = add_box(
            f"HD_CornerPier_{side}", px, 0.02, 2.657, 0.44, 0.34, 5.314, m_red, bevel=0.02
        )
        remove_horizontal_cap(pier, 0.0, -1.0)
        inner_x = px + (0.20 if px < 0 else -0.20)
        add_box(f"HD_PierSilver_{side}", inner_x, -0.14, 2.66, 0.04, 0.05, 5.10, m_silver)
        add_box(f"HD_PierLED_{side}", px, -0.16, 1.55, 0.035, 0.025, 2.10, m_led_white)

    # Modern Silver & Red Entrance Portal (X = +-0.96)
    for side, dx in (("Left", -0.96), ("Right", 0.96)):
        add_box(f"HD_DoorPier_{side}", dx, -0.04, 1.44, 0.16, 0.28, 2.88, m_red, bevel=0.012)
        add_box(f"HD_DoorAlum_{side}", dx + (0.09 if dx < 0 else -0.09), -0.06, 1.38, 0.035, 0.16, 2.76, m_silver)
    add_box("HD_DoorHeader", 0.0, -0.04, 2.76, 2.08, 0.24, 0.22, m_charcoal, bevel=0.015)
    add_box("HD_DoorLED", 0.0, -0.16, 2.64, 1.84, 0.04, 0.025, m_led_white)

    # -------------------------------------------------------------------------
    # 3. Modern Honda HEAD Cantilevered Canopy + Crisp White Soffit + LED Bar
    # -------------------------------------------------------------------------
    add_box("HD_CanopyBody", 0.0, -0.50, 2.97, 7.16, 1.04, 0.14, m_red, bevel=0.02)
    add_box("HD_CanopyTrim", 0.0, -1.02, 2.97, 7.18, 0.045, 0.15, m_silver)
    add_box("HD_CanopySoffit", 0.0, -0.50, 2.89, 7.04, 0.96, 0.025, m_white)
    add_box("HD_CanopyLED", 0.0, -0.84, 2.875, 6.80, 0.05, 0.02, m_led_white)

    # -------------------------------------------------------------------------
    # 4. Large Illuminated HONDA HEAD Storefront Signage Fascia (Z = 3.10..5.16)
    #    storefront-sign.png is 2048x448 (exact 4.5714:1) -> 6.56m x 1.435m
    # -------------------------------------------------------------------------
    add_box("HD_FasciaBacking", 0.0, -0.10, 4.13, 7.20, 0.34, 2.04, m_red, bevel=0.02)
    add_box("HD_FasciaTopTrim", 0.0, -0.27, 5.15, 7.22, 0.05, 0.05, m_white)
    add_box("HD_FasciaBotTrim", 0.0, -0.27, 3.11, 7.22, 0.05, 0.05, m_silver)
    add_sign_plane("HD_MainSign", 0.0, -0.285, 4.13, 6.56, 1.435, m_main_sign, facing="-Y")

    # -------------------------------------------------------------------------
    # 5. Exterior Showroom Poster, Service Center Board & Reception/Hours Decal
    # -------------------------------------------------------------------------
    # Left window outer frame: Showroom Lineup Poster (0.48m x 0.72m, clear of corner pier!)
    add_box("HD_PosterFrame", -2.86, -0.04, 1.62, 0.52, 0.05, 0.76, m_charcoal)
    add_sign_plane("HD_PosterFace", -2.86, -0.072, 1.62, 0.48, 0.72, m_poster, facing="-Y")

    # Right window outer frame: Honda Service Center Board (0.48m x 0.72m, clear of corner pier!)
    add_box("HD_ServiceFrame", 2.86, -0.04, 1.62, 0.52, 0.05, 0.76, m_charcoal)
    add_sign_plane("HD_ServiceFace", 2.86, -0.072, 1.62, 0.48, 0.72, m_service, facing="-Y")

    # Customer Reception & Opening Hours Decal beside entrance (0.84m x 0.42m)
    add_box("HD_ReceptionFrame", 1.54, -0.04, 1.86, 0.88, 0.04, 0.46, m_charcoal)
    add_sign_plane("HD_ReceptionFace", 1.54, -0.068, 1.86, 0.84, 0.42, m_reception, facing="-Y")

    # -------------------------------------------------------------------------
    # 6. Outdoor Display Motorcycles on Illuminated Platforms (tucked at Y = -0.62,
    #    completely clear of sidewalk walkway and entrance doorway!)
    # -------------------------------------------------------------------------
    # Left outdoor platform: Honda Air Blade (Honda Red) angled toward street
    add_box("HD_OutPlatL", -2.08, -0.60, 0.05, 1.56, 0.62, 0.08, m_white, bevel=0.015)
    add_box("HD_OutPlatLEdge", -2.08, -0.91, 0.05, 1.56, 0.03, 0.05, m_led_red)
    build_honda_motorcycle("HD_Bike_AirBlade", -2.08, -0.60, 0.09, -0.26, "airblade", m_red, moto_mats)

    # Right outdoor platform: Honda SH 160i (Pearl White) angled toward street
    add_box("HD_OutPlatR", 2.08, -0.60, 0.05, 1.56, 0.62, 0.08, m_white, bevel=0.015)
    add_box("HD_OutPlatREdge", 2.08, -0.91, 0.05, 1.56, 0.03, 0.05, m_led_red)
    build_honda_motorcycle("HD_Bike_SH160", 2.08, -0.60, 0.09, math.pi + 0.26, "sh", m_pearl, moto_mats)

    # Compact Product Information Stand next to left platform (X = -3.02, Y = -0.62)
    add_cyl("HD_SpecBase", -3.02, -0.62, 0.02, 0.14, 0.04, 14, m_charcoal)
    add_cyl("HD_SpecPole", -3.02, -0.62, 0.48, 0.02, 0.90, 10, m_silver)
    add_box("HD_SpecFrame", -3.02, -0.62, 1.06, 0.36, 0.04, 0.52, m_charcoal)
    add_sign_plane("HD_SpecFace", -3.02, -0.646, 1.06, 0.32, 0.48, m_spec, facing="-Y")

    # -------------------------------------------------------------------------
    # 7. Lightweight Indoor Showroom & Service Preview (Blender Y in [0.22, 0.62],
    #    cleanly in front of previews/auto-repair.glb at Y >= 0.635!)
    # -------------------------------------------------------------------------
    add_box("HD_BackWallL", -2.06, 0.62, 1.48, 2.08, 0.04, 2.28, m_showroom_back)
    add_box("HD_BackWallR", 2.06, 0.62, 1.48, 2.08, 0.04, 2.28, m_showroom_back)

    # LEFT WINDOW BAY: Honda Winner X (Navy) on showroom riser + Sales Desk + Sales NPC + Helmet Shelf
    add_box("HD_InPlatL", -2.26, 0.38, 0.05, 1.42, 0.44, 0.08, m_white, bevel=0.01)
    build_honda_motorcycle("HD_Bike_WinnerX", -2.26, 0.38, 0.09, -0.18, "winnerx", m_navy, moto_mats)
    # Sales Consultation Desk + Computer + Sales Employee NPC
    add_box("HD_SalesDesk", -1.32, 0.44, 0.46, 0.56, 0.30, 0.88, m_white, bevel=0.012)
    add_box("HD_SalesDeskStripe", -1.32, 0.285, 0.72, 0.54, 0.02, 0.08, m_red)
    add_box("HD_SalesPC", -1.32, 0.44, 1.04, 0.24, 0.04, 0.18, m_charcoal)
    add_box("HD_SalesNpcBody", -1.32, 0.54, 1.02, 0.26, 0.14, 0.42, m_red, bevel=0.02, smooth=True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.095, location=(-1.32, 0.54, 1.36))
    s_head = bpy.context.active_object
    set_smooth(s_head)
    s_head.data.materials.append(m_skin)
    # Wall Helmet Display above left scooter
    add_box("HD_HelmetShelf", -2.26, 0.54, 1.66, 1.10, 0.18, 0.03, m_charcoal)
    for hi, (hx, hmat) in enumerate(((-2.58, m_red), (-2.26, m_pearl), (-1.94, m_charcoal))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.11, location=(hx, 0.52, 1.78))
        hlm = bpy.context.active_object
        set_smooth(hlm)
        hlm.data.materials.append(hmat)

    # RIGHT WINDOW BAY: Honda Service Center Preview (Service Lift + Vision Scooter + Red Tool Cabinet + Parts Shelf + Service Advisor NPC)
    # Hydraulic motorcycle service lift table
    add_box("HD_LiftBase", 2.26, 0.38, 0.16, 1.36, 0.44, 0.26, m_red, bevel=0.015)
    add_box("HD_LiftTop", 2.26, 0.38, 0.31, 1.44, 0.46, 0.05, m_charcoal)
    build_honda_motorcycle("HD_Bike_Vision", 2.26, 0.38, 0.34, math.pi + 0.12, "vision", m_red, moto_mats)
    # Red Mechanic Tool Cabinet + Replacement Tire Stack
    add_box("HD_ToolCab", 1.34, 0.46, 0.48, 0.44, 0.28, 0.92, m_deep_red, bevel=0.012)
    for dr_z in (0.28, 0.50, 0.72):
        add_box(f"HD_ToolDrawer_{dr_z}", 1.34, 0.315, dr_z, 0.38, 0.02, 0.03, m_silver)
    # Genuine Parts & Honda Pro Oil Shelf (UV-mapped atlas boxes!)
    for tier_i, tz in enumerate((1.56, 1.94)):
        add_box(f"HD_PartsShelf_{tier_i}", 2.14, 0.54, tz, 1.24, 0.16, 0.03, m_charcoal)
        for bi, (dx, col) in enumerate(((-0.44, 0), (-0.16, 1), (0.14, 2), (0.42, 3))):
            add_atlas_box(f"HD_PartBox_{tier_i}_{bi}", 2.14 + dx, 0.54, tz + 0.12, 0.16, 0.10, 0.20, m_parts, col, tier_i)

    # Save editable Blender source
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Static-batch all meshes by material for minimal Three.js draw calls!
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = "Honda_HEAD_Exterior"

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported Honda HEAD exterior GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_honda_head_exterior()
