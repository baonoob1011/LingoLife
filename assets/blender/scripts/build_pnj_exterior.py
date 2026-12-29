"""
Build PNJ Jewelry Store Exterior & Luxury Window Preview (medical-clinic-exterior.glb)
Matches exact medical-clinic footprint:
  Width  X in [-3.62, +3.62] (7.24m)
  Depth  Y in [-0.95, 10.24] (front facade at Y=0.0 facing -Y -> glTF +Z)
  Height Z in [0.0, 5.54]    (single-story flagship jewelry boutique)
Note: side = 1 rotates building by PI around Y in Three.js, so:
  - Viewer's LEFT  = Blender X in [-3.62, -1.16] -> Gold Jewelry Collection
  - Center         = Blender X in [-1.16, +1.16] -> Glass Entrance + Showroom Backdrop
  - Viewer's RIGHT = Blender X in [+1.16, +3.62] -> Diamond & Wedding Collection
"""

import math
import os
import bpy
import bmesh

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
TEX_DIR = os.path.join(REPO_ROOT, "assets", "brands", "pnj", "textures")
OUT_BLEND = os.path.join(REPO_ROOT, "assets", "blender", "buildings", "PNJ_Exterior.blend")
OUT_GLB = os.path.join(REPO_ROOT, "src", "fe", "public", "assets", "3d", "previews", "medical-clinic-exterior.glb")

os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

CREATED_OBJS = []
SIDE_SEAM_CLEARANCE = 0.006
REAR_WALL_FRONT = 9.95
SIDE_WALL_FRONT = 0.24
ROOF_REAR_BACK = 10.234


def reg(obj):
    CREATED_OBJS.append(obj)
    return obj


