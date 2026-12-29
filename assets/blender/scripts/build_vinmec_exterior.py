"""
LifeLingo 3D — Vinmec International Clinic Exterior & Window Preview Generator (Blender 5.2+)
EXTERIOR & WINDOW PREVIEW ONLY — replaces dental-clinic exterior while preserving
building ID ('dental-clinic'), footprint, entrance coordinates & playable interior.

Uses the authentic official Vinmec vector SVG logo downloaded directly from:
  - https://www.vinmec.com/static/uploads/logo_2bd10ad933.svg (128x80, exact 1.6:1 ratio)
Zero redrawing or distortion of the official brand logo.

Exact local Blender coordinate footprint matching original dental-clinic-exterior.glb:
  X in [-3.620, +3.620]  (Width 7.24m, centered at X=0)
  Y in [-0.95, +10.239]  (Front wall at Y=-0.38; slim canopy to Y=-0.94; sidewalk 100% clear!)
  Z in [0.00, +8.445]    (2-story modern international healthcare architecture)

Note on orientation for side = +1 in CityScene.tsx (scale = [-1, 1, -1]):
  - Local -X is viewer's LEFT from the street (Patient Waiting Area window)
  - Local +X is viewer's RIGHT from the street (Reception Counter & Registration window)
  - Front faces -Y in Blender (= -Z North in Three.js) with non-mirrored UVs.
"""

import os
import shutil
import bpy
import bmesh
from mathutils import Vector, Matrix

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "vinmec")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
PREVIEWS_DIR = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews")
OUT_GLB = os.path.join(PREVIEWS_DIR, "vinmec-exterior-v2.glb")
OUT_GLB_LEGACY = os.path.join(PREVIEWS_DIR, "dental-clinic-exterior-v2.glb")
OUT_BLEND = os.path.join(
    REPO_ROOT, "assets", "blender", "buildings", "Vinmec_International_Clinic_Exterior.blend"
)

X_MIN = -3.62
X_MAX = 3.62
Y_FRONT_WALL = -0.38
Y_BACK = 10.239
Z_MAX = 8.445
WALL_TOP = 8.12
PARAPET_TOP = 8.36
SIDE_WALL_FRONT = 0.12
SIDE_WALL_BACK = Y_BACK - 0.28
PARAPET_SIDE_FRONT = 0.22
PARAPET_SIDE_BACK = Y_BACK - 0.24
ROOF_SIDE_INSET = 0.22
ROOF_BACK = Y_BACK - 0.26
ROOF_TOP = 8.10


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


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(hex_str):
    h = hex_str.lstrip("#")
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
    )


def make_pbr_mat(
    name,
    color_hex,
    roughness=0.45,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
    double_sided=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgb = hex_rgb(color_hex) if isinstance(color_hex, str) else color_hex
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        ergb = hex_rgb(emission_hex) if isinstance(emission_hex, str) else emission_hex
        bsdf.inputs["Emission Color"].default_value = (*ergb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_image_mat(name, filepath, roughness=0.28, metallic=0.0, emissive_strength=0.45):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required Vinmec texture not found: {filepath}")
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

    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v4, v5, v6, v7))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v2, v3, v7, v6))
    bm.faces.new((v1, v2, v6, v5))
    bm.faces.new((v3, v0, v4, v7))

    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_cylinder(name, col, mat, cx, cy, z0, z1, r_bot, r_top=None, segs=12):
    if r_top is None:
        r_top = r_bot
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=z1 - z0,
        matrix=Matrix.Translation((cx, cy, (z0 + z1) * 0.5)),
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_sphere(name, col, mat, cx, cy, cz, radius):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=radius, matrix=Matrix.Translation((cx, cy, cz))
    )
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def add_front_quad(name, col, mat, x0, x1, y, z0, z1):
    """Front-facing (-Y normal) textured quad with non-mirrored UVs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((x0, y, z0))
    v1 = bm.verts.new((x1, y, z0))
    v2 = bm.verts.new((x1, y, z1))
    v3 = bm.verts.new((x0, y, z1))
    face = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_side_quad(name, col, mat, x, y0, y1, z0, z1, facing_pos_x=True):
    """Double-sided projecting blade sign quad."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((x, y0, z0))
    v1 = bm.verts.new((x, y1, z0))
    v2 = bm.verts.new((x, y1, z1))
    v3 = bm.verts.new((x, y0, z1))
    if facing_pos_x:
        face = bm.faces.new((v0, v1, v2, v3))
    else:
        face = bm.faces.new((v1, v0, v3, v2))
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_indoor_plant(prefix, col, mat_pot, mat_gold, mat_soil, mat_leaf, mat_leaf_lt, cx, cy, z0=0.06):
    """Sleek ceramic indoor clinic planter with lush layered greenery."""
    add_cylinder(f"{prefix}_Pot", col, mat_pot, cx, cy, z0, z0 + 0.36, 0.14, 0.18, 12)
    add_cylinder(f"{prefix}_Rim", col, mat_gold, cx, cy, z0 + 0.35, z0 + 0.38, 0.185, 0.185, 12)
    add_cylinder(f"{prefix}_Soil", col, mat_soil, cx, cy, z0 + 0.32, z0 + 0.36, 0.15, 0.15, 10)
    add_sphere(f"{prefix}_Leaf1", col, mat_leaf, cx, cy, z0 + 0.62, 0.22)
    add_sphere(f"{prefix}_Leaf2", col, mat_leaf_lt, cx - 0.11, cy - 0.05, z0 + 0.78, 0.16)
    add_sphere(f"{prefix}_Leaf3", col, mat_leaf_lt, cx + 0.10, cy + 0.04, z0 + 0.72, 0.15)


