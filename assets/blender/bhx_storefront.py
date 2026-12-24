import bpy
import bmesh
import json
import math
import struct
from pathlib import Path
from mathutils import Matrix, Vector

ROOT = Path(r"C:\Users\ACER\Documents\GitHub\LingoLife\LingoLife")
BLENDER_DIR = ROOT / "assets" / "blender"
PUBLIC_3D = ROOT / "src" / "fe" / "public" / "assets" / "3d"
LOGO_PNG = ROOT / "src" / "fe" / "public" / "assets" / "brands" / "bhx" / "logo" / "bhx-logo.png"
LOGO_ASPECT = 1200 / 360  # official Logo_Bachhoaxanh.png (3.3333:1)
ATLAS_ALBEDO = BLENDER_DIR / "bhx_atlas.png"
ATLAS_EMISSIVE = BLENDER_DIR / "bhx_emissive.png"

HALF_W = 4.42  # public-park lot width 8.84 m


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


def image_mat(name, path, strength):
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
    return mat


def atlas_mat():
    mat = bpy.data.materials.new("BHX_SignageAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.25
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


def box(name, mat, c, s, bevel=0.014, rot_x=0.0, rot_z=0.0):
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


def cyl(name, mat, c, r, depth, segs=14, rot_x=0.0, rot_y=0.0):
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


def build_produce_batch():
    """
    Build all sculpted fresh vegetables & fruits into ONE shared vertex-colored mesh
    so we never create a separate material per fruit/vegetable while preserving realistic shapes.
    """
    bm = bmesh.new()
    col = bm.loops.layers.color.new("Col")

    def paint(verts, hex_color):
        rgba = hex_rgba(hex_color)
        for f in {f for v in verts for f in v.link_faces}:
            for loop in f.loops:
                loop[col] = rgba

    def add_sphere(c, sx, sy, sz, color, u=8, v=6, rot=(0, 0, 0)):
        m = Matrix.Translation(c)
        if rot[2]:
            m = m @ Matrix.Rotation(rot[2], 4, "Z")
        if rot[1]:
            m = m @ Matrix.Rotation(rot[1], 4, "Y")
        if rot[0]:
            m = m @ Matrix.Rotation(rot[0], 4, "X")
        m = m @ Matrix.Diagonal((sx, sy, sz, 1.0))
        r = bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0, matrix=m)
        paint(r["verts"], color)

    def add_cone(c, r1, r2, depth, color, segs=8, rot=(0, 0, 0)):
        m = Matrix.Translation(c)
        if rot[2]:
            m = m @ Matrix.Rotation(rot[2], 4, "Z")
        if rot[1]:
            m = m @ Matrix.Rotation(rot[1], 4, "Y")
        if rot[0]:
            m = m @ Matrix.Rotation(rot[0], 4, "X")
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=m)
        paint(r["verts"], color)

    # -------------------------------------------------------------------------
    # LEFT BAY VEGETABLE RACK (x around -2.85, y = -0.34)
    # 5 baskets: Tomatoes (-3.65), Carrots (-3.25), Cabbages (-2.85), Potatoes (-2.45), Cucumbers (-2.05)
    # -------------------------------------------------------------------------
    # 1. Tomatoes (oblate red spheres + green star calyx stem)
    for i, (ox, oy, oz) in enumerate(((-0.08, -0.05, 0.0), (0.0, -0.06, 0.0), (0.08, -0.04, 0.0),
                                      (-0.06, 0.05, 0.01), (0.04, 0.05, 0.01), (-0.01, 0.0, 0.055))):
        cx, cy, cz = -3.62 + ox, -0.34 + oy, 0.86 + oz
        add_sphere((cx, cy, cz), 0.044, 0.044, 0.036, "#D9261C" if i % 2 == 0 else "#E83828")
        add_cone((cx, cy, cz + 0.036), 0.018, 0.004, 0.014, "#2F7D32", segs=5)

    # 2. Carrots (tapered orange roots + leafy green frond tufts)
    for i, (ox, oy, rz) in enumerate(((-0.08, -0.03, 0.25), (-0.02, -0.04, -0.15), (0.05, -0.02, 0.12),
                                      (-0.04, 0.04, -0.30), (0.04, 0.05, 0.20))):
        cx, cy, cz = -3.22 + ox, -0.34 + oy, 0.86 + (0.02 if i >= 3 else 0.0)
        add_cone((cx, cy, cz), 0.024, 0.005, 0.15, "#F26B1D", segs=7, rot=(1.35, 0.0, rz))
        add_cone((cx, cy + 0.08, cz + 0.02), 0.026, 0.006, 0.05, "#3A9D23", segs=5, rot=(1.35, 0.0, rz))

    # 3. Cabbages (layered leafy emerald & pale-green heads)
    for ox, oy, sc in ((-0.07, -0.03, 1.0), (0.06, -0.02, 0.95), (0.0, 0.05, 1.05)):
        cx, cy, cz = -2.82 + ox, -0.34 + oy, 0.88
        add_sphere((cx, cy, cz), 0.072 * sc, 0.070 * sc, 0.064 * sc, "#7CB342", u=9, v=7)
        # Outer cupped leaves
        for a in (0.4, 2.5, 4.6):
            add_sphere((cx + math.cos(a) * 0.032, cy + math.sin(a) * 0.032, cz - 0.01),
                       0.055 * sc, 0.042 * sc, 0.056 * sc, "#43A047", u=7, v=5, rot=(0, 0, a))

    # 4. Potatoes (organic irregular golden-tan tubers)
    for i, (ox, oy, oz, rz) in enumerate(((-0.08, -0.04, 0.0, 0.4), (0.0, -0.05, 0.0, -0.5), (0.08, -0.03, 0.0, 0.8),
                                          (-0.05, 0.04, 0.01, -0.2), (0.05, 0.04, 0.01, 0.6), (0.0, 0.0, 0.045, 0.1))):
        cx, cy, cz = -2.42 + ox, -0.34 + oy, 0.855 + oz
        add_sphere((cx, cy, cz), 0.048, 0.034, 0.030, "#C49A5A" if i % 2 == 0 else "#B38547", u=7, v=5, rot=(0.2, 0.15, rz))

    # 5. Cucumbers (curved elongated dark-green pods with tapered tips)
    for i, (ox, oy, oz, rz) in enumerate(((-0.07, -0.02, 0.0, 0.15), (0.0, -0.03, 0.0, -0.10), (0.07, -0.02, 0.0, 0.20),
                                          (-0.03, 0.03, 0.032, -0.22), (0.04, 0.03, 0.032, 0.12))):
        cx, cy, cz = -2.02 + ox, -0.34 + oy, 0.855 + oz
        add_sphere((cx, cy, cz), 0.022, 0.085, 0.020, "#2E7D32" if i % 2 == 0 else "#388E3C", u=8, v=6, rot=(0.08, 0.0, rz))

    # -------------------------------------------------------------------------
    # RIGHT BAY FRESH FRUIT CRATES (x around +2.25, y = -0.34)
    # Top tier: Bananas (1.45), Apples (1.85), Oranges (2.25), Dragon Fruits (2.65)
    # Lower tier: Watermelons (2.05 .. 2.75)
    # -------------------------------------------------------------------------
    # 6. Bananas (curved crescent yellow bunches with brown stem crowns)
    for ox, oy, rz in ((-0.06, -0.02, 0.25), (0.05, 0.02, -0.35)):
        bx, by, bz = 1.48 + ox, -0.34 + oy, 0.88
        for k in range(4):
            a = -0.35 + k * 0.22
            # 3-segment curved banana finger
            add_sphere((bx + k * 0.018 - 0.03, by - 0.04, bz), 0.016, 0.042, 0.016, "#FFD600", u=6, v=5, rot=(0.35, 0.0, rz + a))
            add_sphere((bx + k * 0.018 - 0.03, by + 0.02, bz + 0.022), 0.015, 0.040, 0.015, "#FBC02D", u=6, v=5, rot=(-0.25, 0.0, rz + a))
        add_cone((bx, by + 0.065, bz + 0.038), 0.016, 0.008, 0.024, "#5D4037", segs=6)

    # 7. Apples (indented glossy red & crisp green apples with stems + tiny leaves)
    for i, (ox, oy, oz) in enumerate(((-0.08, -0.04, 0.0), (0.0, -0.05, 0.0), (0.08, -0.04, 0.0),
                                      (-0.05, 0.04, 0.01), (0.05, 0.04, 0.01), (0.0, 0.0, 0.058))):
        cx, cy, cz = 1.88 + ox, -0.34 + oy, 0.86 + oz
        c_apple = "#C62828" if i % 3 != 2 else "#7CB342"
        add_sphere((cx, cy, cz), 0.042, 0.042, 0.040, c_apple, u=8, v=6)
        add_cone((cx, cy, cz + 0.044), 0.004, 0.003, 0.022, "#5D4037", segs=5)
        add_sphere((cx + 0.016, cy, cz + 0.046), 0.016, 0.008, 0.004, "#43A047", u=5, v=4, rot=(0, -0.3, 0.4))

    # 8. Oranges (bright tangerine-orange spheres with green calyx buttons)
    for i, (ox, oy, oz) in enumerate(((-0.08, -0.04, 0.0), (0.0, -0.05, 0.0), (0.08, -0.04, 0.0),
                                      (-0.05, 0.04, 0.01), (0.05, 0.04, 0.01), (0.0, 0.0, 0.060))):
        cx, cy, cz = 2.28 + ox, -0.34 + oy, 0.86 + oz
        add_sphere((cx, cy, cz), 0.043, 0.043, 0.042, "#FB8C00" if i % 2 == 0 else "#F57C00", u=8, v=6)
        add_cone((cx, cy, cz + 0.042), 0.010, 0.004, 0.008, "#2E7D32", segs=5)

    # 9. Dragon Fruits (vibrant magenta ovals with protruding lime-green pointed scales!)
    for ox, oy, rz in ((-0.07, -0.03, 0.2), (0.06, -0.02, -0.3), (0.0, 0.05, 0.05)):
        cx, cy, cz = 2.68 + ox, -0.34 + oy, 0.87
        add_sphere((cx, cy, cz), 0.046, 0.064, 0.046, "#D81B60", u=8, v=6, rot=(0.15, 0.0, rz))
        # Characteristic green dragon-fruit scales
        for sa in (0.0, 1.2, 2.4, 3.6, 4.8):
            add_cone((cx + math.cos(sa) * 0.044, cy + math.sin(sa) * 0.032, cz + 0.02),
                     0.012, 0.002, 0.034, "#8BC34A", segs=4, rot=(0.5, 0.4, sa))

    # 10. Watermelons (large striped dark-green / light-green ovoid melons on lower crate)
    for wx, wy, rz in ((1.62, -0.36, 0.15), (1.98, -0.36, -0.10), (2.34, -0.36, 0.22), (2.70, -0.36, -0.18)):
        cz = 0.44
        add_sphere((wx, wy, cz), 0.125, 0.105, 0.100, "#1B5E20", u=10, v=7, rot=(0.0, 0.0, rz))
        # Lighter green stripe ribs
        for a in (-0.5, 0.0, 0.5):
            add_sphere((wx, wy - 0.02, cz + a * 0.08), 0.118, 0.095, 0.022, "#66BB6A", u=8, v=4, rot=(0.0, 0.0, rz))

    me = bpy.data.meshes.new("BHX_FreshProduce")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    mat = bpy.data.materials.new("BHX_ProduceVCol")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.42
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mat.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    obj = bpy.data.objects.new("BHX_FreshProduce", me)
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
        objs[0].name = "BHX_Batch_" + name
    return len(groups)


