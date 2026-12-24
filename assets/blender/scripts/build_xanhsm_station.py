"""
Headless Blender 5.2 script to build the Xanh SM Taxi Station exterior
for LifeLingo 3D matching the exact footprint of taxi-stand-exterior.glb:
  glTF local bounds: X in [-4.42, 4.42], Y in [0, 5.535], Z in [-10.239, 1.305]
  (Blender Z-up:     X in [-4.42, 4.42], Y in [-1.305, 10.239], Z in [0, 5.535])
  Front facade at Blender Y = 0.0 facing -Y (glTF +Z, rotated 180° by side=1 to face Maple Street).

Uses authentic official Xanh SM SVG/PNG textures from assets/brands/xanhsm/textures/.

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_xanhsm_station.py
"""

import math
import os
import hashlib
import json
import shutil
import bpy
import bmesh

BRAND_DIR = os.path.abspath("assets/brands/xanhsm/textures")
STATION_SIGN_PNG = os.path.join(BRAND_DIR, "station-sign.png")
STATION_INFO_PNG = os.path.join(BRAND_DIR, "station-info.png")
ROOF_SIGN_PNG = os.path.join(BRAND_DIR, "xanhsm-roof-sign.png")

OUT_DIR = os.path.abspath("assets/blender/buildings")
BLEND_OUT = os.path.join(OUT_DIR, "XanhSM_Station_Exterior.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/previews/taxi-stand-exterior.glb")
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


