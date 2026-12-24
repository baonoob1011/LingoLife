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
LOGO_PNG = ROOT / "src" / "fe" / "public" / "assets" / "brands" / "vnpost" / "logo" / "vnpost-wiki.png"
LOGO_ASPECT = 300 / 150  # official Vietnam_Post_logo.png (exact 2.0:1)
ATLAS_ALBEDO = BLENDER_DIR / "vnpost_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "vnpost_emissive.png"

HALF_W = 4.42  # post-office lot width 8.84 m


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


def image_mat(name, path, strength, alpha=True):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.22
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
    mat = bpy.data.materials.new("VNP_SignageAtlas")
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
    b.inputs["Emission Strength"].default_value = 0.95
    return mat


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, mat, c, s, bevel=0.015, rot_x=0.0, rot_z=0.0):
    bm = bmesh.new()
    m = Matrix.Translation(c)
    if rot_z:
        m = m @ Matrix.Rotation(rot_z, 4, "Z")
    if rot_x:
        m = m @ Matrix.Rotation(rot_x, 4, "X")
    bmesh.ops.create_cube(bm, size=1.0, matrix=m @ Matrix.Diagonal((*s, 1.0)))
    if bevel > 0:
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


def cyl(name, mat, c, r, depth, segs=16, rot_x=0.0, rot_y=0.0):
    bm = bmesh.new()
    m = Matrix.Translation(c)
    if rot_x:
        m = m @ Matrix.Rotation(rot_x, 4, "X")
    if rot_y:
        m = m @ Matrix.Rotation(rot_y, 4, "Y")
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        segments=segs,
        radius1=r,
        radius2=r,
        depth=depth,
        matrix=m,
    )
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    obj.data.materials.append(mat)
    return link(obj)


