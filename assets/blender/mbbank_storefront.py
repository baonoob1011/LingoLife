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
LOGO_PNG = ROOT / "src" / "fe" / "public" / "assets" / "brands" / "mbbank" / "logo" / "mb-logo.png"
LOGO_ASPECT = 1331 / 598  # official Logo_MB_new.png
ATLAS_ALBEDO = BLENDER_DIR / "mbbank_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "mbbank_emissive.png"

HALF_W = 3.62  # union-bank lot width 7.24 m


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


def pbr(name, color, rough=0.45, metal=0.0, emit=None, strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex_rgba(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = hex_rgba(emit)
        b.inputs["Emission Strength"].default_value = strength
    return mat


def image_mat(name, path, strength, alpha=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.25
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(path), check_existing=True)
    img.pack()
    tex.image = img
    tex.extension = "CLIP"
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = strength
    if alpha:
        nt.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
    return mat


def atlas_mat():
    mat = bpy.data.materials.new("MB_SignageAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.26
    for path, socket in ((ATLAS_ALBEDO, "Base Color"), (ATLAS_EMISSIVE, "Emission Color")):
        t = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(str(path), check_existing=True)
        img.pack()
        t.image = img
        nt.links.new(t.outputs["Color"], b.inputs[socket])
    b.inputs["Emission Strength"].default_value = 1.1
    return mat


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, mat, c, s, bevel=0.015):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0)))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    obj.data.materials.append(mat)
    mod = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return link(obj)


def cyl(name, mat, c, r, depth, segs=14, rot_x=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=depth,
                          matrix=Matrix.Translation(c) @ Matrix.Rotation(rot_x, 4, "X"))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.data.materials.append(mat)
    return link(obj)