def make_pbr_mat(name, hex_color, roughness=0.5, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(name, image_path, roughness=0.30, emissive_strength=0.55):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing required texture: {image_path}")
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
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


def build_xanhsm_station():
    clear_scene()

    m_cyan = make_pbr_mat("XSM_Cyan", "#28BDBF", roughness=0.34, metallic=0.18)
    m_deep = make_pbr_mat("XSM_DeepTeal", "#0D5E63", roughness=0.38, metallic=0.22)
    m_gold = make_pbr_mat("XSM_Gold", "#FBCD48", roughness=0.32, metallic=0.15)
    m_white = make_pbr_mat("XSM_White", "#F4FBF9", roughness=0.42)
    m_side = make_pbr_mat("XSM_SideWall", "#E6F0EE", roughness=0.72)
    m_alum = make_pbr_mat("XSM_Aluminum", "#C8D5D8", roughness=0.28, metallic=0.78)
    m_dark = make_pbr_mat("XSM_DarkMetal", "#1E2D33", roughness=0.35, metallic=0.65)
    m_roof = make_pbr_mat("XSM_Roof", "#435359", roughness=0.86)
    m_led = make_pbr_mat("XSM_LED", "#FFFFFF", roughness=0.2, emission_hex="#E0FFFF", emission_strength=2.2)

    m_sign = make_textured_mat("XSM_StationSign", STATION_SIGN_PNG, roughness=0.28, emissive_strength=0.65)
    m_info = make_textured_mat("XSM_StationInfo", STATION_INFO_PNG, roughness=0.32, emissive_strength=0.40)
    m_blade = make_textured_mat("XSM_StationBlade", ROOF_SIGN_PNG, roughness=0.28, emissive_strength=0.75)

    # 1. Main Shell (strictly inside X in [-4.42, 4.42], Y in [0, 10.239], Z in [0, 5.535])
    add_box("XSM_RearWall", 0.0, 10.04, 2.65, 8.84, 0.39, 5.30, m_side)
    # Recess the shell behind the corner piers and the roof inside the walls.
    # Shared outer planes caused depth-buffer flicker when walking past.
    wall_front = 0.22
    wall_back = 10.23
    wall_depth = wall_back - wall_front
    wall_center = (wall_front + wall_back) / 2
    add_box("XSM_LeftWall", -4.22, wall_center, 2.65, 0.36, wall_depth, 5.30, m_side)
    add_box("XSM_RightWall", 4.22, wall_center, 2.65, 0.36, wall_depth, 5.30, m_side)
    add_box("XSM_RoofSlab", 0.0, 5.12, 5.18, 8.76, 10.18, 0.28, m_roof)
    add_box("XSM_Parapet", 0.0, 0.14, 5.36, 8.84, 0.32, 0.30, m_deep, bevel=0.02)
    add_box("XSM_ParapetCap", 0.0, 0.12, 5.51, 8.84, 0.36, 0.05, m_gold)

    # 2. Ground-Floor Storefront & Waiting Area Framing (open doorway X in [-0.92, +0.92])
    add_box("XSM_EntrancePad", 0.0, -0.08, 0.015, 2.24, 0.82, 0.03, m_white)
    add_box("XSM_EntranceTrim", 0.0, -0.49, 0.02, 2.24, 0.05, 0.035, m_cyan)

    for side, cx in (("Left", -2.56), ("Right", 2.56)):
        add_box(f"XSM_BaseTrim_{side}", cx, -0.02, 0.08, 3.04, 0.26, 0.16, m_deep)
        add_box(f"XSM_Plinth_{side}", cx, 0.0, 0.42, 3.02, 0.24, 0.52, m_white, bevel=0.015)
        add_box(f"XSM_WinSill_{side}", cx, -0.03, 0.69, 3.04, 0.24, 0.06, m_alum)
        add_box(f"XSM_WinTop_{side}", cx, -0.02, 2.78, 3.04, 0.22, 0.22, m_white)
        add_box(f"XSM_WinMullion_{side}", cx, -0.03, 1.67, 0.055, 0.10, 1.94, m_alum)

    # Signature Cyan Corner Piers + Door Portal
    for side, px in (("Left", -4.18), ("Right", 4.18)):
        add_box(f"XSM_CornerPier_{side}", px, 0.02, 2.66, 0.48, 0.34, 5.32, m_cyan, bevel=0.02)
        add_box(f"XSM_GoldAccent_{side}", px, -0.16, 2.66, 0.08, 0.03, 0.42, m_gold)

    for side, dx in (("Left", -1.00), ("Right", 1.00)):
        add_box(f"XSM_DoorPier_{side}", dx, -0.04, 1.44, 0.18, 0.30, 2.88, m_cyan, bevel=0.015)
    add_box("XSM_DoorHeader", 0.0, -0.04, 2.76, 2.18, 0.24, 0.24, m_deep, bevel=0.015)
    add_box("XSM_DoorLED", 0.0, -0.16, 2.63, 1.88, 0.04, 0.025, m_led)

    # 3. Modern Pickup Canopy with Warm/Cool White LED Soffit
    add_box("XSM_CanopyBody", 0.0, -0.52, 2.97, 8.76, 1.08, 0.14, m_deep, bevel=0.02)
    add_box("XSM_CanopyFrontTrim", 0.0, -1.06, 2.97, 8.78, 0.05, 0.15, m_cyan)
    add_box("XSM_CanopySoffit", 0.0, -0.52, 2.89, 8.64, 1.00, 0.03, m_white)
    add_box("XSM_CanopyLED", 0.0, -0.88, 2.875, 8.40, 0.05, 0.02, m_led)

    # 4. Main Illuminated XANH SM TAXI STATION Fascia Sign (Z = 3.12..5.10)
    #    station-sign.png is 2048x384 (exact 5.3333:1) -> 7.68m x 1.44m
    add_box("XSM_FasciaBox", 0.0, -0.10, 4.10, 8.80, 0.34, 1.96, m_deep, bevel=0.02)
    add_box("XSM_FasciaTopTrim", 0.0, -0.27, 5.08, 8.82, 0.06, 0.05, m_gold)
    add_box("XSM_FasciaBotTrim", 0.0, -0.27, 3.12, 8.82, 0.06, 0.06, m_cyan)
    add_sign_plane("XSM_MainSign", 0.0, -0.285, 4.10, 7.68, 1.44, m_sign, facing="-Y")

    # 5. Pickup & Waiting Area Info Panel + Waiting Bench + Projecting Blade Sign
    # station-info.png is 1024x512 (2:1) -> 1.16m x 0.58m
    add_box("XSM_InfoFrame", -2.56, -0.05, 1.68, 1.22, 0.06, 0.64, m_deep)
    add_sign_plane("XSM_InfoFace", -2.56, -0.088, 1.68, 1.16, 0.58, m_info, facing="-Y")

    # Waiting bench under canopy (right bay, tucked close to plinth)
    add_box("XSM_BenchSeat", 2.56, -0.42, 0.44, 1.65, 0.42, 0.06, m_cyan, bevel=0.015)
    add_box("XSM_BenchBack", 2.56, -0.22, 0.72, 1.65, 0.06, 0.44, m_deep, bevel=0.01)
    for lx in (1.92, 3.20):
        add_box(f"XSM_BenchLeg_{lx}", lx, -0.42, 0.22, 0.07, 0.38, 0.44, m_dark)

    # Projecting double-sided Xanh SM Taxi blade sign (left corner)
    add_box("XSM_BladeBox", -4.32, -0.68, 3.85, 0.12, 1.04, 0.30, m_cyan, bevel=0.015)
    add_sign_plane("XSM_BladeL", -4.39, -0.68, 3.85, 0.96, 0.24, m_blade, facing="-X")
    add_sign_plane("XSM_BladeR", -4.25, -0.68, 3.85, 0.96, 0.24, m_blade, facing="+X")

    # Save editable .blend, static-batch by material, and export GLB
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = "XanhSM_Station_Exterior"

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    with open(GLB_OUT, "rb") as stream:
        digest = hashlib.sha256(stream.read()).hexdigest()[:12]
    versioned_name = f"taxi-stand-exterior-{digest}.glb"
    shutil.copyfile(GLB_OUT, os.path.join(os.path.dirname(GLB_OUT), versioned_name))
    manifest_path = os.path.join(os.path.dirname(GLB_OUT), "index.json")
    with open(manifest_path, encoding="utf-8") as stream:
        manifest = json.load(stream)
    manifest["taxi-stand"]["exterior"] = f"/assets/3d/previews/{versioned_name}"
    with open(manifest_path, "w", encoding="utf-8") as stream:
        json.dump(manifest, stream, indent=2, ensure_ascii=False)
        stream.write("\n")
    print(f"Exported Xanh SM Taxi Station GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_xanhsm_station()
