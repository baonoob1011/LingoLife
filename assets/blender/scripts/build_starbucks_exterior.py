"""
Headless Blender 5.2 script to build the premium Starbucks Coffee exterior
for LifeLingo 3D (EXTERIOR ONLY) matching the exact footprint of cafe.glb:
  glTF local bounds: X in [-5.225, 5.225], Y in [0, 8.39], Z in [-16.32, -5.865]
  (Blender Z-up:     X in [-5.225, 5.225], Y in [5.865, 16.32], Z in [0, 8.39])
  Front facade sits at Blender Y = 7.00 facing -Y (glTF +Z toward Maple Street).

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_starbucks_exterior.py
"""

import math
import os
import struct
import zlib
import bpy
import bmesh

# Ensure clean output paths
OUT_DIR = os.path.abspath("assets/blender/buildings")
TEX_DIR = os.path.join(OUT_DIR, "textures")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/buildings/cafe.glb")
BLEND_OUT = os.path.join(OUT_DIR, "Starbucks_Exterior.blend")
os.makedirs(TEX_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Pure-Python PNG writer (zero external dependency required in Blender Python)
# ---------------------------------------------------------------------------
def write_png(path, w, h, rgba_bytes):
    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = w * 4
    for y in range(h):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


class Canvas2D:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w = w
        self.h = h
        self.buf = bytearray(bytes(bg) * (w * h))

    def set_px(self, x, y, col):
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            self.buf[i : i + 4] = bytes(col)

    def fill_rect(self, x0, y0, x1, y1, col):
        x0 = max(0, int(x0))
        y0 = max(0, int(y0))
        x1 = min(self.w, int(x1))
        y1 = min(self.h, int(y1))
        row = bytes(col) * max(0, x1 - x0)
        for y in range(y0, y1):
            i = (y * self.w + x0) * 4
            self.buf[i : i + len(row)] = row

    def fill_circle(self, cx, cy, r, col):
        r2 = r * r
        x0 = max(0, int(cx - r - 1))
        x1 = min(self.w - 1, int(cx + r + 1))
        y0 = max(0, int(cy - r - 1))
        y1 = min(self.h - 1, int(cy + r + 1))
        c = bytes(col)
        for y in range(y0, y1 + 1):
            dy2 = (y - cy) * (y - cy)
            for x in range(x0, x1 + 1):
                if (x - cx) * (x - cx) + dy2 <= r2:
                    i = (y * self.w + x) * 4
                    self.buf[i : i + 4] = c

    def fill_ring(self, cx, cy, r_in, r_out, col):
        ri2 = r_in * r_in
        ro2 = r_out * r_out
        x0 = max(0, int(cx - r_out - 1))
        x1 = min(self.w - 1, int(cx + r_out + 1))
        y0 = max(0, int(cy - r_out - 1))
        y1 = min(self.h - 1, int(cy + r_out + 1))
        c = bytes(col)
        for y in range(y0, y1 + 1):
            dy2 = (y - cy) * (y - cy)
            for x in range(x0, x1 + 1):
                d2 = (x - cx) * (x - cx) + dy2
                if ri2 <= d2 <= ro2:
                    i = (y * self.w + x) * 4
                    self.buf[i : i + 4] = c

    def draw_thick_line(self, x0, y0, x1, y1, radius, col):
        steps = max(1, int(math.hypot(x1 - x0, y1 - y0)))
        for s in range(steps + 1):
            t = s / steps
            self.fill_circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, col)

    def save(self, path):
        write_png(path, self.w, self.h, self.buf)


# Crisp 5x7 uppercase bitmap font for clean, legible signage textures
FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["10010", "10010", "10010", "11111", "00010", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
}


def draw_text(canvas, text, cx, cy, scale, col, spacing=1):
    text = text.upper()
    char_w = 5 * scale
    gap = spacing * scale
    total_w = len(text) * (char_w + gap) - gap
    start_x = int(cx - total_w / 2)
    start_y = int(cy - (7 * scale) / 2)
    for idx, ch in enumerate(text):
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        gx = start_x + idx * (char_w + gap)
        for r, row in enumerate(glyph):
            for c, bit in enumerate(row):
                if bit == "1":
                    canvas.fill_rect(
                        gx + c * scale,
                        start_y + r * scale,
                        gx + (c + 1) * scale,
                        start_y + (r + 1) * scale,
                        col,
                    )