def make_pbr_mat(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def make_tex_mat(name, filename, roughness=0.35, metallic=0.05, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex_node = nt.nodes.new("ShaderNodeTexImage")
    img_path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(img_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    tex_node.image = img
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    if emission_strength > 0.0:
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# --- Shared PBR & Texture Materials ---
M_NAVY = make_pbr_mat("PNJ_Navy_Cladding", (0.025, 0.095, 0.215), metallic=0.15, roughness=0.36)
M_NAVY_DARK = make_pbr_mat("PNJ_Navy_Deep", (0.015, 0.055, 0.140), metallic=0.12, roughness=0.42)
M_GOLD_BRUSH = make_pbr_mat("PNJ_Gold_Brushed", (0.78, 0.61, 0.26), metallic=0.88, roughness=0.26)
M_GOLD_POLISH = make_pbr_mat("PNJ_Gold_Polished", (0.94, 0.76, 0.30), metallic=0.96, roughness=0.12)
M_PLATINUM = make_pbr_mat("PNJ_Platinum", (0.86, 0.89, 0.93), metallic=0.96, roughness=0.10)
M_DIAMOND = make_pbr_mat("PNJ_Diamond", (0.92, 0.97, 1.0), metallic=0.15, roughness=0.04, emission=(0.75, 0.88, 1.0), emission_strength=0.55)
M_PEARL = make_pbr_mat("PNJ_Pearl", (0.97, 0.95, 0.90), metallic=0.18, roughness=0.16, emission=(0.95, 0.92, 0.86), emission_strength=0.15)
M_VELVET_NAVY = make_pbr_mat("PNJ_Velvet_Navy", (0.03, 0.075, 0.18), metallic=0.0, roughness=0.88)
M_VELVET_CREAM = make_pbr_mat("PNJ_Velvet_Cream", (0.93, 0.89, 0.81), metallic=0.0, roughness=0.82)
M_FRAME_DARK = make_pbr_mat("PNJ_Frame_Dark", (0.07, 0.09, 0.13), metallic=0.75, roughness=0.32)
M_GLASS_WIN = make_pbr_mat("PNJ_Glass_Window", (0.78, 0.88, 0.96), metallic=0.15, roughness=0.06, alpha=0.13)
M_GLASS_CASE = make_pbr_mat("PNJ_Glass_Vitrine", (0.85, 0.93, 0.98), metallic=0.10, roughness=0.05, alpha=0.16)
M_LED_WARM = make_pbr_mat("PNJ_LED_Warm", (1.0, 0.95, 0.82), metallic=0.0, roughness=0.2, emission=(1.0, 0.93, 0.76), emission_strength=2.2)
M_LED_GOLD = make_pbr_mat("PNJ_LED_Gold", (1.0, 0.86, 0.52), metallic=0.0, roughness=0.2, emission=(1.0, 0.84, 0.48), emission_strength=1.6)
M_CREAM_WALL = make_pbr_mat("PNJ_Showroom_Wall", (0.94, 0.91, 0.86), metallic=0.0, roughness=0.60)
M_CARD_WHITE = make_pbr_mat("PNJ_Info_Card", (0.97, 0.96, 0.93), metallic=0.0, roughness=0.45, emission=(0.95, 0.93, 0.88), emission_strength=0.18)
M_SKIN = make_pbr_mat("PNJ_NPC_Skin", (0.84, 0.67, 0.54), metallic=0.0, roughness=0.65)
M_HAIR = make_pbr_mat("PNJ_NPC_Hair", (0.09, 0.07, 0.06), metallic=0.0, roughness=0.72)
M_SHIRT = make_pbr_mat("PNJ_NPC_Shirt", (0.96, 0.96, 0.98), metallic=0.0, roughness=0.55)

M_MARBLE = make_tex_mat("PNJ_Marble", "marble-vein.png", roughness=0.22, metallic=0.04)
M_SIGN_FRONT = make_tex_mat("PNJ_Sign_Front", "storefront-sign.png", roughness=0.24, metallic=0.08, emission_strength=0.68)
M_SIGN_BLADE = make_tex_mat("PNJ_Sign_Blade", "blade-sign.png", roughness=0.24, metallic=0.05, emission_strength=0.62)
M_WALL_LOGO = make_tex_mat("PNJ_Wall_Logo", "wall-logo.png", roughness=0.28, metallic=0.08, emission_strength=0.55)
M_POSTER_GOLD = make_tex_mat("PNJ_Poster_Gold", "gold-poster.png", roughness=0.25, metallic=0.05, emission_strength=0.48)
M_POSTER_WED = make_tex_mat("PNJ_Poster_Wedding", "wedding-poster.png", roughness=0.25, metallic=0.05, emission_strength=0.48)
M_SERVICE_BOARD = make_tex_mat("PNJ_Service_Board", "service-board.png", roughness=0.26, metallic=0.06, emission_strength=0.58)


# --- Geometry Helpers ---
def add_box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    cx = (x0 + x1) * 0.5
    cy = (y0 + y1) * 0.5
    cz = (z0 + z1) * 0.5
    sx = abs(x1 - x0)
    sy = abs(y1 - y0)
    sz = abs(z1 - z0)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
        bm.to_mesh(obj.data)
        bm.free()
    obj.data.materials.append(mat)
    return reg(obj)


def add_textured_quad(name, verts, mat):
    """verts: 4 tuples [(x,y,z), ...] in order [bottom-left, bottom-right, top-right, top-left] as viewed from front."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
    mesh.update()
    uv = mesh.uv_layers.new(name="UVMap")
    uv_coords = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for i, loop in enumerate(mesh.loops):
        uv.data[loop.index].uv = uv_coords[i]
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return reg(obj)


def add_front_panel(name, x0, x1, y, z0, z1, mat):
    """Panel facing -Y (so viewer from -Y sees x1 on left? Wait: viewer at -Y looking +Y sees +X on RIGHT and -X on LEFT!
    Let's verify: viewer at -Y looking toward +Y with +Z up:
      forward = (0, 1, 0), up = (0, 0, 1) -> right = forward x up = (1, 0, 0) = +X!
      Wait: in Three.js after side=1 rotation by PI around Y:
      Blender (x, y, z) -> glTF (x, z, -y) -> Three.js rotated PI around Y -> (-x, z, y)!
      Viewer on street at world -Z looking +Z (with world +Y up):
        forward = (0, 0, 1), up = (0, 1, 0) -> right = forward x up = (-1, 0, 0) = world -X = Blender +X!
      YES! Viewer's LEFT is Blender -X (x0), Viewer's RIGHT is Blender +X (x1)!
      So [bottom-left=(x0, y, z0), bottom-right=(x1, y, z0), top-right=(x1, y, z1), top-left=(x0, y, z1)]
      has outward normal pointing toward -Y! Wait: (x1-x0,0,0) x (0,0,z1-z0) = (0, -(x1-x0)(z1-z0), 0) = -Y!
      100% EXACT and non-mirrored!"""
    return add_textured_quad(name, [
        (x0, y, z0),
        (x1, y, z0),
        (x1, y, z1),
        (x0, y, z1),
    ], mat)


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return reg(obj)


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return reg(obj)


def add_sphere(name, loc, radius, mat, segs=12, rings=8, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return reg(obj)


def add_diamond_gem(name, loc, radius, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1.0, 1.0, 0.82)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return reg(obj)


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), maj_seg=20, min_seg=10):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=maj_seg, minor_segments=min_seg,
        major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return reg(obj)


def add_jewelry_bust(prefix, x, y, z, bust_mat, chain_mat, gem_mat=None, is_pearl=False):
    # Pedestal foot
    add_cyl(f"{prefix}_foot", (x, y, z + 0.015), 0.075, 0.03, M_GOLD_BRUSH, verts=16)
    # Tapered velvet torso/bust angled gently toward street (-Y)
    add_cone(f"{prefix}_torso", (x, y, z + 0.145), 0.105, 0.042, 0.24, bust_mat, rot=(0.14, 0, 0), verts=16)
    add_cyl(f"{prefix}_neck", (x, y + 0.018, z + 0.275), 0.036, 0.055, bust_mat, rot=(0.14, 0, 0), verts=14)
    if is_pearl:
        # Curved pearl necklace around bust
        num_pearls = 13
        for i in range(num_pearls):
            t = -1.0 + 2.0 * (i / (num_pearls - 1))
            ang = t * 1.15
            px = x + math.sin(ang) * 0.068
            py = y - 0.052 + (1.0 - math.cos(ang)) * 0.045
            pz = z + 0.185 + abs(t) * 0.058
            add_sphere(f"{prefix}_pearl_{i}", (px, py, pz), 0.0085, M_PEARL, segs=8, rings=6)
    else:
        # Curved metallic necklace chain + pendant
        add_torus(f"{prefix}_chain", (x, y - 0.015, z + 0.215), 0.068, 0.006, chain_mat, rot=(math.radians(62), 0, 0), maj_seg=20, min_seg=8)
        if gem_mat is not None:
            add_cyl(f"{prefix}_bail", (x, y - 0.074, z + 0.168), 0.014, 0.010, chain_mat, rot=(math.radians(78), 0, 0), verts=10)
            add_diamond_gem(f"{prefix}_pendant", (x, y - 0.080, z + 0.162), 0.015, gem_mat)


def add_ring_on_stand(prefix, x, y, z, band_mat, gem_mat=None, in_box=False):
    if in_box:
        # Open luxury velvet ring box
        add_box(f"{prefix}_box_base", x - 0.055, x + 0.055, y - 0.055, y + 0.055, z, z + 0.045, M_VELVET_NAVY, bevel=0.004)
        add_box(f"{prefix}_box_trim", x - 0.057, x + 0.057, y - 0.057, y + 0.057, z + 0.040, z + 0.046, M_GOLD_BRUSH)
        # Open lid tilted back
        add_box(f"{prefix}_box_lid", x - 0.054, x + 0.054, y + 0.042, y + 0.062, z + 0.045, z + 0.135, M_VELVET_NAVY, bevel=0.003)
        add_box(f"{prefix}_box_pad", x - 0.044, x + 0.044, y - 0.044, y + 0.044, z + 0.044, z + 0.056, M_VELVET_CREAM)
        rz = z + 0.082
    else:
        add_cone(f"{prefix}_cone", (x, y, z + 0.038), 0.032, 0.010, 0.076, M_VELVET_NAVY, verts=14)
        rz = z + 0.068
    # Smooth circular ring band
    add_torus(f"{prefix}_band", (x, y, rz), 0.022, 0.0055, band_mat, rot=(math.radians(78), 0, 0), maj_seg=18, min_seg=8)
    if gem_mat is not None:
        add_cyl(f"{prefix}_setting", (x, y - 0.004, rz + 0.024), 0.009, 0.008, band_mat, verts=8)
        add_diamond_gem(f"{prefix}_gem", (x, y - 0.004, rz + 0.031), 0.011, gem_mat)


def add_bracelet_stand(prefix, x, y, z, band_mat):
    add_box(f"{prefix}_base", x - 0.05, x + 0.05, y - 0.04, y + 0.04, z, z + 0.018, M_GOLD_BRUSH)
    add_cyl(f"{prefix}_post", (x, y, z + 0.065), 0.010, 0.095, M_GOLD_BRUSH, verts=10)
    add_cyl(f"{prefix}_bar", (x, y, z + 0.115), 0.024, 0.18, M_VELVET_NAVY, rot=(0, math.radians(90), 0), verts=14)
    for dx in (-0.045, 0.0, 0.045):
        add_torus(f"{prefix}_bangle_{dx:.2f}", (x + dx, y, z + 0.115), 0.034, 0.006, band_mat, rot=(0, math.radians(90), 0), maj_seg=18, min_seg=8)


def add_earring_card(prefix, x, y, z, mat_metal, mat_gem):
    add_box(f"{prefix}_card", x - 0.045, x + 0.045, y - 0.008, y + 0.008, z, z + 0.11, M_VELVET_CREAM, bevel=0.002)
    add_box(f"{prefix}_foot", x - 0.048, x + 0.048, y - 0.024, y + 0.024, z, z + 0.014, M_GOLD_BRUSH)
    for dx in (-0.018, 0.018):
        add_sphere(f"{prefix}_stud_{dx}", (x + dx, y - 0.012, z + 0.075), 0.008, mat_metal, segs=8, rings=6)
        add_diamond_gem(f"{prefix}_drop_{dx}", (x + dx, y - 0.012, z + 0.054), 0.009, mat_gem)


def add_info_card(prefix, x, y, z):
    add_box(f"{prefix}_base", x - 0.055, x + 0.055, y - 0.022, y + 0.022, z, z + 0.010, M_GOLD_BRUSH)
    add_box(f"{prefix}_card", x - 0.050, x + 0.050, y - 0.006, y + 0.006, z + 0.010, z + 0.068, M_CARD_WHITE)


# ==============================================================================
# 1. BUILDING SHELL & LUXURY PNJ FACADE
# ==============================================================================
# Rear & Side enclosure walls (solid dark navy exterior, showroom cream inside)
add_box(
    "Shell_Rear_Wall",
    -3.62 + SIDE_SEAM_CLEARANCE,
    3.62 - SIDE_SEAM_CLEARANCE,
    REAR_WALL_FRONT,
    10.24,
    0.0,
    5.50,
    M_NAVY_DARK,
)
add_box(
    "Shell_Left_Wall",
    -3.62 + SIDE_SEAM_CLEARANCE,
    -3.36,
    SIDE_WALL_FRONT,
    REAR_WALL_FRONT,
    0.0,
    5.50,
    M_NAVY_DARK,
)
add_box(
    "Shell_Right_Wall",
    3.36,
    3.62 - SIDE_SEAM_CLEARANCE,
    SIDE_WALL_FRONT,
    REAR_WALL_FRONT,
    0.0,
    5.50,
    M_NAVY,
)
add_box("Shell_Roof_Slab", -3.60, 3.60, 0.0, ROOF_REAR_BACK, 5.15, 5.44, M_NAVY_DARK)

# Corner street-facing right wall decorative gold vertical ribs (X = +3.62)
for ry in (1.2, 3.2, 5.2, 7.2, 9.2):
    add_box(f"RightWall_Rib_{ry}", 3.60, 3.65, ry - 0.04, ry + 0.04, 0.52, 5.15, M_GOLD_BRUSH)
add_box("RightWall_Base_Marble", 3.58, 3.65, 0.0, 10.24, 0.0, 0.52, M_MARBLE)
add_box("RightWall_Gold_Band", 3.59, 3.65, 0.0, 10.24, 3.34, 3.44, M_GOLD_BRUSH)

# Stepped luxury crown parapet at top of facade (Z = 5.15..5.54)
add_box("Parapet_Navy", -3.62, 3.62, -0.14, 0.28, 5.10, 5.50, M_NAVY, bevel=0.012)
add_box("Parapet_Gold_Top", -3.64, 3.64, -0.18, 0.30, 5.46, 5.54, M_GOLD_BRUSH, bevel=0.008)
add_box("Parapet_Gold_Lower", -3.64, 3.64, -0.16, 0.25, 5.10, 5.16, M_GOLD_BRUSH)

# Upper Fascia Backing (Z = 3.38..5.14)
add_box("Fascia_Navy_Back", -3.62, 3.62, -0.06, 0.35, 3.38, 5.14, M_NAVY)
# Brushed gold picture frame around main illuminated PNJ sign
add_box("Sign_Frame_Top", -3.22, 3.22, -0.14, -0.04, 4.98, 5.04, M_GOLD_BRUSH)
add_box("Sign_Frame_Bot", -3.22, 3.22, -0.14, -0.04, 3.54, 3.60, M_GOLD_BRUSH)
add_box("Sign_Frame_L", -3.22, -3.16, -0.14, -0.04, 3.54, 5.04, M_GOLD_BRUSH)
add_box("Sign_Frame_R", 3.16, 3.22, -0.14, -0.04, 3.54, 5.04, M_GOLD_BRUSH)
# Main Illuminated PNJ Storefront Sign (aspect 4:1 -> 6.32m x 1.40m -> 4.5:1 clean fit)
add_front_panel("Main_PNJ_Sign", -3.16, 3.16, -0.11, 3.60, 4.98, M_SIGN_FRONT)

# Subtle warm LED accent strip under upper cornice
add_box("Cornice_LED", -3.50, 3.50, -0.15, -0.09, 5.07, 5.10, M_LED_GOLD)

# Cantilevered Entrance & Storefront Canopy (Z = 3.12..3.38, projecting forward to Y = -0.85)
add_box("Canopy_Navy", -3.62, 3.62, -0.84, 0.12, 3.16, 3.38, M_NAVY, bevel=0.01)
add_box("Canopy_Gold_Lip", -3.64, 3.64, -0.88, -0.80, 3.15, 3.24, M_GOLD_BRUSH, bevel=0.006)
add_box("Canopy_Gold_TopTrim", -3.64, 3.64, -0.86, 0.12, 3.35, 3.40, M_GOLD_BRUSH)
add_box("Canopy_Soffit_LED_L", -3.35, -1.25, -0.58, -0.44, 3.13, 3.16, M_LED_WARM)
add_box("Canopy_Soffit_LED_C", -1.10, 1.10, -0.62, -0.42, 3.13, 3.16, M_LED_WARM)
add_box("Canopy_Soffit_LED_R", 1.25, 3.35, -0.58, -0.44, 3.13, 3.16, M_LED_WARM)

# Double-Sided Projecting PNJ Blade Sign (mounted at front-right corner X=3.48, projecting to Y=-0.92)
add_box("Blade_Bracket_Top", 3.44, 3.52, -0.22, 0.02, 4.10, 4.16, M_GOLD_BRUSH)
add_box("Blade_Bracket_Bot", 3.44, 3.52, -0.22, 0.02, 3.52, 3.58, M_GOLD_BRUSH)
add_box("Blade_Housing", 3.43, 3.53, -0.94, -0.20, 3.46, 4.22, M_GOLD_BRUSH, bevel=0.008)
# +X facing side (visible from right/side street): viewer at +X looking -X sees -Y on LEFT and +Y on RIGHT
add_textured_quad("Blade_Face_PosX", [
    (3.535, -0.91, 3.49),
    (3.535, -0.23, 3.49),
    (3.535, -0.23, 4.19),
    (3.535, -0.91, 4.19),
], M_SIGN_BLADE)
# -X facing side (visible from left along Maple Street): viewer at -X looking +X sees +Y on LEFT and -Y on RIGHT
add_textured_quad("Blade_Face_NegX", [
    (3.425, -0.23, 3.49),
    (3.425, -0.91, 3.49),
    (3.425, -0.91, 4.19),
    (3.425, -0.23, 4.19),
], M_SIGN_BLADE)

# Ground-Floor Architectural Piers (Navy cladding + Brushed Gold vertical inlays)
for pname, x0, x1 in [
    ("Pier_FarL", -3.62, -3.36),
    ("Pier_MidL", -1.24, -1.10),
    ("Pier_MidR", 1.10, 1.24),
    ("Pier_FarR", 3.36, 3.62),
]:
    add_box(pname, x0, x1, -0.10, 0.24, 0.0, 3.16, M_NAVY, bevel=0.008)
    cx = (x0 + x1) * 0.5
    add_box(f"{pname}_GoldStrip", cx - 0.022, cx + 0.022, -0.115, -0.08, 0.52, 3.12, M_GOLD_BRUSH)

# White Marble Window Plinths (under Left & Right display windows) + Gold molding
add_box("Plinth_Marble_L", -3.38, -1.22, -0.08, 0.22, 0.0, 0.52, M_MARBLE, bevel=0.008)
add_box("Plinth_Gold_L", -3.38, -1.22, -0.10, 0.22, 0.50, 0.55, M_GOLD_BRUSH)
add_box("Plinth_Marble_R", 1.22, 3.38, -0.08, 0.22, 0.0, 0.52, M_MARBLE, bevel=0.008)
add_box("Plinth_Gold_R", 1.22, 3.38, -0.10, 0.22, 0.50, 0.55, M_GOLD_BRUSH)

# White Marble Entrance Threshold & Showroom Floor
add_box("Entrance_Marble_Floor", -3.40, 3.40, -0.45, 4.55, -0.02, 0.025, M_MARBLE)
add_box("Entrance_Gold_Threshold", -1.16, 1.16, -0.46, -0.41, 0.015, 0.032, M_GOLD_BRUSH)

# Entrance Transom Service Board (Z = 2.68..3.14, X in [-1.10, +1.10])
add_box("Transom_Back", -1.12, 1.12, -0.06, 0.14, 2.66, 3.16, M_NAVY_DARK)
add_front_panel("Entrance_Service_Board", -1.08, 1.08, -0.075, 2.69, 3.13, M_SERVICE_BOARD)
add_box("Entrance_Portal_Gold_Top", -1.14, 1.14, -0.10, 0.14, 2.64, 2.68, M_GOLD_BRUSH)

# Thin Dark-Metal & Gold Window Frames + Transparent Glazing (Left & Right Bays)
for side_lbl, wx0, wx1 in [("L", -3.36, -1.24), ("R", 1.24, 3.36)]:
    add_box(f"WinFrame_Top_{side_lbl}", wx0, wx1, -0.05, 0.08, 3.04, 3.14, M_FRAME_DARK)
    add_box(f"WinFrame_Bot_{side_lbl}", wx0, wx1, -0.05, 0.08, 0.55, 0.62, M_FRAME_DARK)
    add_box(f"WinFrame_InL_{side_lbl}", wx0, wx0 + 0.05, -0.05, 0.08, 0.55, 3.14, M_FRAME_DARK)
    add_box(f"WinFrame_InR_{side_lbl}", wx1 - 0.05, wx1, -0.05, 0.08, 0.55, 3.14, M_FRAME_DARK)
    # Warm LED light bar inside top of window
    add_box(f"Win_LED_{side_lbl}", wx0 + 0.08, wx1 - 0.08, 0.18, 0.28, 2.98, 3.03, M_LED_WARM)
    # Single clean transparent glass pane
    add_box(f"Win_Glass_{side_lbl}", wx0 + 0.05, wx1 - 0.05, -0.015, 0.005, 0.62, 3.04, M_GLASS_WIN)


# ==============================================================================
# 2. LEFT WINDOW — GOLD JEWELRY COLLECTION (Blender X in [-3.32, -1.26])
# ==============================================================================
# Display counter plinth + navy velvet pad + side partition
add_box("GoldWin_Base", -3.32, -1.26, 0.12, 1.48, 0.025, 0.86, M_MARBLE)
add_box("GoldWin_GoldTrim", -3.33, -1.25, 0.10, 1.49, 0.84, 0.89, M_GOLD_BRUSH)
add_box("GoldWin_VelvetPad", -3.26, -1.32, 0.16, 1.42, 0.89, 0.94, M_VELVET_NAVY)
# Raised back display tier
add_box("GoldWin_Tier2", -3.20, -1.38, 0.82, 1.38, 0.94, 1.12, M_VELVET_NAVY)
add_box("GoldWin_Tier2_Trim", -3.21, -1.37, 0.80, 0.83, 1.09, 1.13, M_GOLD_BRUSH)
# Low front velvet riser
add_box("GoldWin_Riser1", -2.55, -1.42, 0.26, 0.68, 0.94, 1.02, M_VELVET_CREAM)

# Glass Vitrine Hood (gold corner posts + top frame + transparent panels)
for gx in (-2.62, -1.36):
    for gy in (0.20, 1.38):
        add_box(f"GoldVit_Post_{gx:.2f}_{gy:.2f}", gx - 0.015, gx + 0.015, gy - 0.015, gy + 0.015, 0.94, 1.66, M_GOLD_BRUSH)
add_box("GoldVit_TopF", -2.63, -1.35, 0.19, 0.22, 1.64, 1.67, M_GOLD_BRUSH)
add_box("GoldVit_TopB", -2.63, -1.35, 1.36, 1.39, 1.64, 1.67, M_GOLD_BRUSH)
add_box("GoldVit_GlassF", -2.61, -1.37, 0.20, 0.21, 0.95, 1.64, M_GLASS_CASE)
add_box("GoldVit_LED", -2.56, -1.42, 0.24, 0.30, 1.62, 1.645, M_LED_GOLD)

# 3 Gold Necklace Display Busts on Tier 2
add_jewelry_bust("GoldBust_1", -2.35, 1.08, 1.12, M_VELVET_NAVY, M_GOLD_POLISH, M_GOLD_POLISH)
add_jewelry_bust("GoldBust_2", -1.98, 1.04, 1.12, M_VELVET_CREAM, M_GOLD_POLISH, M_DIAMOND)
add_jewelry_bust("GoldBust_3", -1.62, 1.08, 1.12, M_VELVET_NAVY, M_GOLD_POLISH, M_GOLD_POLISH)

# Gold Rings (smooth circular gold bands + settings) on front riser & luxury boxes
add_ring_on_stand("GoldRing_1", -2.38, 0.44, 1.02, M_GOLD_POLISH, M_DIAMOND, in_box=True)
add_ring_on_stand("GoldRing_2", -2.14, 0.42, 1.02, M_GOLD_POLISH, M_GOLD_POLISH, in_box=False)
add_ring_on_stand("GoldRing_3", -1.94, 0.44, 1.02, M_GOLD_POLISH, M_DIAMOND, in_box=True)
add_ring_on_stand("GoldRing_4", -1.70, 0.42, 1.02, M_GOLD_POLISH, M_GOLD_POLISH, in_box=False)

# Gold Bracelets on velvet T-bar stand
add_bracelet_stand("GoldBracelet_1", -2.30, 0.72, 0.94, M_GOLD_POLISH)
# Gold Earrings on velvet cards
add_earring_card("GoldEarrings_1", -1.62, 0.70, 0.94, M_GOLD_POLISH, M_DIAMOND)
# Small Product Info Cards
add_info_card("GoldCard_1", -2.26, 0.25, 0.94)
add_info_card("GoldCard_2", -1.78, 0.25, 0.94)

# Gold Jewelry Promotional Poster (framed backlit stand in left side of Gold window)
add_box("GoldPoster_Frame", -3.28, -2.68, 0.88, 0.94, 1.05, 1.98, M_GOLD_BRUSH, bevel=0.005)
add_front_panel("GoldPoster_Face", -3.25, -2.71, 0.872, 1.08, 1.95, M_POSTER_GOLD)


# ==============================================================================
# 3. RIGHT WINDOW — DIAMOND & WEDDING COLLECTION (Blender X in [+1.26, +3.32])
# ==============================================================================
add_box("DiaWin_Base", 1.26, 3.32, 0.12, 1.48, 0.025, 0.86, M_MARBLE)
add_box("DiaWin_GoldTrim", 1.25, 3.33, 0.10, 1.49, 0.84, 0.89, M_GOLD_BRUSH)
add_box("DiaWin_VelvetPad", 1.32, 3.26, 0.16, 1.42, 0.89, 0.94, M_VELVET_CREAM)
add_box("DiaWin_Tier2", 1.38, 3.20, 0.82, 1.38, 0.94, 1.12, M_VELVET_NAVY)
add_box("DiaWin_Tier2_Trim", 1.37, 3.21, 0.80, 0.83, 1.09, 1.13, M_GOLD_BRUSH)
add_box("DiaWin_Riser1", 1.42, 2.55, 0.26, 0.68, 0.94, 1.02, M_VELVET_NAVY)

# Glass Vitrine Hood
for gx in (1.36, 2.62):
    for gy in (0.20, 1.38):
        add_box(f"DiaVit_Post_{gx:.2f}_{gy:.2f}", gx - 0.015, gx + 0.015, gy - 0.015, gy + 0.015, 0.94, 1.66, M_GOLD_BRUSH)
add_box("DiaVit_TopF", 1.35, 2.63, 0.19, 0.22, 1.64, 1.67, M_GOLD_BRUSH)
add_box("DiaVit_TopB", 1.35, 2.63, 1.36, 1.39, 1.64, 1.67, M_GOLD_BRUSH)
add_box("DiaVit_GlassF", 1.37, 2.61, 0.20, 0.21, 0.95, 1.64, M_GLASS_CASE)
add_box("DiaVit_LED", 1.42, 2.56, 0.24, 0.30, 1.62, 1.645, M_LED_WARM)

# Diamond Necklace & Pearl Necklace Busts on Tier 2
add_jewelry_bust("DiaBust_1", 1.68, 1.06, 1.12, M_VELVET_NAVY, M_PLATINUM, M_DIAMOND)
add_jewelry_bust("PearlBust_2", 2.18, 1.06, 1.12, M_VELVET_NAVY, M_PLATINUM, is_pearl=True)

# Engagement Rings & Wedding Ring Pair (faceted diamonds + platinum/gold bands)
add_ring_on_stand("EngRing_1", 1.60, 0.44, 1.02, M_PLATINUM, M_DIAMOND, in_box=True)
add_ring_on_stand("EngRing_2", 1.88, 0.44, 1.02, M_GOLD_POLISH, M_DIAMOND, in_box=True)
add_ring_on_stand("WedRing_1", 2.14, 0.43, 1.02, M_GOLD_POLISH, None, in_box=False)
add_ring_on_stand("WedRing_2", 2.30, 0.43, 1.02, M_PLATINUM, M_DIAMOND, in_box=False)

# Premium Platinum Bracelet & Diamond Earrings
add_bracelet_stand("DiaBracelet_1", 1.72, 0.72, 0.94, M_PLATINUM)
add_earring_card("DiaEarrings_1", 2.28, 0.70, 0.94, M_PLATINUM, M_DIAMOND)

# Luxury PNJ Gift Packaging Boxes stacked beside display
add_box("GiftBox_Large", 2.70, 3.16, 0.32, 0.68, 0.94, 1.10, M_NAVY, bevel=0.005)
add_box("GiftBox_Rib1", 2.91, 2.95, 0.31, 0.69, 0.94, 1.11, M_GOLD_BRUSH)
add_box("GiftBox_Rib2", 2.69, 3.17, 0.48, 0.52, 0.94, 1.11, M_GOLD_BRUSH)
add_box("GiftBox_Small", 2.78, 3.08, 0.38, 0.62, 1.10, 1.22, M_VELVET_CREAM, bevel=0.004)
add_box("GiftBox_SmallRib", 2.91, 2.95, 0.37, 0.63, 1.10, 1.23, M_GOLD_BRUSH)

# Small Product Info Cards
add_info_card("DiaCard_1", 1.75, 0.25, 0.94)
add_info_card("DiaCard_2", 2.22, 0.25, 0.94)

# Wedding & Diamond Collection Promotional Poster (framed backlit stand)
add_box("WedPoster_Frame", 2.68, 3.28, 0.88, 0.94, 1.05, 1.98, M_GOLD_BRUSH, bevel=0.005)
add_front_panel("WedPoster_Face", 2.71, 3.25, 0.872, 1.08, 1.95, M_POSTER_WED)


# ==============================================================================
# 4. BACKGROUND SHOWROOM PREVIEW VISIBLE THROUGH ENTRANCE (Y in [1.55, 4.55])
# ==============================================================================
# Showroom Ceiling + Recessed Warm LED Lighting Coves
add_box("Showroom_Ceiling", -3.40, 3.40, 0.05, 4.60, 3.30, 3.42, M_CREAM_WALL)
add_box("Showroom_LED_L", -2.55, -2.35, 1.40, 4.10, 3.26, 3.30, M_LED_WARM)
add_box("Showroom_LED_C", -0.85, 0.85, 1.85, 2.00, 3.26, 3.30, M_LED_WARM)
add_box("Showroom_LED_C2", -0.85, 0.85, 3.25, 3.40, 3.26, 3.30, M_LED_WARM)
add_box("Showroom_LED_R", 2.35, 2.55, 1.40, 4.10, 3.26, 3.30, M_LED_WARM)

# 3 Luxury Gold-Ring Pendant Chandeliers
for ch_x in (-1.15, 0.0, 1.15):
    add_cyl(f"Chandelier_Rod_{ch_x}", (ch_x, 2.55, 3.06), 0.012, 0.48, M_GOLD_BRUSH, verts=8)
    add_torus(f"Chandelier_Ring_{ch_x}", (ch_x, 2.55, 2.82), 0.22, 0.018, M_GOLD_POLISH, maj_seg=20, min_seg=8)
    add_torus(f"Chandelier_Glow_{ch_x}", (ch_x, 2.55, 2.80), 0.20, 0.012, M_LED_WARM, maj_seg=18, min_seg=6)

# Showroom Side Interior Walls (clean cream & navy wainscoting)
add_box("Showroom_Wall_L", -3.36, -3.28, 1.48, 4.55, 0.025, 3.30, M_CREAM_WALL)
add_box("Showroom_Wall_R", 3.28, 3.36, 1.48, 4.55, 0.025, 3.30, M_CREAM_WALL)

# Rear Feature Wall (Y = 4.42) with Navy & Gold Panels + Official PNJ Wall Logo
add_box("Showroom_Rear_Wall", -3.36, 3.36, 4.42, 4.56, 0.025, 3.32, M_NAVY_DARK)
for fx in (-3.0, -2.55, -2.10, 2.10, 2.55, 3.0):
    add_box(f"Rear_GoldFlute_{fx}", fx - 0.022, fx + 0.022, 4.38, 4.43, 0.10, 3.24, M_GOLD_BRUSH)
add_box("Rear_Logo_Frame", -1.64, 1.64, 4.36, 4.43, 1.56, 3.04, M_GOLD_BRUSH)
add_front_panel("Rear_PNJ_Wall_Logo", -1.58, 1.58, 4.35, 1.62, 2.98, M_WALL_LOGO)

# Marble & Gold Consultation Counter (centered behind entrance)
add_box("Counter_Base", -1.42, 1.42, 3.18, 3.76, 0.025, 0.84, M_MARBLE, bevel=0.008)
add_box("Counter_Gold_Plinth", -1.44, 1.44, 3.16, 3.78, 0.025, 0.12, M_GOLD_BRUSH)
add_box("Counter_Gold_TopRim", -1.44, 1.44, 3.16, 3.78, 0.82, 0.86, M_GOLD_BRUSH)
add_box("Counter_Velvet_Bed", -1.36, 1.36, 3.22, 3.72, 0.86, 0.90, M_VELVET_NAVY)
add_box("Counter_Glass_Top", -1.42, 1.42, 3.18, 3.76, 0.90, 1.06, M_GLASS_CASE)
add_box("Counter_Glass_Rim", -1.43, 1.43, 3.17, 3.20, 1.04, 1.07, M_GOLD_BRUSH)
add_box("Counter_LED", -1.36, 1.36, 3.22, 3.26, 1.03, 1.055, M_LED_GOLD)
# Miniature display rings inside consultation counter
for rx in (-0.95, -0.45, 0.45, 0.95):
    add_ring_on_stand(f"CounterRing_{rx}", rx, 3.45, 0.90, M_GOLD_POLISH if rx < 0 else M_PLATINUM, M_DIAMOND)

# 2 Illuminated Glass Jewelry Display Islands (Left & Right of showroom)
for ix_lbl, ix in [("L", -2.32), ("R", 2.32)]:
    add_box(f"Island_Base_{ix_lbl}", ix - 0.48, ix + 0.48, 2.35, 3.45, 0.025, 0.84, M_MARBLE)
    add_box(f"Island_Trim_{ix_lbl}", ix - 0.50, ix + 0.50, 2.33, 3.47, 0.82, 0.86, M_GOLD_BRUSH)
    add_box(f"Island_Velvet_{ix_lbl}", ix - 0.44, ix + 0.44, 2.39, 3.41, 0.86, 0.90, M_VELVET_NAVY)
    add_box(f"Island_Glass_{ix_lbl}", ix - 0.48, ix + 0.48, 2.35, 3.45, 0.90, 1.14, M_GLASS_CASE)
    add_box(f"Island_LED_{ix_lbl}", ix - 0.42, ix + 0.42, 2.40, 2.45, 1.11, 1.135, M_LED_WARM)
    add_jewelry_bust(f"IslandBust_{ix_lbl}", ix, 2.90, 0.90, M_VELVET_CREAM, M_GOLD_POLISH if ix < 0 else M_PLATINUM, M_DIAMOND)

# 2 Elegant Navy Velvet & Gold Customer Consultation Chairs
for cx_lbl, cx in [("L", -0.68), ("R", 0.68)]:
    add_cyl(f"Chair_Ped_{cx_lbl}", (cx, 2.68, 0.24), 0.025, 0.44, M_GOLD_BRUSH, verts=10)
    add_cyl(f"Chair_Foot_{cx_lbl}", (cx, 2.68, 0.04), 0.19, 0.03, M_GOLD_BRUSH, verts=14)
    add_cyl(f"Chair_Seat_{cx_lbl}", (cx, 2.68, 0.48), 0.22, 0.08, M_VELVET_NAVY, verts=14)
    add_box(f"Chair_Back_{cx_lbl}", cx - 0.20, cx + 0.20, 2.44, 2.51, 0.50, 0.84, M_VELVET_NAVY, bevel=0.015)
    add_box(f"Chair_BackTrim_{cx_lbl}", cx - 0.21, cx + 0.21, 2.43, 2.45, 0.82, 0.85, M_GOLD_BRUSH)

# Stylized PNJ Jewelry Consultant NPC Preview behind consultation counter
npc_x, npc_y = 0.0, 4.02
add_box("NPC_Legs", npc_x - 0.13, npc_x + 0.13, npc_y - 0.09, npc_y + 0.09, 0.03, 0.78, M_NAVY_DARK)
add_box("NPC_Blazer", npc_x - 0.18, npc_x + 0.18, npc_y - 0.11, npc_y + 0.11, 0.78, 1.34, M_NAVY, bevel=0.018)
add_box("NPC_Blouse", npc_x - 0.07, npc_x + 0.07, npc_y - 0.115, npc_y - 0.08, 0.92, 1.32, M_SHIRT)
add_box("NPC_GoldPin", npc_x + 0.09, npc_x + 0.13, npc_y - 0.12, npc_y - 0.10, 1.18, 1.22, M_GOLD_POLISH)
add_cyl("NPC_Neck", (npc_x, npc_y, 1.38), 0.052, 0.09, M_SKIN, verts=10)
add_sphere("NPC_Head", (npc_x, npc_y, 1.52), 0.125, M_SKIN, segs=14, rings=10)
add_sphere("NPC_Hair", (npc_x, npc_y + 0.018, 1.55), 0.132, M_HAIR, segs=14, rings=10, scale=(1.02, 1.05, 0.95))
add_sphere("NPC_Bun", (npc_x, npc_y + 0.13, 1.52), 0.055, M_HAIR, segs=10, rings=8)


# ==============================================================================
# 5. STATIC BATCHING & GLB EXPORT
# ==============================================================================
bpy.ops.object.select_all(action="DESELECT")
for o in CREATED_OBJS:
    o.select_set(True)
bpy.context.view_layer.objects.active = CREATED_OBJS[0]
bpy.ops.object.join()

batched = bpy.context.active_object
batched.name = "PNJ_Jewelry_Exterior"
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

tri_count = sum(len(p.vertices) - 2 for p in batched.data.polygons)
print(f"[PNJ_EXTERIOR] Batched 1 mesh, {len(batched.data.materials)} materials, {tri_count} triangles")

bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
)
print(f"[PNJ_EXTERIOR] Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")