def batch_by_material():
    """Static batching: join all meshes sharing the same material into one mesh per material."""
    bpy.ops.object.select_all(action="DESELECT")
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data.materials:
            continue
        mat_name = obj.data.materials[0].name
        groups.setdefault(mat_name, []).append(obj)

    col_batched = ensure_collection("Vinmec_Batched")
    for mat_name, objs in groups.items():
        if len(objs) == 1:
            objs[0].name = f"VM_Mesh_{mat_name}"
            link_obj(objs[0], col_batched)
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        joined = bpy.context.active_object
        joined.name = f"VM_Mesh_{mat_name}"
        link_obj(joined, col_batched)


def build_vinmec_clinic():
    clear_scene()

    col_arch = ensure_collection("Architecture")
    col_sign = ensure_collection("Signage")
    col_preview = ensure_collection("ClinicWindowPreview")

    # =========================================================================
    # SHARED PBR MATERIALS (Official Vinmec White, Deep Blue & Gold Palette)
    # =========================================================================
    mat_white_clad = make_pbr_mat("VM_WhiteCladding", "#F5F7FA", roughness=0.42)
    mat_white_warm = make_pbr_mat("VM_LobbyWallWhite", "#F8FAFC", roughness=0.48)
    mat_stone_tile = make_pbr_mat("VM_StoneFloorTile", "#E8ECEF", roughness=0.34)
    mat_vinmec_blue = make_pbr_mat("VM_VinmecBlue", "#00549A", roughness=0.32, metallic=0.14)
    mat_deep_navy = make_pbr_mat("VM_DeepNavy", "#0B2C52", roughness=0.34, metallic=0.18)
    mat_gold = make_pbr_mat("VM_VinmecGold", "#D49B2A", roughness=0.26, metallic=0.76)
    mat_alum_dark = make_pbr_mat("VM_AluminumDark", "#2A3440", roughness=0.30, metallic=0.78)
    mat_alum_silver = make_pbr_mat("VM_BrushedAlum", "#C8D0D8", roughness=0.24, metallic=0.85)
    mat_roof = make_pbr_mat("VM_RoofConcrete", "#8A929B", roughness=0.86)
    mat_glass_ground = make_pbr_mat(
        "VM_Glass_Ground", "#B5DCF0", roughness=0.06, metallic=0.12, alpha=0.20, double_sided=True
    )
    mat_glass_upper = make_pbr_mat(
        "VM_Glass_Upper", "#78A9C8", roughness=0.08, metallic=0.24, alpha=0.36, double_sided=True
    )
    mat_led_white = make_pbr_mat(
        "VM_CeilingLED", "#FFFFFF", roughness=0.16, emission_hex="#F4F9FF", emission_strength=1.55
    )
    mat_led_warm = make_pbr_mat(
        "VM_ArchWarmLED", "#FFF5DC", roughness=0.20, emission_hex="#FFE8B5", emission_strength=1.20
    )
    mat_upper_glow_warm = make_pbr_mat(
        "VM_UpperClinicWarm", "#FFF4DC", roughness=0.45, emission_hex="#FFE6B8", emission_strength=1.25
    )
    mat_upper_glow_cool = make_pbr_mat(
        "VM_UpperClinicCool", "#E0F1FF", roughness=0.45, emission_hex="#CFEAFF", emission_strength=0.65
    )
    mat_seat_blue = make_pbr_mat("VM_HealthcareBlue", "#1D5E9B", roughness=0.52)
    mat_wood_light = make_pbr_mat("VM_LightOak", "#C9AE88", roughness=0.46)
    mat_screen_ui = make_pbr_mat(
        "VM_MonitorScreen", "#2563EB", roughness=0.20, emission_hex="#60A5FA", emission_strength=0.95
    )
    mat_folder_blue = make_pbr_mat("VM_MedicalFolder", "#3B82F6", roughness=0.60)
    mat_soil = make_pbr_mat("VM_Soil", "#3B2D22", roughness=0.95)
    mat_leaf = make_pbr_mat("VM_LeafDark", "#2A6B40", roughness=0.62)
    mat_leaf_lt = make_pbr_mat("VM_LeafLight", "#3E8C56", roughness=0.58)
    mat_skin = make_pbr_mat("VM_Skin", "#E8B89A", roughness=0.65)
    mat_hair = make_pbr_mat("VM_Hair", "#241E1C", roughness=0.72)

    # Image Materials (Official Vinmec Vector SVG rendered at high resolution)
    mat_main_sign = make_image_mat(
        "VM_Tex_MainFascia", os.path.join(TEX_DIR, "main-fascia-sign.png"), emissive_strength=0.58
    )
    mat_canopy_sign = make_image_mat(
        "VM_Tex_CanopyFascia", os.path.join(TEX_DIR, "canopy-fascia.png"), emissive_strength=0.48
    )
    mat_blade_sign = make_image_mat(
        "VM_Tex_BladeSign", os.path.join(TEX_DIR, "blade-sign.png"), emissive_strength=0.62
    )
    mat_lobby_wall = make_image_mat(
        "VM_Tex_LobbyBrandWall", os.path.join(TEX_DIR, "lobby-brand-wall.png"), emissive_strength=0.55
    )
    mat_health_poster = make_image_mat(
        "VM_Tex_HealthPoster", os.path.join(TEX_DIR, "health-info-poster.png"), emissive_strength=0.38
    )
    mat_appt_screen = make_image_mat(
        "VM_Tex_ApptScreen", os.path.join(TEX_DIR, "appointment-screen.png"), emissive_strength=0.95
    )
    mat_queue_led = make_image_mat(
        "VM_Tex_QueueLED", os.path.join(TEX_DIR, "queue-display.png"), emissive_strength=1.15
    )
    mat_rec_banner = make_image_mat(
        "VM_Tex_ReceptionBanner", os.path.join(TEX_DIR, "reception-banner.png"), emissive_strength=0.52
    )

    # =========================================================================
    # 1. BUILDING ENVELOPE & CLEAN WHITE/BLUE/GOLD HEALTHCARE FACADE
    # =========================================================================
    add_box("Wall_SideL", col_arch, mat_white_clad, X_MIN, X_MIN + 0.24, SIDE_WALL_FRONT, SIDE_WALL_BACK, 0.0, WALL_TOP)
    add_box("Wall_SideR", col_arch, mat_white_clad, X_MAX - 0.24, X_MAX, SIDE_WALL_FRONT, SIDE_WALL_BACK, 0.0, WALL_TOP)
    add_box("Wall_Rear", col_arch, mat_white_clad, X_MIN, X_MAX, SIDE_WALL_BACK, Y_BACK, 0.0, WALL_TOP)
    add_box(
        "Roof_Slab",
        col_arch,
        mat_roof,
        X_MIN + ROOF_SIDE_INSET,
        X_MAX - ROOF_SIDE_INSET,
        PARAPET_SIDE_FRONT,
        ROOF_BACK,
        7.90,
        ROOF_TOP,
    )
    add_box(
        "Parapet_L",
        col_arch,
        mat_white_clad,
        X_MIN,
        X_MIN + 0.24,
        PARAPET_SIDE_FRONT,
        PARAPET_SIDE_BACK,
        WALL_TOP,
        PARAPET_TOP,
    )
    add_box(
        "Parapet_R",
        col_arch,
        mat_white_clad,
        X_MAX - 0.24,
        X_MAX,
        PARAPET_SIDE_FRONT,
        PARAPET_SIDE_BACK,
        WALL_TOP,
        PARAPET_TOP,
    )
    add_box(
        "Parapet_Rear",
        col_arch,
        mat_white_clad,
        X_MIN,
        X_MAX,
        PARAPET_SIDE_BACK,
        Y_BACK,
        WALL_TOP,
        PARAPET_TOP,
    )

    # Clean stone entrance threshold flush with doorway (zero sidewalk obstruction!)
    add_box("Entrance_StoneMat", col_arch, mat_stone_tile, -1.32, 1.32, -0.62, 0.10, 0.00, 0.032, bevel=0.006)
    add_box("Entrance_GoldStrip", col_arch, mat_gold, -1.30, 1.30, -0.625, -0.59, 0.028, 0.035)

    # Ground-floor architectural piers (white cladding + dark blue base plinth + vertical warm LED sconce)
    for pname, x0, x1 in [
        ("Pier_OuterL", X_MIN, -3.26),
        ("Pier_InnerL", -1.12, -0.92),
        ("Pier_InnerR", 0.92, 1.12),
        ("Pier_OuterR", 3.26, X_MAX),
    ]:
        add_box(pname, col_arch, mat_white_clad, x0, x1, Y_FRONT_WALL - 0.04, 0.10, 0.28, 4.34, bevel=0.014)
        add_box(f"{pname}_Base", col_arch, mat_deep_navy, x0, x1, Y_FRONT_WALL - 0.05, 0.10, 0.00, 0.28, bevel=0.01)

    # Soft vertical architectural sconces embedded flush on outer piers
    for sx in (-3.44, 3.44):
        add_box(f"Sconce_Back_{sx}", col_arch, mat_deep_navy, sx - 0.06, sx + 0.06, Y_FRONT_WALL - 0.065, Y_FRONT_WALL - 0.03, 1.72, 2.48)
        add_box(f"Sconce_LED_{sx}", col_arch, mat_led_warm, sx - 0.032, sx + 0.032, Y_FRONT_WALL - 0.075, Y_FRONT_WALL - 0.055, 1.78, 2.42)

    # Entrance portal aluminum frame surrounding automatic glass doors
    add_box("DoorFrame_L", col_arch, mat_alum_dark, -0.94, -0.88, Y_FRONT_WALL - 0.03, 0.05, 0.03, 2.74)
    add_box("DoorFrame_R", col_arch, mat_alum_dark, 0.88, 0.94, Y_FRONT_WALL - 0.03, 0.05, 0.03, 2.74)
    add_box("DoorFrame_Top", col_arch, mat_alum_dark, -0.94, 0.94, Y_FRONT_WALL - 0.03, 0.05, 2.66, 2.75)

    # =========================================================================
    # 2. ILLUMINATED OFFICIAL VINMEC SIGNAGE, CANOPY & PROJECTING BLADE SIGN
    # =========================================================================
    # Main Illuminated Fascia Signboard (Z = 3.00..4.32, exact 5.333:1 face ratio -> 6.72m x 1.26m)
    add_box("Fascia_Housing", col_sign, mat_vinmec_blue, X_MIN, X_MAX, Y_FRONT_WALL - 0.16, 0.12, 2.98, 4.34, bevel=0.014)
    add_box("Fascia_GoldTop", col_sign, mat_gold, X_MIN, X_MAX, Y_FRONT_WALL - 0.18, Y_FRONT_WALL - 0.12, 4.30, 4.36)
    add_box("Fascia_GoldBot", col_sign, mat_gold, X_MIN, X_MAX, Y_FRONT_WALL - 0.18, Y_FRONT_WALL - 0.12, 2.96, 3.01)
    add_front_quad("Fascia_VinmecFace", col_sign, mat_main_sign, -3.36, 3.36, Y_FRONT_WALL - 0.168, 3.03, 4.29)

    # Slim Cantilevered Entrance Canopy (Z = 2.68..2.94, projects to Y = -0.94, 100% clear underneath!)
    add_box("Canopy_Slab", col_arch, mat_deep_navy, -1.48, 1.48, -0.94, Y_FRONT_WALL + 0.04, 2.68, 2.94, bevel=0.014)
    add_front_quad("Canopy_VinmecBanner", col_sign, mat_canopy_sign, -1.44, 1.44, -0.948, 2.69, 2.93)
    for lx in (-0.84, 0.0, 0.84):
        add_box(f"Canopy_LED_{lx}", col_arch, mat_led_white, lx - 0.20, lx + 0.20, -0.74, -0.58, 2.67, 2.685)

    # Double-Sided Projecting Vinmec Blade Sign (visible from BOTH street directions, high above sidewalk!)
    add_box("Blade_Bracket", col_sign, mat_alum_dark, -3.50, -3.38, -0.78, Y_FRONT_WALL - 0.04, 3.32, 3.96)
    add_box("Blade_Housing", col_sign, mat_vinmec_blue, -3.52, -3.36, -1.04, -0.40, 3.30, 3.98, bevel=0.014)
    add_side_quad("Blade_FaceL", col_sign, mat_blade_sign, -3.526, -1.02, -0.42, 3.32, 3.96, facing_pos_x=False)
    add_side_quad("Blade_FaceR", col_sign, mat_blade_sign, -3.354, -1.02, -0.42, 3.32, 3.96, facing_pos_x=True)

    # =========================================================================
    # 3. UPPER-FLOOR INTERNATIONAL HEALTHCARE ARCHITECTURE (Z = 4.34..8.445)
    # =========================================================================
    # Clean white architectural cladding with 4 crisp vertical window bays (matching original rhythm)
    # 5 vertical architectural piers defining 4 clean upper windows
    pier_spans = [
        ("UpPier_0", X_MIN, -3.14),
        ("UpPier_1", -1.84, -1.56),
        ("UpPier_2", -0.26, 0.26),
        ("UpPier_3", 1.56, 1.84),
        ("UpPier_4", 3.14, X_MAX),
    ]
    for pname, x0, x1 in pier_spans:
        add_box(pname, col_arch, mat_white_clad, x0, x1, Y_FRONT_WALL - 0.05, 0.12, 4.34, WALL_TOP, bevel=0.012)

    upper_wall_spans = [
        ("Upper_Wall_Bay_0", -3.14, -1.84),
        ("Upper_Wall_Bay_1", -1.56, -0.26),
        ("Upper_Wall_Bay_2", 0.26, 1.56),
        ("Upper_Wall_Bay_3", 1.84, 3.14),
    ]
    for wall_name, x0, x1 in upper_wall_spans:
        add_box(wall_name, col_arch, mat_white_clad, x0, x1, Y_FRONT_WALL, 0.12, 4.34, WALL_TOP)
    # Subtle Vinmec blue & gold architectural vertical accents on outer upper piers
    add_box("UpAccent_BlueL", col_arch, mat_vinmec_blue, X_MIN + 0.06, X_MIN + 0.18, Y_FRONT_WALL - 0.07, Y_FRONT_WALL - 0.03, 4.46, 8.08)
    add_box("UpAccent_BlueR", col_arch, mat_vinmec_blue, X_MAX - 0.18, X_MAX - 0.06, Y_FRONT_WALL - 0.07, Y_FRONT_WALL - 0.03, 4.46, 8.08)
    add_box("UpAccent_GoldL", col_arch, mat_gold, X_MIN + 0.18, X_MIN + 0.22, Y_FRONT_WALL - 0.075, Y_FRONT_WALL - 0.03, 4.46, 8.08)
    add_box("UpAccent_GoldR", col_arch, mat_gold, X_MAX - 0.22, X_MAX - 0.18, Y_FRONT_WALL - 0.075, Y_FRONT_WALL - 0.03, 4.46, 8.08)

    # 4 Modern Upper-Floor Clinic Windows (illuminated interior backing, modern aluminum mullions)
    up_windows = [
        ("UpWin_0", -3.14, -1.84, True),
        ("UpWin_1", -1.56, -0.26, False),
        ("UpWin_2", 0.26, 1.56, True),
        ("UpWin_3", 1.84, 3.14, False),
    ]
    for wname, wx0, wx1, warm in up_windows:
        wz0, wz1 = 4.98, 7.20
        add_box(f"{wname}_Sill", col_arch, mat_alum_silver, wx0 - 0.03, wx1 + 0.03, Y_FRONT_WALL - 0.08, 0.04, wz0 - 0.07, wz0)
        add_box(f"{wname}_FrmL", col_arch, mat_alum_dark, wx0, wx0 + 0.05, Y_FRONT_WALL - 0.02, 0.06, wz0, wz1)
        add_box(f"{wname}_FrmR", col_arch, mat_alum_dark, wx1 - 0.05, wx1, Y_FRONT_WALL - 0.02, 0.06, wz0, wz1)
        add_box(f"{wname}_FrmB", col_arch, mat_alum_dark, wx0, wx1, Y_FRONT_WALL - 0.02, 0.06, wz0, wz0 + 0.05)
        add_box(f"{wname}_FrmT", col_arch, mat_alum_dark, wx0, wx1, Y_FRONT_WALL - 0.02, 0.06, wz1 - 0.05, wz1)
        wmid = (wx0 + wx1) * 0.5
        add_box(f"{wname}_MulV", col_arch, mat_alum_dark, wmid - 0.018, wmid + 0.018, Y_FRONT_WALL - 0.01, 0.05, wz0, wz1)
        add_box(f"{wname}_MulH", col_arch, mat_alum_dark, wx0, wx1, Y_FRONT_WALL - 0.01, 0.05, wz1 - 0.52, wz1 - 0.48)
        # Softly lit clinic room backing (warm/cool balance — zero black placeholders!)
        add_box(f"{wname}_Back", col_arch, mat_upper_glow_warm if warm else mat_upper_glow_cool, wx0 + 0.05, wx1 - 0.05, 0.22, 0.28, wz0 + 0.04, wz1 - 0.04)
        add_box(f"{wname}_CeilingStrip", col_arch, mat_led_white, wx0 + 0.16, wx1 - 0.16, 0.12, 0.18, wz1 - 0.22, wz1 - 0.16)
        add_box(f"{wname}_Glass", col_arch, mat_glass_upper, wx0 + 0.05, wx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, wz0 + 0.05, wz1 - 0.05)

    # Clean Healthcare Roofline Crown (White cornice + Vinmec Blue & Gold top band, height = 8.445m)
    add_box("Roof_CrownWhite", col_arch, mat_white_clad, X_MIN, X_MAX, Y_FRONT_WALL - 0.12, PARAPET_SIDE_FRONT, WALL_TOP, Z_MAX, bevel=0.014)
    add_box("Roof_BlueBand", col_arch, mat_vinmec_blue, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL - 0.135, Y_FRONT_WALL - 0.08, 8.20, 8.34)
    add_box("Roof_GoldLine", col_arch, mat_gold, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL - 0.14, Y_FRONT_WALL - 0.08, 8.16, 8.20)

    # =========================================================================
    # 4. GROUND-FLOOR WINDOWS & COMPLETE LIGHTWEIGHT VINMEC RECEPTION PREVIEW
    # =========================================================================
    # Floor-to-ceiling clear glass windows left & right of entrance
    for wname, wx0, wx1 in [("GWinL", -3.26, -1.12), ("GWinR", 1.12, 3.26)]:
        add_box(f"{wname}_FrmL", col_arch, mat_alum_dark, wx0, wx0 + 0.05, Y_FRONT_WALL - 0.02, 0.05, 0.04, 2.94)
        add_box(f"{wname}_FrmR", col_arch, mat_alum_dark, wx1 - 0.05, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.04, 2.94)
        add_box(f"{wname}_FrmB", col_arch, mat_alum_dark, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.04, 0.10)
        add_box(f"{wname}_FrmT", col_arch, mat_alum_dark, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 2.88, 2.94)
        add_box(f"{wname}_Glass", col_arch, mat_glass_ground, wx0 + 0.05, wx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, 0.10, 2.88)

    # Unified Bright Healthcare Reception Lobby Box (X: -3.38..+3.38, Y: 0.05..4.85, Z: 0.0..2.98)
    # Completely replaces obsolete Dental Clinic window preview!
    add_box("Lobby_Floor", col_preview, mat_stone_tile, -3.38, 3.38, 0.04, 4.85, 0.00, 0.06)
    add_box("Lobby_Ceiling", col_preview, mat_white_warm, -3.38, 3.38, 0.04, 4.85, 2.90, 2.98)
    add_box("Lobby_BackWall", col_preview, mat_white_warm, -3.38, 3.38, 4.78, 4.88, 0.06, 2.92)
    add_box("Lobby_WallL", col_preview, mat_white_warm, -3.38, -3.30, 0.04, 4.85, 0.06, 2.92)
    add_box("Lobby_WallR", col_preview, mat_white_warm, 3.30, 3.38, 0.04, 4.85, 0.06, 2.92)
    # Blue wainscoting & gold architectural trim inside lobby
    add_box("Lobby_BlueTrimBack", col_preview, mat_vinmec_blue, -3.32, 3.32, 4.74, 4.78, 0.06, 0.88)
    add_box("Lobby_GoldTrimBack", col_preview, mat_gold, -3.32, 3.32, 4.73, 4.78, 0.88, 0.92)
    # Bright recessed ceiling LED light panels
    for lx in (-2.15, 0.0, 2.15):
        for ly in (1.15, 2.95):
            add_box(f"Lobby_LED_{lx}_{ly}", col_preview, mat_led_white, lx - 0.65, lx + 0.65, ly - 0.24, ly + 0.24, 2.88, 2.90)

    # --- CENTER BACKGROUND (Visible through Main Glass Entrance) ---
    # Prominent Official Vinmec Wall Logo Panel
    add_box("Lobby_BrandFrame", col_preview, mat_vinmec_blue, -1.24, 1.24, 4.70, 4.76, 1.38, 2.66, bevel=0.012)
    add_front_quad("Lobby_BrandLogo", col_preview, mat_lobby_wall, -1.20, 1.20, 4.692, 1.42, 2.62)
    # Medical Corridor Entrance Portal on rear-left
    add_box("Corridor_FrameL", col_preview, mat_vinmec_blue, -2.98, -2.86, 4.68, 4.78, 0.06, 2.38)
    add_box("Corridor_FrameR", col_preview, mat_vinmec_blue, -1.74, -1.62, 4.68, 4.78, 0.06, 2.38)
    add_box("Corridor_FrameT", col_preview, mat_vinmec_blue, -2.98, -1.62, 4.68, 4.78, 2.28, 2.40)
    add_box("Corridor_Recess", col_preview, mat_upper_glow_cool, -2.86, -1.74, 4.72, 4.77, 0.06, 2.28)

    # --- LEFT WINDOW (Local -X: Patient Waiting Area, Seating, Coffee Table, Plants, Posters) ---
    # Modern Healthcare Waiting Bench (3-seat blue upholstered beam seating facing window/center)
    add_box("Wait_Beam", col_preview, mat_alum_silver, -3.02, -1.32, 1.72, 1.82, 0.36, 0.42)
    for idx, sx in enumerate([-2.72, -2.17, -1.62]):
        add_box(f"Wait_Seat_{idx}", col_preview, mat_seat_blue, sx - 0.24, sx + 0.24, 1.48, 1.94, 0.42, 0.50, bevel=0.02)
        add_box(f"Wait_Back_{idx}", col_preview, mat_seat_blue, sx - 0.24, sx + 0.24, 1.86, 1.95, 0.50, 0.96, bevel=0.02)
        add_box(f"Wait_Leg_{idx}", col_preview, mat_alum_silver, sx - 0.035, sx + 0.035, 1.72, 1.82, 0.06, 0.38)
    # Modern Coffee Table with subtle medical brochures
    add_box("CoffeeTbl_Top", col_preview, mat_wood_light, -2.62, -1.72, 0.80, 1.24, 0.42, 0.46, bevel=0.01)
    for lx in (-2.54, -1.80):
        add_box(f"CoffeeTbl_Leg_{lx}", col_preview, mat_alum_dark, lx - 0.025, lx + 0.025, 0.86, 1.18, 0.06, 0.42)
    add_box("CoffeeTbl_Brochure1", col_preview, mat_white_warm, -2.38, -2.12, 0.92, 1.12, 0.46, 0.48)
    add_box("CoffeeTbl_Brochure2", col_preview, mat_folder_blue, -2.06, -1.84, 0.94, 1.10, 0.46, 0.48)
    # Indoor Plants in Waiting Area
    add_indoor_plant("Plant_WaitL", col_preview, mat_white_warm, mat_gold, mat_soil, mat_leaf, mat_leaf_lt, -3.02, 0.72)
    add_indoor_plant("Plant_WaitR", col_preview, mat_white_warm, mat_gold, mat_soil, mat_leaf, mat_leaf_lt, -1.32, 0.72)
    # Partition Wall behind Waiting Area holding Health Info Poster & Appointment Display
    add_box("Wait_PartWall", col_preview, mat_white_warm, -3.28, -1.16, 2.58, 2.70, 0.06, 2.88)
    add_box("Poster_Frame", col_preview, mat_vinmec_blue, -3.14, -2.26, 2.52, 2.58, 1.04, 2.24, bevel=0.01)
    add_front_quad("Poster_HealthInfo", col_preview, mat_health_poster, -3.10, -2.30, 2.512, 1.08, 2.20)
    add_box("Appt_Frame", col_preview, mat_alum_dark, -2.14, -1.24, 2.51, 2.58, 1.38, 2.02, bevel=0.01)
    add_front_quad("Appt_Display", col_preview, mat_appt_screen, -2.10, -1.28, 2.502, 1.42, 1.98)

    # --- RIGHT WINDOW (Local +X: Modern Reception Counter, PC, Docs, Queue Display, Receptionist NPC) ---
    # Modern Curved/Beveled White & Vinmec Blue Reception Counter (X: +1.18..+3.14, Y: 1.05..1.72)
    add_box("Rec_Base", col_preview, mat_white_warm, 1.20, 3.12, 1.06, 1.68, 0.06, 1.04, bevel=0.015)
    add_box("Rec_BlueFront", col_preview, mat_vinmec_blue, 1.24, 3.08, 1.04, 1.08, 0.16, 0.92, bevel=0.01)
    add_box("Rec_GoldStripe", col_preview, mat_gold, 1.24, 3.08, 1.03, 1.07, 0.92, 0.96)
    add_box("Rec_CounterTop", col_preview, mat_stone_tile, 1.16, 3.16, 1.00, 1.74, 1.04, 1.11, bevel=0.012)
    # Employee Computer Terminal + Keyboard + Medical Document Folders
    add_box("Rec_PCStand", col_preview, mat_alum_dark, 1.62, 1.74, 1.28, 1.42, 1.11, 1.22)
    add_box("Rec_PCMonitor", col_preview, mat_alum_dark, 1.44, 1.92, 1.32, 1.38, 1.22, 1.52, bevel=0.006)
    add_box("Rec_PCScreen", col_preview, mat_screen_ui, 1.47, 1.89, 1.312, 1.324, 1.25, 1.49)
    add_box("Rec_Keyboard", col_preview, mat_alum_dark, 1.50, 1.86, 1.12, 1.25, 1.11, 1.135)
    for fi in range(3):
        add_box(
            f"Rec_Doc_{fi}",
            col_preview,
            mat_folder_blue if fi % 2 == 0 else mat_white_warm,
            2.12,
            2.42,
            1.14,
            1.40,
            1.11 + fi * 0.025,
            1.132 + fi * 0.025,
        )
    # Stylized Receptionist NPC Preview behind Reception Counter (professional blue & white uniform)
    nx, ny = 2.18, 2.08
    add_box("RecNPC_Legs", col_preview, mat_deep_navy, nx - 0.12, nx + 0.12, ny - 0.08, ny + 0.08, 0.06, 0.86, bevel=0.015)
    add_box("RecNPC_Torso", col_preview, mat_vinmec_blue, nx - 0.17, nx + 0.17, ny - 0.10, ny + 0.10, 0.86, 1.38, bevel=0.025)
    add_box("RecNPC_Collar", col_preview, mat_white_warm, nx - 0.08, nx + 0.08, ny - 0.11, ny + 0.02, 1.26, 1.39)
    add_sphere("RecNPC_Head", col_preview, mat_skin, nx, ny, 1.52, 0.13)
    add_sphere("RecNPC_Hair", col_preview, mat_hair, nx, ny + 0.03, 1.56, 0.132)

    # Reception Back Partition Wall with Reception Header Sign & Emissive Queue LED Display
    add_box("Rec_PartWall", col_preview, mat_white_warm, 1.16, 3.28, 2.66, 2.78, 0.06, 2.88)
    add_front_quad("Rec_WallBanner", col_preview, mat_rec_banner, 1.26, 3.18, 2.652, 2.04, 2.52)
    add_box("Queue_Housing", col_preview, mat_alum_dark, 1.48, 2.68, 2.58, 2.66, 1.30, 1.92, bevel=0.01)
    add_front_quad("Queue_Face", col_preview, mat_queue_led, 1.52, 2.64, 2.572, 1.34, 1.88)
    # Indoor plant beside reception
    add_indoor_plant("Plant_RecR", col_preview, mat_white_warm, mat_gold, mat_soil, mat_leaf, mat_leaf_lt, 3.04, 0.66)

    # =========================================================================
    # STATIC BATCHING & EXPORT
    # =========================================================================
    batch_by_material()

    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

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
    shutil.copyfile(OUT_GLB, OUT_GLB_LEGACY)

    total_tris = 0
    mesh_count = 0
    mins = [1e9, 1e9, 1e9]
    maxs = [-1e9, -1e9, -1e9]
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        mesh = obj.data
        mesh.calc_loop_triangles()
        total_tris += len(mesh.loop_triangles)
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            for i in range(3):
                mins[i] = min(mins[i], wc[i])
                maxs[i] = max(maxs[i], wc[i])

    print(f"EXPORTED: {OUT_GLB} (+ legacy copy {OUT_GLB_LEGACY})")
    print(f"BLENDER SOURCE: {OUT_BLEND}")
    print(f"BATCHED MESHES (DRAW CALLS): {mesh_count}")
    print(f"TRIANGLES: {total_tris}")
    print(f"BBOX MIN: {[round(v, 3) for v in mins]}  MAX: {[round(v, 3) for v in maxs]}")


if __name__ == "__main__":
    build_vinmec_clinic()