def build_exterior():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Authentic Bách Hóa Xanh PBR materials
    green = pbr("BHX_BrandGreen", "#008848", 0.34, 0.08)
    green_deep = pbr("BHX_DeepGreen", "#006434", 0.32, 0.14)
    yellow = pbr("BHX_BrandYellow", "#FFD400", 0.30, 0.08)
    cream = pbr("BHX_CreamCladding", "#F7F8F0", 0.44, 0.03)
    alum = pbr("BHX_Aluminum", "#C2C9D1", 0.24, 0.86)
    frame = pbr("BHX_DarkFrame", "#1F2D27", 0.32, 0.75)
    glass = pbr("BHX_ReflectiveGlass", "#9CC8DE", 0.06, 0.22, "#B0DCF2", 0.22)
    led = pbr("BHX_LEDWhite", "#FFFFFF", 0.10, 0.0, "#FFFDF2", 2.4)
    led_yellow = pbr("BHX_LEDYellow", "#FFE033", 0.12, 0.0, "#FFD400", 1.8)
    floor_tile = pbr("BHX_FloorTile", "#DDE2DC", 0.52, 0.02)
    crate_wood = pbr("BHX_FruitCrateWood", "#C29660", 0.68, 0.0)
    basket_green = pbr("BHX_BasketPlastic", "#00A651", 0.28, 0.02)
    atlas = atlas_mat()
    logo = image_mat("BHX_OfficialLogo", LOGO_PNG, 0.52)

    # =========================================================================
    # 1. STRUCTURAL ENVELOPE (exact original footprint: width 8.84m, h 8.40m)
    # =========================================================================
    box("BHX_RearWall", cream, (0, 10.10, 4.18), (8.80, 0.24, 8.36), 0)
    for t in (-1, 1):
        box(f"BHX_SideWall_{t}", cream, (t * 4.30, 5.10, 4.18), (0.24, 10.0, 8.36), 0)
    box("BHX_RoofDeck", green_deep, (0, 5.10, 8.38), (8.84, 10.20, 0.14), 0.01)

    # =========================================================================
    # 2. CLEAN SUPERMARKET ENTRANCE FLOORING APRON
    # =========================================================================
    box("BHX_Apron", floor_tile, (0, -0.36, 0.02), (8.76, 0.96, 0.04), 0.008)
    box("BHX_EntryMat", green_deep, (0, -0.44, 0.043), (1.76, 0.54, 0.008), 0.002)
    box("BHX_SafetyStrip", yellow, (0, -0.78, 0.043), (1.84, 0.10, 0.008), 0.002)

    # =========================================================================
    # 3. GROUND FLOOR GREEN ARCHITECTURAL CLADDING & CORNER PIERS
    # =========================================================================
    for t in (-1, 1):
        box(f"BHX_PierGreen_{t}", green, (t * 4.22, -0.02, 1.56), (0.40, 0.44, 3.12), 0.02)
        box(f"BHX_PierYellowTrim_{t}", yellow, (t * 3.98, -0.10, 1.56), (0.09, 0.28, 3.12), 0.008)
        box(f"BHX_PierLED_{t}", led_yellow, (t * 4.22, -0.245, 1.56), (0.04, 0.012, 2.75), 0.0)

    # =========================================================================
    # 4. CENTRAL WIDE GLASS SUPERMARKET ENTRANCE (matches Entrances.tsx +-0.86m)
    # =========================================================================
    for t in (-1, 1):
        box(f"BHX_DoorJamb_{t}", frame, (t * 0.94, -0.05, 1.44), (0.10, 0.22, 2.88), 0.008)
        box(f"BHX_DoorAccent_{t}", green, (t * 1.00, -0.14, 1.44), (0.05, 0.06, 2.84), 0.004)
    box("BHX_DoorHeader", green, (0, -0.06, 2.80), (2.04, 0.24, 0.38), 0.01)
    quad("BHX_Transom", atlas, (0, -0.185, 2.80), 1.94, 0.34, (0.0, 1 - 460 / 1024, 0.5, 1 - 240 / 1024))
    box("BHX_DoorLED", led, (0, -0.20, 2.99), (1.80, 0.05, 0.025), 0.003)

    # =========================================================================
    # 5. LEFT BAY (-X): DISPLAY WINDOW + FRESH VEGETABLE RACK + SHOPPING BASKETS
    # =========================================================================
    box("BHX_LeftPlinth", green, (-2.50, 0.0, 0.14), (2.98, 0.32, 0.28), 0.012)
    box("BHX_LeftPlinthCap", yellow, (-2.50, -0.02, 0.29), (3.00, 0.36, 0.04), 0.005)
    for mx in (-3.92, -2.50, -1.04):
        box(f"BHX_LMullion_{mx}", alum, (mx, -0.03, 1.62), (0.07, 0.14, 2.62), 0.006)
    box("BHX_LTopFrame", alum, (-2.50, -0.03, 2.90), (2.98, 0.16, 0.10), 0.006)

    # Fresh Vegetables price board & Special Offers promotional poster inside left bay
    box("BHX_VegBoardFrame", green, (-3.45, 0.08, 1.88), (0.76, 0.04, 0.64), 0.006)
    quad("BHX_VegBoard", atlas, (-3.45, 0.056, 1.88), 0.70, 0.58, (0.0, 0.0, 680 / 2048, 564 / 1024))
    box("BHX_PromoPosterFrame", yellow, (-1.56, 0.08, 1.88), (0.72, 0.04, 0.60), 0.006)
    quad("BHX_PromoPoster", atlas, (-1.56, 0.056, 1.88), 0.66, 0.54, (1360 / 2048, 0.0, 1.0, 564 / 1024))

    # --- Tiered Fresh Vegetable Display Stand (5 green baskets) ---
    box("BHX_VegStandBase", green_deep, (-2.82, -0.34, 0.36), (2.06, 0.44, 0.72), 0.014)
    box("BHX_VegStandTop", alum, (-2.82, -0.34, 0.74), (2.10, 0.48, 0.05), 0.008, rot_x=0.12)
    # 5 green plastic vegetable baskets + yellow price label clips
    for i, bx in enumerate((-3.62, -3.22, -2.82, -2.42, -2.02)):
        box(f"BHX_VegBasket_{i}", basket_green, (bx, -0.34, 0.80), (0.36, 0.38, 0.11), 0.01)
        box(f"BHX_VegPriceTag_{i}", yellow, (bx, -0.555, 0.72), (0.24, 0.015, 0.09), 0.003)

    # --- Shopping Basket Station (stack of 6 green BHX baskets with yellow handles) ---
    sx, sy = -1.36, -0.38
    box("BHX_BasketBase", green_deep, (sx, sy, 0.08), (0.44, 0.34, 0.12), 0.008)
    for bi in range(6):
        bz = 0.22 + bi * 0.095
        box(f"BHX_ShopBasket_{bi}", basket_green, (sx, sy, bz), (0.40, 0.30, 0.085), 0.01)
        box(f"BHX_ShopHandle_{bi}", yellow, (sx, sy - 0.155, bz + 0.03), (0.24, 0.016, 0.022), 0.003)

    # =========================================================================
    # 6. RIGHT BAY (+X): DISPLAY WINDOW + FRESH FRUIT CRATES + SHOPPING CARTS
    # =========================================================================
    box("BHX_RightPlinth", green, (2.50, 0.0, 0.14), (2.98, 0.32, 0.28), 0.012)
    box("BHX_RightPlinthCap", yellow, (2.50, -0.02, 0.29), (3.00, 0.36, 0.04), 0.005)
    for mx in (1.04, 2.50, 3.92):
        box(f"BHX_RMullion_{mx}", alum, (mx, -0.03, 1.62), (0.07, 0.14, 2.62), 0.006)
    box("BHX_RHeader", green_deep, (2.50, -0.05, 2.80), (2.98, 0.22, 0.38), 0.01)
    quad("BHX_DeptBanner", atlas, (2.50, -0.165, 2.80), 2.86, 0.34, (0.5, 1 - 460 / 1024, 1.0, 1 - 240 / 1024))

    # Fresh Fruits simulated price board inside right bay window
    box("BHX_FruitBoardFrame", green, (2.08, 0.08, 1.88), (0.76, 0.04, 0.64), 0.006)
    quad("BHX_FruitBoard", atlas, (2.08, 0.056, 1.88), 0.70, 0.58, (680 / 2048, 0.0, 1360 / 2048, 564 / 1024))

    # --- Tiered Fresh Fruit Crate Display (4 upper crates + lower watermelon crate) ---
    box("BHX_FruitLowerCrate", crate_wood, (2.16, -0.36, 0.24), (1.56, 0.44, 0.26), 0.01)
    box("BHX_FruitRackBack", green_deep, (2.08, -0.18, 0.56), (1.66, 0.08, 0.70), 0.01)
    box("BHX_FruitRackShelf", alum, (2.08, -0.34, 0.74), (1.68, 0.44, 0.05), 0.008, rot_x=0.10)
    for i, fx in enumerate((1.48, 1.88, 2.28, 2.68)):
        box(f"BHX_FruitCrate_{i}", crate_wood, (fx, -0.34, 0.80), (0.36, 0.38, 0.11), 0.01)
        box(f"BHX_FruitPriceTag_{i}", yellow, (fx, -0.555, 0.72), (0.24, 0.015, 0.09), 0.003)

    # --- Shopping Cart Parking Area (2 nested carts inside tubular corral) ---
    cx, cy = 3.52, -0.36
    # Corral side rails
    for rx in (-0.36, 0.36):
        cyl(f"BHX_CorralPost_{rx}", green, (cx + rx, cy - 0.18, 0.42), 0.022, 0.84, segs=10)
        cyl(f"BHX_CorralRail_{rx}", alum, (cx + rx, cy, 0.76), 0.018, 0.44, segs=10, rot_x=math.pi / 2)
    # 2 nested compact supermarket carts
    for ci, dy in enumerate((-0.08, 0.08)):
        # Frame + 4 wheels
        box(f"BHX_CartChassis_{ci}", alum, (cx, cy + dy, 0.16), (0.48, 0.36, 0.03), 0.005)
        for wx in (-0.18, 0.18):
            for wy in (-0.12, 0.12):
                cyl(f"BHX_CartWh_{ci}_{wx}_{wy}", frame, (cx + wx, cy + dy + wy, 0.06), 0.048, 0.025, segs=10, rot_x=math.pi / 2)
        # Basket body + yellow handle bar
        box(f"BHX_CartBody_{ci}", alum, (cx, cy + dy, 0.56), (0.46, 0.34, 0.34), 0.012)
        box(f"BHX_CartTrim_{ci}", green, (cx, cy + dy, 0.73), (0.48, 0.36, 0.04), 0.006)
        cyl(f"BHX_CartHandle_{ci}", yellow, (cx, cy + dy - 0.18, 0.86), 0.02, 0.44, segs=10, rot_y=math.pi / 2)

    # Add sculpted fresh produce (1 shared vertex-colored batch)
    build_produce_batch()

    # =========================================================================
    # 7. MODERN CANOPY & LARGE ILLUMINATED BÁCH HÓA XANH FASCIA
    # =========================================================================
    box("BHX_Canopy", green_deep, (0, -0.44, 3.06), (8.80, 0.90, 0.10), 0.012)
    for i in range(6):
        cyl(f"BHX_Downlight_{i}", led, (-3.50 + i * 1.40, -0.60, 3.005), 0.07, 0.02)

    # Canopy front sub-banner: bachhoaxanh.com + fresh food categories (Region 1)
    box("BHX_SubFascia", green_deep, (0, -0.78, 3.22), (8.80, 0.24, 0.34), 0.01)
    quad("BHX_SubBanner", atlas, (0, -0.906, 3.22), 8.56, 0.30, (0.0, 1 - 240 / 1024, 1.0, 1.0))

    # Main illuminated BÁCH HÓA XANH green fascia cabinet (z = 3.40 .. 4.54)
    box("BHX_MainFascia", green, (0, -0.34, 3.98), (8.80, 0.70, 1.16), 0.02)
    box("BHX_FasciaTopYellow", yellow, (0, -0.70, 4.54), (8.80, 0.03, 0.07), 0.004)
    box("BHX_FasciaBotYellow", yellow, (0, -0.70, 3.42), (8.80, 0.03, 0.06), 0.004)
    for sx in (-3.96, 3.96):
        box(f"BHX_FasciaAccent_{sx}", yellow, (sx, -0.70, 3.98), (0.14, 0.025, 0.96), 0.004)

    # Official unmodified Bách Hóa Xanh logo (1200x360, exact 3.3333:1 aspect!)
    logo_h = 0.96
    logo_w = logo_h * LOGO_ASPECT  # 3.20 m
    quad("BHX_OfficialMainLogo", logo, (0.0, -0.705, 3.98), logo_w, logo_h)

    # =========================================================================
    # 8. SECOND-FLOOR ARCHITECTURE (green & cream cladding, reflective glass)
    # =========================================================================
    box("BHX_UpperBody", cream, (0, 5.10, 6.46), (8.78, 10.0, 3.84), 0.012)
    box("BHX_UpperCornice", green, (0, -0.10, 8.22), (8.84, 0.34, 0.28), 0.014)
    box("BHX_UpperYellowRule", yellow, (0, -0.275, 8.08), (8.84, 0.025, 0.06), 0.003)
    for px in (-4.24, -1.52, 1.52, 4.24):
        box(f"BHX_UpperPilaster_{px}", green, (px, -0.05, 6.36), (0.34, 0.22, 3.52), 0.012)
        box(f"BHX_UpperYellowFin_{px}", yellow, (px, -0.165, 6.36), (0.06, 0.03, 3.30), 0.004)

    # 3 large upper-floor reflective glass windows (glass protrudes cleanly ahead of dark frame)
    for wx in (-2.88, 0.0, 2.88):
        box(f"BHX_UpFrame_{wx}", frame, (wx, -0.02, 6.32), (2.26, 0.12, 2.16), 0.01)
        box(f"BHX_UpSill_{wx}", green, (wx, -0.10, 5.18), (2.36, 0.24, 0.10), 0.008)
        box(f"BHX_UpGlass_{wx}", glass, (wx, -0.09, 6.32), (2.10, 0.03, 2.00), 0.0)
        box(f"BHX_UpMullionV_{wx}", alum, (wx, -0.115, 6.32), (0.05, 0.03, 2.00), 0.004)
        box(f"BHX_UpMullionH_{wx}", alum, (wx, -0.115, 6.64), (2.10, 0.03, 0.05), 0.004)

    batches = join_by_material()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDER_DIR / "BachHoaXanh-Storefront.blend"), compress=True)
    out = PUBLIC_3D / "previews" / "public-park-exterior.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported Bách Hóa Xanh exterior -> {out} ({tris(out)} triangles, {batches} batches)")


