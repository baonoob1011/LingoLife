import bpy
import bmesh
import json
import math
import struct
from pathlib import Path
from mathutils import Matrix

ROOT = Path(r"C:\Users\ACER\Documents\GitHub\LingoLife\LingoLife")
BLENDER_DIR = ROOT / "assets" / "blender"
PUBLIC_3D = ROOT / "src" / "fe" / "public" / "assets" / "3d"
BRAND_DIR = ROOT / "src" / "fe" / "public" / "assets" / "brands" / "iig" / "logo"

IIG_LOGO_PNG = BRAND_DIR / "iig-logo.png"      # 341x224, aspect = 1.5223
TOEIC_PNG = BRAND_DIR / "toeic.png"            # 2224x997, aspect = 2.2307
TOEFL_PNG = BRAND_DIR / "toefl.png"            # 2560x945, aspect = 2.7090
ATLAS_ALBEDO = BLENDER_DIR / "iig_signage_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "iig_signage_emissive.png"

SCALE_X = 0.84  # worlds/maple.json applies scale-x = 0.84 to buildings/school.glb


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


def make_pbr(name, color_hex, roughness=0.42, metallic=0.0, emission_hex=None, emission_strength=0.0):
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


def make_logo_material(name, img_path: Path, emission_strength=0.45):
    """Apply an official unmodified transparent PNG logo directly via Image Texture."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.25
    bsdf.inputs["Metallic"].default_value = 0.0

    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(img_path), check_existing=True)
    img.pack()
    tex.image = img
    tex.extension = "CLIP"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    if emission_strength > 0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_atlas_material():
    mat = bpy.data.materials.new(name="IIG_SignageAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.24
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
    bsdf.inputs["Emission Strength"].default_value = 1.25
    return mat


def add_box_obj(name, mat, cx, cy, cz, sx, sy, sz, bevel=0.02):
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


def add_cyl_obj(name, mat, cx, cy, cz, radius, depth, segments=16, rot_x=0.0):
    bm = bmesh.new()
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_x, 4, "X")
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments, radius1=radius, radius2=radius, depth=depth, matrix=m
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_uv_quad_north(name, mat, cx, cy, cz, width, height, u0=0.0, v0=0.0, u1=1.0, v1=1.0):
    """Quad facing +Y in Blender (North toward Maple Street) so text reads left-to-right."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw = width / 2.0
    hh = height / 2.0
    # Standing on Maple Street looking South (+Z in Three.js = -Y in Blender):
    # Viewer's left is +X, viewer's right is -X.
    v_bl = bm.verts.new((cx + hw, cy, cz - hh))
    v_br = bm.verts.new((cx - hw, cy, cz - hh))
    v_tr = bm.verts.new((cx - hw, cy, cz + hh))
    v_tl = bm.verts.new((cx + hw, cy, cz + hh))
    face = bm.faces.new((v_bl, v_br, v_tr, v_tl))
    for loop, uv in zip(face.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_uv_quad_side(name, mat, cx, cy, cz, width_y, height_z, facing="+X"):
    """Quad on projecting blade sign facing +X or -X."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw = width_y / 2.0
    hh = height_z / 2.0
    if facing == "+X":
        v_bl = bm.verts.new((cx, cy - hw, cz - hh))
        v_br = bm.verts.new((cx, cy + hw, cz - hh))
        v_tr = bm.verts.new((cx, cy + hw, cz + hh))
        v_tl = bm.verts.new((cx, cy - hw, cz + hh))
    else:
        v_bl = bm.verts.new((cx, cy + hw, cz - hh))
        v_br = bm.verts.new((cx, cy - hw, cz - hh))
        v_tr = bm.verts.new((cx, cy - hw, cz + hh))
        v_tl = bm.verts.new((cx, cy + hw, cz + hh))
    face = bm.faces.new((v_bl, v_br, v_tr, v_tl))
    for loop, uv in zip(face.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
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
    return sum(
        gltf["accessors"][p["indices"]]["count"] // 3
        for m in gltf.get("meshes", [])
        for p in m.get("primitives", [])
    )


def build_iig_exterior():
    clear_scene()
    # School building is centered at X=0 in Blender, front facade at Y=-7.0 (facing +Y), rear at Y=-16.0.
    m_white = make_pbr("IIG_WhiteCladding", "#F5F7FA", roughness=0.40, metallic=0.05)
    m_stone = make_pbr("IIG_LightStone", "#E2E8F0", roughness=0.52, metallic=0.04)
    m_navy = make_pbr("IIG_CorporateNavy", "#0A4A8A", roughness=0.32, metallic=0.18)
    m_deep = make_pbr("IIG_DeepNavy", "#082D57", roughness=0.28, metallic=0.28)
    m_green = make_pbr("IIG_BrandGreen", "#4E9F3D", roughness=0.34, metallic=0.10)
    m_orange = make_pbr("IIG_BrandOrange", "#F4821F", roughness=0.32, metallic=0.10)
    m_alum = make_pbr("IIG_DarkAluminum", "#24303E", roughness=0.26, metallic=0.82)
    m_silver = make_pbr("IIG_BrushedSilver", "#CFD8E3", roughness=0.24, metallic=0.86)
    m_glass = make_pbr("IIG_ReflectiveGlass", "#75A8CE", roughness=0.07, metallic=0.26, emission_hex="#8BC4EC", emission_strength=0.16)
    m_led = make_pbr("IIG_WarmWhiteLED", "#FFFFFF", roughness=0.12, metallic=0.0, emission_hex="#F5FAFF", emission_strength=2.5)
    m_plaque = make_pbr("IIG_IlluminatedWhite", "#FFFFFF", roughness=0.18, metallic=0.02, emission_hex="#FFFFFF", emission_strength=0.42)

    m_logo = make_logo_material("IIG_OfficialLogo", IIG_LOGO_PNG, emission_strength=0.38)
    m_toeic = make_logo_material("IIG_OfficialToeic", TOEIC_PNG, emission_strength=0.28)
    m_toefl = make_logo_material("IIG_OfficialToefl", TOEFL_PNG, emission_strength=0.28)
    m_atlas = make_atlas_material()

    # =========================================================================
    # 1. STRUCTURAL ENCLOSURE & CLEAN ENTRANCE FLOOR
    # =========================================================================
    add_box_obj("IIG_RearWall", m_white, 0.0, -16.0, 2.0, 10.0, 0.25, 4.0, bevel=0.0)
    for t in (-1, 1):
        add_box_obj(f"IIG_SideWall_{t}", m_white, 4.9 * t, -11.5, 2.0, 0.22, 8.85, 4.0, bevel=0.0)

    # Clean light-stone entrance threshold apron + navy entrance mat (facing +Y at Y=-6.72)
    add_box_obj("IIG_EntranceFloor", m_stone, 0.0, -6.72, 0.018, 2.45, 0.92, 0.036, bevel=0.008)
    add_box_obj("IIG_EntryMat", m_deep, 0.0, -6.76, 0.042, 1.56, 0.56, 0.014, bevel=0.004)

    # =========================================================================
    # 2. GROUND FLOOR ARCHITECTURAL FACADE (White + IIG Navy + Green/Orange Accents)
    # =========================================================================
    for t in (-1, 1):
        # Outer white architectural columns with IIG navy & tri-color vertical accent fins
        add_box_obj(f"IIG_PierWhite_{t}", m_white, 4.74 * t, -6.96, 1.54, 0.54, 0.36, 3.08, bevel=0.024)
        add_box_obj(f"IIG_PierNavy_{t}", m_navy, 4.86 * t, -6.80, 1.54, 0.16, 0.14, 3.04, bevel=0.014)
        add_box_obj(
            f"IIG_PierAccent_{t}",
            m_green if t > 0 else m_orange,
            4.64 * t,
            -6.78,
            1.54,
            0.055,
            0.06,
            2.98,
            bevel=0.008,
        )

        # Clean white + navy lower storefront bulkhead below wide glass windows
        bx = 2.78 * t
        bw = 3.46
        add_box_obj(f"IIG_BulkheadBase_{t}", m_white, bx, -6.97, 0.38, bw, 0.28, 0.76, bevel=0.018)
        add_box_obj(f"IIG_BulkheadNavy_{t}", m_navy, bx, -6.84, 0.16, bw - 0.08, 0.06, 0.24, bevel=0.01)
        add_box_obj(f"IIG_WindowSill_{t}", m_silver, bx, -6.91, 0.80, bw + 0.06, 0.34, 0.09, bevel=0.012)

        # Upper aluminum window transom & architectural header band
        add_box_obj(f"IIG_WindowHeader_{t}", m_alum, bx, -6.94, 2.66, bw + 0.06, 0.24, 0.14, bevel=0.01)
        add_box_obj(f"IIG_HeaderPanel_{t}", m_stone, bx, -6.95, 2.86, bw + 0.06, 0.26, 0.26, bevel=0.01)

        # Modern dark-aluminum vertical mullions dividing each wide storefront glass bay
        for mx in (1.08, 2.78, 4.46):
            add_box_obj(f"IIG_Mullion_{t}_{mx}", m_alum, mx * t, -6.94, 1.73, 0.09, 0.16, 1.82, bevel=0.008)

    # Central wide glass entrance portal (clear opening X = ±0.90, Z = 0..2.57)
    for t in (-1, 1):
        add_box_obj(f"IIG_DoorJamb_{t}", m_alum, 0.98 * t, -6.92, 1.49, 0.14, 0.26, 2.98, bevel=0.01)
    add_box_obj("IIG_DoorHeader", m_deep, 0.0, -6.92, 2.78, 2.12, 0.26, 0.40, bevel=0.012)
    # Entrance transom sign: "ENTRANCE · RECEPTION / TEST REGISTRATION · CANDIDATE SERVICES"
    add_uv_quad_north("IIG_TransomSign", m_atlas, 0.0, -6.785, 2.78, 1.94, 0.34, 0.0, 0.4531, 0.5, 0.6504)
    # Recessed LED entrance bar above sliding doors
    add_box_obj("IIG_EntryLightBar", m_led, 0.0, -6.72, 2.96, 1.74, 0.10, 0.04, bevel=0.005)

    # =========================================================================
    # 3. MODERN ARCHITECTURAL CANOPY & ILLUMINATED IIG VIỆT NAM FASCIA + OFFICIAL LOGO
    # =========================================================================
    add_box_obj("IIG_CanopySoffit", m_deep, 0.0, -6.66, 3.04, 10.16, 0.76, 0.12, bevel=0.014)
    # 8 recessed white LED soffit downlights (emissive, zero dynamic lights)
    for i in range(8):
        lx = -4.2 + i * 1.2
        add_cyl_obj(f"IIG_SoffitLED_{i}", m_led, lx, -6.48, 2.975, 0.085, 0.02, segments=16)

    # Main Fascia Housing (Z = 3.08..4.06, Y = -6.30..-7.00)
    add_box_obj("IIG_FasciaBox", m_deep, 0.0, -6.65, 3.57, 10.12, 0.70, 0.98, bevel=0.022)
    add_box_obj("IIG_FasciaTopTrim", m_silver, 0.0, -6.64, 4.08, 10.22, 0.76, 0.08, bevel=0.014)
    add_box_obj("IIG_FasciaBotTrim", m_silver, 0.0, -6.64, 3.07, 10.20, 0.74, 0.06, bevel=0.01)

    # Side fascia returns (navy + green/orange accent)
    for t in (-1, 1):
        add_box_obj(f"IIG_FasciaSideNavy_{t}", m_navy, 5.07 * t, -6.65, 3.60, 0.04, 0.64, 0.74, bevel=0.006)
        add_box_obj(
            f"IIG_FasciaSideAccent_{t}",
            m_green if t > 0 else m_orange,
            5.07 * t,
            -6.65,
            3.16,
            0.045,
            0.64,
            0.10,
            bevel=0.005,
        )

    # Main Illuminated Typography Fascia ("IIG VIỆT NAM · ENGLISH TESTING CENTER · TOEIC · TOEFL · MOS")
    add_uv_quad_north("IIG_MainFasciaText", m_atlas, 0.0, -6.295, 3.57, 9.88, 0.90, 0.0, 0.6504, 1.0, 1.0)

    # Illuminated White Logo Plaque on viewer's LEFT of Main Fascia (+X in Blender!)
    # Exact official iig-logo.png aspect = 1.5223, compensated for SCALE_X = 0.84!
    logo_h = 0.68
    logo_w = (logo_h * 1.5223) / SCALE_X
    add_box_obj("IIG_MainLogoPlaque", m_plaque, 3.72, -6.295, 3.60, logo_w + 0.36, 0.06, logo_h + 0.14, bevel=0.012)
    add_uv_quad_north("IIG_MainLogoImage", m_logo, 3.72, -6.260, 3.60, logo_w, logo_h)

    # Projecting double-sided architectural blade sign on East (+X) side of canopy
    add_box_obj("IIG_BladeBracketTop", m_alum, 5.18, -6.58, 3.84, 0.34, 0.06, 0.05, bevel=0.005)
    add_box_obj("IIG_BladeBracketBot", m_alum, 5.18, -6.58, 3.30, 0.34, 0.06, 0.05, bevel=0.005)
    add_box_obj("IIG_BladeHousing", m_plaque, 5.42, -6.58, 3.57, 0.14, 0.92, 0.72, bevel=0.016)
    blade_h = 0.54
    blade_w = blade_h * 1.5223  # Y-axis is unscaled (scale-y = 1.0)!
    add_uv_quad_side("IIG_BladeLogoEast", m_logo, 5.495, -6.58, 3.57, blade_w, blade_h, facing="+X")
    add_uv_quad_side("IIG_BladeLogoWest", m_logo, 5.345, -6.58, 3.57, blade_w, blade_h, facing="-X")

    # =========================================================================
    # 4. EDUCATIONAL PROMOTIONAL DISPLAYS & INFO BOARDS (Official TOEIC & TOEFL Logos!)
    # =========================================================================
    # Left window (+X = +3.62): TOEIC Examination Promotional Display
    add_box_obj("IIG_ToeicFrame", m_silver, 3.62, -7.12, 1.72, 1.18, 0.05, 1.38, bevel=0.008)
    add_uv_quad_north("IIG_ToeicPoster", m_atlas, 3.62, -7.092, 1.72, 1.10, 1.30, 0.50, 0.0, 0.75, 0.6504)
    # Official unmodified toeic.png (aspect 2.2307) placed cleanly in the white logo zone of the poster!
    toeic_h = 0.33
    toeic_w = (toeic_h * 2.2307) / SCALE_X
    add_uv_quad_north("IIG_ToeicOfficialLogo", m_toeic, 3.62, -7.086, 1.94, toeic_w, toeic_h)

    # Left inner window (+X = +1.92): IIG Information, Reception & Opening Hours Board
    add_box_obj("IIG_InfoFrame", m_silver, 1.92, -7.12, 1.56, 1.38, 0.05, 0.94, bevel=0.008)
    add_uv_quad_north("IIG_InfoBoard", m_atlas, 1.92, -7.092, 1.56, 1.30, 0.86, 0.0, 0.0, 0.50, 0.4531)

    # Right outer window (-X = -3.62): TOEFL iBT & MOS Examination Promotional Display
    add_box_obj("IIG_ToeflFrame", m_silver, -3.62, -7.12, 1.72, 1.18, 0.05, 1.38, bevel=0.008)
    add_uv_quad_north("IIG_ToeflPoster", m_atlas, -3.62, -7.092, 1.72, 1.10, 1.30, 0.75, 0.0, 1.0, 0.6504)
    # Official unmodified toefl.png (aspect 2.7090) placed cleanly in the white logo zone!
    toefl_h = 0.28
    toefl_w = (toefl_h * 2.7090) / SCALE_X
    add_uv_quad_north("IIG_ToeflOfficialLogo", m_toefl, -3.62, -7.086, 1.94, toefl_w, toefl_h)

    # Right inner window (-X = -1.92): Illuminated Hanging IIG Official Logo Plaque
    add_cyl_obj("IIG_HangRod", m_alum, -1.92, -7.12, 2.38, 0.022, 0.56, segments=10)
    hang_h = 0.42
    hang_w = (hang_h * 1.5223) / SCALE_X
    add_box_obj("IIG_HangPlaque", m_plaque, -1.92, -7.12, 1.88, hang_w + 0.24, 0.06, hang_h + 0.16, bevel=0.012)
    add_uv_quad_north("IIG_HangLogo", m_logo, -1.92, -7.085, 1.88, hang_w, hang_h)

    # =========================================================================
    # 5. UPPER-FLOOR MODERN COMMERCIAL/EDUCATIONAL ARCHITECTURE (Z = 4.12..7.55)
    # =========================================================================
    add_box_obj("IIG_MidCornice", m_white, 0.0, -11.48, 4.18, 10.34, 9.56, 0.20, bevel=0.02)
    add_box_obj("IIG_UpperBody", m_white, 0.0, -11.50, 5.76, 9.94, 9.02, 3.04, bevel=0.02)

    # Vertical IIG corporate navy architectural fins & pilasters across upper facade
    for px in (-4.80, -2.30, 0.0, 2.30, 4.80):
        add_box_obj(
            f"IIG_UpperFin_{px}",
            m_navy if abs(px) > 4.0 else m_stone,
            px,
            -6.98,
            5.76,
            0.34 if abs(px) > 4.0 else 0.22,
            0.22,
            3.00,
            bevel=0.014,
        )

    # 4 large reflective modern commercial windows (sky-blue reflective glass, NOT black!)
    for wx in (-3.45, -1.15, 1.15, 3.45):
        add_box_obj(f"IIG_UpWinFrame_{wx}", m_alum, wx, -6.94, 5.68, 1.72, 0.16, 2.08, bevel=0.012)
        for dx in (-0.38, 0.38):
            add_box_obj(f"IIG_UpWinGlass_{wx}_{dx}", m_glass, wx + dx, -6.87, 5.68, 0.68, 0.05, 1.88, bevel=0.0)
        # Sleek horizontal aluminum spandrel bar & brushed silver sill
        add_box_obj(f"IIG_UpWinBarH_{wx}", m_silver, wx, -6.84, 5.88, 1.56, 0.05, 0.06, bevel=0.005)
        add_box_obj(f"IIG_UpWinSill_{wx}", m_silver, wx, -6.82, 4.60, 1.84, 0.28, 0.10, bevel=0.01)

    # Upper-floor architectural crown with illuminated Official IIG Vietnam Logo
    add_box_obj("IIG_RoofCornice", m_white, 0.0, -11.50, 7.34, 10.36, 9.48, 0.22, bevel=0.02)
    add_box_obj("IIG_RoofParapet", m_navy, 0.0, -11.50, 7.53, 10.16, 9.32, 0.18, bevel=0.015)
    crown_h = 0.50
    crown_w = (crown_h * 1.5223) / SCALE_X
    add_box_obj("IIG_CrownBack", m_plaque, 0.0, -6.84, 7.22, crown_w + 0.34, 0.16, crown_h + 0.16, bevel=0.016)
    add_uv_quad_north("IIG_CrownLogo", m_logo, 0.0, -6.755, 7.22, crown_w, crown_h)

    # Rooftop HVAC unit
    add_box_obj("IIG_RoofHVAC", m_stone, -2.0, -12.0, 8.0, 2.0, 1.9, 0.78, bevel=0.03)
    add_box_obj("IIG_RoofHVACGrille", m_alum, -2.0, -11.04, 8.0, 1.5, 0.06, 0.52, bevel=0.008)

    # Static Batching by Material to minimize draw calls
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
        objs[0].name = f"IIG_Batch_{mname}"

    blend_out = BLENDER_DIR / "IIG-Vietnam-Storefront.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out), compress=True)

    glb_out = PUBLIC_3D / "buildings" / "school.glb"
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
    print(f"Exported IIG Vietnam exterior -> {glb_out} ({tris} triangles)")
    return tris


def build_iig_window_preview():
    """Lightweight single-mesh vertex-colored IIG Testing Center lobby/window display (previews/school.glb)."""
    clear_scene()
    bm = bmesh.new()
    col_layer = bm.loops.layers.color.new("Col")

    def box(color_hex, cx, cy, cz, sx, sy, sz):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        rgba = hex_rgba(color_hex)
        for f in {f for v in res["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col_layer] = rgba

    # Clean bright IIG Vietnam Testing Center Reception & Educational Lobby
    box("#EDF2F7", 0.0, 4.35, 0.02, 7.56, 7.75, 0.04)  # porcelain floor
    box("#F8FAFC", 0.0, 8.20, 1.62, 7.56, 0.12, 3.24)  # back wall
    box("#F4F7FB", -3.76, 4.35, 1.62, 0.12, 7.75, 3.24)
    box("#F4F7FB", 3.76, 4.35, 1.62, 0.12, 7.75, 3.24)
    box("#F0F5FA", 0.0, 4.35, 3.22, 7.56, 7.75, 0.08)

    # IIG corporate navy + green + orange architectural header band inside lobby
    box("#0A4A8A", 0.0, 8.12, 2.72, 7.40, 0.05, 0.44)
    box("#4E9F3D", -1.85, 8.11, 2.46, 3.70, 0.05, 0.07)
    box("#F4821F", 1.85, 8.11, 2.46, 3.70, 0.05, 0.07)
    for lx in (-2.2, 0.0, 2.2):
        box("#FFFFFF", lx, 3.4, 3.16, 0.24, 5.2, 0.04)

    # Modern Reception & Candidate Check-in Desk (center-back)
    box("#FFFFFF", 0.0, 5.65, 0.54, 3.20, 0.84, 1.08)
    box("#0A4A8A", 0.0, 5.22, 0.54, 3.04, 0.05, 0.90)
    box("#F4821F", 0.0, 5.21, 0.96, 3.04, 0.06, 0.07)
    box("#DCE5F0", 0.0, 5.65, 1.11, 3.30, 0.92, 0.07)
    # Dual reception monitors
    for mx in (-0.75, 0.75):
        box("#1E293B", mx, 5.55, 1.38, 0.46, 0.06, 0.30)
        box("#38BDF8", mx, 5.51, 1.38, 0.40, 0.03, 0.24)

    # Digital Candidate Information Kiosks (left & right near entrance)
    for kx in (-1.55, 1.55):
        box("#1E293B", kx, 2.15, 0.86, 0.52, 0.22, 1.64)
        box("#0A4A8A", kx, 2.03, 1.18, 0.44, 0.04, 0.76)
        box("#E0F2FE", kx, 2.00, 1.24, 0.36, 0.03, 0.52)

    # Test Prep Bookshelves & Brochure Displays (left & right walls)
    book_colors = ["#0A4A8A", "#4E9F3D", "#F4821F", "#FFFFFF", "#1E88E5", "#E53935"]
    for side in (-1, 1):
        sx = 3.25 * side
        for by in (2.4, 4.6, 6.6):
            box("#CBD5E1", sx, by, 1.05, 0.52, 1.55, 2.08)
            box("#0A4A8A", sx - 0.25 * side, by, 2.02, 0.05, 1.50, 0.14)
            for row in range(4):
                rz = 0.42 + row * 0.40
                for col in range(6):
                    py = by - 0.55 + col * 0.22
                    box(book_colors[(row + col) % len(book_colors)], sx - 0.16 * side, py, rz, 0.18, 0.14, 0.26)

    # Clean Candidate Waiting Area Chairs
    for wx in (-2.4, 2.4):
        for wy in (1.35, 3.55):
            box("#0A4A8A", wx, wy, 0.24, 0.52, 0.48, 0.48)
            box("#083363", wx, wy + 0.22, 0.62, 0.52, 0.08, 0.42)

    mesh = bpy.data.meshes.new("IIG_WindowDisplay")
    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new(name="IIG_PreviewVCol")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    obj = bpy.data.objects.new("IIG_WindowDisplay", mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)

    glb_out = PUBLIC_3D / "previews" / "school.glb"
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
    print(f"Exported IIG Vietnam window preview -> {glb_out} ({tris} triangles)")
    return tris


def update_manifests(ext_tris: int, prev_tris: int):
    maple_path = PUBLIC_3D / "worlds" / "maple.json"
    maple = json.loads(maple_path.read_text(encoding="utf-8"))
    for chunk in maple["chunks"]:
        if chunk["assetPath"] == "/assets/3d/buildings/school.glb":
            chunk["triangles"] = ext_tris
    maple_path.write_text(json.dumps(maple, separators=(",", ":")), encoding="utf-8")

    prev_path = PUBLIC_3D / "previews" / "index.json"
    previews = json.loads(prev_path.read_text(encoding="utf-8"))
    previews["school"]["triangles"] = prev_tris
    prev_path.write_text(json.dumps(previews, indent=2) + "\n", encoding="utf-8")
    print(f"Updated manifests: exterior={ext_tris} tris, preview={prev_tris} tris")


if __name__ == "__main__":
    ext_tris = build_iig_exterior()
    prev_tris = build_iig_window_preview()
    update_manifests(ext_tris, prev_tris)