def generate_textures():
    brand_root = os.path.abspath("assets/brands/starbucks")
    siren_path = os.path.join(brand_root, "logo", "siren-1024.png")
    sign_path = os.path.join(brand_root, "textures", "storefront-sign.png")
    menu_path = os.path.join(brand_root, "textures", "outdoor-menu.png")
    promo_path = os.path.join(brand_root, "textures", "promo-poster.png")
    window_path = os.path.join(brand_root, "textures", "upper-window-glass.png")
    for p in (siren_path, sign_path, menu_path, promo_path, window_path):
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing brand texture: {p}. Run: node scripts/brand/render-brand-textures.mjs")
    return siren_path, sign_path, menu_path, promo_path, window_path


# ---------------------------------------------------------------------------
# Blender Scene Helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, rgba, roughness=0.7, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(name, image_path, roughness=0.45, emissive_strength=0.65, transparent=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path)
    img.pack()
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    if transparent:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "CLIP"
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


def add_cylinder(name, cx, cy, cz, radius, depth, verts, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=(cx, cy, cz), rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    obj.data.materials.append(mat)
    return obj


def build_starbucks_exterior():
    clear_scene()
    siren_path, sign_path, menu_path, promo_path, window_path = generate_textures()

    # Palette & PBR Materials
    m_sbux_green = make_pbr_mat("Sbux_Green", (0.0, 0.21, 0.08, 1.0), roughness=0.55)
    m_dark_green = make_pbr_mat("Sbux_DarkGreen", (0.015, 0.048, 0.036, 1.0), roughness=0.62)
    m_cream = make_pbr_mat("Sbux_Cream", (0.83, 0.77, 0.67, 1.0), roughness=0.82)
    m_wood = make_pbr_mat("Sbux_Wood", (0.38, 0.20, 0.085, 1.0), roughness=0.60)
    m_wood_dark = make_pbr_mat("Sbux_WoodDark", (0.20, 0.11, 0.055, 1.0), roughness=0.68)
    m_black_metal = make_pbr_mat("Sbux_BlackMetal", (0.03, 0.035, 0.035, 1.0), roughness=0.35, metallic=0.65)
    m_stone = make_pbr_mat("Sbux_Stone", (0.11, 0.12, 0.12, 1.0), roughness=0.85)
    m_roof = make_pbr_mat("Sbux_Roof", (0.14, 0.17, 0.18, 1.0), roughness=0.88)
    # Realistic reflective sky-blue architectural glass (never black!)
    m_glass_upper = make_textured_mat("Sbux_UpperGlass", window_path, roughness=0.14, emissive_strength=0.38)
    m_led = make_pbr_mat(
        "Sbux_WarmLED", (1.0, 0.88, 0.65, 1.0), roughness=0.2,
        emission=(1.0, 0.82, 0.48, 1.0), emission_strength=1.6
    )
    m_leaf = make_pbr_mat("Sbux_Plant", (0.08, 0.28, 0.10, 1.0), roughness=0.78)
    m_cup_white = make_pbr_mat("Sbux_CupWhite", (0.94, 0.93, 0.90, 1.0), roughness=0.38)
    m_chrome = make_pbr_mat("Sbux_Chrome", (0.78, 0.80, 0.82, 1.0), roughness=0.22, metallic=0.88)

    m_siren = make_textured_mat("Sbux_SirenLogo", siren_path, roughness=0.35, emissive_strength=0.45, transparent=True)
    m_facade_sign = make_textured_mat("Sbux_FacadeSign", sign_path, roughness=0.35, emissive_strength=0.55)
    m_menu = make_textured_mat("Sbux_OutdoorMenu", menu_path, roughness=0.4, emissive_strength=0.42)
    m_promo = make_textured_mat("Sbux_PromoPoster", promo_path, roughness=0.45, emissive_strength=0.35)

    # Coordinate convention (Blender Z-up):
    #   X: [-5.225 .. +5.225]  (width = 10.45m)
    #   Y: [7.00 .. 16.32]     (front facade at Y=7.00 facing -Y; rear at Y=16.32)
    #   Z: [0.00 .. 8.39]      (ground floor 0..3.65, upper floor 3.65..7.90, parapet 7.90..8.35)

    # 1. Rear & Side Shell + Roof (preserving open front ground-floor storefront for interior preview)
    add_box("Sbux_RearWall", 0.0, 16.12, 4.05, 10.45, 0.40, 8.10, m_cream)
    add_box("Sbux_LeftWall", -5.025, 11.66, 4.05, 0.40, 9.32, 8.10, m_cream)
    add_box("Sbux_RightWall", 5.025, 11.66, 4.05, 0.40, 9.32, 8.10, m_cream)
    add_box("Sbux_RoofSlab", 0.0, 11.66, 7.98, 10.45, 9.32, 0.34, m_roof)
    # Parapet cornice (Dark Green + Matte Black cap)
    add_box("Sbux_ParapetFront", 0.0, 7.04, 8.22, 10.45, 0.28, 0.30, m_dark_green, bevel=0.03)
    add_box("Sbux_ParapetCap", 0.0, 7.02, 8.36, 10.48, 0.34, 0.06, m_black_metal)
    add_box("Sbux_HVAC", 2.2, 12.6, 8.25, 1.8, 1.5, 0.28, m_stone)

    # 2. Ground Floor Facade Framing (Y = 7.00)
    # Stone plinth left & right (leaving doorway X in [-1.15, +1.15] completely clear!)
    add_box("Sbux_PlinthLeft", -3.20, 7.04, 0.28, 4.05, 0.36, 0.56, m_stone)
    add_box("Sbux_PlinthRight", 3.20, 7.04, 0.28, 4.05, 0.36, 0.56, m_stone)
    # Entrance floor threshold
    add_box("Sbux_Threshold", 0.0, 7.00, 0.015, 2.40, 0.72, 0.03, m_stone)

    # Corner wood-slatted architectural piers + Dark Green cladding
    for side, sx in (("Left", -4.78), ("Right", 4.78)):
        add_box(f"Sbux_Pier_{side}", sx, 7.06, 1.85, 0.88, 0.34, 3.70, m_dark_green)
        # Vertical natural wood slats on outer piers
        for s_i in range(4):
            slat_x = sx - 0.27 + s_i * 0.18
            add_box(f"Sbux_WoodSlat_{side}_{s_i}", slat_x, 6.87, 1.85, 0.09, 0.06, 3.30, m_wood)

    # Center entrance piers framing the glass doors (X = +-1.22)
    for side, px in (("Left", -1.24), ("Right", 1.24)):
        add_box(f"Sbux_DoorPier_{side}", px, 7.02, 1.52, 0.24, 0.32, 3.04, m_dark_green)
        add_box(f"Sbux_DoorFrame_{side}", px + (0.13 if px < 0 else -0.13), 6.94, 1.40, 0.06, 0.14, 2.80, m_black_metal)

    # Door transom beam & modern door handles
    add_box("Sbux_DoorHeader", 0.0, 6.94, 2.84, 2.48, 0.16, 0.12, m_black_metal)
    add_cylinder("Sbux_HandleL", -0.16, 6.86, 1.12, 0.018, 0.58, 8, m_chrome)
    add_cylinder("Sbux_HandleR", 0.16, 6.86, 1.12, 0.018, 0.58, 8, m_chrome)

    # Large Floor-to-Ceiling Storefront Window Mullions (Left & Right bays)
    for side, cx in (("Left", -2.84), ("Right", 2.84)):
        # Outer black steel frame (bottom sill, top header, center mullion)
        add_box(f"Sbux_WinSill_{side}", cx, 6.94, 0.58, 3.02, 0.18, 0.08, m_black_metal)
        add_box(f"Sbux_WinTop_{side}", cx, 6.94, 2.86, 3.02, 0.16, 0.08, m_black_metal)
        add_box(f"Sbux_WinMullion_{side}", cx, 6.94, 1.72, 0.07, 0.12, 2.26, m_black_metal)
        add_box(f"Sbux_WinTransom_{side}", cx, 6.94, 2.42, 3.00, 0.08, 0.05, m_black_metal)
        # Warm interior window-sill display shelf + branded white cups with green sleeves
        add_box(f"Sbux_DisplayShelf_{side}", cx, 7.12, 0.62, 2.60, 0.28, 0.05, m_wood)
        for ci, dx in enumerate((-0.75, -0.35, 0.45)):
            add_cylinder(f"Sbux_WinCup_{side}_{ci}", cx + dx, 7.12, 0.74, 0.055, 0.17, 10, m_cup_white)
            add_cylinder(f"Sbux_WinSleeve_{side}_{ci}", cx + dx, 7.12, 0.73, 0.058, 0.065, 10, m_sbux_green)

    # 3. Dark Architectural Entrance Canopy + Warm Wood Soffit + Warm LED Strip
    add_box("Sbux_CanopyTop", 0.0, 6.42, 3.06, 9.90, 1.12, 0.14, m_black_metal, bevel=0.02)
    add_box("Sbux_CanopySoffit", 0.0, 6.44, 2.97, 9.74, 1.02, 0.04, m_wood)
    add_box("Sbux_CanopyLED", 0.0, 5.96, 2.96, 9.50, 0.04, 0.025, m_led)

    # 4. Primary Illuminated STARBUCKS COFFEE Facade Signage Band (Z = 3.22..4.02)
    # Clean single primary wordmark (reduced duplicate logos for premium storefront!)
    add_box("Sbux_SignBacking", 0.0, 6.90, 3.60, 10.30, 0.24, 0.88, m_dark_green)
    add_box("Sbux_SignBox", 0.0, 6.72, 3.60, 6.60, 0.16, 0.78, m_black_metal, bevel=0.02)
    add_sign_plane("Sbux_MainSign", 0.0, 6.63, 3.60, 6.42, 0.68, m_facade_sign, facing="-Y")

    # 5. Upper-Floor Coordinated Starbucks Architecture (Z = 4.04..7.95)
    # Warm cream architectural facade wall
    add_box("Sbux_UpperFacade", 0.0, 7.06, 5.98, 10.45, 0.34, 3.88, m_cream)
    # Dark green vertical architectural pilasters & wood accent ribs
    for idx, px in enumerate((-4.95, -2.50, 0.0, 2.50, 4.95)):
        add_box(f"Sbux_UpperPilaster_{idx}", px, 6.88, 5.98, 0.32, 0.14, 3.84, m_dark_green)
    # Horizontal warm wood architectural band between sign and upper windows
    add_box("Sbux_WoodBand", 0.0, 6.86, 4.18, 10.35, 0.12, 0.24, m_wood)
    # 4 Tall Modern Upper-Floor Windows with realistic recessed depth & sky-reflective glass
    for wi, wx in enumerate((-3.72, -1.25, 1.25, 3.72)):
        add_box(f"Sbux_UpWinFrame_{wi}", wx, 6.88, 5.75, 1.72, 0.14, 2.18, m_black_metal)
        add_sign_plane(f"Sbux_UpWinGlass_{wi}", wx, 6.80, 5.75, 1.54, 2.00, m_glass_upper, facing="-Y")
        add_box(f"Sbux_UpWinBarH_{wi}", wx, 6.78, 5.75, 1.58, 0.05, 0.06, m_black_metal)
        add_box(f"Sbux_UpWinBarV_{wi}", wx, 6.78, 5.75, 0.06, 0.05, 2.02, m_black_metal)
        add_box(f"Sbux_UpWinSill_{wi}", wx, 6.80, 4.64, 1.82, 0.22, 0.10, m_stone)

    # Crown Circular Siren Medallion centered at top of facade
    add_cylinder("Sbux_CrownDisk", 0.0, 6.84, 7.32, 0.44, 0.10, 24, m_sbux_green, rot=(math.pi / 2, 0, 0))
    add_sign_plane("Sbux_CrownLogo", 0.0, 6.78, 7.32, 0.84, 0.84, m_siren, facing="-Y")

    # 6. Double-Sided Projecting Circular Starbucks Blade Sign (right pier)
    add_box("Sbux_BladeBracketTop", 4.92, 6.45, 4.65, 0.08, 0.85, 0.06, m_black_metal)
    add_box("Sbux_BladeBracketBot", 4.92, 6.45, 4.05, 0.08, 0.85, 0.06, m_black_metal)
    add_cylinder("Sbux_BladeDisk", 4.92, 6.22, 4.35, 0.44, 0.09, 24, m_sbux_green, rot=(0, math.pi / 2, 0))
    add_sign_plane("Sbux_BladeLogoR", 4.97, 6.22, 4.35, 0.82, 0.82, m_siren, facing="+X")
    add_sign_plane("Sbux_BladeLogoL", 4.87, 6.22, 4.35, 0.82, 0.82, m_siren, facing="-X")

    # 7. Exterior Decorative Details: Outdoor Menu Board, Promo Poster, Planters, Bistro Seating
    # Outdoor Menu Board (left pier) & Promo Poster (right pier)
    add_box("Sbux_MenuFrame", -4.78, 6.84, 1.65, 0.72, 0.08, 1.06, m_black_metal)
    add_sign_plane("Sbux_MenuFace", -4.78, 6.79, 1.65, 0.64, 0.96, m_menu, facing="-Y")
    add_box("Sbux_PromoFrame", 4.78, 6.84, 1.65, 0.72, 0.08, 1.06, m_black_metal)
    add_sign_plane("Sbux_PromoFace", 4.78, 6.79, 1.65, 0.64, 0.96, m_promo, facing="-Y")

    # Decorative wooden planters flanking outer edges (Y=6.32, well inside sidewalk clearance)
    for side, px in (("Left", -4.72), ("Right", 4.72)):
        add_box(f"Sbux_Planter_{side}", px, 6.32, 0.28, 0.72, 0.50, 0.56, m_wood_dark, bevel=0.02)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.34, location=(px, 6.32, 0.74))
        bush = bpy.context.active_object
        bush.name = f"Sbux_Bush_{side}"
        bush.data.materials.append(m_leaf)

    # Compact Bistro Tables & Chairs tucked cleanly under the canopy (X=+-2.85, Y=6.28)
    for side, tx in (("Left", -2.85), ("Right", 2.85)):
        add_cylinder(f"Sbux_TableTop_{side}", tx, 6.26, 0.74, 0.34, 0.04, 14, m_wood)
        add_cylinder(f"Sbux_TableLeg_{side}", tx, 6.26, 0.37, 0.035, 0.72, 8, m_black_metal)
        add_cylinder(f"Sbux_TableBase_{side}", tx, 6.26, 0.02, 0.22, 0.03, 12, m_black_metal)
        # Coffee cup on outdoor table
        add_cylinder(f"Sbux_TableCup_{side}", tx + 0.08, 6.26, 0.83, 0.045, 0.14, 10, m_cup_white)
        add_cylinder(f"Sbux_TableSleeve_{side}", tx + 0.08, 6.26, 0.82, 0.048, 0.055, 10, m_sbux_green)
        # Two sleek modern chairs flanking table
        for ci, dx in enumerate((-0.56, 0.56)):
            cx = tx + dx
            add_box(f"Sbux_ChairSeat_{side}_{ci}", cx, 6.26, 0.44, 0.36, 0.36, 0.05, m_wood_dark)
            add_box(f"Sbux_ChairBack_{side}_{ci}", cx + (0.16 if dx > 0 else -0.16), 6.26, 0.66, 0.05, 0.36, 0.42, m_dark_green)
            add_box(f"Sbux_ChairLegs_{side}_{ci}", cx, 6.26, 0.22, 0.30, 0.30, 0.42, m_black_metal)

    # Save Blender source & export optimized GLB
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported Starbucks exterior GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_starbucks_exterior()
