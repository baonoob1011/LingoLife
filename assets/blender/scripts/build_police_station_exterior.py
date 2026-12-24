"""
LifeLingo 3D — Vietnam Police Station Exterior Generator (Blender 5.2+)
EXTERIOR ONLY — replaces src/fe/public/assets/3d/previews/police-station-exterior.glb
while preserving building ID ('police-station'), footprint, entrance, interior & gameplay.

Uses official public-domain Wikimedia Commons Vietnamese emblems & flag imported directly:
  - assets/brands/police-station/official/emblem-of-vietnam.png (519x529, ratio 0.9811:1)
  - assets/brands/police-station/official/flag-of-vietnam.png (900x600, ratio 3:2)
  - assets/brands/police-station/official/vn-police-emblem.png (512x414, ratio 1.2367:1)
Zero redrawing or distortion of official emblems.

Exact local Blender coordinate footprint matching original police-station-exterior.glb:
  X in [-4.42, +4.42]    (Width 8.84m, centered at X=0)
  Y in [-2.25, +10.239]  (Front wall at Y=-0.38; sidewalk curb at Y=-2.44; rear at Y=+10.239)
  Z in [0.00, +8.445]    (2-story Vietnamese Ward Police Station architecture)

Performance optimization:
  - Shared PBR materials and packed textures
  - Static batching by material before glTF export (minimizes Three.js draw calls)
  - Glass materials prefixed 'PS_Glass_' for proper transparency & no shadow casting
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BRAND_DIR = os.path.join(REPO_ROOT, "assets", "brands", "police-station")
OFFICIAL_DIR = os.path.join(BRAND_DIR, "official")
TEX_DIR = os.path.join(BRAND_DIR, "textures")
OUT_GLB = os.path.join(
    REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "police-station-exterior.glb"
)
OUT_BLEND = os.path.join(
    REPO_ROOT, "assets", "blender", "buildings", "Vietnam_Police_Station_Exterior.blend"
)

X_MIN = -4.42
X_MAX = 4.42
Y_FRONT_WALL = -0.38
Y_BACK = 10.239
Z_MAX = 8.445

EMBLEM_ASPECT = 519.0 / 529.0  # Exact official National Emblem aspect ratio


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


def hex_rgba(hex_str):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b)


def make_pbr_mat(
    name,
    color_hex,
    roughness=0.55,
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
    rgb = hex_rgba(color_hex) if isinstance(color_hex, str) else color_hex
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        ergb = hex_rgba(emission_hex) if isinstance(emission_hex, str) else emission_hex
        bsdf.inputs["Emission Color"].default_value = (*ergb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_image_mat(
    name,
    filepath,
    roughness=0.35,
    metallic=0.0,
    use_alpha=False,
    emissive_strength=0.35,
    double_sided=False,
):
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Required Police Station texture not found: {filepath}")
    img = bpy.data.images.load(filepath, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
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


def add_ramp(name, col, mat, x_low, x_high, y0, y1, z_low, z_high):
    """Wedge ramp sloping from z_low at x_low up to z_high at x_high."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    v0 = bm.verts.new((x_low, y0, z_low))
    v1 = bm.verts.new((x_high, y0, z_low))
    v2 = bm.verts.new((x_high, y1, z_low))
    v3 = bm.verts.new((x_low, y1, z_low))
    v4 = bm.verts.new((x_high, y0, z_high))
    v5 = bm.verts.new((x_high, y1, z_high))

    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v0, v4, v5, v3))
    bm.faces.new((v1, v2, v5, v4))
    bm.faces.new((v0, v1, v4))
    bm.faces.new((v3, v5, v2))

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
    h = z1 - z0
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=h,
        matrix=Matrix.Translation((cx, cy, (z0 + z1) * 0.5)),
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_wheel(name, col, mat_tire, mat_rim, cx, cy, cz, radius, width, axis="Y", segs=14):
    """Add a wheel oriented along axis X or Y."""
    rot = Matrix.Rotation(math.pi / 2.0, 4, "X" if axis == "Y" else "Y")
    for suffix, mat, r, w in [
        ("Tire", mat_tire, radius, width),
        ("Rim", mat_rim, radius * 0.56, width + 0.014),
    ]:
        mesh = bpy.data.meshes.new(f"{name}_{suffix}")
        obj = bpy.data.objects.new(f"{name}_{suffix}", mesh)
        link_obj(obj, col)
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r,
            radius2=r,
            depth=w,
            matrix=Matrix.Translation((cx, cy, cz)) @ rot,
        )
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        obj.data.materials.append(mat)


