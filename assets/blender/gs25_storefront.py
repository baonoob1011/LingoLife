import bpy
import bmesh
import json
import math
import struct
from pathlib import Path
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2]
BLENDER_DIR = ROOT / "assets" / "blender"
PUBLIC_3D = ROOT / "src" / "fe" / "public" / "assets" / "3d"
ATLAS_ALBEDO = BLENDER_DIR / "gs25_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "gs25_emissive.png"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h):
    h = h.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def make_pbr(name, color_hex, roughness=0.45, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_atlas_material():
    mat = bpy.data.materials.new(name="GS25_BrandingAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Metallic"].default_value = 0.05

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    img_alb = bpy.data.images.load(str(ATLAS_ALBEDO), check_existing=True)
    img_alb.pack()
    tex_alb.image = img_alb
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_emi = nt.nodes.new("ShaderNodeTexImage")
    img_emi = bpy.data.images.load(str(ATLAS_EMISSIVE), check_existing=True)
    img_emi.pack()
    tex_emi.image = img_emi
    nt.links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.45
    return mat


def add_box(bm, mat_idx, cx, cy, cz, sx, sy, sz, bevel=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = res["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel,
            offset_type="OFFSET",
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        for f in bm.faces:
            if f.material_index == 0 and mat_idx != 0:
                pass


def add_beveled_box_obj(name, mat, cx, cy, cz, sx, sy, sz, bevel=0.025):
    bm = bmesh.new()
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            offset_type="OFFSET",
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_cylinder_obj(name, mat, cx, cy, cz, radius, depth, segments=24, rot_x=0.0):
    bm = bmesh.new()
    rot = Matrix.Rotation(rot_x, 4, "X")
    m = Matrix.Translation((cx, cy, cz)) @ rot
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
        matrix=m,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_uv_quad(name, mat, cx, cy, cz, width, height, u0, v0, u1, v1, facing="-Y"):
    """Create a UV-mapped quad facing -Y (front of north-side Maple Street building)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw = width / 2.0
    hh = height / 2.0
    if facing == "-Y":
        # Facing south (-Y in Blender -> +Z in Three.js)
        # Left is -X, Right is +X, Bottom is -Z, Top is +Z
        v_bl = bm.verts.new((cx - hw, cy, cz - hh))
        v_br = bm.verts.new((cx + hw, cy, cz - hh))
        v_tr = bm.verts.new((cx + hw, cy, cz + hh))
        v_tl = bm.verts.new((cx - hw, cy, cz + hh))
    else:
        v_bl = bm.verts.new((cx + hw, cy, cz - hh))
        v_br = bm.verts.new((cx - hw, cy, cz - hh))
        v_tr = bm.verts.new((cx - hw, cy, cz + hh))
        v_tl = bm.verts.new((cx + hw, cy, cz + hh))
    face = bm.faces.new((v_bl, v_br, v_tr, v_tl))
    uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_uv_disc(name, mat, cx, cy, cz, radius, u_center, v_center, u_rad, v_rad, segments=32):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    verts = []
    for i in range(segments):
        a = 2.0 * math.pi * i / segments
        verts.append(bm.verts.new((cx + math.cos(a) * radius, cy, cz + math.sin(a) * radius)))
    face = bm.faces.new(verts)
    for i, loop in enumerate(face.loops):
        a = 2.0 * math.pi * i / segments
        loop[uv_layer].uv = (u_center + math.cos(a) * u_rad, v_center + math.sin(a) * v_rad)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def glb_triangle_count(path: Path) -> int:
    data = path.read_bytes()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    total = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            total += gltf["accessors"][prim["indices"]]["count"] // 3
    return total


def build_gs25_exterior():
    clear_scene()
    X = 12.0  # Center X in Blender for Maple Market (world_x = 12 * 0.84 - 5.618 = 4.462)

    m_white = make_pbr("GS25_WhiteCladding", "#F2F5F9", roughness=0.42, metallic=0.05)
    m_grey = make_pbr("GS25_CoolGrey", "#DCE3EC", roughness=0.48, metallic=0.06)
    m_blue = make_pbr("GS25_BluePanel", "#0072CE", roughness=0.34, metallic=0.14)
    m_navy = make_pbr("GS25_DeepNavy", "#101C2E", roughness=0.28, metallic=0.32)
    m_orange = make_pbr("GS25_OrangeAccent", "#FF6B00", roughness=0.30, metallic=0.10)
    m_alum = make_pbr("GS25_Aluminum", "#27323F", roughness=0.26, metallic=0.82)
    m_silver = make_pbr("GS25_SilverMetal", "#CFD8E3", roughness=0.25, metallic=0.85)
    m_glass = make_pbr("GS25_UpperGlass", "#6B98B8", roughness=0.08, metallic=0.22)
    m_led = make_pbr("GS25_LEDWhite", "#FFFFFF", roughness=0.15, metallic=0.0, emission_hex="#F4FAFF", emission_strength=2.6)
    m_floor = make_pbr("GS25_EntranceFloor", "#D8E0E8", roughness=0.52, metallic=0.04)
    m_atlas = make_atlas_material()

    # =========================================================================
    # 1. STRUCTURAL ENCLOSURE (Rear wall, side walls, ground floor ceiling slab)
    # =========================================================================
    add_beveled_box_obj("GS25_RearWall", m_white, X, 16.0, 2.0, 10.0, 0.25, 4.0, bevel=0.0)
    for t in (-1, 1):
        add_beveled_box_obj(f"GS25_SideWall_{t}", m_white, X + 4.9 * t, 11.5, 2.0, 0.22, 8.85, 4.0, bevel=0.0)

    # Clean entrance threshold apron
    add_beveled_box_obj("GS25_EntranceFloor", m_floor, X, 6.72, 0.018, 2.4, 0.92, 0.036, bevel=0.008)
    add_beveled_box_obj("GS25_EntryMat", m_navy, X, 6.76, 0.042, 1.56, 0.56, 0.014, bevel=0.004)

    # =========================================================================
    # 2. GROUND FLOOR MODERN STOREFRONT FACADE (White + GS25 Blue + Orange + Aluminum)
    # =========================================================================
    # Outer architectural columns (left & right corners)
    for t in (-1, 1):
        # Main white architectural cladding pier
        add_beveled_box_obj(f"GS25_PierWhite_{t}", m_white, X + 4.74 * t, 6.96, 1.54, 0.54, 0.36, 3.08, bevel=0.025)
        # Vertical GS25 blue accent fin on outer edge
        add_beveled_box_obj(f"GS25_PierBlue_{t}", m_blue, X + 4.86 * t, 6.80, 1.54, 0.16, 0.14, 3.04, bevel=0.015)
        # Thin orange accent vertical line
        add_beveled_box_obj(f"GS25_PierOrange_{t}", m_orange, X + 4.66 * t, 6.78, 1.54, 0.055, 0.06, 2.98, bevel=0.008)

        # Lower storefront bulkhead/kickplate below wide glass windows (X: 1.05..4.52)
        bx = X + 2.78 * t
        bw = 3.46
        add_beveled_box_obj(f"GS25_BulkheadBase_{t}", m_blue, bx, 6.97, 0.36, bw, 0.28, 0.72, bevel=0.018)
        add_beveled_box_obj(f"GS25_BulkheadPanel_{t}", m_white, bx, 6.84, 0.36, bw - 0.18, 0.06, 0.56, bevel=0.012)
        # Orange horizontal brand stripe along bulkhead top
        add_beveled_box_obj(f"GS25_BulkheadOrange_{t}", m_orange, bx, 6.82, 0.72, bw + 0.02, 0.09, 0.065, bevel=0.008)
        # Brushed aluminum window sill
        add_beveled_box_obj(f"GS25_WindowSill_{t}", m_silver, bx, 6.91, 0.80, bw + 0.06, 0.34, 0.09, bevel=0.012)

        # Upper aluminum window transom beam (Z = 2.62..2.98)
        add_beveled_box_obj(f"GS25_WindowHeader_{t}", m_alum, bx, 6.94, 2.66, bw + 0.06, 0.24, 0.14, bevel=0.01)
        add_beveled_box_obj(f"GS25_HeaderPanel_{t}", m_grey, bx, 6.95, 2.86, bw + 0.06, 0.26, 0.26, bevel=0.01)

        # Dark-aluminum vertical window mullions (outer, center divider, inner)
        for mx in (1.08, 2.78, 4.46):
            add_beveled_box_obj(f"GS25_Mullion_{t}_{mx}", m_alum, X + mx * t, 6.94, 1.73, 0.09, 0.16, 1.82, bevel=0.008)

    # Central automatic sliding door portal surround (opening X = 12 ± 0.90, Z = 0..2.57)
    for t in (-1, 1):
        add_beveled_box_obj(f"GS25_DoorJamb_{t}", m_alum, X + 0.98 * t, 6.92, 1.49, 0.14, 0.26, 2.98, bevel=0.01)
    # Door transom header & sleek blue/orange entry accent
    add_beveled_box_obj("GS25_DoorHeader", m_alum, X, 6.92, 2.78, 2.12, 0.26, 0.40, bevel=0.012)
    add_beveled_box_obj("GS25_DoorAccentBlue", m_blue, X, 6.79, 2.72, 1.88, 0.05, 0.12, bevel=0.006)
    add_beveled_box_obj("GS25_DoorAccentOrange", m_orange, X, 6.79, 2.62, 1.88, 0.05, 0.045, bevel=0.005)
    # Modern LED entrance light bar above sliding doors
    add_beveled_box_obj("GS25_EntryLightBar", m_led, X, 6.72, 2.95, 1.70, 0.10, 0.04, bevel=0.005)

    # =========================================================================
    # 3. OVERHANGING ILLUMINATED GS25 FASCIA SIGN & LED CANOPY SOFFIT
    # =========================================================================
    # Canopy soffit box projecting forward to Y = 6.32 (Z = 2.98..3.10)
    add_beveled_box_obj("GS25_CanopySoffit", m_navy, X, 6.68, 3.04, 10.16, 0.74, 0.12, bevel=0.015)
    # 8 recessed white LED downlights on underside of canopy soffit
    for i in range(8):
        lx = X - 4.2 + i * 1.2
        add_cylinder_obj(f"GS25_SoffitLED_{i}", m_led, lx, 6.52, 2.975, 0.085, 0.02, segments=16)

    # Main Illuminated GS25 Fascia Housing (Z = 3.08..4.06, Y = 6.32..7.02)
    add_beveled_box_obj("GS25_FasciaBox", m_navy, X, 6.67, 3.57, 10.12, 0.68, 0.98, bevel=0.022)
    # Brushed silver architectural top & bottom fascia rails
    add_beveled_box_obj("GS25_FasciaTopTrim", m_silver, X, 6.66, 4.08, 10.22, 0.74, 0.08, bevel=0.014)
    add_beveled_box_obj("GS25_FasciaBotTrim", m_silver, X, 6.66, 3.07, 10.20, 0.72, 0.06, bevel=0.01)

    # Side fascia returns (blue + orange branding visible from left/right street angles)
    for t in (-1, 1):
        add_beveled_box_obj(f"GS25_FasciaSideBlue_{t}", m_blue, X + 5.07 * t, 6.67, 3.60, 0.04, 0.62, 0.74, bevel=0.006)
        add_beveled_box_obj(f"GS25_FasciaSideOrange_{t}", m_orange, X + 5.07 * t, 6.67, 3.16, 0.045, 0.62, 0.10, bevel=0.005)

    # UV-mapped Front Illuminated GS25 Fascia Sign (Region 1: u 0..1, v 0.65..1.0)
    add_uv_quad("GS25_MainSignFace", m_atlas, X, 6.318, 3.57, 9.88, 0.90, 0.0, 0.6504, 1.0, 1.0)

    # =========================================================================
    # 4. WINDOW BRANDING: HANGING GS25 SIGN, CAFE25, OPEN 24H, POSTERS & FROSTING
    # =========================================================================
    # Left window: Circular hanging illuminated GS25 sign (like reference photo!)
    add_cylinder_obj("GS25_HangingRod", m_alum, X - 1.92, 7.12, 2.42, 0.022, 0.50, segments=10)
    add_cylinder_obj("GS25_HangingBody", m_navy, X - 1.92, 7.12, 1.88, 0.38, 0.09, segments=28, rot_x=math.pi / 2)
    add_uv_disc(
        "GS25_HangingFace",
        m_atlas,
        X - 1.92,
        7.072,
        1.88,
        0.365,
        u_center=0.125,
        v_center=0.4004,
        u_rad=0.106,
        v_rad=0.212,
        segments=28,
    )

    # Left outer window: Promotional Poster 1 (1+1 MEGA DEAL, Region 5)
    add_beveled_box_obj("GS25_Poster1Frame", m_silver, X - 3.62, 7.10, 1.72, 0.98, 0.04, 1.04, bevel=0.008)
    add_uv_quad("GS25_Poster1Face", m_atlas, X - 3.62, 7.076, 1.72, 0.92, 0.96, 0.50, 0.1504, 0.75, 0.6504)

    # Right inner window: CAFE25 illuminated badge (Region 3), positioned cleanly below OPEN 24 HOURS
    add_beveled_box_obj("GS25_Cafe25Frame", m_silver, X + 1.92, 7.10, 1.88, 0.96, 0.04, 0.44, bevel=0.008)
    add_uv_quad("GS25_Cafe25Face", m_atlas, X + 1.92, 7.076, 1.88, 0.92, 0.40, 0.25, 0.4004, 0.50, 0.6504)

    # Right outer window: Promotional Poster 2 (FRESH TO GO KIMBAP & RAMEN, Region 6)
    add_beveled_box_obj("GS25_Poster2Frame", m_silver, X + 3.62, 7.10, 1.76, 0.98, 0.04, 1.04, bevel=0.008)
    add_uv_quad("GS25_Poster2Face", m_atlas, X + 3.62, 7.076, 1.76, 0.92, 0.96, 0.75, 0.1504, 1.0, 0.6504)

    # Lower blue GS25 frosted glass accent strips along bottom of side windows (Region 7)
    for t in (-1, 1):
        add_uv_quad(
            f"GS25_WindowFrost_{t}",
            m_atlas,
            X + 2.78 * t,
            6.96,
            1.08,
            3.36,
            0.38,
            0.0 if t < 0 else 0.5,
            0.0,
            0.5 if t < 0 else 1.0,
            0.15,
        )

    # =========================================================================
    # 5. SECOND FLOOR MODERN ARCHITECTURAL FACADE (Replaces outdated red brick)
    # =========================================================================
    # Floor separation slab / architectural cornice
    add_beveled_box_obj("GS25_MidCornice", m_white, X, 11.48, 4.18, 10.32, 9.56, 0.20, bevel=0.02)
    # Main upper building mass (clean modern white composite cladding)
    add_beveled_box_obj("GS25_UpperBody", m_white, X, 11.50, 5.76, 9.94, 9.02, 3.04, bevel=0.02)
    # Vertical GS25 blue architectural accent columns on 2nd floor corners
    for t in (-1, 1):
        add_beveled_box_obj(f"GS25_UpperBlueFin_{t}", m_blue, X + 4.80 * t, 7.02, 5.76, 0.36, 0.24, 3.00, bevel=0.015)

    # 4 sleek modern aluminum-framed 2nd-floor windows
    for wx in (-3.45, -1.15, 1.15, 3.45):
        add_beveled_box_obj(f"GS25_UpWinFrame_{wx}", m_alum, X + wx, 6.96, 5.74, 1.66, 0.16, 2.04, bevel=0.012)
        for dx in (-0.36, 0.36):
            add_beveled_box_obj(f"GS25_UpWinGlass_{wx}_{dx}", m_glass, X + wx + dx, 6.89, 5.74, 0.64, 0.05, 1.82, bevel=0.0)
        add_beveled_box_obj(f"GS25_UpWinSill_{wx}", m_silver, X + wx, 6.84, 4.68, 1.78, 0.28, 0.10, bevel=0.01)

    # Modern rooftop parapet & HVAC unit
    add_beveled_box_obj("GS25_RoofCornice", m_white, X, 11.50, 7.34, 10.36, 9.48, 0.22, bevel=0.02)
    add_beveled_box_obj("GS25_RoofParapet", m_navy, X, 11.50, 7.53, 10.16, 9.32, 0.18, bevel=0.015)
    add_beveled_box_obj("GS25_RoofHVAC", m_grey, X + 2.0, 12.0, 8.0, 2.0, 1.9, 0.78, bevel=0.03)
    add_beveled_box_obj("GS25_RoofHVACGrille", m_alum, X + 2.0, 11.04, 8.0, 1.5, 0.06, 0.52, bevel=0.008)

    # Static batching: join all meshes sharing the same PBR material to minimize draw calls
    by_mat = {}
    for obj in list(bpy.context.scene.collection.objects):
        if obj.type == "MESH" and obj.data.materials:
            mname = obj.data.materials[0].name
            by_mat.setdefault(mname, []).append(obj)
    for mname, objs in by_mat.items():
        if len(objs) <= 1:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = f"GS25_Batch_{mname}"

    # Save editable .blend file
    blend_out = BLENDER_DIR / "GS25-Storefront.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out), compress=True)

    # Export buildings/market.glb
    glb_out = PUBLIC_3D / "buildings" / "market.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_out),
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    tris = glb_triangle_count(glb_out)
    print(f"Exported GS25 exterior -> {glb_out} ({tris} triangles)")
    return tris


def build_gs25_window_preview():
    """Build lightweight single-mesh vertex-colored GS25 window display (previews/market.glb).
    Constraints from tests/rooms.mjs:
      - gltf.nodes.length === 1
      - COLOR_0 vertex color attribute
      - min[0] > -3.939, max[0] < 3.939, max[2] < 0, -min[2] < 9.32
      - triangles < 15000
    """
    clear_scene()
    bm = bmesh.new()
    col_layer = bm.loops.layers.color.new("Col")

    def add_vcol_box(color_hex, cx, cy, cz, sx, sy, sz):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        rgba = hex_rgba(color_hex)
        faces = {f for v in res["verts"] for f in v.link_faces}
        for f in faces:
            for loop in f.loops:
                loop[col_layer] = rgba

    # Coordinates in Blender local space (export glTF converts (x, y, z) -> (x, z, -y)):
    #   x in [-3.82, +3.82]
    #   y in [0.45, 8.30] -> glTF z in [-8.30, -0.45]
    #   z in [0.0, 3.25]

    # 1. Clean bright GS25 floor, white walls, blue/orange interior header band & ceiling LEDs
    add_vcol_box("#EDF2F7", 0.0, 4.35, 0.02, 7.56, 7.75, 0.04)  # bright floor
    add_vcol_box("#F8FBFF", 0.0, 8.20, 1.62, 7.56, 0.12, 3.24)  # back wall
    add_vcol_box("#F4F8FC", -3.76, 4.35, 1.62, 0.12, 7.75, 3.24)  # left wall
    add_vcol_box("#F4F8FC", 3.76, 4.35, 1.62, 0.12, 7.75, 3.24)  # right wall
    add_vcol_box("#F0F6FC", 0.0, 4.35, 3.22, 7.56, 7.75, 0.08)  # ceiling

    # GS25 interior upper wall brand stripe (blue + orange)
    add_vcol_box("#0072CE", 0.0, 8.12, 2.74, 7.40, 0.05, 0.42)
    add_vcol_box("#FF6B00", 0.0, 8.11, 2.49, 7.40, 0.05, 0.08)
    for t in (-1, 1):
        add_vcol_box("#0072CE", 3.68 * t, 4.35, 2.74, 0.05, 7.50, 0.42)
        add_vcol_box("#FF6B00", 3.67 * t, 4.35, 2.49, 0.05, 7.50, 0.08)

    # Bright white ceiling LED light strips (visible from outside!)
    for lx in (-2.2, 0.0, 2.2):
        add_vcol_box("#FFFFFF", lx, 3.4, 3.16, 0.24, 5.2, 0.04)

    # 2. BACK WALL: Tall Glass-Door Beverage Refrigerators (4 bays, brightly lit!)
    drink_colors = ["#1E88E5", "#E53935", "#43A047", "#FB8C00", "#00ACC1", "#FDD835", "#8E24AA", "#FFFFFF"]
    for bay in range(4):
        bx = -2.4 + bay * 1.6
        # Fridge cabinet body & bright illuminated interior back panel (in front of cabinet face!)
        add_vcol_box("#263445", bx, 7.75, 1.24, 1.48, 0.60, 2.44)
        add_vcol_box("#E8F7FF", bx, 7.42, 1.30, 1.32, 0.05, 2.02)
        # Blue header light bar on fridge
        add_vcol_box("#00B4F0", bx, 7.38, 2.34, 1.38, 0.06, 0.16)
        # 5 rows of colorful bottled beverages
        for row in range(5):
            rz = 0.44 + row * 0.38
            add_vcol_box("#D5E2EE", bx, 7.28, rz - 0.11, 1.32, 0.28, 0.03)
            for col in range(6):
                px = bx - 0.52 + col * 0.21
                c = drink_colors[(bay * 3 + row * 2 + col) % len(drink_colors)]
                add_vcol_box(c, px, 7.24, rz + 0.02, 0.11, 0.11, 0.22)
                add_vcol_box("#FFFFFF", px, 7.24, rz + 0.15, 0.06, 0.06, 0.05)

    # 3. RIGHT WINDOW ZONE: Open Grab-and-Go Refrigerated Meal Case (Kimbap, Bento, Sandwiches)
    add_vcol_box("#FFFFFF", 2.45, 1.35, 0.98, 2.15, 0.72, 1.92)
    add_vcol_box("#0072CE", 2.45, 0.98, 1.84, 2.16, 0.06, 0.22)
    add_vcol_box("#FF6B00", 2.45, 0.98, 0.34, 2.16, 0.06, 0.12)
    add_vcol_box("#EAF6FF", 2.45, 1.32, 1.10, 1.96, 0.46, 1.24)
    meal_colors = ["#1C2B3A", "#FF7043", "#66BB6A", "#FFA726", "#29B6F6", "#EF5350"]
    for row in range(3):
        rz = 0.66 + row * 0.36
        add_vcol_box("#CFDCE8", 2.45, 1.20, rz - 0.08, 1.94, 0.42, 0.03)
        for col in range(7):
            mx = 1.62 + col * 0.27
            add_vcol_box(meal_colors[(row + col) % len(meal_colors)], mx, 1.15, rz + 0.03, 0.18, 0.16, 0.14)

    # Right-side tall drink cooler behind grab-and-go
    for fy in (3.2, 4.9):
        add_vcol_box("#1F2D3D", 3.30, fy, 1.22, 0.68, 1.48, 2.40)
        add_vcol_box("#E4F5FF", 2.98, fy, 1.26, 0.08, 1.34, 1.98)
        for row in range(4):
            rz = 0.56 + row * 0.42
            for col in range(5):
                py = fy - 0.50 + col * 0.25
                add_vcol_box(drink_colors[(row + col) % len(drink_colors)], 2.94, py, rz, 0.12, 0.12, 0.24)

    # 4. LEFT WINDOW ZONE: Promotional Endcap + Snack & Instant Noodle Gondola Shelves
    # Promo endcap visible right behind left glass window
    add_vcol_box("#0072CE", -2.42, 1.22, 0.72, 1.95, 0.64, 1.44)
    add_vcol_box("#FF6B00", -2.42, 0.89, 1.36, 1.96, 0.05, 0.22)
    snack_colors = ["#FF5252", "#FFB300", "#2979FF", "#00C853", "#FF6D00", "#AB47BC"]
    for row in range(3):
        rz = 0.44 + row * 0.34
        add_vcol_box("#F4F7FA", -2.42, 1.06, rz - 0.08, 1.84, 0.34, 0.03)
        for col in range(7):
            sx = -3.20 + col * 0.26
            # Instant noodle cups & snack bags
            add_vcol_box(snack_colors[(row * 2 + col) % len(snack_colors)], sx, 1.04, rz + 0.05, 0.19, 0.14, 0.22)

    # Mid-store snack & ramen gondola aisles
    for gy in (2.85, 4.45):
        add_vcol_box("#ECEFF4", -2.35, gy, 0.86, 2.20, 0.62, 1.68)
        add_vcol_box("#0072CE", -2.35, gy, 1.72, 2.22, 0.64, 0.08)
        for row in range(4):
            rz = 0.34 + row * 0.35
            for col in range(8):
                sx = -3.28 + col * 0.26
                c = snack_colors[(int(gy) + row + col) % len(snack_colors)]
                add_vcol_box(c, sx, gy - 0.26, rz + 0.05, 0.18, 0.14, 0.22)

    # 5. CENTER CHECKOUT COUNTER & CAFE25 STATION
    add_vcol_box("#FFFFFF", 0.0, 5.45, 0.52, 2.65, 0.82, 1.04)
    add_vcol_box("#0072CE", 0.0, 5.03, 0.52, 2.66, 0.05, 0.96)
    add_vcol_box("#FF6B00", 0.0, 5.02, 0.96, 2.66, 0.06, 0.08)
    add_vcol_box("#DCE5EF", 0.0, 5.45, 1.06, 2.74, 0.90, 0.07)
    # POS register screen
    add_vcol_box("#1C2733", 0.58, 5.38, 1.32, 0.42, 0.28, 0.34)
    add_vcol_box("#4FC3F7", 0.58, 5.23, 1.35, 0.34, 0.03, 0.22)
    # CAFE25 espresso machine
    add_vcol_box("#212C38", -0.68, 5.42, 1.40, 0.54, 0.44, 0.62)
    add_vcol_box("#CFD8DC", -0.68, 5.19, 1.32, 0.42, 0.04, 0.28)

    mesh = bpy.data.meshes.new("GS25_WindowDisplay")
    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new(name="GS25_PreviewVCol")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    obj = bpy.data.objects.new("GS25_WindowDisplay", mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)

    glb_out = PUBLIC_3D / "previews" / "market.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_out),
        export_format="GLB",
        export_texcoords=False,
        export_normals=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    tris = glb_triangle_count(glb_out)
    print(f"Exported GS25 window preview -> {glb_out} ({tris} triangles)")
    return tris


def update_manifests(ext_tris: int, prev_tris: int):
    # Update worlds/maple.json chunk triangle count for /assets/3d/buildings/market.glb
    maple_path = PUBLIC_3D / "worlds" / "maple.json"
    maple = json.loads(maple_path.read_text(encoding="utf-8"))
    for chunk in maple["chunks"]:
        if chunk["assetPath"] == "/assets/3d/buildings/market.glb":
            chunk["triangles"] = ext_tris
    maple_path.write_text(json.dumps(maple, separators=(",", ":")), encoding="utf-8")

    # Update previews/index.json triangle count for market
    prev_path = PUBLIC_3D / "previews" / "index.json"
    previews = json.loads(prev_path.read_text(encoding="utf-8"))
    previews["market"]["triangles"] = prev_tris
    prev_path.write_text(json.dumps(previews, indent=2) + "\n", encoding="utf-8")
    print(f"Updated manifests: exterior={ext_tris} tris, preview={prev_tris} tris")


if __name__ == "__main__":
    ext_tris = build_gs25_exterior()
    prev_tris = build_gs25_window_preview()
    update_manifests(ext_tris, prev_tris)
