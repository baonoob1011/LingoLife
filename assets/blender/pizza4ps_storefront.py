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
LOGO_DIR = ROOT / "src" / "fe" / "public" / "assets" / "brands" / "pizza4ps" / "logo"
TEX_DIR = ROOT / "src" / "fe" / "public" / "assets" / "cafe-real" / "textures"

LOGO_HEADER_WHITE = LOGO_DIR / "logo-header-white.png"  # 1600x226, aspect = 7.0796
LOGO_HEADER_NAVY = LOGO_DIR / "logo-header.png"         # 1600x226, aspect = 7.0796
ATLAS_ALBEDO = BLENDER_DIR / "pizza4ps_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "pizza4ps_emissive.png"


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


def make_pbr(name, color_hex, roughness=0.5, metallic=0.0, emission_hex=None, emission_strength=0.0):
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


def make_textured_pbr(name, folder: str, tint_hex=None, roughness_scale=0.65):
    """Build a reusable PBR material backed by real wood/brick textures."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness_scale

    diff_path = TEX_DIR / folder / "diff.jpg"
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(diff_path), check_existing=True)
    img.pack()
    tex.image = img

    if tint_hex:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 0.45
        mix.inputs["B"].default_value = hex_rgba(tint_hex)
        nt.links.new(tex.outputs["Color"], mix.inputs["A"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_logo_material(name, img_path: Path, emission_strength=0.95):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Metallic"].default_value = 0.05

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
    mat = bpy.data.materials.new(name="P4P_SignageAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.28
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
    bsdf.inputs["Emission Strength"].default_value = 1.05
    return mat


def add_box_obj(name, mat, cx, cy, cz, sx, sy, sz, bevel=0.018, rot_z=0.0):
    bm = bmesh.new()
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm, geom=list(bm.edges), offset=bevel, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True
        )
    # Assign simple box projection UVs so wood/brick PBR textures map cleanly!
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        for loop in f.loops:
            co = loop.vert.co
            if abs(n.z) > 0.7:
                loop[uv_layer].uv = (co.x * 0.5, co.y * 0.5)
            elif abs(n.y) > 0.7:
                loop[uv_layer].uv = (co.x * 0.5, co.z * 0.5)
            else:
                loop[uv_layer].uv = (co.y * 0.5, co.z * 0.5)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_cyl_obj(name, mat, cx, cy, cz, r1, r2, depth, segs=16, rot_x=0.0):
    bm = bmesh.new()
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_x, 4, "X")
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=m
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_uv_quad_south(name, mat, cx, cy, cz, width, height, u0=0.0, v0=0.0, u1=1.0, v1=1.0):
    """Quad facing -Y in Blender (+Z in Three.js, front of north-side building)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw = width / 2.0
    hh = height / 2.0
    v_bl = bm.verts.new((cx - hw, cy, cz - hh))
    v_br = bm.verts.new((cx + hw, cy, cz - hh))
    v_tr = bm.verts.new((cx + hw, cy, cz + hh))
    v_tl = bm.verts.new((cx - hw, cy, cz + hh))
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


def glb_triangle_count(path: Path) -> int:
    data = path.read_bytes()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    return sum(
        gltf["accessors"][p["indices"]]["count"] // 3
        for m in gltf.get("meshes", [])
        for p in m.get("primitives", [])
    )