def add_front_quad(name, col, mat, x0, x1, y, z0, z1):
    """Front-facing (-Y normal) textured quad with non-mirrored UVs (u=0 at x0, u=1 at x1)."""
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
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def add_waving_flag(name, col, mat, x_pole, y_pole, z_bot, width, height, seg_x=14, seg_z=6):
    """Subdivided double-sided Vietnamese flag with gentle fabric wave."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    verts = []
    for iz in range(seg_z + 1):
        row = []
        v_coord = iz / seg_z
        z = z_bot + v_coord * height
        for ix in range(seg_x + 1):
            u_coord = ix / seg_x
            # Flag extends from pole toward -X (away from center door, clearly visible from street)
            x = x_pole - u_coord * width
            amp = 0.065 * (u_coord ** 1.25)
            wave = math.sin(u_coord * math.pi * 2.4 + v_coord * 0.65) * amp
            droop = -0.04 * (u_coord ** 1.6)
            row.append(bm.verts.new((x, y_pole + wave, z + droop)))
        verts.append(row)

    for iz in range(seg_z):
        for ix in range(seg_x):
            v00 = verts[iz][ix]
            v10 = verts[iz][ix + 1]
            v11 = verts[iz + 1][ix + 1]
            v01 = verts[iz + 1][ix]
            f = bm.faces.new((v10, v00, v01, v11))
            u0 = ix / seg_x
            u1 = (ix + 1) / seg_x
            v0 = iz / seg_z
            v1 = (iz + 1) / seg_z
            for loop, uv in zip(f.loops, [(u1, v0), (u0, v0), (u0, v1), (u1, v1)]):
                loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def add_shrub(name, col, mat_leaf, mat_leaf_light, cx, cy, z_base, radius=0.28):
    """Layered stylized civic shrub in planter."""
    offsets = [
        (0.0, 0.0, radius * 0.9, radius, mat_leaf),
        (-radius * 0.45, -0.05, radius * 0.65, radius * 0.72, mat_leaf_light),
        (radius * 0.45, 0.04, radius * 0.68, radius * 0.70, mat_leaf_light),
        (0.0, -radius * 0.35, radius * 0.58, radius * 0.65, mat_leaf),
        (0.0, 0.0, radius * 1.45, radius * 0.68, mat_leaf_light),
    ]
    for i, (dx, dy, dz, r, m) in enumerate(offsets):
        mesh = bpy.data.meshes.new(f"{name}_{i}")
        obj = bpy.data.objects.new(f"{name}_{i}", mesh)
        link_obj(obj, col)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(
            bm,
            subdivisions=2,
            radius=r,
            matrix=Matrix.Translation((cx + dx, cy + dy, z_base + dz)),
        )
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        obj.data.materials.append(m)


def batch_by_material():
    """Static batching: join all meshes sharing the same material into one mesh per material."""
    bpy.ops.object.select_all(action="DESELECT")
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data.materials:
            continue
        mat_name = obj.data.materials[0].name
        groups.setdefault(mat_name, []).append(obj)

    col_batched = ensure_collection("PoliceStation_Batched")
    for mat_name, objs in groups.items():
        if len(objs) == 1:
            objs[0].name = f"PS_Mesh_{mat_name}"
            link_obj(objs[0], col_batched)
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        joined = bpy.context.active_object
        joined.name = f"PS_Mesh_{mat_name}"
        link_obj(joined, col_batched)


def build_police_station():
    clear_scene()

    col_arch = ensure_collection("Architecture")
    col_sign = ensure_collection("Signage")
    col_flag = ensure_collection("FlagAndEmblem")
    col_office = ensure_collection("WindowDisplayOffice")
    col_outdoor = ensure_collection("OutdoorAssets")
    col_vehicles = ensure_collection("PoliceVehicles")

    # =========================================================================
    # SHARED PBR MATERIALS
    # =========================================================================
    mat_cream_wall = make_pbr_mat("PS_WallCream", "#EFE1BC", roughness=0.78)
    mat_cream_upper = make_pbr_mat("PS_WallCreamUpper", "#F4E8C8", roughness=0.76)
    mat_cornice = make_pbr_mat("PS_CorniceWhite", "#F7F4EC", roughness=0.62)
    mat_granite = make_pbr_mat("PS_GranitePlinth", "#4A4E54", roughness=0.68)
    mat_concrete = make_pbr_mat("PS_ConcreteSteps", "#CFCBC2", roughness=0.84)
    mat_concrete_dark = make_pbr_mat("PS_ConcreteRoof", "#8D8E90", roughness=0.88)
    mat_navy = make_pbr_mat("PS_OfficialBlue", "#0D386E", roughness=0.38, metallic=0.15)
    mat_red = make_pbr_mat("PS_OfficialRed", "#B71C1C", roughness=0.40)
    mat_gold = make_pbr_mat("PS_OfficialGold", "#E5B93A", roughness=0.28, metallic=0.72)
    mat_alum = make_pbr_mat("PS_AluminumDark", "#2E3842", roughness=0.34, metallic=0.78)
    mat_steel = make_pbr_mat("PS_BrushedSteel", "#C8D0D8", roughness=0.24, metallic=0.88)
    mat_glass_ground = make_pbr_mat(
        "PS_Glass_Ground", "#A8D4EC", roughness=0.08, metallic=0.12, alpha=0.28, double_sided=True
    )
    mat_glass_upper = make_pbr_mat(
        "PS_Glass_Upper", "#78A9C8", roughness=0.10, metallic=0.22, alpha=0.34, double_sided=True
    )
    mat_office_glow = make_pbr_mat(
        "PS_OfficeWarmGlow",
        "#FFF3D6",
        roughness=0.5,
        emission_hex="#FFDE9A",
        emission_strength=1.55,
    )
    mat_office_cool = make_pbr_mat(
        "PS_OfficeCoolGlow",
        "#DCEBF7",
        roughness=0.5,
        emission_hex="#CFE6FA",
        emission_strength=0.45,
    )
    mat_led_soffit = make_pbr_mat(
        "PS_SoffitLED", "#FFF8E7", roughness=0.2, emission_hex="#FFF1CC", emission_strength=1.4
    )
    mat_wood_desk = make_pbr_mat("PS_DeskWood", "#8C6239", roughness=0.52)
    mat_tile_floor = make_pbr_mat("PS_OfficeTile", "#E2DFD5", roughness=0.46)
    mat_cabinet_gray = make_pbr_mat("PS_CabinetGray", "#6D7884", roughness=0.45, metallic=0.35)
    mat_chair_blue = make_pbr_mat("PS_ChairBlue", "#1C4E8A", roughness=0.55)
    mat_screen_glow = make_pbr_mat(
        "PS_MonitorScreen", "#2563EB", roughness=0.2, emission_hex="#60A5FA", emission_strength=0.9
    )
    mat_folder_tan = make_pbr_mat("PS_FolderTan", "#D9A86C", roughness=0.72)
    mat_bench_wood = make_pbr_mat("PS_BenchWood", "#7A4F2B", roughness=0.60)
    mat_planter_stone = make_pbr_mat("PS_PlanterStone", "#A69E91", roughness=0.76)
    mat_soil = make_pbr_mat("PS_Soil", "#3D2E22", roughness=0.95)
    mat_leaf = make_pbr_mat("PS_LeafDark", "#2A5E35", roughness=0.68)
    mat_leaf_light = make_pbr_mat("PS_LeafLight", "#3F7D47", roughness=0.62)
    mat_yellow_safety = make_pbr_mat(
        "PS_SafetyYellow", "#F2C21A", roughness=0.35, emission_hex="#F2C21A", emission_strength=0.18
    )
    mat_cone_orange = make_pbr_mat("PS_ConeOrange", "#EA580C", roughness=0.40)
    mat_white_gloss = make_pbr_mat("PS_VehicleWhite", "#F4F6F8", roughness=0.22, metallic=0.10)
    mat_police_green = make_pbr_mat("PS_PoliceGreen", "#0E6B3A", roughness=0.32, metallic=0.15)
    mat_tire = make_pbr_mat("PS_TireRubber", "#1F2328", roughness=0.85)
    mat_strobe_red = make_pbr_mat(
        "PS_StrobeRed", "#EF4444", roughness=0.15, emission_hex="#FF2E2E", emission_strength=1.6
    )
    mat_strobe_blue = make_pbr_mat(
        "PS_StrobeBlue", "#2563EB", roughness=0.15, emission_hex="#3B82F6", emission_strength=1.6
    )
    mat_headlight = make_pbr_mat(
        "PS_Headlight", "#FFFCE8", roughness=0.12, emission_hex="#FFF8C4", emission_strength=1.2
    )
    mat_window_dark = make_pbr_mat("PS_CarGlass", "#1B2A38", roughness=0.12, metallic=0.35)

    # Image Materials (official emblems & high-res signage)
    mat_main_sign = make_image_mat(
        "PS_Tex_MainFascia", os.path.join(TEX_DIR, "main-fascia-sign.png"), emissive_strength=0.45
    )
    mat_canopy_sign = make_image_mat(
        "PS_Tex_CanopyFascia", os.path.join(TEX_DIR, "canopy-fascia.png"), emissive_strength=0.42
    )
    mat_info_board = make_image_mat(
        "PS_Tex_InfoBoard", os.path.join(TEX_DIR, "public-info-board.png"), emissive_strength=0.28
    )
    mat_service_dir = make_image_mat(
        "PS_Tex_ServiceDir",
        os.path.join(TEX_DIR, "window-service-directory.png"),
        emissive_strength=0.32,
    )
    mat_office_sign = make_image_mat(
        "PS_Tex_OfficeSign",
        os.path.join(TEX_DIR, "office-interior-sign.png"),
        emissive_strength=0.45,
    )
    mat_queue_led = make_image_mat(
        "PS_Tex_QueueLED", os.path.join(TEX_DIR, "queue-display.png"), emissive_strength=1.15
    )
    mat_parking_sign = make_image_mat(
        "PS_Tex_ParkingSign", os.path.join(TEX_DIR, "parking-sign.png"), emissive_strength=0.22
    )
    mat_patrol_livery = make_image_mat(
        "PS_Tex_PatrolLivery", os.path.join(TEX_DIR, "patrol-livery.png"), emissive_strength=0.08
    )
    mat_emblem_vn = make_image_mat(
        "PS_Tex_VietnamEmblem",
        os.path.join(OFFICIAL_DIR, "emblem-of-vietnam.png"),
        use_alpha=True,
        emissive_strength=0.28,
    )
    mat_flag_vn = make_image_mat(
        "PS_Tex_VietnamFlag",
        os.path.join(OFFICIAL_DIR, "flag-of-vietnam.png"),
        roughness=0.72,
        emissive_strength=0.14,
        double_sided=True,
    )

    # =========================================================================
    # 1. BUILDING ENVELOPE & MAIN STRUCTURAL SHELL (X: -4.42..4.42, Y: -0.38..10.239)
    # =========================================================================
    # Side walls & rear wall (fully closed envelope)
    add_box("Wall_Left", col_arch, mat_cream_wall, X_MIN, X_MIN + 0.28, Y_FRONT_WALL, Y_BACK, 0.0, 8.18)
    add_box("Wall_Right", col_arch, mat_cream_wall, X_MAX - 0.28, X_MAX, Y_FRONT_WALL, Y_BACK, 0.0, 8.18)
    add_box("Wall_Rear", col_arch, mat_cream_wall, X_MIN, X_MAX, Y_BACK - 0.30, Y_BACK, 0.0, 8.18)
    # Roof slab & parapet walls
    add_box("Roof_Slab", col_arch, mat_concrete_dark, X_MIN + 0.12, X_MAX - 0.12, Y_FRONT_WALL + 0.12, Y_BACK - 0.12, 7.82, 8.06)
    add_box("Parapet_SideL", col_arch, mat_cream_upper, X_MIN, X_MIN + 0.28, Y_FRONT_WALL, Y_BACK, 8.06, 8.32)
    add_box("Parapet_SideR", col_arch, mat_cream_upper, X_MAX - 0.28, X_MAX, Y_FRONT_WALL, Y_BACK, 8.06, 8.32)
    add_box("Parapet_Rear", col_arch, mat_cream_upper, X_MIN, X_MAX, Y_BACK - 0.28, Y_BACK, 8.06, 8.32)

    # Ground floor front wall piers & granite plinth base
    # Granite plinth left & right of entrance
    add_box("Plinth_L", col_arch, mat_granite, X_MIN, -1.02, Y_FRONT_WALL - 0.04, 0.10, 0.0, 0.72, bevel=0.015)
    add_box("Plinth_R", col_arch, mat_granite, 1.02, X_MAX, Y_FRONT_WALL - 0.04, 0.10, 0.0, 0.72, bevel=0.015)

    # Ground floor vertical columns / piers
    for name, x0, x1 in [
        ("Pier_OuterL", X_MIN, -4.04),
        ("Pier_InnerL", -1.24, -0.92),
        ("Pier_InnerR", 0.92, 1.24),
        ("Pier_OuterR", 4.04, X_MAX),
    ]:
        add_box(name, col_arch, mat_cream_wall, x0, x1, Y_FRONT_WALL - 0.05, 0.08, 0.72, 3.80, bevel=0.015)
        # Decorative white vertical flutes / trim cap
        add_box(f"{name}_Cap", col_arch, mat_cornice, x0 - 0.02, x1 + 0.02, Y_FRONT_WALL - 0.08, 0.08, 3.66, 3.80)

    # Ground floor header spandrel (above windows & entrance doors)
    add_box("Spandrel_Ground", col_arch, mat_cream_wall, X_MIN, X_MAX, Y_FRONT_WALL, 0.15, 2.72, 3.88)
    # Molded cornice belt between 1st and 2nd floor (clamped inside X_MIN..X_MAX)
    add_box("Belt_Cornice_Lower", col_arch, mat_cornice, X_MIN, X_MAX, Y_FRONT_WALL - 0.12, 0.05, 3.92, 4.02, bevel=0.012)
    add_box("Belt_Cornice_Upper", col_arch, mat_cornice, X_MIN, X_MAX, Y_FRONT_WALL - 0.08, 0.05, 4.02, 4.10)

    # =========================================================================
    # 2. MAIN OFFICIAL SIGNBOARD & ENTRANCE CANOPY
    # =========================================================================
    # Official Signboard Frame (Z = 3.00..3.91, X = -3.98..+3.98, exact 8.83:1 face ratio)
    add_box("Sign_Housing", col_sign, mat_navy, -3.98, 3.98, Y_FRONT_WALL - 0.16, Y_FRONT_WALL + 0.02, 2.98, 3.91, bevel=0.015)
    add_box("Sign_GoldTop", col_sign, mat_gold, -4.00, 4.00, Y_FRONT_WALL - 0.18, Y_FRONT_WALL - 0.12, 3.89, 3.93)
    add_box("Sign_GoldBot", col_sign, mat_gold, -4.00, 4.00, Y_FRONT_WALL - 0.18, Y_FRONT_WALL - 0.12, 2.96, 3.00)
    add_front_quad("Sign_MainFace", col_sign, mat_main_sign, -3.94, 3.94, Y_FRONT_WALL - 0.165, 3.00, 3.89)

    # Professional Entrance Canopy (projects to Y = -1.24 over the main doors, below signboard)
    add_box("Canopy_Slab", col_arch, mat_cornice, -1.68, 1.68, -1.24, Y_FRONT_WALL + 0.04, 2.62, 2.86, bevel=0.015)
    add_box("Canopy_TopTrim", col_arch, mat_navy, -1.72, 1.72, -1.26, Y_FRONT_WALL + 0.02, 2.84, 2.90, bevel=0.01)
    add_front_quad("Canopy_RedBanner", col_sign, mat_canopy_sign, -1.64, 1.64, -1.255, 2.63, 2.87)
    # Canopy steel tension rods angled up to wall
    for sx in (-1.38, 1.38):
        add_box(f"Canopy_TieRod_{sx}", col_arch, mat_steel, sx - 0.02, sx + 0.02, -1.16, Y_FRONT_WALL, 2.88, 2.92)
    # Recessed warm soffit LED downlights under canopy
    for lx in (-0.90, 0.0, 0.90):
        add_cylinder(f"Canopy_LED_{lx}", col_arch, mat_led_soffit, lx, -0.82, 2.605, 2.625, 0.085, 0.085, 10)

    # Wide Entrance Portal Frame (surrounding Entrances.tsx sliding glass doors)
    add_box("DoorFrame_L", col_arch, mat_alum, -0.94, -0.86, Y_FRONT_WALL - 0.04, 0.04, 0.14, 2.68)
    add_box("DoorFrame_R", col_arch, mat_alum, 0.86, 0.94, Y_FRONT_WALL - 0.04, 0.04, 0.14, 2.68)
    add_box("DoorFrame_Top", col_arch, mat_alum, -0.94, 0.94, Y_FRONT_WALL - 0.04, 0.04, 2.58, 2.68)

    # Concrete Entrance Steps (2 crisp steps + safety nosing)
    add_box("Step_Lower", col_arch, mat_concrete, -1.28, 1.28, -0.94, -0.38, 0.00, 0.07, bevel=0.008)
    add_box("Step_Upper", col_arch, mat_concrete, -1.20, 1.20, -0.68, 0.10, 0.07, 0.14, bevel=0.008)
    add_box("Step_Nosing1", col_arch, mat_yellow_safety, -1.24, 1.24, -0.942, -0.90, 0.066, 0.073)
    add_box("Step_Nosing2", col_arch, mat_yellow_safety, -1.18, 1.18, -0.682, -0.64, 0.136, 0.143)

    # Accessible Entrance Ramp (right of steps, X: +1.20..+2.35, sloping cleanly 0.00 -> 0.14)
    add_ramp("Access_Ramp", col_arch, mat_concrete, 2.35, 1.20, -0.92, -0.40, 0.00, 0.14)
    # Brushed stainless steel ADA handrail along ramp front edge
    for px in (1.28, 1.82, 2.30):
        add_cylinder(f"Ramp_Post_{px}", col_arch, mat_steel, px, -0.90, 0.00, 0.88, 0.022, 0.022, 8)
    add_box("Ramp_RailTop", col_arch, mat_steel, 1.24, 2.34, -0.92, -0.88, 0.86, 0.90, bevel=0.006)
    add_box("Ramp_RailMid", col_arch, mat_steel, 1.24, 2.34, -0.915, -0.885, 0.48, 0.51)

    # =========================================================================
    # 3. UPPER-FLOOR ARCHITECTURE (Z = 4.02..8.445)
    # =========================================================================
    # Main upper facade wall (solid behind windows, with recessed window openings)
    add_box("Upper_Wall_Lower", col_arch, mat_cream_upper, X_MIN, X_MAX, Y_FRONT_WALL, 0.10, 4.02, 4.78)
    add_box("Upper_Wall_Upper", col_arch, mat_cream_upper, X_MIN, X_MAX, Y_FRONT_WALL, 0.10, 6.82, 7.66)
    # Vertical piers dividing upper floor into 3 classical administrative bays
    for name, x0, x1 in [
        ("Upper_Pier_OuterL", X_MIN, -3.78),
        ("Upper_Pier_MidL", -1.82, -1.32),
        ("Upper_Pier_MidR", 1.32, 1.82),
        ("Upper_Pier_OuterR", 3.78, X_MAX),
    ]:
        add_box(name, col_arch, mat_cream_upper, x0, x1, Y_FRONT_WALL - 0.05, 0.10, 4.02, 7.66, bevel=0.015)
        add_box(f"{name}_PilasterCap", col_arch, mat_cornice, x0 - 0.03, x1 + 0.03, Y_FRONT_WALL - 0.09, 0.04, 7.46, 7.62)
        add_box(f"{name}_PilasterBase", col_arch, mat_cornice, x0 - 0.02, x1 + 0.02, Y_FRONT_WALL - 0.08, 0.04, 4.02, 4.16)

    # Upper Floor Windows (Left Bay, Center Balcony Bay, Right Bay)
    upper_bays = [
        ("BayL", -3.78, -1.82, 4.78, 6.82, True),   # Warm illuminated office
        ("BayC", -1.32, 1.32, 4.18, 6.82, True),    # Central balcony French windows
        ("BayR", 1.82, 3.78, 4.78, 6.82, False),    # Soft cool office glow
    ]
    for bname, bx0, bx1, bz0, bz1, warm_lit in upper_bays:
        # Concrete window sill & header lintel
        add_box(f"{bname}_Sill", col_arch, mat_cornice, bx0 - 0.06, bx1 + 0.06, Y_FRONT_WALL - 0.10, 0.05, bz0 - 0.08, bz0, bevel=0.008)
        add_box(f"{bname}_Lintel", col_arch, mat_cornice, bx0 - 0.06, bx1 + 0.06, Y_FRONT_WALL - 0.09, 0.05, bz1, bz1 + 0.10, bevel=0.008)
        # Modern aluminum outer frame
        add_box(f"{bname}_FrmL", col_arch, mat_alum, bx0, bx0 + 0.06, Y_FRONT_WALL - 0.02, 0.06, bz0, bz1)
        add_box(f"{bname}_FrmR", col_arch, mat_alum, bx1 - 0.06, bx1, Y_FRONT_WALL - 0.02, 0.06, bz0, bz1)
        add_box(f"{bname}_FrmB", col_arch, mat_alum, bx0, bx1, Y_FRONT_WALL - 0.02, 0.06, bz0, bz0 + 0.06)
        add_box(f"{bname}_FrmT", col_arch, mat_alum, bx0, bx1, Y_FRONT_WALL - 0.02, 0.06, bz1 - 0.06, bz1)
        # Vertical mullion(s) & horizontal transom
        mid_x = (bx0 + bx1) * 0.5
        if bname == "BayC":
            for mx in (-0.44, 0.44):
                add_box(f"{bname}_Mul_{mx}", col_arch, mat_alum, mx - 0.025, mx + 0.025, Y_FRONT_WALL - 0.01, 0.05, bz0, bz1)
        else:
            add_box(f"{bname}_MulC", col_arch, mat_alum, mid_x - 0.025, mid_x + 0.025, Y_FRONT_WALL - 0.01, 0.05, bz0, bz1)
        add_box(f"{bname}_Transom", col_arch, mat_alum, bx0, bx1, Y_FRONT_WALL - 0.01, 0.05, bz1 - 0.50, bz1 - 0.45)

        # Interior illuminated office backing plane behind glass (no black placeholder windows!)
        back_mat = mat_office_glow if warm_lit else mat_office_cool
        add_box(f"{bname}_OfficeBack", col_arch, back_mat, bx0 + 0.05, bx1 - 0.05, 0.18, 0.24, bz0 + 0.04, bz1 - 0.04)
        # Subtle horizontal venetian blinds slats at top of office window
        for bi in range(4):
            sz = bz1 - 0.12 - bi * 0.10
            add_box(f"{bname}_Blind_{bi}", col_arch, mat_cornice, bx0 + 0.07, bx1 - 0.07, 0.08, 0.14, sz - 0.02, sz)
        # Realistic reflective tinted glass pane
        add_box(f"{bname}_Glass", col_arch, mat_glass_upper, bx0 + 0.05, bx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, bz0 + 0.05, bz1 - 0.05)

    # Central Second-Floor Balcony Slab & Modern Metal Railing
    add_box("Balcony_Slab", col_arch, mat_cornice, -1.48, 1.48, Y_FRONT_WALL - 0.52, Y_FRONT_WALL + 0.04, 3.96, 4.14, bevel=0.012)
    # Modern dark aluminum balcony top & bottom rails + vertical balusters
    add_box("Balcony_RailTop", col_arch, mat_alum, -1.46, 1.46, Y_FRONT_WALL - 0.50, Y_FRONT_WALL - 0.44, 5.04, 5.10)
    add_box("Balcony_RailBot", col_arch, mat_alum, -1.46, 1.46, Y_FRONT_WALL - 0.50, Y_FRONT_WALL - 0.45, 4.20, 4.24)
    add_box("Balcony_SideL", col_arch, mat_alum, -1.46, -1.41, Y_FRONT_WALL - 0.50, Y_FRONT_WALL, 5.04, 5.10)
    add_box("Balcony_SideR", col_arch, mat_alum, 1.41, 1.46, Y_FRONT_WALL - 0.50, Y_FRONT_WALL, 5.04, 5.10)
    for bi in range(13):
        bx = -1.42 + bi * (2.84 / 12.0)
        add_box(f"Balcony_Baluster_{bi}", col_arch, mat_alum, bx - 0.016, bx + 0.016, Y_FRONT_WALL - 0.49, Y_FRONT_WALL - 0.46, 4.14, 5.05)

    # Roofline Cornice & Civic Pediment with Properly Proportioned Official National Emblem
    add_box("Roof_Cornice_Main", col_arch, mat_cornice, X_MIN, X_MAX, Y_FRONT_WALL - 0.16, 0.12, 7.64, 7.86, bevel=0.015)
    add_box("Roof_Parapet_Front", col_arch, mat_cream_upper, X_MIN, X_MAX, Y_FRONT_WALL - 0.04, 0.18, 7.86, 8.24)
    add_box("Roof_RedAccentBand", col_arch, mat_red, X_MIN + 0.06, X_MAX - 0.06, Y_FRONT_WALL - 0.07, Y_FRONT_WALL - 0.02, 7.98, 8.10)
    add_box("Roof_GoldAccentLine", col_arch, mat_gold, X_MIN + 0.04, X_MAX - 0.04, Y_FRONT_WALL - 0.08, Y_FRONT_WALL - 0.02, 8.10, 8.14)

    # Raised Central Civic Pediment (Z up to 8.445, matching original height!)
    add_box("Pediment_Body", col_arch, mat_cream_upper, -1.68, 1.68, Y_FRONT_WALL - 0.08, 0.18, 7.86, 8.38, bevel=0.015)
    add_box("Pediment_Cap", col_arch, mat_cornice, -1.78, 1.78, Y_FRONT_WALL - 0.14, 0.20, 8.36, Z_MAX, bevel=0.012)
    add_box("Pediment_RedPanel", col_arch, mat_red, -1.52, 1.52, Y_FRONT_WALL - 0.10, Y_FRONT_WALL - 0.06, 7.90, 8.32)
    # Official National Emblem medallion on central facade pediment (modest, accurate 0.56m x 0.57m)
    em_h = 0.56
    em_w = em_h * EMBLEM_ASPECT
    add_front_quad(
        "Pediment_NationalEmblem",
        col_flag,
        mat_emblem_vn,
        -em_w * 0.5,
        em_w * 0.5,
        Y_FRONT_WALL - 0.115,
        7.83,
        7.83 + em_h,
    )

    # =========================================================================
    # 4. VIETNAMESE NATIONAL FLAG & FLAGPOLE (Exact 3:2 ratio, waving fabric)
    # =========================================================================
    fp_x, fp_y = -2.02, -0.78
    add_cylinder("Flagpole_Base1", col_flag, mat_granite, fp_x, fp_y, 0.00, 0.24, 0.22, 0.19, 8)
    add_cylinder("Flagpole_Base2", col_flag, mat_cornice, fp_x, fp_y, 0.24, 0.36, 0.16, 0.13, 8)
    add_cylinder("Flagpole_GoldCollar", col_flag, mat_gold, fp_x, fp_y, 0.36, 0.42, 0.07, 0.06, 10)
    add_cylinder("Flagpole_Shaft", col_flag, mat_steel, fp_x, fp_y, 0.42, 6.22, 0.036, 0.024, 12)
    # Gold spherical finial
    mesh_fin = bpy.data.meshes.new("Flagpole_Finial")
    obj_fin = bpy.data.objects.new("Flagpole_Finial", mesh_fin)
    link_obj(obj_fin, col_flag)
    bm_fin = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_fin, u_segments=12, v_segments=8, radius=0.065, matrix=Matrix.Translation((fp_x, fp_y, 6.26))
    )
    bm_fin.to_mesh(mesh_fin)
    bm_fin.free()
    obj_fin.data.materials.append(mat_gold)

    # Official Vietnamese National Flag (1.35m x 0.90m = exact 3:2)
    add_waving_flag("Vietnam_National_Flag", col_flag, mat_flag_vn, fp_x - 0.02, fp_y, 5.20, 1.35, 0.90)

    # =========================================================================
    # 5. GROUND-FLOOR WINDOWS & LIGHTWEIGHT PUBLIC SERVICE OFFICE PREVIEW
    # =========================================================================
    # Left & Right Window Frames + Clear Glass
    for side_name, wx0, wx1 in [("WinL", -4.04, -1.24), ("WinR", 1.24, 4.04)]:
        # Window sill
        add_box(f"{side_name}_Sill", col_arch, mat_cornice, wx0 - 0.03, wx1 + 0.03, Y_FRONT_WALL - 0.08, 0.06, 0.68, 0.76)
        # Modern aluminum frame + mullions
        add_box(f"{side_name}_FrmL", col_arch, mat_alum, wx0, wx0 + 0.05, Y_FRONT_WALL - 0.02, 0.05, 0.76, 2.72)
        add_box(f"{side_name}_FrmR", col_arch, mat_alum, wx1 - 0.05, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.76, 2.72)
        add_box(f"{side_name}_FrmB", col_arch, mat_alum, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 0.76, 0.81)
        add_box(f"{side_name}_FrmT", col_arch, mat_alum, wx0, wx1, Y_FRONT_WALL - 0.02, 0.05, 2.67, 2.72)
        wmid = (wx0 + wx1) * 0.5
        add_box(f"{side_name}_Mul", col_arch, mat_alum, wmid - 0.022, wmid + 0.022, Y_FRONT_WALL - 0.01, 0.04, 0.81, 2.67)
        add_box(f"{side_name}_Transom", col_arch, mat_alum, wx0, wx1, Y_FRONT_WALL - 0.01, 0.04, 2.26, 2.30)
        # Clear low-opacity glass pane so office preview is clearly visible
        add_box(f"{side_name}_Glass", col_arch, mat_glass_ground, wx0 + 0.05, wx1 - 0.05, Y_FRONT_WALL + 0.01, Y_FRONT_WALL + 0.03, 0.81, 2.67)

    # Lightweight Office Preview Alcoves (Left Bay X:-4.08..-1.18, Right Bay X:+1.18..+4.08, Y: 0.05..2.35)
    # Center corridor X in [-1.18, +1.18] remains open for the existing ShopWindow NPC preview!
    for bay, bx0, bx1 in [("OfficeL", -4.10, -1.16), ("OfficeR", 1.16, 4.10)]:
        add_box(f"{bay}_Floor", col_office, mat_tile_floor, bx0, bx1, 0.04, 2.35, 0.00, 0.14)
        add_box(f"{bay}_BackWall", col_office, mat_cream_upper, bx0, bx1, 2.28, 2.38, 0.14, 2.95)
        add_box(f"{bay}_Ceiling", col_office, mat_cornice, bx0, bx1, 0.04, 2.35, 2.86, 2.96)
        # Recessed office ceiling LED light strip (gives warm inviting night glow)
        add_box(f"{bay}_CeilingLED", col_office, mat_led_soffit, bx0 + 0.40, bx1 - 0.40, 0.85, 1.35, 2.84, 2.86)

    # --- LEFT OFFICE BAY: Reception Counter, Computer Terminals, Folders, Filing Cabinets ---
    # Reception Counter (wood base + navy front panel + stone top)
    add_box("Rec_CounterBase", col_office, mat_navy, -3.72, -1.52, 0.86, 1.48, 0.14, 1.06, bevel=0.01)
    add_box("Rec_CounterTop", col_office, mat_wood_desk, -3.76, -1.48, 0.80, 1.54, 1.06, 1.13, bevel=0.01)
    add_box("Rec_CounterTrim", col_office, mat_gold, -3.72, -1.52, 0.85, 0.87, 0.94, 0.98)
    # 2 Computer Terminals on Reception Counter
    for idx, cx in enumerate([-3.20, -2.06]):
        add_box(f"PC_Stand_{idx}", col_office, mat_alum, cx - 0.06, cx + 0.06, 1.06, 1.20, 1.13, 1.24)
        add_box(f"PC_Monitor_{idx}", col_office, mat_alum, cx - 0.24, cx + 0.24, 1.10, 1.16, 1.24, 1.54, bevel=0.006)
        add_box(f"PC_Screen_{idx}", col_office, mat_screen_glow, cx - 0.21, cx + 0.21, 1.095, 1.105, 1.27, 1.51)
        add_box(f"PC_Keyboard_{idx}", col_office, mat_alum, cx - 0.18, cx + 0.18, 0.90, 1.03, 1.13, 1.155)
    # Document folders & binder stack on counter
    for fi in range(4):
        add_box(
            f"Doc_Folder_{fi}",
            col_office,
            mat_folder_tan if fi % 2 == 0 else mat_navy,
            -2.74,
            -2.46,
            0.94,
            1.22,
            1.13 + fi * 0.025,
            1.152 + fi * 0.025,
        )
    # Filing Cabinets along left bay back wall
    for fci, fx in enumerate([-3.82, -3.32]):
        add_box(f"FileCab_{fci}", col_office, mat_cabinet_gray, fx, fx + 0.46, 1.82, 2.26, 0.14, 1.72, bevel=0.01)
        for dr in range(4):
            dz = 0.24 + dr * 0.36
            add_box(f"FileCab_Handle_{fci}_{dr}", col_office, mat_steel, fx + 0.16, fx + 0.30, 1.79, 1.82, dz + 0.14, dz + 0.18)
    # Reception Backdrop Sign mounted on left office back wall
    add_front_quad("Office_ReceptionBanner", col_office, mat_office_sign, -3.90, -1.34, 2.26, 1.78, 2.42)

    # --- RIGHT OFFICE BAY: Citizen Waiting Chairs, Security/Info Desk, Queue Display ---
    # Row of 3 civic waiting chairs facing front/center
    add_box("WaitChair_Beam", col_office, mat_alum, 1.48, 3.04, 1.10, 1.18, 0.42, 0.48)
    for ci, chx in enumerate([1.74, 2.26, 2.78]):
        add_box(f"WaitChair_Seat_{ci}", col_office, mat_chair_blue, chx - 0.21, chx + 0.21, 0.92, 1.32, 0.48, 0.54, bevel=0.01)
        add_box(f"WaitChair_Back_{ci}", col_office, mat_chair_blue, chx - 0.21, chx + 0.21, 1.26, 1.33, 0.54, 0.96, bevel=0.01)
        add_box(f"WaitChair_Leg_{ci}", col_office, mat_steel, chx - 0.04, chx + 0.04, 1.10, 1.18, 0.14, 0.44)
    # Information / Security Desk on right side of right bay
    add_box("InfoDesk_Body", col_office, mat_wood_desk, 3.16, 3.98, 0.78, 1.48, 0.14, 0.86, bevel=0.01)
    add_box("InfoDesk_PC", col_office, mat_alum, 3.36, 3.78, 1.04, 1.10, 0.94, 1.24)
    add_box("InfoDesk_Screen", col_office, mat_screen_glow, 3.39, 3.75, 1.035, 1.045, 0.97, 1.21)
    # Queue Number LED Display mounted on right office back wall (emissive, clearly readable!)
    add_box("Queue_Housing", col_office, mat_alum, 1.46, 2.76, 2.18, 2.27, 1.76, 2.42, bevel=0.01)
    add_front_quad("Queue_Face", col_office, mat_queue_led, 1.50, 2.72, 2.172, 1.80, 2.38)
    # Public Information Poster on right office back wall
    add_front_quad("Office_PosterR", col_office, mat_service_dir, 2.86, 3.96, 2.26, 1.58, 2.28)

    # =========================================================================
    # 6. OUTDOOR PUBLIC ASSETS (Info Board, Directory Plaque, Bench, Planters, Bollards)
    # =========================================================================
    # Outdoor Public Service Information Board (left side, X: -4.18..-3.18, Y: -0.68)
    ib_x0, ib_x1, ib_y = -4.16, -3.20, -0.68
    add_cylinder("InfoBoard_PostL", col_outdoor, mat_navy, ib_x0 + 0.05, ib_y, 0.00, 2.12, 0.032, 0.032, 8)
    add_cylinder("InfoBoard_PostR", col_outdoor, mat_navy, ib_x1 - 0.05, ib_y, 0.00, 2.12, 0.032, 0.032, 8)
    add_box("InfoBoard_Frame", col_outdoor, mat_navy, ib_x0, ib_x1, ib_y - 0.06, ib_y + 0.05, 0.78, 2.08, bevel=0.012)
    add_box("InfoBoard_Roof", col_outdoor, mat_red, ib_x0 - 0.05, ib_x1 + 0.05, ib_y - 0.16, ib_y + 0.09, 2.08, 2.15, bevel=0.01)
    add_front_quad("InfoBoard_Face", col_outdoor, mat_info_board, ib_x0 + 0.04, ib_x1 - 0.04, ib_y - 0.066, 0.82, 2.04)

    # Wall-Mounted Administrative Service Directory Plaque (right of entrance)
    add_box("DirPlaque_Back", col_sign, mat_gold, 1.32, 2.28, Y_FRONT_WALL - 0.08, Y_FRONT_WALL - 0.02, 1.24, 1.84, bevel=0.008)
    add_front_quad("DirPlaque_Face", col_sign, mat_service_dir, 1.34, 2.26, Y_FRONT_WALL - 0.086, 1.26, 1.82)

    # Outdoor Waiting Bench (right side under window, X: +2.45..+3.85, Y: -0.82..-0.44)
    for leg_x in (2.56, 3.74):
        add_box(f"Bench_Leg_{leg_x}", col_outdoor, mat_alum, leg_x - 0.035, leg_x + 0.035, -0.80, -0.46, 0.00, 0.44)
        add_box(f"Bench_BackPost_{leg_x}", col_outdoor, mat_alum, leg_x - 0.03, leg_x + 0.03, -0.50, -0.45, 0.44, 0.86)
    for si in range(3):
        add_box(f"Bench_SeatSlat_{si}", col_outdoor, mat_bench_wood, 2.46, 3.84, -0.82 + si * 0.12, -0.73 + si * 0.12, 0.44, 0.48, bevel=0.006)
    for bi in range(2):
        add_box(f"Bench_BackSlat_{bi}", col_outdoor, mat_bench_wood, 2.46, 3.84, -0.52, -0.47, 0.58 + bi * 0.15, 0.69 + bi * 0.15, bevel=0.006)

    # Decorative Stone Planters & Shrubs flanking entrance
    for pname, px, py in [("Planter_L", -1.26, -0.68), ("Planter_R", 1.26, -0.68)]:
        add_box(f"{pname}_Pot", col_outdoor, mat_planter_stone, px - 0.24, px + 0.24, py - 0.22, py + 0.22, 0.00, 0.44, bevel=0.015)
        add_box(f"{pname}_Rim", col_outdoor, mat_cornice, px - 0.27, px + 0.27, py - 0.25, py + 0.25, 0.40, 0.46, bevel=0.01)
        add_box(f"{pname}_Soil", col_outdoor, mat_soil, px - 0.20, px + 0.20, py - 0.18, py + 0.18, 0.38, 0.43)
        add_shrub(f"{pname}_Shrub", col_outdoor, mat_leaf, mat_leaf_light, px, py, 0.42, radius=0.22)

    # Protective Security Bollards along sidewalk curb (clear 2.96m center pedestrian path!)
    for bi, bx in enumerate([-4.22, -1.48, 1.48, 4.22]):
        by = -2.18
        add_cylinder(f"Bollard_Body_{bi}", col_outdoor, mat_steel, bx, by, 0.00, 0.82, 0.068, 0.065, 10)
        add_cylinder(f"Bollard_Band_{bi}", col_outdoor, mat_yellow_safety, bx, by, 0.60, 0.72, 0.071, 0.071, 10)
        add_cylinder(f"Bollard_Cap_{bi}", col_outdoor, mat_navy, bx, by, 0.82, 0.86, 0.065, 0.035, 10)

    # =========================================================================
    # 7. TRAFFIC CONES & DESIGNATED PARKING SIGN (Sidewalk kept clear of parked vehicles)
    # =========================================================================

    # C. Traffic Cones (bright orange with white reflective band)
    for ci, (cx, cy) in enumerate([(1.78, -1.96), (3.68, -1.96)]):
        add_box(f"Cone_Base_{ci}", col_outdoor, mat_cone_orange, cx - 0.14, cx + 0.14, cy - 0.14, cy + 0.14, 0.00, 0.035)
        add_cylinder(f"Cone_Body_{ci}", col_outdoor, mat_cone_orange, cx, cy, 0.035, 0.52, 0.11, 0.028, 10)
        add_cylinder(f"Cone_Stripe_{ci}", col_outdoor, mat_white_gloss, cx, cy, 0.24, 0.35, 0.078, 0.056, 10)

    # D. Designated Police Parking Sign (X = +4.10, Y = -1.78)
    pk_x, pk_y = 4.08, -1.78
    add_cylinder("ParkSign_Pole", col_outdoor, mat_steel, pk_x, pk_y, 0.00, 2.08, 0.028, 0.028, 8)
    add_box("ParkSign_Back", col_outdoor, mat_steel, pk_x - 0.24, pk_x + 0.24, pk_y - 0.04, pk_y + 0.01, 1.48, 2.08, bevel=0.008)
    add_front_quad("ParkSign_Face", col_outdoor, mat_parking_sign, pk_x - 0.23, pk_x + 0.23, pk_y - 0.046, 1.49, 2.07)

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

    print(f"EXPORTED: {OUT_GLB}")
    print(f"BLENDER SOURCE: {OUT_BLEND}")
    print(f"BATCHED MESHES (DRAW CALLS): {mesh_count}")
    print(f"TRIANGLES: {total_tris}")
    print(f"BBOX MIN: {[round(v, 3) for v in mins]}  MAX: {[round(v, 3) for v in maxs]}")


if __name__ == "__main__":
    build_police_station()
