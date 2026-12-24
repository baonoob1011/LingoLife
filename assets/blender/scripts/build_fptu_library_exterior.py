"""
LifeLingo 3D — FPT University Library Exterior Generator (Blender 5.2+)
EXACT EXTERIOR ONLY — preserves existing library interior, footprint, entrance & colliders.

Loads the 100% authentic official FPT University logo downloaded directly from:
  https://daihoc.fpt.edu.vn/wp-content/themes/fpt-university/assets/images/logo.png
(zero procedural/AI logo generation, exact 330:93 = 3.5484:1 aspect ratio, single shared texture).

Exact local Blender coordinate footprint matching original library.glb:
  X in [-17.225, -6.775]  (CX = -12.000, W = 10.450 -> world X [-17.731, -8.953] with scale 0.84)
  Y in [-16.320, -5.865]  (Front wall at Y = -6.92, front faces +Y in Blender = -Z in Three.js)
  Z in [0.000, 8.390]     (Ground floor 0..4.05, Upper floor 4.05..8.39)
"""

import json
import math
import os
import bpy
import bmesh
from mathutils import Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "fpt-university")
LOGO_PNG = os.path.join(BRAND_DIR, "logo", "fpt-university-logo.png")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_GLB = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "buildings", "library.glb")
OUT_BLEND = os.path.join(REPO_ROOT, "assets", "blender", "buildings", "FPT_University_Library_Exterior.blend")
MAPLE_JSON = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "worlds", "maple.json")

# Footprint constants (exact match to original library.glb)
CX = -12.000
X_MIN = -17.225
X_MAX = -6.775
Y_BACK = -16.320
Y_FRONT_WALL = -6.920
Y_FRONT_LIMIT = -5.865
Z_MIN = 0.0
Z_MAX = 8.390