def build_pizza4ps_exterior():
    """Build Pizza 4P's exterior in local city-lot space:
    x in [-4.42, +4.42], front facade at y=0.0 (facing -Y -> +Z in Three.js), rear at y=10.15, height z in [0, 8.35].
    """
    clear_scene()

    m_wood = make_textured_pbr("P4P_NaturalWood", "walnut", tint_hex="#C99A6B", roughness_scale=0.58)
    m_brick = make_textured_pbr("P4P_ExposedBrick", "brick", tint_hex="#B56E55", roughness_scale=0.78)
    m_concrete = make_pbr("P4P_Concrete", "#D4CFC7", roughness=0.78, metallic=0.02)
    m_stone_dark = make_pbr("P4P_DarkStone", "#3D3A37", roughness=0.62, metallic=0.04)
    m_stone_light = make_pbr("P4P_LightStone", "#DDD7CD", roughness=0.58, metallic=0.02)
    m_steel = make_pbr("P4P_BlackSteel", "#1D1C1B", roughness=0.30, metallic=0.82)
    m_brass = make_pbr("P4P_BrushedBrass", "#CFA861", roughness=0.25, metallic=0.86)
    m_plant = make_pbr("P4P_Foliage", "#2E5E3E", roughness=0.72, metallic=0.0)
    m_glass_cool = make_pbr("P4P_UpperGlass", "#7D9AA8", roughness=0.08, metallic=0.28, emission_hex="#8FB0BE", emission_strength=0.14)
    m_glass_warm = make_pbr("P4P_WarmWindowGlass", "#D9B27C", roughness=0.08, metallic=0.18, emission_hex="#FFCA7A", emission_strength=0.42)
    m_led = make_pbr("P4P_WarmLED", "#FFF1D6", roughness=0.12, metallic=0.0, emission_hex="#FFE2A8", emission_strength=2.5)
    m_logo_w = make_logo_material("P4P_OfficialLogoWhite", LOGO_HEADER_WHITE, emission_strength=1.15)
    m_logo_n = make_logo_material("P4P_OfficialLogoNavy", LOGO_HEADER_NAVY, emission_strength=0.20)
    m_atlas = make_atlas_material()

    # =========================================================================
    # 1. STRUCTURAL ENCLOSURE & NATURAL STONE ENTRANCE FLOOR
    # =========================================================================
    add_box_obj("P4P_RearWall", m_concrete, 0.0, 10.05, 2.05, 8.80, 0.26, 4.10, bevel=0.0)
    for t in (-1, 1):
        add_box_obj(f"P4P_SideWall_{t}", m_brick, 4.30 * t, 5.05, 2.05, 0.24, 10.05, 4.10, bevel=0.0)

    # Clean natural-stone entrance threshold apron
    add_box_obj("P4P_EntranceStone", m_stone_light, 0.0, -0.30, 0.018, 2.50, 0.85, 0.036, bevel=0.008)
    add_box_obj("P4P_EntryMat", m_stone_dark, 0.0, -0.22, 0.040, 1.56, 0.52, 0.012, bevel=0.004)

    # =========================================================================
    # 2. GROUND FLOOR: JAPANESE MINIMALIST WOOD + BRICK + FLOOR-TO-CEILING GLASS
    # =========================================================================
    for t in (-1, 1):
        # Exposed brick outer architectural piers with vertical wooden louver slats
        add_box_obj(f"P4P_BrickPier_{t}", m_brick, 4.10 * t, 0.0, 1.54, 0.64, 0.42, 3.08, bevel=0.018)
        for s in range(4):
            sx = (3.88 + s * 0.14) * t
            add_box_obj(f"P4P_WoodSlat_{t}_{s}", m_wood, sx, -0.22, 1.54, 0.055, 0.08, 3.02, bevel=0.006)

        # Minimalist low dark-stone plinth below floor-to-ceiling storefront glass (z = 0..0.28)
        bx = 2.40 * t
        bw = 2.90
        add_box_obj(f"P4P_StonePlinth_{t}", m_stone_dark, bx, 0.0, 0.14, bw, 0.30, 0.28, bevel=0.012)
        add_box_obj(f"P4P_BrassTrim_{t}", m_brass, bx, -0.15, 0.29, bw, 0.04, 0.03, bevel=0.004)

        # Black-steel minimalist window frames & vertical mullions (floor-to-ceiling feel!)
        add_box_obj(f"P4P_WinTopBeam_{t}", m_steel, bx, -0.02, 2.74, bw + 0.06, 0.22, 0.14, bevel=0.01)
        add_box_obj(f"P4P_WinHeaderWood_{t}", m_wood, bx, -0.04, 2.90, bw + 0.06, 0.20, 0.20, bevel=0.008)
        for mx in (0.98, 2.40, 3.78):
            add_box_obj(f"P4P_WinMullion_{t}_{mx}", m_steel, mx * t, -0.04, 1.51, 0.075, 0.16, 2.46, bevel=0.006)

    # Central Glass Entrance Portal (aligned with Entrances.tsx opening ±0.86)
    for t in (-1, 1):
        add_box_obj(f"P4P_DoorJamb_{t}", m_steel, 0.92 * t, -0.05, 1.52, 0.12, 0.24, 3.04, bevel=0.01)
    add_box_obj("P4P_DoorHeader", m_steel, 0.0, -0.05, 2.82, 1.96, 0.24, 0.42, bevel=0.01)
    # Entrance Transom Banner: "WELCOME TO PIZZA 4P'S · DINE IN · TAKEAWAY · RESERVATIONS"
    add_uv_quad_south("P4P_EntranceTransom", m_atlas, 0.0, -0.175, 2.82, 1.82, 0.34, 0.50, 0.0, 1.0, 0.50)
    # Warm golden LED entrance light strip
    add_box_obj("P4P_EntryLED", m_led, 0.0, -0.24, 2.98, 1.72, 0.06, 0.03, bevel=0.004)

    # =========================================================================
    # 3. MINIMALIST CANTILEVERED CANOPY & ILLUMINATED OFFICIAL PIZZA 4P'S SIGNAGE
    # =========================================================================
    # Warm cedar wood soffit underside + matte black steel architectural fascia
    add_box_obj("P4P_CanopySoffit", m_wood, 0.0, -0.34, 3.04, 8.86, 0.72, 0.10, bevel=0.012)
    # Recessed warm LED downlights + subtle brass linear accent
    for i in range(6):
        lx = -3.4 + i * 1.36
        add_cyl_obj(f"P4P_SoffitLED_{i}", m_led, lx, -0.46, 2.985, 0.07, 0.07, 0.02, segs=14)
    add_box_obj("P4P_CanopyLinearLED", m_led, 0.0, -0.64, 3.00, 8.50, 0.03, 0.02, bevel=0.003)

    # Minimalist Dark Matte Steel Fascia Box (Z = 3.09..4.02, Y = -0.68..0.02)
    add_box_obj("P4P_FasciaBox", m_steel, 0.0, -0.33, 3.55, 8.86, 0.70, 0.92, bevel=0.02)
    add_box_obj("P4P_FasciaTopBrass", m_brass, 0.0, -0.68, 4.00, 8.88, 0.04, 0.035, bevel=0.004)
    add_box_obj("P4P_FasciaBotBrass", m_brass, 0.0, -0.68, 3.10, 8.88, 0.04, 0.035, bevel=0.004)

    # OFFICIAL UNMODIFIED PIZZA 4P'S WORDMARK (aspect = 7.0796 -> w = 4.60m, h = 0.65m!)
    add_uv_quad_south("P4P_OfficialMainSign", m_logo_w, 0.0, -0.692, 3.56, 4.60, 0.65)

    # =========================================================================
    # 4. ENTRANCE MENU STAND, RESERVATIONS PLAQUE, OUTDOOR DINING & PLANTS
    # =========================================================================
    # Left of entrance: Elegant freestanding Outdoor Artisanal Menu Stand
    add_box_obj("P4P_MenuStandPost", m_steel, -1.42, -0.48, 0.60, 0.06, 0.06, 1.20, bevel=0.006)
    add_box_obj("P4P_MenuStandBase", m_stone_dark, -1.42, -0.48, 0.03, 0.38, 0.32, 0.06, bevel=0.008)
    add_box_obj("P4P_MenuStandBoard", m_steel, -1.42, -0.48, 1.22, 0.84, 0.06, 0.56, bevel=0.008)
    add_uv_quad_south("P4P_MenuStandFace", m_atlas, -1.42, -0.515, 1.22, 0.78, 0.48, 0.50, 0.50, 1.0, 1.0)

    # Right of entrance: Welcome / Reservations / Opening Hours Illuminated Plaque
    add_box_obj("P4P_ResFrame", m_brass, 1.48, -0.14, 1.45, 0.86, 0.05, 0.58, bevel=0.008)
    add_uv_quad_south("P4P_ResFace", m_atlas, 1.48, -0.17, 1.45, 0.80, 0.52, 0.0, 0.0, 0.50, 0.50)

    # Left window welcome board inside glass
    add_box_obj("P4P_WelcomeFrame", m_steel, -3.08, 0.14, 1.75, 1.08, 0.04, 0.64, bevel=0.006)
    add_uv_quad_south("P4P_WelcomeFace", m_atlas, -3.08, 0.115, 1.75, 1.02, 0.58, 0.0, 0.50, 0.50, 1.0)

    # Compact Outdoor Bistro Dining Tables & Modern Chairs (tucked tightly at y = -0.62, clear of sidewalk!)
    for tx in (-2.95, 2.95):
        # Round wooden table + black steel pedestal
        add_cyl_obj(f"P4P_OutTableBase_{tx}", m_steel, tx, -0.62, 0.02, 0.24, 0.24, 0.04, segs=14)
        add_cyl_obj(f"P4P_OutTableLeg_{tx}", m_steel, tx, -0.62, 0.37, 0.035, 0.035, 0.70, segs=10)
        add_cyl_obj(f"P4P_OutTableTop_{tx}", m_wood, tx, -0.62, 0.74, 0.38, 0.38, 0.045, segs=18)
        # Small warm table candle lantern
        add_cyl_obj(f"P4P_OutCandle_{tx}", m_led, tx, -0.62, 0.82, 0.045, 0.045, 0.11, segs=10)
        # Two sleek modern chairs flanking each table (along X, so they don't protrude into sidewalk!)
        for cx_off in (-0.54, 0.54):
            cx = tx + cx_off
            add_box_obj(f"P4P_ChairSeat_{tx}_{cx_off}", m_wood, cx, -0.62, 0.45, 0.38, 0.38, 0.045, bevel=0.006)
            add_box_obj(f"P4P_ChairBack_{tx}_{cx_off}", m_steel, cx + (0.17 if cx_off > 0 else -0.17), -0.62, 0.68, 0.04, 0.36, 0.42, bevel=0.005)
            for lx_c in (-0.15, 0.15):
                for ly_c in (-0.15, 0.15):
                    add_box_obj(f"P4P_ChairLeg_{tx}_{cx_off}_{lx_c}_{ly_c}", m_steel, cx + lx_c, -0.62 + ly_c, 0.22, 0.03, 0.03, 0.44, bevel=0.0)

    # Decorative Japanese-minimalist stone planters with lush greenery at outer corners
    for px in (-4.02, 4.02):
        add_box_obj(f"P4P_Planter_{px}", m_stone_dark, px, -0.46, 0.28, 0.54, 0.46, 0.56, bevel=0.015)
        add_cyl_obj(f"P4P_PlantBush1_{px}", m_plant, px, -0.46, 0.74, 0.26, 0.16, 0.48, segs=12)
        add_cyl_obj(f"P4P_PlantBush2_{px}", m_plant, px + (0.08 if px < 0 else -0.08), -0.46, 1.02, 0.18, 0.08, 0.34, segs=10)

    # =========================================================================
    # 5. UPPER-FLOOR ARCHITECTURE: CONCRETE + BRICK + WOOD LOUVERS + BALCONY
    # =========================================================================
    add_box_obj("P4P_MidCornice", m_concrete, 0.0, 5.05, 4.14, 8.92, 10.22, 0.18, bevel=0.016)
    add_box_obj("P4P_UpperBody", m_concrete, 0.0, 5.10, 5.96, 8.82, 10.06, 3.48, bevel=0.018)

    # Exposed brick center architectural feature bay & vertical wood accent slats on outer bays
    add_box_obj("P4P_UpperBrickCenter", m_brick, 0.0, 0.02, 5.96, 3.80, 0.14, 3.40, bevel=0.012)
    for t in (-1, 1):
        for s in range(5):
            sx = (3.68 + s * 0.16) * t
            add_box_obj(f"P4P_UpperWoodSlat_{t}_{s}", m_wood, sx, -0.06, 5.96, 0.06, 0.10, 3.36, bevel=0.006)

    # 3 Large Contemporary Black-Steel Windows (warm interior glow on center + cool reflection on sides — NO black windows!)
    for idx, wx in enumerate((-2.45, 0.0, 2.45)):
        win_w = 2.50 if idx == 1 else 1.72
        win_h = 2.30
        add_box_obj(f"P4P_UpWinFrame_{idx}", m_steel, wx, -0.04, 5.84, win_w, 0.14, win_h, bevel=0.012)
        gmat = m_glass_warm if idx == 1 else m_glass_cool
        add_box_obj(f"P4P_UpWinGlass_{idx}", gmat, wx, -0.135, 5.84, win_w - 0.18, 0.05, win_h - 0.18, bevel=0.0)
        # Minimalist black-steel mullions
        add_box_obj(f"P4P_UpWinMullionV_{idx}", m_steel, wx, -0.165, 5.84, 0.055, 0.04, win_h - 0.14, bevel=0.004)
        add_box_obj(f"P4P_UpWinMullionH_{idx}", m_steel, wx, -0.165, 6.24, win_w - 0.14, 0.04, 0.055, bevel=0.004)
        add_box_obj(f"P4P_UpWinSill_{idx}", m_stone_dark, wx, -0.16, 4.66, win_w + 0.14, 0.28, 0.09, bevel=0.01)

    # Refined Black-Steel Juliet Balcony Railing + Decorative Greenery across center upper bay
    add_box_obj("P4P_BalconySlab", m_stone_dark, 0.0, -0.36, 4.58, 3.10, 0.66, 0.12, bevel=0.012)
    add_box_obj("P4P_BalconyTopRail", m_steel, 0.0, -0.66, 5.44, 3.06, 0.055, 0.055, bevel=0.005)
    for t in (-1, 1):
        add_box_obj(f"P4P_BalconySideRail_{t}", m_steel, 1.50 * t, -0.34, 5.44, 0.055, 0.64, 0.055, bevel=0.005)
    for k in range(-7, 8):
        add_box_obj(f"P4P_BalconyBar_{k}", m_steel, k * 0.21, -0.66, 5.02, 0.028, 0.028, 0.82, bevel=0.0)
    # Subtle balcony planter greenery
    add_box_obj("P4P_BalconyPlanter", m_wood, 0.0, -0.44, 4.78, 1.80, 0.24, 0.24, bevel=0.008)
    for gx in (-0.65, -0.22, 0.22, 0.65):
        add_cyl_obj(f"P4P_BalconyPlant_{gx}", m_plant, gx, -0.44, 5.02, 0.18, 0.12, 0.26, segs=10)

    # Subtle Official PIZZA 4P'S Upper Architectural Crest (Navy on Cream Stone Plaque)
    add_box_obj("P4P_UpperCrestPlaque", m_stone_light, 0.0, -0.06, 7.38, 2.50, 0.08, 0.42, bevel=0.01)
    add_uv_quad_south("P4P_UpperCrestLogo", m_logo_n, 0.0, -0.105, 7.38, 2.12, 0.30)

    # Clean Rooftop Parapet & Subtle HVAC
    add_box_obj("P4P_RoofCornice", m_concrete, 0.0, 5.08, 7.78, 8.94, 10.20, 0.20, bevel=0.018)
    add_box_obj("P4P_RoofParapet", m_steel, 0.0, 5.08, 7.98, 8.76, 10.02, 0.20, bevel=0.014)
    add_box_obj("P4P_RoofHVAC", m_stone_dark, 1.6, 6.2, 8.32, 1.7, 1.4, 0.56, bevel=0.025)

    # Static Batching by Material to minimize draw calls!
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
        objs[0].name = f"P4P_Batch_{mname}"

    blend_out = BLENDER_DIR / "Pizza4Ps-Storefront.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out), compress=True)

    glb_out = PUBLIC_3D / "previews" / "pizza-house-exterior.glb"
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
    print(f"Exported Pizza 4P's exterior -> {glb_out} ({tris} triangles, {len(by_mat)} material batches)")
    return tris