def quad(name, mat, c, w, h, uv=(0, 0, 1, 1)):
    """Street-facing quad (normal -Y in Blender -> +Z in Three.js); viewer's left is -X."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = c
    hw, hh = w / 2, h / 2
    vs = [
        bm.verts.new(p)
        for p in (
            (cx - hw, cy, cz - hh),
            (cx + hw, cy, cz - hh),
            (cx + hw, cy, cz + hh),
            (cx - hw, cy, cz + hh),
        )
    ]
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
    return sum(
        g["accessors"][p["indices"]]["count"] // 3
        for m in g["meshes"]
        for p in m["primitives"]
    )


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
        objs[0].name = "VNP_Batch_" + name
    return len(groups)


def build_exterior():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Vietnam Post brand & architectural PBR materials
    yellow = pbr("VNP_BrandYellow", "#F9AE16", 0.34, 0.10)
    yellow_deep = pbr("VNP_DeepYellow", "#E09100", 0.36, 0.14)
    blue = pbr("VNP_BrandBlue", "#004B8D", 0.32, 0.16)
    navy = pbr("VNP_DeepNavy", "#00315E", 0.30, 0.22)
    cream = pbr("VNP_CreamCladding", "#FAF3DC", 0.42, 0.04)
    alum = pbr("VNP_Aluminum", "#C2C9D1", 0.24, 0.86)
    frame = pbr("VNP_DarkFrame", "#243040", 0.32, 0.78)
    glass = pbr("VNP_ReflectiveGlass", "#95BFD9", 0.06, 0.22, "#A8D4F0", 0.24)
    led = pbr("VNP_LEDWhite", "#FFFFFF", 0.10, 0.0, "#FFF9EB", 2.4)
    led_gold = pbr("VNP_LEDGold", "#FFC43D", 0.12, 0.0, "#FFBE2E", 1.8)
    concrete = pbr("VNP_Concrete", "#D6D8DC", 0.58, 0.02)
    cardboard = pbr("VNP_Cardboard", "#C49A6C", 0.78, 0.0)
    tape = pbr("VNP_PackingTape", "#E8D4A8", 0.45, 0.0)
    wood = pbr("VNP_BenchWood", "#9C6639", 0.52, 0.0)
    plant = pbr("VNP_Foliage", "#2E6F40", 0.75, 0.0)
    plaque = pbr("VNP_BacklitWhite", "#FFFFFF", 0.18, 0.0, "#FFFFFF", 0.65)
    paper = pbr("VNP_EnvelopeWhite", "#F8FAFC", 0.50, 0.0)
    atlas = atlas_mat()
    logo = image_mat("VNP_OfficialLogo", LOGO_PNG, 0.38, alpha=True)

    # =========================================================================
    # 1. STRUCTURAL ENVELOPE (exact original footprint: width 8.84m, h 8.40m)
    # =========================================================================
    box("VNP_RearWall", cream, (0, 10.10, 4.18), (8.80, 0.24, 8.36), 0)
    for t in (-1, 1):
        box(f"VNP_SideWall_{t}", cream, (t * 4.30, 5.10, 4.18), (0.24, 10.0, 8.36), 0)
    box("VNP_RoofDeck", navy, (0, 5.10, 8.38), (8.84, 10.20, 0.14), 0.01)

    # =========================================================================
    # 2. ACCESSIBLE CONCRETE APRON & ENTRANCE RAMP
    # =========================================================================
    box("VNP_Apron", concrete, (0, -0.34, 0.02), (8.76, 0.94, 0.04), 0.008)
    # Gentle sloped entrance ramp leading to double glass doors
    box("VNP_AccessRamp", concrete, (0, -0.68, 0.022), (2.10, 0.36, 0.036), 0.006, rot_x=0.06)
    box("VNP_TactileStrip", yellow_deep, (0, -0.74, 0.044), (1.84, 0.12, 0.008), 0.002)

    # =========================================================================
    # 3. GROUND FLOOR ARCHITECTURAL CLADDING & CORNER PIERS
    # =========================================================================
    for t in (-1, 1):
        box(f"VNP_PierYellow_{t}", yellow, (t * 4.22, -0.02, 1.56), (0.40, 0.44, 3.12), 0.02)
        box(f"VNP_PierBlueTrim_{t}", blue, (t * 3.98, -0.10, 1.56), (0.10, 0.28, 3.12), 0.008)
        box(f"VNP_PierLED_{t}", led_gold, (t * 4.22, -0.245, 1.56), (0.04, 0.012, 2.75), 0.0)

    # =========================================================================
    # 4. CENTRAL DOUBLE GLASS ENTRANCE (matches Entrances.tsx +-0.86m)
    # =========================================================================
    for t in (-1, 1):
        box(f"VNP_DoorJamb_{t}", frame, (t * 0.94, -0.05, 1.44), (0.10, 0.22, 2.88), 0.008)
        # Subtle blue vertical accent bar on door frame
        box(f"VNP_DoorAccent_{t}", blue, (t * 1.00, -0.14, 1.44), (0.04, 0.06, 2.84), 0.004)
    box("VNP_DoorHeader", blue, (0, -0.06, 2.82), (2.02, 0.24, 0.36), 0.01)
    quad("VNP_Transom", atlas, (0, -0.185, 2.82), 1.92, 0.32, (0.0, 1 - 540 / 1024, 0.5, 1 - 340 / 1024))
    box("VNP_DoorLED", led, (0, -0.20, 3.00), (1.80, 0.05, 0.025), 0.003)

    # =========================================================================
    # 5. LEFT BAY (-X): WIDE GLASS STOREFRONT + POSTAL EQUIPMENT
    # =========================================================================
    # Low yellow architectural plinth under window
    box("VNP_LeftPlinth", yellow, (-2.50, 0.0, 0.18), (2.98, 0.34, 0.36), 0.012)
    box("VNP_LeftPlinthCap", blue, (-2.50, -0.02, 0.37), (3.00, 0.38, 0.04), 0.006)
    # Aluminum storefront mullions (keep window wide open to show interior preview)
    for mx in (-3.92, -2.50, -1.04):
        box(f"VNP_LMullion_{mx}", alum, (mx, -0.03, 1.66), (0.07, 0.14, 2.54), 0.006)
    box("VNP_LTopFrame", alum, (-2.50, -0.03, 2.90), (2.98, 0.16, 0.10), 0.006)
    box("VNP_LMidTransom", alum, (-2.50, -0.03, 2.42), (2.94, 0.10, 0.05), 0.004)

    # Postal Service & Opening Hours board mounted on left side of window bay
    box("VNP_ServiceBoardFrame", blue, (-3.48, 0.08, 1.56), (0.78, 0.04, 0.58), 0.006)
    quad("VNP_ServiceBoard", atlas, (-3.48, 0.056, 1.56), 0.72, 0.52, (0.0, 0.0, 680 / 2048, 484 / 1024))
    # Package Tracking & Express Delivery poster on right mullion inside window
    box("VNP_TrackPosterFrame", yellow_deep, (-1.46, 0.08, 1.56), (0.72, 0.04, 0.54), 0.006)
    quad("VNP_TrackPoster", atlas, (-1.46, 0.056, 1.56), 0.66, 0.48, (680 / 2048, 0.0, 1360 / 2048, 484 / 1024))

    # --- Vietnam Post Mailbox (iconic yellow curved-top postbox on blue base) ---
    mx, my = -3.62, -0.44
    box("VNP_MailPedestal", blue, (mx, my, 0.26), (0.34, 0.30, 0.52), 0.012)
    box("VNP_MailBody", yellow, (mx, my, 0.88), (0.44, 0.36, 0.76), 0.024)
    cyl("VNP_MailCrown", yellow, (mx, my, 1.26), 0.18, 0.44, segs=18, rot_y=math.pi / 2)
    box("VNP_MailCapTrim", blue, (mx, my, 1.27), (0.46, 0.38, 0.05), 0.01)
    # Mail drop slot with hood
    box("VNP_MailSlotHood", blue, (mx, my - 0.19, 1.12), (0.32, 0.05, 0.05), 0.006)
    box("VNP_MailSlotOpening", frame, (mx, my - 0.185, 1.08), (0.28, 0.02, 0.035), 0.002)
    # Official Vietnam Post logo decal on mailbox front
    box("VNP_MailLogoBack", plaque, (mx, my - 0.184, 0.86), (0.34, 0.012, 0.19), 0.004)
    quad("VNP_MailLogo", logo, (mx, my - 0.192, 0.86), 0.16 * LOGO_ASPECT, 0.16)
    # Collection schedule plate
    box("VNP_MailSchedule", paper, (mx, my - 0.184, 0.64), (0.26, 0.008, 0.12), 0.002)

    # --- Postal Delivery Trolley with Cardboard Boxes, Branded Bag & Envelopes ---
    tx, ty = -2.58, -0.44
    # Platform deck + 4 wheels
    box("VNP_TrolleyDeck", blue, (tx, ty, 0.15), (0.76, 0.46, 0.05), 0.008)
    for wx in (-0.30, 0.30):
        for wy in (-0.16, 0.16):
            cyl(f"VNP_Wheel_{wx}_{wy}", frame, (tx + wx, ty + wy, 0.07), 0.065, 0.04, segs=12, rot_x=math.pi / 2)
    # Steel push handle
    for hy in (-0.18, 0.18):
        cyl(f"VNP_HandlePost_{hy}", alum, (tx - 0.36, ty + hy, 0.56), 0.018, 0.82, segs=10)
    cyl("VNP_HandleBar", alum, (tx - 0.36, ty, 0.96), 0.02, 0.38, segs=10, rot_x=math.pi / 2)
    # Stacked cardboard shipping boxes with packing tape + white labels
    box("VNP_BoxLarge", cardboard, (tx + 0.08, ty, 0.36), (0.44, 0.36, 0.36), 0.01)
    box("VNP_BoxLargeTape", tape, (tx + 0.08, ty, 0.542), (0.445, 0.06, 0.006), 0.0)
    box("VNP_BoxLargeLabel", paper, (tx + 0.14, ty - 0.182, 0.40), (0.14, 0.005, 0.10), 0.0)
    box("VNP_BoxMed", cardboard, (tx + 0.06, ty + 0.02, 0.66), (0.34, 0.28, 0.24), 0.008, rot_z=0.08)
    box("VNP_BoxMedTape", tape, (tx + 0.06, ty + 0.02, 0.782), (0.345, 0.05, 0.006), 0.0, rot_z=0.08)
    # Branded yellow & blue Vietnam Post delivery bag beside boxes
    box("VNP_DeliveryBag", yellow, (tx - 0.20, ty, 0.35), (0.24, 0.32, 0.34), 0.03)
    box("VNP_DeliveryBagFlap", blue, (tx - 0.20, ty, 0.50), (0.25, 0.33, 0.06), 0.012)
    # Shipping envelopes stacked on top of medium box
    for ei in range(3):
        box(f"VNP_Env_{ei}", paper if ei % 2 == 0 else cardboard,
            (tx + 0.06, ty + 0.02, 0.795 + ei * 0.014), (0.22, 0.16, 0.01), 0.002, rot_z=0.14 - ei * 0.07)

    # --- Customer Waiting Bench (wood slats on blue steel legs) ---
    bx, by = -1.52, -0.46
    box("VNP_BenchSeat", wood, (bx, by, 0.44), (0.86, 0.34, 0.05), 0.01)
    box("VNP_BenchBack", wood, (bx, by + 0.14, 0.72), (0.86, 0.04, 0.22), 0.008)
    for lx in (-0.36, 0.36):
        box(f"VNP_BenchLeg_{lx}", blue, (bx + lx, by, 0.22), (0.06, 0.30, 0.42), 0.008)
        box(f"VNP_BenchBackPost_{lx}", blue, (bx + lx, by + 0.14, 0.60), (0.05, 0.05, 0.38), 0.006)

    # =========================================================================
    # 6. RIGHT BAY (+X): PARCEL DROP-OFF STATION & 24/7 COLLECTION LOCKERS
    # =========================================================================
    box("VNP_LockerBackWall", cream, (2.54, 0.60, 1.52), (2.96, 0.10, 3.04), 0.01)
    box("VNP_LockerFloor", concrete, (2.54, 0.24, 0.03), (2.96, 0.68, 0.06), 0.006)
    box("VNP_LockerHeader", blue, (2.54, -0.05, 2.78), (2.98, 0.24, 0.44), 0.012)
    quad("VNP_LockerSign", atlas, (2.54, -0.175, 2.78), 2.86, 0.40, (0.5, 1 - 540 / 1024, 1.0, 1 - 340 / 1024))
    box("VNP_LockerSoffitLED", led, (2.54, 0.14, 2.54), (2.60, 0.28, 0.02), 0.0)

    # Smart Parcel Collection Locker Bank (3 modular columns: x = 1.52, 2.24, 2.96)
    box("VNP_LockerBase", navy, (2.24, 0.38, 0.08), (2.18, 0.42, 0.12), 0.008)
    box("VNP_LockerChassis", yellow, (2.24, 0.40, 1.18), (2.14, 0.38, 2.08), 0.015)
    box("VNP_LockerTopBand", blue, (2.24, 0.20, 2.10), (2.14, 0.04, 0.24), 0.008)
    # Official VNPost logo on locker bank top band
    box("VNP_LockerLogoBack", plaque, (2.24, 0.176, 2.10), (0.44, 0.01, 0.20), 0.003)
    quad("VNP_LockerLogo", logo, (2.24, 0.170, 2.10), 0.17 * LOGO_ASPECT, 0.17)

    # Left & Right locker columns: beveled compartment doors (small, medium, large)
    door_specs = [(0.36, 0.42), (0.80, 0.40), (1.20, 0.34), (1.54, 0.28), (1.82, 0.24)]
    for col_x in (1.52, 2.96):
        for dz, dh in door_specs:
            box(f"VNP_LockDoor_{col_x}_{dz}", yellow_deep, (col_x, 0.205, dz), (0.64, 0.03, dh - 0.03), 0.006)
            box(f"VNP_LockHandle_{col_x}_{dz}", alum, (col_x + 0.24, 0.188, dz), (0.025, 0.018, 0.08), 0.003)
    # Center column (x = 2.24): interactive kiosk touchscreen + scanner + large bottom lockers
    box("VNP_KioskBezel", frame, (2.24, 0.195, 1.44), (0.58, 0.04, 0.44), 0.01)
    quad("VNP_KioskScreen", atlas, (2.24, 0.172, 1.44), 0.52, 0.38, (1360 / 2048, 0.0, 1.0, 484 / 1024))
    box("VNP_KioskScanner", navy, (2.24, 0.195, 1.12), (0.34, 0.05, 0.12), 0.006)
    box("VNP_KioskScanLED", led_gold, (2.24, 0.168, 1.12), (0.18, 0.01, 0.02), 0.0)
    for dz, dh in ((0.38, 0.46), (0.82, 0.36)):
        box(f"VNP_CenterLock_{dz}", yellow_deep, (2.24, 0.205, dz), (0.64, 0.03, dh - 0.03), 0.006)
        box(f"VNP_CenterHandle_{dz}", alum, (2.48, 0.188, dz), (0.025, 0.018, 0.08), 0.003)

    # Parcel Drop-Off Station (x = 3.66) + ready-to-ship cardboard boxes
    dx = 3.66
    box("VNP_DropOffBody", blue, (dx, 0.38, 0.78), (0.60, 0.40, 1.56), 0.018)
    box("VNP_DropOffChute", yellow, (dx, 0.17, 1.18), (0.46, 0.08, 0.34), 0.012, rot_x=-0.18)
    box("VNP_DropOffHandle", alum, (dx, 0.12, 1.28), (0.32, 0.03, 0.03), 0.005)
    box("VNP_DropOffSign", plaque, (dx, 0.175, 1.44), (0.42, 0.01, 0.18), 0.003)
    quad("VNP_DropOffLogo", logo, (dx, 0.168, 1.44), 0.15 * LOGO_ASPECT, 0.15)
    # Cardboard parcel boxes sitting on drop-off counter/floor
    box("VNP_DropBox1", cardboard, (dx, 0.02, 0.18), (0.32, 0.26, 0.24), 0.008)
    box("VNP_DropBox1Tape", tape, (dx, 0.02, 0.302), (0.325, 0.05, 0.006), 0.0)

    # =========================================================================
    # 7. MODERN CANOPY & ILLUMINATED MAIN FASCIA WITH OFFICIAL VNPOST LOGO
    # =========================================================================
    box("VNP_Canopy", navy, (0, -0.40, 3.06), (8.80, 0.84, 0.10), 0.012)
    box("VNP_CanopyTrim", yellow, (0, -0.825, 3.06), (8.80, 0.03, 0.06), 0.004)
    for i in range(6):
        cyl(f"VNP_Downlight_{i}", led, (-3.50 + i * 1.40, -0.56, 3.005), 0.07, 0.02)

    # Main yellow fascia cabinet
    box("VNP_FasciaCabinet", yellow, (0, -0.34, 3.64), (8.80, 0.70, 1.04), 0.02)
    box("VNP_FasciaBlueRule", blue, (0, -0.70, 3.15), (8.80, 0.025, 0.07), 0.003)
    box("VNP_FasciaTopTrim", blue, (0, -0.70, 4.13), (8.80, 0.025, 0.05), 0.003)

    # Official unmodified Vietnam Post logo on backlit white plaque (left of fascia)
    logo_h = 0.72
    logo_w = logo_h * LOGO_ASPECT  # 1.44 m (exact 2.0:1)
    box("VNP_LogoPlaque", plaque, (-3.15, -0.692, 3.66), (logo_w + 0.24, 0.03, logo_h + 0.14), 0.012)
    quad("VNP_FasciaLogo", logo, (-3.15, -0.712, 3.66), logo_w, logo_h)

    # Illuminated "VIETNAM POST · BƯU ĐIỆN VIỆT NAM · POSTAL SERVICES" text quad (right of logo)
    # Atlas Region 1 has text centered at x=1230/2048; u in [0.22, 1.0] centers text cleanly
    quad("VNP_FasciaText", atlas, (1.02, -0.706, 3.65), 6.20, 0.90, (440 / 2048, 1 - 340 / 1024, 1.0, 1.0))

    # =========================================================================
    # 8. SECOND-FLOOR ARCHITECTURE (cream & yellow panels, blue accents, balcony, reflective glass)
    # =========================================================================
    box("VNP_UpperBody", cream, (0, 5.10, 6.26), (8.78, 10.0, 4.20), 0.012)
    # Yellow upper cornice & vertical architectural accents
    box("VNP_UpperCornice", yellow, (0, -0.10, 8.20), (8.84, 0.34, 0.28), 0.014)
    box("VNP_UpperBlueBand", blue, (0, -0.275, 8.08), (8.84, 0.02, 0.06), 0.003)
    for px in (-4.24, -1.52, 1.52, 4.24):
        box(f"VNP_UpperPilaster_{px}", yellow, (px, -0.05, 6.18), (0.34, 0.22, 3.80), 0.012)
        box(f"VNP_UpperBlueAccent_{px}", blue, (px, -0.165, 6.18), (0.06, 0.03, 3.60), 0.004)

    # Balcony slab & modern royal-blue / aluminum railings
    box("VNP_BalconySlab", cream, (0, -0.44, 4.30), (8.76, 0.92, 0.18), 0.012)
    box("VNP_BalconyEdge", blue, (0, -0.905, 4.30), (8.76, 0.03, 0.14), 0.005)
    # Top & bottom handrails
    box("VNP_RailTop", blue, (0, -0.84, 5.26), (8.64, 0.06, 0.06), 0.006)
    box("VNP_RailMid", alum, (0, -0.84, 4.82), (8.60, 0.03, 0.03), 0.004)
    box("VNP_RailBot", alum, (0, -0.84, 4.46), (8.60, 0.03, 0.03), 0.004)
    # Vertical balusters
    for i in range(19):
        rx = -4.20 + i * (8.40 / 18)
        box(f"VNP_Baluster_{i}", blue if i % 6 == 0 else alum, (rx, -0.84, 4.84), (0.04 if i % 6 == 0 else 0.025, 0.04, 0.84), 0.003)
    # Side returns of balcony railing
    for t in (-1, 1):
        box(f"VNP_RailSide_{t}", blue, (t * 4.30, -0.44, 5.26), (0.06, 0.84, 0.06), 0.005)

    # 3 large upper-floor reflective glass windows (glass protrudes cleanly ahead of frame backing -> never black)
    for wx in (-2.88, 0.0, 2.88):
        box(f"VNP_UpFrame_{wx}", frame, (wx, -0.02, 6.22), (2.26, 0.12, 2.24), 0.01)
        box(f"VNP_UpSill_{wx}", yellow, (wx, -0.10, 5.06), (2.36, 0.24, 0.10), 0.008)
        # Reflective glass pane positioned cleanly in front of frame recess
        box(f"VNP_UpGlass_{wx}", glass, (wx, -0.09, 6.22), (2.10, 0.03, 2.08), 0.0)
        # Subtle aluminum center mullions on glass exterior
        box(f"VNP_UpMullionV_{wx}", alum, (wx, -0.115, 6.22), (0.05, 0.03, 2.08), 0.004)
        box(f"VNP_UpMullionH_{wx}", alum, (wx, -0.115, 6.56), (2.10, 0.03, 0.05), 0.004)

    # =========================================================================
    # 9. DECORATIVE POTTED PLANTS (tucked at outer piers, clear of sidewalk)
    # =========================================================================
    for t in (-1, 1):
        px = t * 4.16
        box(f"VNP_Planter_{t}", blue, (px, -0.44, 0.24), (0.42, 0.38, 0.48), 0.015)
        box(f"VNP_PlanterRim_{t}", yellow, (px, -0.44, 0.47), (0.45, 0.41, 0.05), 0.008)
        cyl(f"VNP_PlantA_{t}", plant, (px, -0.44, 0.68), 0.19, 0.40, segs=12)
        cyl(f"VNP_PlantB_{t}", plant, (px, -0.44, 0.94), 0.12, 0.24, segs=12)

    batches = join_by_material()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDER_DIR / "VietnamPost-Storefront.blend"), compress=True)
    out = PUBLIC_3D / "previews" / "post-office-exterior.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported Vietnam Post exterior -> {out} ({tris(out)} triangles, {batches} batches)")


def build_preview():
    """Single-mesh vertex-colored postal lobby preview visible through storefront glass."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")

    def b(color, c, s):
        r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0)))
        rgba = hex_rgba(color)
        for f in {f for v in r["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col] = rgba

    # Strict bounds: x in [-3.85, +3.85] (limit 3.97), y in [0.55, 9.40] (limit 10.238)
    # Shell: bright cream floor, walls, ceiling + LED strips
    b("#F4F1E8", (0, 5.0, 0.02), (7.6, 8.8, 0.04))
    b("#FFFDF7", (0, 9.35, 1.65), (7.6, 0.12, 3.3))
    b("#FAF6EB", (-3.75, 5.0, 1.65), (0.10, 8.8, 3.3))
    b("#FAF6EB", (3.75, 5.0, 1.65), (0.10, 8.8, 3.3))
    b("#FFFFFF", (0, 5.0, 3.26), (7.6, 8.8, 0.06))
    for lx in (-2.0, 0.0, 2.0):
        b("#FFFDF0", (lx, 4.8, 3.20), (0.24, 6.8, 0.03))

    # Vietnam Post back wall brand band (yellow + royal blue)
    b("#F9AE16", (0, 9.26, 2.66), (7.4, 0.05, 0.56))
    b("#004B8D", (0, 9.25, 2.34), (7.4, 0.05, 0.12))

    # Digital Queue Number Display on back wall
    b("#00315E", (2.60, 9.22, 1.84), (1.26, 0.07, 0.56))
    b("#F9AE16", (2.30, 9.17, 1.84), (0.44, 0.03, 0.34))
    b("#7DD3FC", (2.90, 9.17, 1.84), (0.44, 0.03, 0.34))

    # Customer Service Counters (Pick-Up Counter & Drop-Off Counter)
    b("#FFFFFF", (-0.30, 6.80, 0.52), (5.80, 0.86, 1.04))
    b("#F9AE16", (-0.30, 6.35, 0.52), (5.80, 0.06, 0.88))
    b("#004B8D", (-0.30, 6.33, 0.14), (5.80, 0.07, 0.24))
    b("#E6D5B8", (-0.30, 6.80, 1.07), (5.92, 0.96, 0.06))

    # 3 Service Stations: Computer Terminal, Weighing Scale, Barcode Scanner, Label Printer
    for sx in (-2.20, -0.30, 1.60):
        # Computer monitor + base
        b("#1E293B", (sx + 0.32, 6.90, 1.32), (0.46, 0.05, 0.30))
        b("#93C5FD", (sx + 0.32, 6.86, 1.32), (0.40, 0.03, 0.24))
        b("#334155", (sx + 0.32, 6.90, 1.13), (0.14, 0.14, 0.06))
        # Parcel weighing scale (stainless platform + digital readout)
        b("#CBD5E1", (sx - 0.34, 6.62, 1.14), (0.40, 0.36, 0.06))
        b("#004B8D", (sx - 0.34, 6.82, 1.24), (0.18, 0.05, 0.14))
        b("#86EFAC", (sx - 0.34, 6.79, 1.24), (0.14, 0.02, 0.08))
        # Shipping label printer + barcode scanner
        b("#334155", (sx - 0.02, 6.94, 1.18), (0.20, 0.22, 0.16))
        b("#F8FAFC", (sx - 0.02, 6.82, 1.16), (0.12, 0.04, 0.02))
        b("#1E293B", (sx + 0.04, 6.62, 1.15), (0.06, 0.12, 0.10))

    # 2 Stylized Postal Employee NPC Previews behind counter (yellow shirt + blue collar/trousers)
    for ex in (-1.30, 0.80):
        b("#004B8D", (ex, 7.62, 0.56), (0.34, 0.24, 0.90))
        b("#F9AE16", (ex, 7.62, 1.26), (0.42, 0.26, 0.56))
        b("#004B8D", (ex, 7.48, 1.46), (0.20, 0.04, 0.12))
        b("#F2C29B", (ex, 7.62, 1.70), (0.26, 0.26, 0.28))
        b("#1F2937", (ex, 7.62, 1.84), (0.28, 0.28, 0.10))

    # Parcel Storage Shelves along rear wall & left wall with multi-sized cardboard boxes
    for sh_x in (-2.40, -0.60, 1.10):
        b("#475569", (sh_x, 8.86, 1.10), (1.42, 0.52, 2.20))
        for sz in (0.45, 1.05, 1.65):
            b("#CBD5E1", (sh_x, 8.86, sz), (1.38, 0.50, 0.04))
            # Multi-sized cardboard boxes with white labels
            b("#C49A6C", (sh_x - 0.36, 8.82, sz + 0.22), (0.42, 0.36, 0.38))
            b("#F8FAFC", (sh_x - 0.36, 8.63, sz + 0.24), (0.14, 0.02, 0.10))
            b("#B88958", (sh_x + 0.12, 8.82, sz + 0.18), (0.34, 0.32, 0.30))
            b("#D4AC7D", (sh_x + 0.46, 8.82, sz + 0.15), (0.24, 0.28, 0.24))

    # Side stationery & shipping supplies rack (envelopes, padded mailers, boxes)
    b("#004B8D", (-3.42, 3.80, 1.05), (0.46, 2.20, 2.10))
    for sy in (3.10, 3.80, 4.50):
        b("#F8FAFC", (-3.18, sy, 1.45), (0.06, 0.46, 0.34))
        b("#F9AE16", (-3.18, sy, 0.95), (0.06, 0.46, 0.32))
        b("#C49A6C", (-3.32, sy, 0.42), (0.34, 0.50, 0.36))

    # Customer Waiting Chairs (royal blue seats)
    for row_y in (3.10, 4.20):
        for cx in (1.35, 1.98, 2.60):
            b("#004B8D", (cx, row_y, 0.44), (0.48, 0.46, 0.06))
            b("#00315E", (cx, row_y + 0.22, 0.70), (0.48, 0.05, 0.44))
            b("#94A3B8", (cx, row_y, 0.22), (0.05, 0.05, 0.42))

    # Packing table near front window (visible right through left glass!)
    b("#E6D5B8", (-1.95, 2.60, 0.86), (1.36, 0.76, 0.06))
    for lx in (-2.55, -1.35):
        for ly in (2.28, 2.92):
            b("#004B8D", (lx, ly, 0.42), (0.06, 0.06, 0.84))
    b("#C49A6C", (-2.22, 2.58, 1.06), (0.40, 0.34, 0.34))
    b("#F8FAFC", (-2.22, 2.40, 1.08), (0.14, 0.02, 0.10))
    b("#F8FAFC", (-1.62, 2.60, 0.92), (0.32, 0.24, 0.06))

    # Indoor potted plants
    for px, py in ((3.25, 1.60), (3.25, 8.40)):
        b("#004B8D", (px, py, 0.25), (0.38, 0.38, 0.50))
        b("#2E6F40", (px, py, 0.74), (0.44, 0.44, 0.52))

    me = bpy.data.meshes.new("VNP_WindowDisplay")
    bm.to_mesh(me)
    bm.free()
    mat = bpy.data.materials.new("VNP_PreviewVCol")
    mat.use_nodes = True
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mat.node_tree.links.new(
        vc.outputs["Color"],
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"],
    )
    obj = bpy.data.objects.new("VNP_WindowDisplay", me)
    obj.data.materials.append(mat)
    link(obj)
    out = PUBLIC_3D / "previews" / "post-office.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_texcoords=False,
        export_normals=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    n = tris(out)
    idx = PUBLIC_3D / "previews" / "index.json"
    data = json.loads(idx.read_text(encoding="utf-8"))
    data["post-office"]["triangles"] = n
    idx.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Exported Vietnam Post window preview -> {out} ({n} triangles)")


if __name__ == "__main__":
    build_exterior()
    build_preview()