# Logo aspect ratio: 330 / 93 = 3.5484 (original official PNG)
LOGO_ASPECT = 330.0 / 93.0


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def make_pbr_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_image_mat(name, filepath, roughness=0.35, metallic=0.0, use_alpha=False, emissive_strength=0.35):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required brand texture not found: {filepath}")
    img = bpy.data.images.load(filepath, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    if use_alpha:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def add_box(name, col, mat, x0, x1, y0, y1, z0, z1, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    v0 = bm.verts.new((x0, y0, z0))
    v1 = bm.verts.new((x1, y0, z0))
    v2 = bm.verts.new((x1, y1, z0))
    v3 = bm.verts.new((x0, y1, z0))
    v4 = bm.verts.new((x0, y0, z1))
    v5 = bm.verts.new((x1, y0, z1))
    v6 = bm.verts.new((x1, y1, z1))
    v7 = bm.verts.new((x0, y1, z1))

    bm.faces.new((v0, v3, v2, v1))  # bottom
    bm.faces.new((v4, v5, v6, v7))  # top
    bm.faces.new((v0, v1, v5, v4))  # -Y
    bm.faces.new((v2, v3, v7, v6))  # +Y (front)
    bm.faces.new((v1, v2, v6, v5))  # +X
    bm.faces.new((v3, v0, v4, v7))  # -X

    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_front_quad(name, col, mat, x_min, x_max, y, z_min, z_max):
    """Creates a +Y-facing textured quad (front facing -Z in Three.js) with exact upright, non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    # Viewed from +Y looking toward -Y: left is x_max, right is x_min
    v0 = bm.verts.new((x_max, y, z_min))
    v1 = bm.verts.new((x_min, y, z_min))
    v2 = bm.verts.new((x_min, y, z_max))
    v3 = bm.verts.new((x_max, y, z_max))
    f = bm.faces.new((v0, v1, v2, v3))
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_side_quad(name, col, mat, x, y_min, y_max, z_min, z_max, face_plus_x=True):
    """Creates a +X or -X facing textured quad with upright non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    if face_plus_x:
        # Viewed from +X looking toward -X: left is y_min, right is y_max
        v0 = bm.verts.new((x, y_min, z_min))
        v1 = bm.verts.new((x, y_max, z_min))
        v2 = bm.verts.new((x, y_max, z_max))
        v3 = bm.verts.new((x, y_min, z_max))
    else:
        # Viewed from -X looking toward +X: left is y_max, right is y_min
        v0 = bm.verts.new((x, y_max, z_min))
        v1 = bm.verts.new((x, y_min, z_min))
        v2 = bm.verts.new((x, y_min, z_max))
        v3 = bm.verts.new((x, y_max, z_max))
    f = bm.faces.new((v0, v1, v2, v3))
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, col, mat, cx, cy, z0, z1, radius, segments=12):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=(z1 - z0),
    )
    for v in bm.verts:
        v.co.x += cx
        v.co.y += cy
        v.co.z += (z0 + z1) * 0.5
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def build_fptu_library():
    clear_scene()
    col_shell = ensure_collection("FPTU_Shell")
    col_facade = ensure_collection("FPTU_Facade")
    col_signage = ensure_collection("FPTU_Signage")
    col_windows = ensure_collection("FPTU_WindowDisplay")
    col_outdoor = ensure_collection("FPTU_OutdoorArea")

    # Shared PBR Materials (FPT University Brand Palette)
    mat_white = make_pbr_mat("FPTU_ArchWhite", (0.94, 0.95, 0.96), roughness=0.45)
    mat_concrete = make_pbr_mat("FPTU_SideConcrete", (0.84, 0.85, 0.87), roughness=0.72)
    mat_orange = make_pbr_mat("FPTU_Orange", (0.949, 0.443, 0.145), roughness=0.38)
    mat_orange_dark = make_pbr_mat("FPTU_OrangeDark", (0.82, 0.33, 0.08), roughness=0.42)
    mat_charcoal = make_pbr_mat("FPTU_CharcoalMetal", (0.11, 0.13, 0.16), roughness=0.32, metallic=0.65)
    mat_aluminum = make_pbr_mat("FPTU_BrushedAlum", (0.76, 0.78, 0.81), roughness=0.28, metallic=0.78)
    mat_wood = make_pbr_mat("FPTU_WarmOak", (0.64, 0.43, 0.24), roughness=0.58)
    mat_roof = make_pbr_mat("FPTU_RoofDeck", (0.28, 0.30, 0.33), roughness=0.82)
    mat_floor = make_pbr_mat("FPTU_EntranceStone", (0.78, 0.77, 0.74), roughness=0.62)
    mat_foliage = make_pbr_mat("FPTU_Greenery", (0.14, 0.46, 0.20), roughness=0.68)
    mat_glass_clear = make_pbr_mat("FPTU_StorefrontGlass", (0.68, 0.84, 0.94), roughness=0.08, metallic=0.1, alpha=0.26)
    mat_led_warm = make_pbr_mat(
        "FPTU_WarmLED", (1.0, 0.92, 0.78), roughness=0.2, emission=(1.0, 0.86, 0.62), emission_strength=1.45
    )
    mat_led_orange = make_pbr_mat(
        "FPTU_OrangeLED", (1.0, 0.56, 0.22), roughness=0.2, emission=(0.95, 0.44, 0.14), emission_strength=1.15
    )
    mat_backlit_white = make_pbr_mat(
        "FPTU_LogoBackplate", (0.98, 0.98, 0.99), roughness=0.25, emission=(0.98, 0.98, 1.0), emission_strength=0.48
    )

    # Shared Image Textures (Single authentic FPT University logo texture reused across all signs!)
    mat_logo = make_image_mat(
        "FPTU_OfficialLogo", LOGO_PNG, roughness=0.25, use_alpha=True, emissive_strength=0.22
    )
    mat_fascia = make_image_mat(
        "FPTU_StorefrontSign", os.path.join(TEX_DIR, "storefront-sign.png"), roughness=0.30, emissive_strength=0.48
    )
    mat_hours = make_image_mat(
        "FPTU_HoursBoard", os.path.join(TEX_DIR, "library-hours-board.png"), roughness=0.32, emissive_strength=0.32
    )
    mat_info = make_image_mat(
        "FPTU_InfoBoard", os.path.join(TEX_DIR, "university-info-board.png"), roughness=0.28, emissive_strength=0.45
    )
    mat_books = make_image_mat(
        "FPTU_BookDisplay", os.path.join(TEX_DIR, "book-display-shelf.png"), roughness=0.55, emissive_strength=0.28
    )
    mat_return = make_image_mat(
        "FPTU_BookReturn", os.path.join(TEX_DIR, "book-return-box.png"), roughness=0.35, emissive_strength=0.20
    )
    mat_upper_glass = make_image_mat(
        "FPTU_UpperWindowGlass",
        os.path.join(TEX_DIR, "upper-window-glass.png"),
        roughness=0.14,
        metallic=0.18,
        emissive_strength=0.36,
    )

    # =========================================================================
    # 1. BUILDING SHELL (Back, Left, Right walls, Roof & Upper Floor Core)
    # =========================================================================
    # Back wall
    add_box("FPTU_BackWall", col_shell, mat_concrete, X_MIN, X_MAX, Y_BACK, Y_BACK + 0.35, 0.0, 8.20)
    # Left (-X) & Right (+X) side walls (leave ground-floor front clean)
    add_box("FPTU_WestWall", col_shell, mat_concrete, X_MIN, X_MIN + 0.32, Y_BACK, Y_FRONT_WALL, 0.0, 8.20)
    add_box("FPTU_EastWall", col_shell, mat_concrete, X_MAX - 0.32, X_MAX, Y_BACK, Y_FRONT_WALL, 0.0, 8.20)
    # Roof slab + modern parapet
    add_box("FPTU_RoofSlab", col_shell, mat_roof, X_MIN + 0.05, X_MAX - 0.05, Y_BACK + 0.05, Y_FRONT_WALL + 0.05, 8.02, 8.22)
    add_box("FPTU_ParapetFront", col_shell, mat_white, X_MIN, X_MAX, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.16, 8.05, Z_MAX, bevel=0.02)
    add_box("FPTU_ParapetOrangeTrim", col_shell, mat_orange, X_MIN, X_MAX, Y_FRONT_WALL + 0.12, Y_FRONT_WALL + 0.20, 8.24, Z_MAX)
    add_box("FPTU_ParapetBack", col_shell, mat_concrete, X_MIN, X_MAX, Y_BACK, Y_BACK + 0.25, 8.05, 8.34)
    add_box("FPTU_ParapetWest", col_shell, mat_white, X_MIN, X_MIN + 0.24, Y_BACK, Y_FRONT_WALL, 8.05, 8.36)
    add_box("FPTU_ParapetEast", col_shell, mat_white, X_MAX - 0.24, X_MAX, Y_BACK, Y_FRONT_WALL, 8.05, 8.36)
    # Ground-floor interior ceiling slab (prevents sky leaks inside)
    add_box("FPTU_MidFloorSlab", col_shell, mat_concrete, X_MIN + 0.2, X_MAX - 0.2, Y_BACK + 0.2, Y_FRONT_WALL, 3.92, 4.18)

    # Clean stone entrance apron flooring inside building's front zone
    add_box("FPTU_EntranceApron", col_shell, mat_floor, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL - 0.05, Y_FRONT_LIMIT + 0.02, 0.0, 0.045)

    # =========================================================================
    # 2. GROUND-FLOOR MODERN UNIVERSITY STOREFRONT (Y = -6.92, Z = 0..4.15)
    # =========================================================================
    # Framing structural columns (white architectural stone + FPT Orange vertical accent blades)
    add_box("FPTU_ColWest", col_facade, mat_white, X_MIN, X_MIN + 0.72, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.22, 0.0, 4.18, bevel=0.02)
    add_box("FPTU_ColEast", col_facade, mat_white, X_MAX - 0.72, X_MAX, Y_FRONT_WALL - 0.12, Y_FRONT_WALL + 0.22, 0.0, 4.18, bevel=0.02)
    add_box("FPTU_ColAccentWest", col_facade, mat_orange, X_MIN + 0.72, X_MIN + 0.86, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.26, 0.0, 4.18)
    add_box("FPTU_ColAccentEast", col_facade, mat_orange, X_MAX - 0.86, X_MAX - 0.72, Y_FRONT_WALL - 0.05, Y_FRONT_WALL + 0.26, 0.0, 4.18)

    # Central doorway portal pillars (exact opening around CX = -12.0, clear width 2.40m)
    door_x0 = CX - 1.24
    door_x1 = CX + 1.24
    add_box("FPTU_DoorPierWest", col_facade, mat_charcoal, door_x0 - 0.16, door_x0, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.16, 0.0, 3.12)
    add_box("FPTU_DoorPierEast", col_facade, mat_charcoal, door_x1, door_x1 + 0.16, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.16, 0.0, 3.12)
    add_box("FPTU_DoorHeader", col_facade, mat_charcoal, door_x0 - 0.16, door_x1 + 0.16, Y_FRONT_WALL - 0.10, Y_FRONT_WALL + 0.16, 2.78, 3.12)

    # Wide transparent glass double doors with brushed aluminum push handles
    add_box("FPTU_DoorGlassL", col_facade, mat_glass_clear, door_x0 + 0.06, CX - 0.03, Y_FRONT_WALL - 0.01, Y_FRONT_WALL + 0.03, 0.06, 2.72)
    add_box("FPTU_DoorGlassR", col_facade, mat_glass_clear, CX + 0.03, door_x1 - 0.06, Y_FRONT_WALL - 0.01, Y_FRONT_WALL + 0.03, 0.06, 2.72)
    add_box("FPTU_DoorMullionC", col_facade, mat_charcoal, CX - 0.03, CX + 0.03, Y_FRONT_WALL - 0.02, Y_FRONT_WALL + 0.05, 0.04, 2.78)
    add_box("FPTU_DoorHandleL", col_facade, mat_aluminum, CX - 0.15, CX - 0.10, Y_FRONT_WALL + 0.04, Y_FRONT_WALL + 0.11, 0.92, 1.56)
    add_box("FPTU_DoorHandleR", col_facade, mat_aluminum, CX + 0.10, CX + 0.15, Y_FRONT_WALL + 0.04, Y_FRONT_WALL + 0.11, 0.92, 1.56)

    # Large floor-to-ceiling storefront windows flanking the entrance (low charcoal plinth + glass + mullions)
    win_l_x0, win_l_x1 = X_MIN + 0.86, door_x0 - 0.16
    win_r_x0, win_r_x1 = door_x1 + 0.16, X_MAX - 0.86
    for tag, wx0, wx1 in [("West", win_l_x0, win_l_x1), ("East", win_r_x0, win_r_x1)]:
        # Low charcoal base plinth
        add_box(f"FPTU_WinPlinth_{tag}", col_facade, mat_charcoal, wx0, wx1, Y_FRONT_WALL - 0.08, Y_FRONT_WALL + 0.10, 0.0, 0.42)
        # Top transom beam
        add_box(f"FPTU_WinHead_{tag}", col_facade, mat_charcoal, wx0, wx1, Y_FRONT_WALL - 0.08, Y_FRONT_WALL + 0.10, 2.96, 3.12)
        # Glass pane
        add_box(f"FPTU_WinGlass_{tag}", col_facade, mat_glass_clear, wx0 + 0.04, wx1 - 0.04, Y_FRONT_WALL - 0.01, Y_FRONT_WALL + 0.03, 0.42, 2.96)
        # Vertical mullion divider
        wmid = (wx0 + wx1) * 0.5
        add_box(f"FPTU_WinMullion_{tag}", col_facade, mat_charcoal, wmid - 0.04, wmid + 0.04, Y_FRONT_WALL - 0.03, Y_FRONT_WALL + 0.06, 0.42, 2.96)
        # Horizontal upper transom bar
        add_box(f"FPTU_WinTransom_{tag}", col_facade, mat_charcoal, wx0, wx1, Y_FRONT_WALL - 0.03, Y_FRONT_WALL + 0.06, 2.38, 2.45)

    # =========================================================================
    # 3. MODERN CANTILEVERED ENTRANCE CANOPY + WARM WOOD SOFFIT + LED STRIP
    # =========================================================================
    add_box("FPTU_CanopyBody", col_facade, mat_charcoal, X_MIN + 0.30, X_MAX - 0.30, Y_FRONT_WALL - 0.04, Y_FRONT_LIMIT + 0.04, 3.14, 3.36, bevel=0.02)
    add_box("FPTU_CanopyWoodSoffit", col_facade, mat_wood, X_MIN + 0.42, X_MAX - 0.42, Y_FRONT_WALL - 0.02, Y_FRONT_LIMIT + 0.12, 3.10, 3.15)
    add_box("FPTU_CanopyOrangeEdge", col_facade, mat_orange, X_MIN + 0.30, X_MAX - 0.30, Y_FRONT_LIMIT + 0.02, Y_FRONT_LIMIT + 0.06, 3.24, 3.35)
    add_box("FPTU_CanopyLEDStrip", col_facade, mat_led_warm, X_MIN + 0.55, X_MAX - 0.55, Y_FRONT_LIMIT + 0.08, Y_FRONT_LIMIT + 0.13, 3.09, 3.13)

    # =========================================================================
    # 4. PRIMARY ILLUMINATED FASCIA SIGN ("FPT UNIVERSITY LIBRARY / THƯ VIỆN ĐẠI HỌC FPT")
    # =========================================================================
    add_box("FPTU_FasciaBacking", col_signage, mat_charcoal, X_MIN + 0.50, X_MAX - 0.50, Y_FRONT_WALL - 0.04, Y_FRONT_WALL + 0.24, 3.40, 4.18, bevel=0.02)
    add_front_quad("FPTU_FasciaSignFace", col_signage, mat_fascia, X_MIN + 0.58, X_MAX - 0.58, Y_FRONT_WALL + 0.255, 3.44, 4.14)

    # =========================================================================
    # 5. UPPER-FLOOR MODERN FPT UNIVERSITY ARCHITECTURE (Z = 4.18..8.12)
    #    Clean White Cladding + Geometric FPT Orange Sunshade Fins + Reflective Glass
    # =========================================================================
    add_box("FPTU_UpperFacadeWall", col_facade, mat_white, X_MIN, X_MAX, Y_FRONT_WALL - 0.25, Y_FRONT_WALL + 0.06, 4.18, 8.10)

    # Bold FPT Orange horizontal architectural band between 1F & 2F and under crown
    add_box("FPTU_MidOrangeBand", col_facade, mat_orange, X_MIN, X_MAX, Y_FRONT_WALL + 0.04, Y_FRONT_WALL + 0.16, 4.18, 4.34)
    add_box("FPTU_CrownBandBase", col_facade, mat_white, X_MIN, X_MAX, Y_FRONT_WALL + 0.04, Y_FRONT_WALL + 0.18, 7.06, 8.08)
    add_box("FPTU_CrownLEDAccent", col_facade, mat_led_orange, X_MIN + 0.35, X_MAX - 0.35, Y_FRONT_WALL + 0.14, Y_FRONT_WALL + 0.20, 7.02, 7.07)

    # 4 Tall Reflective Architectural Glass Windows (NEVER black!) + Charcoal Aluminum Frames
    win_centers = [CX - 3.65, CX - 1.25, CX + 1.25, CX + 3.65]
    win_half_w = 0.88
    win_z0, win_z1 = 4.66, 6.76
    for idx, wx in enumerate(win_centers):
        # Recessed charcoal window frame
        add_box(f"FPTU_UpWinFrameT_{idx}", col_facade, mat_charcoal, wx - win_half_w - 0.08, wx + win_half_w + 0.08, Y_FRONT_WALL, Y_FRONT_WALL + 0.16, win_z1, win_z1 + 0.10)
        add_box(f"FPTU_UpWinFrameB_{idx}", col_facade, mat_aluminum, wx - win_half_w - 0.08, wx + win_half_w + 0.08, Y_FRONT_WALL, Y_FRONT_WALL + 0.22, win_z0 - 0.09, win_z0)
        add_box(f"FPTU_UpWinFrameL_{idx}", col_facade, mat_charcoal, wx - win_half_w - 0.08, wx - win_half_w, Y_FRONT_WALL, Y_FRONT_WALL + 0.16, win_z0, win_z1)
        add_box(f"FPTU_UpWinFrameR_{idx}", col_facade, mat_charcoal, wx + win_half_w, wx + win_half_w + 0.08, Y_FRONT_WALL, Y_FRONT_WALL + 0.16, win_z0, win_z1)
        # Center vertical mullion
        add_box(f"FPTU_UpWinMullion_{idx}", col_facade, mat_charcoal, wx - 0.03, wx + 0.03, Y_FRONT_WALL + 0.05, Y_FRONT_WALL + 0.13, win_z0, win_z1)
        # Reflective architectural glass pane
        add_front_quad(f"FPTU_UpWinGlass_{idx}", col_facade, mat_upper_glass, wx - win_half_w, wx + win_half_w, Y_FRONT_WALL + 0.09, win_z0, win_z1)

    # Signature FPT University Campus Geometric Vertical Orange Sunshade Fins (Brise-Soleil)
    fin_xs = [X_MIN + 0.26, X_MIN + 0.56, CX - 2.45, CX, CX + 2.45, X_MAX - 0.56, X_MAX - 0.26]
    for i, fx in enumerate(fin_xs):
        mat_fin = mat_orange if i % 2 == 0 else mat_orange_dark
        depth = 0.36 if i in (0, 2, 3, 4, 6) else 0.26
        add_box(f"FPTU_SunshadeFin_{i}", col_facade, mat_fin, fx - 0.06, fx + 0.06, Y_FRONT_WALL + 0.04, Y_FRONT_WALL + depth, 4.34, 7.04)

    # =========================================================================
    # 6. AUTHENTIC OFFICIAL FPT UNIVERSITY LOGO (Exact 3.5484:1 aspect ratio, single shared texture)
    # =========================================================================
    # 6A. Hero Upper Crown Backlit White Architectural Plaque + Authentic Official Logo
    crown_h = 0.78
    crown_w = crown_h * LOGO_ASPECT  # ~2.768m wide -> exact 330:93 ratio!
    add_box(
        "FPTU_CrownLogoPlaque",
        col_signage,
        mat_backlit_white,
        CX - crown_w * 0.5 - 0.24,
        CX + crown_w * 0.5 + 0.24,
        Y_FRONT_WALL + 0.16,
        Y_FRONT_WALL + 0.28,
        7.12,
        8.04,
        bevel=0.02,
    )
    add_box(
        "FPTU_CrownLogoBorder",
        col_signage,
        mat_orange,
        CX - crown_w * 0.5 - 0.28,
        CX + crown_w * 0.5 + 0.28,
        Y_FRONT_WALL + 0.16,
        Y_FRONT_WALL + 0.24,
        7.08,
        8.08,
    )
    add_front_quad(
        "FPTU_CrownOfficialLogo",
        col_signage,
        mat_logo,
        CX - crown_w * 0.5,
        CX + crown_w * 0.5,
        Y_FRONT_WALL + 0.295,
        7.19,
        7.19 + crown_h,
    )

    # 6B. Entrance Transom Authentic FPT University Logo Plaque (above glass doors)
    ent_h = 0.30
    ent_w = ent_h * LOGO_ASPECT  # 1.065m wide
    add_box(
        "FPTU_EntranceLogoBack",
        col_signage,
        mat_backlit_white,
        CX - ent_w * 0.5 - 0.10,
        CX + ent_w * 0.5 + 0.10,
        Y_FRONT_WALL + 0.14,
        Y_FRONT_WALL + 0.19,
        2.80,
        3.12,
    )
    add_front_quad(
        "FPTU_EntranceOfficialLogo",
        col_signage,
        mat_logo,
        CX - ent_w * 0.5,
        CX + ent_w * 0.5,
        Y_FRONT_WALL + 0.205,
        2.81,
        2.81 + ent_h,
    )

    # 6C. Double-Sided Projecting Campus Blade Sign (East side, facing street approaches)
    blade_h = 0.38
    blade_d = min(blade_h * LOGO_ASPECT, 0.92)  # Keep within Y_FRONT_LIMIT
    blade_h = blade_d / LOGO_ASPECT  # Preserve EXACT 3.5484 aspect ratio!
    blade_x = X_MAX - 0.36
    blade_y0 = Y_FRONT_WALL + 0.14
    blade_y1 = blade_y0 + blade_d + 0.10
    blade_z0 = 4.58
    blade_z1 = blade_z0 + blade_h + 0.10
    add_box("FPTU_BladeBracket", col_signage, mat_charcoal, blade_x - 0.05, blade_x + 0.05, Y_FRONT_WALL, blade_y0 + 0.02, blade_z0 + 0.04, blade_z1 - 0.04)
    add_box("FPTU_BladeBox", col_signage, mat_backlit_white, blade_x - 0.045, blade_x + 0.045, blade_y0, blade_y1, blade_z0, blade_z1, bevel=0.01)
    add_side_quad("FPTU_BladeLogoE", col_signage, mat_logo, blade_x + 0.052, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.05, blade_z1 - 0.05, face_plus_x=True)
    add_side_quad("FPTU_BladeLogoW", col_signage, mat_logo, blade_x - 0.052, blade_y0 + 0.05, blade_y1 - 0.05, blade_z0 + 0.05, blade_z1 - 0.05, face_plus_x=False)

    # =========================================================================
    # 7. EXTERIOR WINDOW DISPLAYS (Lightweight library bookshelves, study desks & reading lamps)
    #    Positioned right behind the ground-floor glass windows without modifying rooms/library.glb
    # =========================================================================
    for tag, wx0, wx1 in [("West", win_l_x0 + 0.18, win_l_x1 - 0.18), ("East", win_r_x0 + 0.18, win_r_x1 - 0.18)]:
        wmid = (wx0 + wx1) * 0.5
        # Illustrated Bookshelf display backing (English, Programming, Business, Academic Journals)
        add_box(f"FPTU_ShelfCase_{tag}", col_windows, mat_wood, wx0 + 0.10, wx1 - 0.10, Y_FRONT_WALL - 0.62, Y_FRONT_WALL - 0.42, 0.42, 2.28)
        add_front_quad(f"FPTU_ShelfBooks_{tag}", col_windows, mat_books, wx0 + 0.16, wx1 - 0.16, Y_FRONT_WALL - 0.405, 0.48, 2.22)
        # Window Study Desk + Warm Reading Lamp
        add_box(f"FPTU_StudyDeskTop_{tag}", col_windows, mat_wood, wmid - 0.72, wmid + 0.72, Y_FRONT_WALL - 0.38, Y_FRONT_WALL - 0.08, 0.76, 0.82)
        add_box(f"FPTU_StudyDeskLegL_{tag}", col_windows, mat_charcoal, wmid - 0.66, wmid - 0.60, Y_FRONT_WALL - 0.35, Y_FRONT_WALL - 0.12, 0.42, 0.76)
        add_box(f"FPTU_StudyDeskLegR_{tag}", col_windows, mat_charcoal, wmid + 0.60, wmid + 0.66, Y_FRONT_WALL - 0.35, Y_FRONT_WALL - 0.12, 0.42, 0.76)
        # Warm brass/charcoal reading lamp on desk
        add_cylinder(f"FPTU_LampBase_{tag}", col_windows, mat_charcoal, wmid + 0.44, Y_FRONT_WALL - 0.24, 0.82, 0.86, 0.08, 10)
        add_cylinder(f"FPTU_LampStem_{tag}", col_windows, mat_aluminum, wmid + 0.44, Y_FRONT_WALL - 0.24, 0.86, 1.18, 0.018, 8)
        add_cylinder(f"FPTU_LampShade_{tag}", col_windows, mat_led_warm, wmid + 0.44, Y_FRONT_WALL - 0.24, 1.15, 1.28, 0.11, 10)

    # =========================================================================
    # 8. EXTERIOR EDUCATIONAL SIGNAGE BOARDS & OUTDOOR STUDENT AREA
    #    Strictly inside building apron Y in [-6.88, -5.90] so sidewalk remains unobstructed
    # =========================================================================
    # Left pillar: Opening Hours & Student Services board
    add_box("FPTU_HoursBoardFrame", col_signage, mat_charcoal, X_MIN + 0.08, X_MIN + 0.68, Y_FRONT_WALL + 0.20, Y_FRONT_WALL + 0.28, 1.10, 2.02)
    add_front_quad("FPTU_HoursBoardFace", col_signage, mat_hours, X_MIN + 0.12, X_MIN + 0.64, Y_FRONT_WALL + 0.292, 1.14, 1.98)

    # Right pillar: Digital Library & Research Resources display board
    add_box("FPTU_InfoBoardFrame", col_signage, mat_charcoal, X_MAX - 0.68, X_MAX - 0.08, Y_FRONT_WALL + 0.20, Y_FRONT_WALL + 0.28, 1.10, 2.02)
    add_front_quad("FPTU_InfoBoardFace", col_signage, mat_info, X_MAX - 0.64, X_MAX - 0.12, Y_FRONT_WALL + 0.292, 1.14, 1.98)

    # Outdoor Student Bench (West apron, in front of left window)
    bench_x0, bench_x1 = CX - 3.65, CX - 1.95
    add_box("FPTU_BenchSeat", col_outdoor, mat_wood, bench_x0, bench_x1, Y_FRONT_WALL + 0.24, Y_FRONT_WALL + 0.66, 0.44, 0.50, bevel=0.01)
    add_box("FPTU_BenchBack", col_outdoor, mat_wood, bench_x0, bench_x1, Y_FRONT_WALL + 0.22, Y_FRONT_WALL + 0.28, 0.52, 0.86, bevel=0.01)
    add_box("FPTU_BenchLegL", col_outdoor, mat_charcoal, bench_x0 + 0.12, bench_x0 + 0.20, Y_FRONT_WALL + 0.26, Y_FRONT_WALL + 0.64, 0.04, 0.44)
    add_box("FPTU_BenchLegR", col_outdoor, mat_charcoal, bench_x1 - 0.20, bench_x1 - 0.12, Y_FRONT_WALL + 0.26, Y_FRONT_WALL + 0.64, 0.04, 0.44)

    # 24/7 Book Return Drop Box (East apron, beside entrance)
    rb_x0, rb_x1 = CX + 1.65, CX + 2.30
    add_box("FPTU_BookReturnBox", col_outdoor, mat_orange, rb_x0, rb_x1, Y_FRONT_WALL + 0.18, Y_FRONT_WALL + 0.66, 0.04, 1.12, bevel=0.02)
    add_box("FPTU_BookReturnCap", col_outdoor, mat_charcoal, rb_x0 - 0.02, rb_x1 + 0.02, Y_FRONT_WALL + 0.16, Y_FRONT_WALL + 0.70, 1.10, 1.18)
    add_front_quad("FPTU_BookReturnPanel", col_outdoor, mat_return, rb_x0 + 0.04, rb_x1 - 0.04, Y_FRONT_WALL + 0.672, 0.14, 1.02)

    # Modern Steel Bicycle Parking Rack (East apron, 3 U-loops)
    for idx, bx in enumerate([CX + 2.85, CX + 3.30, CX + 3.75]):
        add_box(f"FPTU_BikeRackBase_{idx}", col_outdoor, mat_charcoal, bx - 0.04, bx + 0.04, Y_FRONT_WALL + 0.20, Y_FRONT_WALL + 0.76, 0.04, 0.08)
        add_cylinder(f"FPTU_BikeLoopA_{idx}", col_outdoor, mat_aluminum, bx, Y_FRONT_WALL + 0.26, 0.08, 0.72, 0.025, 8)
        add_cylinder(f"FPTU_BikeLoopB_{idx}", col_outdoor, mat_aluminum, bx, Y_FRONT_WALL + 0.70, 0.08, 0.72, 0.025, 8)
        add_box(f"FPTU_BikeLoopTop_{idx}", col_outdoor, mat_aluminum, bx - 0.025, bx + 0.025, Y_FRONT_WALL + 0.24, Y_FRONT_WALL + 0.72, 0.70, 0.75)

    # Architectural Planters with Greenery flanking the entrance apron
    for tag, px in [("West", X_MIN + 0.44), ("East", X_MAX - 0.44)]:
        add_box(f"FPTU_PlanterPot_{tag}", col_outdoor, mat_white, px - 0.32, px + 0.32, Y_FRONT_WALL + 0.26, Y_FRONT_WALL + 0.84, 0.04, 0.56, bevel=0.02)
        add_box(f"FPTU_PlanterTrim_{tag}", col_outdoor, mat_orange, px - 0.33, px + 0.33, Y_FRONT_WALL + 0.25, Y_FRONT_WALL + 0.85, 0.48, 0.56)
        add_box(f"FPTU_PlanterBush_{tag}", col_outdoor, mat_foliage, px - 0.26, px + 0.26, Y_FRONT_WALL + 0.32, Y_FRONT_WALL + 0.78, 0.54, 1.02, bevel=0.08)

    # Save Blender source file
    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Export optimized GLB
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_image_format="AUTO",
    )

    # Compute total triangles & bounding box and update maple.json triangle count
    total_tris = 0
    mins = [1e9, 1e9, 1e9]
    maxs = [-1e9, -1e9, -1e9]
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        total_tris += len(mesh.loop_triangles)
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            for i in range(3):
                mins[i] = min(mins[i], wc[i])
                maxs[i] = max(maxs[i], wc[i])

    with open(MAPLE_JSON, "r", encoding="utf-8") as f:
        maple = json.load(f)
    for chunk in maple.get("chunks", []):
        if chunk.get("locationId") == "library" and chunk.get("assetPath") == "/assets/3d/buildings/library.glb":
            chunk["triangles"] = total_tris
    with open(MAPLE_JSON, "w", encoding="utf-8") as f:
        json.dump(maple, f, separators=(",", ":"))

    print(f"EXPORTED: {OUT_GLB}")
    print(f"BLENDER SOURCE: {OUT_BLEND}")
    print(f"TRIANGLES: {total_tris}")
    print(f"BBOX MIN: {[round(v, 3) for v in mins]}  MAX: {[round(v, 3) for v in maxs]}")


if __name__ == "__main__":
    build_fptu_library()