def quad(name, mat, c, w, h, uv=(0, 0, 1, 1)):
    """Street-facing quad (normal -Y in Blender -> +Z in Three.js); viewer's left is -X."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = c
    hw, hh = w / 2, h / 2
    vs = [bm.verts.new(p) for p in ((cx - hw, cy, cz - hh), (cx + hw, cy, cz - hh), (cx + hw, cy, cz + hh), (cx - hw, cy, cz + hh))]
    f = bm.faces.new(vs)
    u0, v0, u1, v1 = uv
    for loop, t in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[layer].uv = t
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.data.materials.append(mat)
    return link(obj)


def tris(path):
    data = path.read_bytes()
    g = json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])
    return sum(g["accessors"][p["indices"]]["count"] // 3 for m in g["meshes"] for p in m["primitives"])


def join_by_material():
    groups = {}
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH":
            groups.setdefault(o.data.materials[0].name, []).append(o)
    for name, objs in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        objs[0].name = "MB_Batch_" + name
    return len(groups)


def build_exterior():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    blue = pbr("MB_BrandBlue", "#141ED2", 0.32, 0.18)
    navy = pbr("MB_DeepNavy", "#0B1963", 0.3, 0.25)
    acm = pbr("MB_WhiteACM", "#F4F6FA", 0.28, 0.2)
    red = pbr("MB_StarRed", "#E51937", 0.32, 0.08)
    alum = pbr("MB_Aluminum", "#BCC4CE", 0.24, 0.88)
    frame = pbr("MB_DarkFrame", "#232B36", 0.3, 0.8)
    glass = pbr("MB_Glass", "#8FB4D6", 0.06, 0.25, "#9CC6EE", 0.18)
    led = pbr("MB_LEDWhite", "#FFFFFF", 0.1, 0.0, "#F2F7FF", 2.6)
    led_blue = pbr("MB_LEDBlue", "#3D5BFF", 0.1, 0.0, "#4F6BFF", 2.2)
    stone = pbr("MB_Granite", "#D7DCE3", 0.5, 0.05)
    plant = pbr("MB_Foliage", "#2F6B3F", 0.75)
    plaque = pbr("MB_BacklitWhite", "#FFFFFF", 0.2, 0.0, "#FFFFFF", 0.5)
    screen = atlas = atlas_mat()
    logo = image_mat("MB_OfficialLogo", LOGO_PNG, 0.4)

    # --- Structure & side walls (kept within original footprint) ---
    box("MB_Rear", acm, (0, 10.1, 2.9), (7.2, 0.24, 5.8), 0)
    for t in (-1, 1):
        box(f"MB_Side_{t}", acm, (t * 3.5, 5.1, 2.9), (0.22, 10.0, 5.8), 0)
    box("MB_Roof", navy, (0, 5.1, 5.86), (7.28, 10.2, 0.14), 0.01)

    # --- Accessible granite apron with gentle ramp (no step) ---
    box("MB_Apron", stone, (0, -0.32, 0.02), (7.1, 0.9, 0.04), 0.008)
    box("MB_TactileStrip", red, (0, -0.68, 0.045), (1.8, 0.12, 0.01), 0.002)

    # --- Blue architectural corner piers + white ACM fins ---
    for t in (-1, 1):
        box(f"MB_PierBlue_{t}", blue, (t * 3.42, 0.0, 2.0), (0.38, 0.42, 4.0), 0.02)
        box(f"MB_PierWhite_{t}", acm, (t * 3.18, -0.08, 2.0), (0.10, 0.26, 4.0), 0.008)
        box(f"MB_PierLED_{t}", led_blue, (t * 3.42, -0.215, 2.0), (0.04, 0.01, 3.6), 0.0)

    # --- Left bay (-X): floor-to-ceiling glass + services poster ---
    box("MB_LeftPlinth", navy, (-1.95, 0.0, 0.09), (2.30, 0.32, 0.18), 0.01)
    for mx in (-3.08, -1.95, -0.86):
        box(f"MB_LMullion_{mx}", frame, (mx, -0.02, 1.4), (0.07, 0.14, 2.6), 0.006)
    box("MB_LTopFrame", frame, (-1.95, -0.02, 2.72), (2.32, 0.16, 0.10), 0.006)
    box("MB_PosterFrame", alum, (-2.5, 0.10, 1.42), (0.92, 0.04, 0.68), 0.006)
    quad("MB_ServicesPoster", atlas, (-2.5, 0.075, 1.42), 0.86, 0.61, (0.0, 0.0, 680 / 2048, 484 / 1024))
    box("MB_FxFrame", alum, (-1.42, 0.10, 1.62), (0.86, 0.04, 0.62), 0.006)
    quad("MB_FxBoard", atlas, (-1.42, 0.075, 1.62), 0.80, 0.56, (1360 / 2048, 0.0, 1.0, 484 / 1024))

    # --- Central automatic sliding entrance (opening matches Entrances.tsx +-0.86) ---
    for t in (-1, 1):
        box(f"MB_DoorJamb_{t}", frame, (t * 0.92, -0.05, 1.42), (0.10, 0.22, 2.84), 0.008)
    box("MB_DoorHeader", navy, (0, -0.05, 2.82), (1.94, 0.22, 0.36), 0.01)
    quad("MB_Transom", atlas, (0, -0.165, 2.82), 1.82, 0.34, (0.0, 1 - 540 / 1024, 0.5, 1 - 340 / 1024))
    box("MB_DoorLED", led, (0, -0.2, 2.99), (1.7, 0.05, 0.025), 0.003)

    # --- Right bay (+X): dedicated MB ATM 24/7 vestibule (recessed, sidewalk clear) ---
    box("MB_AtmBackWall", acm, (2.02, 0.62, 1.5), (2.20, 0.10, 3.0), 0.01)
    box("MB_AtmFloor", stone, (2.02, 0.28, 0.03), (2.2, 0.66, 0.06), 0.006)
    box("MB_AtmHeader", blue, (2.02, -0.04, 2.78), (2.24, 0.24, 0.44), 0.012)
    quad("MB_Atm247Sign", atlas, (2.02, -0.165, 2.78), 2.10, 0.40, (0.5, 1 - 540 / 1024, 1.0, 1 - 340 / 1024))
    box("MB_AtmSoffitLED", led, (2.02, 0.12, 2.54), (1.9, 0.30, 0.02), 0.0)
    for idx, ax in enumerate((1.48, 2.56)):
        # Kiosk body: white enclosure, blue side shells
        box(f"MB_AtmBody_{idx}", acm, (ax, 0.40, 0.82), (0.70, 0.36, 1.64), 0.03)
        for s in (-1, 1):
            box(f"MB_AtmShell_{idx}_{s}", blue, (ax + s * 0.36, 0.38, 0.92), (0.04, 0.42, 1.84), 0.012)  # privacy panels
        box(f"MB_AtmFascia_{idx}", blue, (ax, 0.21, 1.66), (0.70, 0.04, 0.28), 0.01)
        quad(f"MB_AtmLogo_{idx}", logo, (ax, 0.188, 1.66), 0.22 * LOGO_ASPECT, 0.22)
        # Screen (angled bezel), keypad, card / cash / receipt slots
        box(f"MB_AtmBezel_{idx}", frame, (ax, 0.20, 1.30), (0.48, 0.05, 0.36), 0.01)
        quad(f"MB_AtmScreen_{idx}", screen, (ax, 0.172, 1.30), 0.42, 0.30, (680 / 2048, 0.0, 1360 / 2048, 484 / 1024))
        box(f"MB_AtmShelf_{idx}", alum, (ax, 0.14, 1.02), (0.56, 0.20, 0.04), 0.008)
        for r in range(4):
            for col in range(3):
                box(f"MB_Key_{idx}_{r}_{col}", frame, (ax - 0.07 + col * 0.07, 0.10, 1.056 + 0.0 * r), (0.05, 0.035, 0.012), 0.002) if r == 0 else None
        for r in range(4):
            for col in range(3):
                box(f"MB_Keypad_{idx}_{r}_{col}", alum if (r, col) != (3, 2) else red,
                    (ax - 0.07 + col * 0.065, 0.12 - r * 0.035, 1.05), (0.05, 0.028, 0.012), 0.002)
        box(f"MB_CardSlot_{idx}", led_blue, (ax + 0.20, 0.205, 1.12), (0.10, 0.01, 0.02), 0.0)
        box(f"MB_ReceiptSlot_{idx}", frame, (ax + 0.20, 0.205, 0.92), (0.12, 0.01, 0.015), 0.0)
        box(f"MB_CashSlot_{idx}", frame, (ax, 0.205, 0.80), (0.34, 0.01, 0.05), 0.0)
    # Security dome camera
    cyl("MB_CamMount", frame, (2.02, 0.30, 2.50), 0.03, 0.06)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.07, matrix=Matrix.Translation((2.02, 0.30, 2.44)))
    me = bpy.data.meshes.new("MB_CamDome")
    bm.to_mesh(me)
    bm.free()
    cam = bpy.data.objects.new("MB_CamDome", me)
    cam.data.materials.append(frame)
    link(cam)

    # --- Canopy + premium illuminated fascia with official MB logo ---
    box("MB_Canopy", navy, (0, -0.36, 3.06), (7.26, 0.76, 0.10), 0.012)
    for i in range(6):
        cyl(f"MB_Downlight_{i}", led, (-2.9 + i * 1.16, -0.52, 3.005), 0.065, 0.02)
    box("MB_FasciaBox", acm, (0, -0.32, 3.62), (7.26, 0.68, 1.02), 0.02)
    box("MB_FasciaBlueBand", blue, (0.95, -0.67, 3.62), (5.30, 0.02, 0.86), 0.006)
    box("MB_FasciaRedRule", red, (0, -0.68, 3.13), (7.26, 0.02, 0.05), 0.002)
    quad("MB_FasciaText", atlas, (0.95, -0.69, 3.62), 5.20, 0.82, (0.0, 1 - 340 / 1024, 1.0, 1.0))
    # Official MB logo on backlit white plaque (left end of fascia), exact aspect
    logo_h = 0.62
    box("MB_LogoPlaque", plaque, (-2.48, -0.675, 3.62), (logo_h * LOGO_ASPECT + 0.22, 0.03, logo_h + 0.12), 0.01)
    quad("MB_FasciaLogo", logo, (-2.48, -0.695, 3.62), logo_h * LOGO_ASPECT, logo_h)

    # --- Upper level: white ACM with blue vertical fins & reflective glass ---
    box("MB_UpperBody", acm, (0, 5.1, 4.98), (7.2, 10.0, 1.6), 0.01)
    for t in (-1, 0, 1):
        box(f"MB_UpperFin_{t}", blue, (t * 2.4, -0.06, 4.98), (0.16, 0.18, 1.56), 0.01)
    for wx in (-1.2, 1.2, -3.0 + 0.0, 3.0 - 0.0):
        if abs(wx) > 2.9:
            continue
        box(f"MB_UpWinFrame_{wx}", frame, (wx, -0.04, 4.98), (2.0, 0.10, 1.2), 0.008)
        box(f"MB_UpWinGlass_{wx}", glass, (wx, -0.10, 4.98), (1.86, 0.03, 1.06), 0.0)
    box("MB_UpperLED", led_blue, (0, -0.12, 5.80), (7.1, 0.02, 0.04), 0.0)
    # Rooftop official logo cube sign (small, centered)
    box("MB_RoofSignBack", plaque, (0, -0.02, 6.24), (1.2, 0.08, 0.6), 0.01)
    quad("MB_RoofLogo", logo, (0, -0.065, 6.24), 0.5 * LOGO_ASPECT, 0.5)

    # --- Planters beside entrance (clear of sidewalk) ---
    for px in (-0.86 - 0.05, ):
        pass
    for px in (-3.05,):
        box("MB_Planter", navy, (px, -0.42, 0.26), (0.44, 0.40, 0.52), 0.015)
        cyl("MB_PlantA", plant, (px, -0.42, 0.72), 0.2, 0.42)
        cyl("MB_PlantB", plant, (px, -0.42, 0.98), 0.13, 0.26)

    batches = join_by_material()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDER_DIR / "MBBank-Storefront.blend"), compress=True)
    out = PUBLIC_3D / "previews" / "union-bank-exterior.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_texcoords=True,
                              export_normals=True, export_materials="EXPORT", export_yup=True, export_apply=True)
    print(f"Exported MB Bank exterior -> {out} ({tris(out)} triangles, {batches} batches)")


def build_preview():
    """Single-mesh vertex-colored lobby preview: teller counters, queue display, chairs, plants."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")

    def b(color, c, s):
        r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0)))
        rgba = hex_rgba(color)
        for f in {f for v in r["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col] = rgba

    # x in [-3.1, 3.1] (bounds: width/2 - 0.45 = 3.17), y in [0.5, 9.4]
    b("#EEF2F8", (0, 4.9, 0.02), (6.2, 8.8, 0.04))
    b("#F7F9FC", (0, 9.3, 1.6), (6.2, 0.12, 3.2))
    b("#F1F4F9", (-3.05, 4.9, 1.6), (0.1, 8.8, 3.2))
    b("#F1F4F9", (3.05, 4.9, 1.6), (0.1, 8.8, 3.2))
    b("#FFFFFF", (0, 4.9, 3.18), (6.2, 8.8, 0.06))
    for lx in (-1.6, 0, 1.6):
        b("#FFFFFF", (lx, 4.6, 3.12), (0.22, 6.5, 0.03))
    # MB brand wall band
    b("#141ED2", (0, 9.22, 2.55), (6.0, 0.05, 0.55))
    b("#E51937", (0, 9.21, 2.24), (6.0, 0.05, 0.06))
    # Teller counters (3 windows)
    b("#FFFFFF", (0, 7.6, 0.55), (5.4, 0.8, 1.1))
    b("#141ED2", (0, 7.18, 0.55), (5.4, 0.05, 0.9))
    b("#DCE3EE", (0, 7.6, 1.12), (5.5, 0.9, 0.06))
    for tx in (-1.8, 0, 1.8):
        b("#1E293B", (tx, 7.7, 1.35), (0.5, 0.06, 0.32))
        b("#7DD3FC", (tx, 7.66, 1.35), (0.44, 0.03, 0.26))
        b("#CBD5E1", (tx + 0.9, 7.25, 1.45), (0.04, 0.5, 0.6))
    # Digital queue display
    b("#0B1963", (2.2, 9.18, 1.75), (1.2, 0.06, 0.6))
    b("#E51937", (1.9, 9.14, 1.75), (0.4, 0.03, 0.36))
    b("#7DD3FC", (2.45, 9.14, 1.75), (0.55, 0.03, 0.4))
    # Reception desk
    b("#FFFFFF", (-1.9, 3.0, 0.52), (1.4, 0.6, 1.04))
    b("#141ED2", (-1.9, 2.69, 0.52), (1.4, 0.04, 0.85))
    # Waiting chairs (two rows)
    for row_y in (4.4, 5.4):
        for cx in (0.9, 1.5, 2.1):
            b("#141ED2", (cx, row_y, 0.45), (0.48, 0.46, 0.06))
            b("#0B1963", (cx, row_y + 0.22, 0.7), (0.48, 0.05, 0.46))
            b("#9CA3AF", (cx, row_y, 0.22), (0.05, 0.05, 0.42))
    # Info screen + plants
    b("#1E293B", (-2.95, 5.6, 1.6), (0.06, 1.2, 0.7))
    b("#93C5FD", (-2.91, 5.6, 1.6), (0.03, 1.1, 0.6))
    for py in (1.4, 8.6):
        b("#334155", (2.7, py, 0.25), (0.36, 0.36, 0.5))
        b("#2F6B3F", (2.7, py, 0.72), (0.42, 0.42, 0.5))

    me = bpy.data.meshes.new("MB_WindowDisplay")
    bm.to_mesh(me)
    bm.free()
    mat = bpy.data.materials.new("MB_PreviewVCol")
    mat.use_nodes = True
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mat.node_tree.links.new(vc.outputs["Color"], mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    obj = bpy.data.objects.new("MB_WindowDisplay", me)
    obj.data.materials.append(mat)
    link(obj)
    out = PUBLIC_3D / "previews" / "union-bank.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_texcoords=False, export_normals=True,
                              export_attributes=True, export_materials="EXPORT", export_yup=True, export_apply=True)
    n = tris(out)
    idx = PUBLIC_3D / "previews" / "index.json"
    data = json.loads(idx.read_text(encoding="utf-8"))
    data["union-bank"]["triangles"] = n
    idx.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Exported MB Bank window preview -> {out} ({n} triangles)")


if __name__ == "__main__":
    build_exterior()
    build_preview()