def build_pizza4ps_window_preview():
    """Lightweight single-mesh vertex-colored Pizza 4P's restaurant interior preview (previews/pizza-house.glb).
    Includes domed wood-fired pizza oven with glowing hearth, open kitchen counter, realistic artisan pizzas,
    wooden dining tables, chairs, ceramic plates, serving boards, wine/water glasses, pendant lamps, shelves.
    """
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

    def cyl(color_hex, cx, cy, cz, r1, r2, h, segs=14, rot_x=0.0):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_x, 4, "X")
        res = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m
        )
        rgba = hex_rgba(color_hex)
        for f in {f for v in res["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col_layer] = rgba

    def sphere(color_hex, cx, cy, cz, rx, ry, rz, segs=14):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((rx, ry, rz, 1.0))
        res = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=1.0, matrix=m)
        rgba = hex_rgba(color_hex)
        for f in {f for v in res["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col_layer] = rgba

    def add_artisan_pizza(cx, cy, cz):
        """Recognizable wood-fired Burrata Margherita pizza on round wooden serving board!"""
        cyl("#9C6B3E", cx, cy, cz, 0.20, 0.20, 0.018, segs=16)          # wooden serving board
        cyl("#D99B4E", cx, cy, cz + 0.016, 0.17, 0.16, 0.022, segs=16)  # golden charred crust
        cyl("#C83E2B", cx, cy, cz + 0.028, 0.135, 0.135, 0.008, segs=14) # San Marzano tomato sauce
        sphere("#FFFBF2", cx, cy, cz + 0.045, 0.048, 0.048, 0.032, segs=10) # signature Pizza 4P's Burrata!
        for ang in (0.4, 2.1, 3.8, 5.2):
            cyl("#3B7A3B", cx + math.cos(ang) * 0.08, cy + math.sin(ang) * 0.08, cz + 0.036, 0.022, 0.018, 0.006, segs=8)

    # Bounds: x in [-3.82, 3.82], y in [0.45, 9.20] (-> glTF z in [-9.20, -0.45]), z in [0, 3.30]
    # 1. Warm Artisanal Restaurant Enclosure (Concrete + Exposed Brick + Warm Timber Ceiling)
    box("#9B724E", 0.0, 4.80, 0.02, 7.60, 8.70, 0.04)  # warm oak floor
    box("#8C4F3A", 0.0, 9.10, 1.65, 7.60, 0.12, 3.30)  # exposed brick back feature wall
    box("#D4CCC2", -3.76, 4.80, 1.65, 0.12, 8.70, 3.30) # concrete left wall
    box("#D4CCC2", 3.76, 4.80, 1.65, 0.12, 8.70, 3.30)  # concrete right wall
    box("#3E2E24", 0.0, 4.80, 3.24, 7.60, 8.70, 0.08)   # warm timber ceiling

    # Warm Golden Pendant Lamps hanging over dining tables & open kitchen
    for px, py in ((-2.3, 2.2), (2.3, 2.2), (-2.3, 4.4), (2.3, 4.4), (0.0, 5.8)):
        box("#1E1D1B", px, py, 2.90, 0.025, 0.025, 0.62)
        cyl("#C8A25A", px, py, 2.52, 0.18, 0.08, 0.20, segs=12)
        sphere("#FFE6A8", px, py, 2.38, 0.09, 0.09, 0.09, segs=10)

    # 2. ICONIC PIZZA 4P'S WOOD-FIRED DOMED PIZZA OVEN & OPEN KITCHEN (center-back y = 6.2..8.6)
    # Stone oven pedestal
    box("#4A4642", 0.0, 7.85, 0.56, 2.10, 1.75, 1.12)
    # Domed terracotta-brick wood-fired oven cupola
    sphere("#B55436", 0.0, 7.90, 1.25, 0.98, 0.92, 0.88, segs=16)
    # Glowing orange-gold wood-fired oven mouth facing the dining room & street!
    box("#2A2624", 0.0, 7.00, 1.32, 0.84, 0.14, 0.52)
    box("#FF7A1A", 0.0, 6.96, 1.28, 0.66, 0.08, 0.36)
    box("#FFD56B", 0.0, 6.94, 1.22, 0.44, 0.06, 0.22)
    # Copper/black oven chimney flue rising to ceiling
    cyl("#2B2928", 0.0, 7.85, 2.58, 0.18, 0.18, 1.25, segs=14)

    # Open Kitchen Marble & Wood Bar Counter in front of oven
    box("#2C241E", 0.0, 5.85, 0.52, 4.60, 0.86, 1.04)
    box("#F0EAE0", 0.0, 5.85, 1.07, 4.74, 0.96, 0.07)  # marble counter top
    # Freshly baked artisan pizzas on the open kitchen pass!
    add_artisan_pizza(-1.15, 5.75, 1.12)
    add_artisan_pizza(1.10, 5.75, 1.12)
    # Open kitchen decorative wooden shelves on back brick wall
    for sx in (-2.55, 2.55):
        for sz in (1.55, 2.15):
            box("#6E4B32", sx, 8.85, sz, 1.65, 0.34, 0.06)
            for j in range(5):
                c = ["#2F4F3E", "#7A2020", "#EFECE6", "#C8A25A", "#243040"][j]
                cyl(c, sx - 0.58 + j * 0.29, 8.82, sz + 0.16, 0.055, 0.04, 0.26, segs=8)

    # 3. HOST RECEPTION PODIUM (right inside glass entrance!)
    box("#5E3E26", -0.85, 1.85, 0.54, 0.62, 0.48, 1.08)
    box("#F5EFE4", -0.85, 1.85, 1.10, 0.36, 0.28, 0.03)  # open reservation ledger

    # 4. PREMIUM WOODEN DINING TABLES, CHAIRS, CERAMIC PLATES, PIZZAS & WINE GLASSES
    for tx, ty in ((-2.35, 2.15), (2.35, 2.15), (-2.35, 4.35), (2.35, 4.35)):
        # Warm solid oak dining table + dark steel legs
        box("#8F5E38", tx, ty, 0.76, 1.24, 0.88, 0.065)
        for lx in (-0.52, 0.52):
            for ly in (-0.34, 0.34):
                box("#1F1E1D", tx + lx, ty + ly, 0.37, 0.05, 0.05, 0.74)
        # Artisan pizza in center of table + ceramic plates + wine & water glasses
        add_artisan_pizza(tx, ty, 0.80)
        for px_off in (-0.42, 0.42):
            cyl("#FAF8F4", tx + px_off, ty, 0.802, 0.11, 0.10, 0.015, segs=12)  # ceramic plate
            cyl("#D8EBF5", tx + px_off * 0.85, ty + 0.22, 0.86, 0.032, 0.038, 0.11, segs=10) # water glass
            cyl("#7A1F2B", tx + px_off * 0.72, ty - 0.22, 0.89, 0.038, 0.028, 0.08, segs=10) # wine glass bowl
            cyl("#DCE6EE", tx + px_off * 0.72, ty - 0.22, 0.82, 0.008, 0.008, 0.08, segs=6)  # stem
        # Two sleek dark restaurant chairs per table
        for cy_off in (-0.64, 0.64):
            box("#262422", tx, ty + cy_off, 0.45, 0.44, 0.42, 0.05)
            box("#262422", tx, ty + cy_off + (0.19 if cy_off > 0 else -0.19), 0.70, 0.44, 0.05, 0.46)
            box("#1C1B1A", tx, ty + cy_off, 0.22, 0.38, 0.36, 0.42)

    mesh = bpy.data.meshes.new("Pizza4Ps_WindowDisplay")
    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new(name="Pizza4Ps_PreviewVCol")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    obj = bpy.data.objects.new("Pizza4Ps_WindowDisplay", mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)

    glb_out = PUBLIC_3D / "previews" / "pizza-house.glb"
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
    print(f"Exported Pizza 4P's window preview -> {glb_out} ({tris} triangles)")
    return tris


def update_manifests(prev_tris: int):
    prev_path = PUBLIC_3D / "previews" / "index.json"
    previews = json.loads(prev_path.read_text(encoding="utf-8"))
    previews["pizza-house"]["triangles"] = prev_tris
    prev_path.write_text(json.dumps(previews, indent=2) + "\n", encoding="utf-8")
    print(f"Updated previews/index.json: pizza-house preview={prev_tris} tris")


if __name__ == "__main__":
    build_pizza4ps_exterior()
    prev_tris = build_pizza4ps_window_preview()
    update_manifests(prev_tris)