def build_preview():
    """Single-mesh vertex-colored supermarket interior preview visible through storefront glass."""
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
    # Bright supermarket floor, walls, ceiling + LED strips
    b("#F2F5F0", (0, 5.0, 0.02), (7.6, 8.8, 0.04))
    b("#FAFCF8", (0, 9.35, 1.65), (7.6, 0.12, 3.3))
    b("#F5F9F2", (-3.75, 5.0, 1.65), (0.10, 8.8, 3.3))
    b("#F5F9F2", (3.75, 5.0, 1.65), (0.10, 8.8, 3.3))
    b("#FFFFFF", (0, 5.0, 3.26), (7.6, 8.8, 0.06))
    for lx in (-2.2, 0.0, 2.2):
        b("#FFFFFF", (lx, 4.8, 3.20), (0.24, 7.0, 0.03))

    # Bách Hóa Xanh green & yellow brand frieze on rear wall
    b("#008848", (0, 9.26, 2.66), (7.4, 0.05, 0.60))
    b("#FFD400", (0, 9.25, 2.32), (7.4, 0.05, 0.12))

    # 1. Left Fresh Vegetable & Fruit Shelves (visible through left storefront window)
    b("#006B38", (-3.32, 3.80, 1.02), (0.64, 3.80, 2.04))
    for sy in (2.30, 3.30, 4.30, 5.30):
        b("#00A651", (-3.02, sy, 0.56), (0.42, 0.80, 0.18))
        b("#43A047", (-3.02, sy, 0.72), (0.34, 0.70, 0.14))  # greens
        b("#E53935", (-3.02, sy, 1.16), (0.34, 0.68, 0.16))  # tomatoes/apples
        b("#FB8C00", (-3.02, sy, 1.56), (0.34, 0.68, 0.16))  # oranges/carrots

    # 2. Right Refrigerated Cabinets (Milk products & Bottled beverages)
    b("#E2E8F0", (3.32, 5.60, 1.12), (0.66, 5.20, 2.24))
    b("#008848", (3.32, 5.60, 2.26), (0.68, 5.24, 0.24))
    for ry in (3.60, 4.80, 6.00, 7.20):
        b("#BAE6FD", (2.97, ry, 1.12), (0.04, 1.02, 1.88))  # chilled glass
        # Milk cartons (white/blue) & beverage bottles (green/red/amber)
        for sz, clr in ((0.48, "#FFFFFF"), (0.92, "#60A5FA"), (1.36, "#22C55E"), (1.76, "#EF4444")):
            b(clr, (3.18, ry, sz), (0.28, 0.84, 0.26))

    # 3. Center Supermarket Gondola Aisles (Rice bags, Instant noodles, Cooking oil, Packaged food, Household)
    for gx in (-1.35, 0.85):
        b("#CBD5E1", (gx, 5.80, 0.86), (0.86, 4.20, 1.72))
        b("#008848", (gx, 5.80, 1.76), (0.90, 4.24, 0.10))
        for gy in (4.10, 5.10, 6.10, 7.10):
            # Bottom shelf: Rice bags (white/red sacks)
            b("#F8FAFC", (gx, gy, 0.28), (0.76, 0.72, 0.24))
            b("#DC2626", (gx, gy, 0.30), (0.78, 0.26, 0.14))
            # Shelf 2: Instant noodles (yellow/orange packs)
            b("#FACC15", (gx, gy, 0.72), (0.76, 0.72, 0.24))
            b("#F97316", (gx, gy + 0.18, 0.72), (0.78, 0.28, 0.22))
            # Shelf 3: Cooking oil (golden amber bottles) & packaged food
            b("#F59E0B", (gx, gy, 1.14), (0.74, 0.72, 0.26))
            # Top shelf: Household products (blue/green detergent jugs & tissue packs)
            b("#38BDF8" if gx > 0 else "#4ADE80", (gx, gy, 1.54), (0.74, 0.70, 0.24))

    # 4. Checkout Counter + Cashier NPC Preview (near front right, clearly visible!)
    b("#008848", (1.68, 2.35, 0.46), (1.70, 0.76, 0.92))
    b("#FFD400", (1.68, 1.95, 0.78), (1.72, 0.04, 0.12))
    b("#1E293B", (1.42, 2.35, 0.94), (1.00, 0.46, 0.05))  # conveyor belt
    b("#334155", (2.22, 2.35, 1.18), (0.36, 0.24, 0.28))  # POS terminal
    b("#7DD3FC", (2.22, 2.22, 1.18), (0.30, 0.03, 0.20))
    # Cashier NPC preview (Bách Hóa Xanh green shirt + yellow collar)
    b("#1E293B", (2.15, 2.95, 0.52), (0.34, 0.24, 0.86))
    b("#008848", (2.15, 2.95, 1.22), (0.42, 0.26, 0.54))
    b("#FFD400", (2.15, 2.81, 1.42), (0.20, 0.04, 0.10))
    b("#F2C29B", (2.15, 2.95, 1.66), (0.26, 0.26, 0.26))
    b("#1F2937", (2.15, 2.95, 1.80), (0.28, 0.28, 0.10))

    # 5. Front Fresh Produce Island & Indoor Shopping Baskets
    b("#006B38", (-1.35, 2.35, 0.42), (1.36, 0.88, 0.84))
    b("#FFD400", (-1.35, 2.35, 0.86), (1.40, 0.92, 0.06))
    b("#43A047", (-1.68, 2.35, 0.98), (0.56, 0.72, 0.18))
    b("#FACC15", (-1.02, 2.35, 0.98), (0.56, 0.72, 0.18))
    for bi in range(4):
        b("#00A651", (0.45, 1.85, 0.14 + bi * 0.12), (0.42, 0.32, 0.10))

    me = bpy.data.meshes.new("BHX_WindowDisplay")
    bm.to_mesh(me)
    bm.free()
    mat = bpy.data.materials.new("BHX_PreviewVCol")
    mat.use_nodes = True
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mat.node_tree.links.new(
        vc.outputs["Color"],
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"],
    )
    obj = bpy.data.objects.new("BHX_WindowDisplay", me)
    obj.data.materials.append(mat)
    link(obj)
    out = PUBLIC_3D / "previews" / "public-park.glb"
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
    data["public-park"]["exterior"] = "/assets/3d/previews/public-park-exterior.glb"
    data["public-park"]["triangles"] = n
    idx.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Exported Bách Hóa Xanh window preview -> {out} ({n} triangles)")


if __name__ == "__main__":
    build_exterior()
    build_preview()
