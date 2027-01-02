"""
Headless Blender 5.2 script to build the authentic VinBus Electric City Bus
for LifeLingo 3D matching Vehicles.tsx coordinate system & animation pivots:
  glTF local frame: +X forward, +Y up, +Z curb/right side, -Z driver/left side
  (Blender Z-up:    +X forward, +Z up, -Y curb/right side, +Y driver/left side)
  Dimensions: 5.40m L x 1.98m W x 2.84m H (with roof EV battery/HVAC pod), wheelbase 3.20m.

Uses authentic official VinBus PNG & VinFast SVG textures from:
  assets/brands/vinbus/textures/

Run via:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_vinbus.py
"""

import math
import os
import bpy
import bmesh

BRAND_DIR = os.path.abspath("assets/brands/vinbus/textures")
SIDE_LIVERY_PNG = os.path.join(BRAND_DIR, "vinbus-side-livery.png")
FRONT_LED_PNG = os.path.join(BRAND_DIR, "vinbus-front-led.png")
SIDE_LED_PNG = os.path.join(BRAND_DIR, "vinbus-side-led.png")
REAR_LIVERY_PNG = os.path.join(BRAND_DIR, "vinbus-rear-livery.png")
PLATE_PNG = os.path.join(BRAND_DIR, "vinbus-plate.png")
VINFAST_PNG = os.path.join(BRAND_DIR, "vinfast-emblem.png")

OUT_DIR = os.path.abspath("assets/blender/vehicles")
BLEND_OUT = os.path.join(OUT_DIR, "VinBus_Electric.blend")
GLB_OUT = os.path.abspath("src/fe/public/assets/3d/vehicles/vinbus.glb")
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


def make_pbr_mat(
    name,
    hex_color,
    roughness=0.4,
    metallic=0.0,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
    coat=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_textured_mat(
    name,
    image_path,
    roughness=0.28,
    metallic=0.0,
    emissive_strength=0.25,
    transparent=False,
):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Missing required VinBus texture: {image_path}")
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(image_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    img.pack()
    tex.image = img
    tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    if transparent:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "BLEND"
    return mat


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def add_box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0, rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz), rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    if bevel > 0.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES")
        bm.to_mesh(obj.data)
        bm.free()
    if smooth:
        set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, cx, cy, cz, radius, depth, verts, mat, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=(cx, cy, cz), rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(rotation=True)
    if smooth:
        set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_decal_plane(name, cx, cy, cz, w, h, mat, facing="+X", tilt_y=0.0):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    if facing == "-Y":
        obj.rotation_euler = (math.pi / 2, 0, 0)
    elif facing == "+Y":
        obj.rotation_euler = (math.pi / 2, 0, math.pi)
    elif facing == "+X":
        obj.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    elif facing == "-X":
        obj.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    obj.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    if abs(tilt_y) > 1e-4:
        obj.rotation_euler = (0, tilt_y, 0)
        bpy.ops.object.transform_apply(rotation=True)
    obj.data.materials.append(mat)
    return obj


def join_objects(objs, final_name, origin=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = final_name
    if origin is not None:
        ox, oy, oz = origin
        for v in merged.data.vertices:
            v.co.x -= ox
            v.co.y -= oy
            v.co.z -= oz
        merged.data.update()
        merged.location = (ox, oy, oz)
    return merged


def make_bus_wheel(name, cx, cy, cz, mats):
    """Build a VinFast-style 5-twin-spoke machined alloy wheel + rounded rubber tire (exact R=0.40m)."""
    m_tire, m_alloy, m_black_rim, m_chrome, m_brake = mats
    parts = []
    # Perfectly circular rubber transit tire (cylinder along Y, beveled sidewalls -> exact R=0.40m, width=0.26m)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32,
        radius=0.40,
        depth=0.26,
        location=(cx, cy, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    tire = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new()
    bm.from_mesh(tire.data)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.048, segments=3, affect="EDGES")
    bm.to_mesh(tire.data)
    bm.free()
    set_smooth(tire)
    tire.data.materials.append(m_tire)
    parts.append(tire)

    out_dir = 1.0 if cy > 0 else -1.0
    # Gloss-black alloy rim barrel & machined silver outer lip (matching VinFast VF e34 / VF 3)
    parts.append(add_cyl(f"{name}_Barrel", cx, cy, cz, 0.255, 0.266, 28, m_black_rim, rot=(math.pi / 2, 0, 0)))
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28,
        minor_segments=10,
        major_radius=0.250,
        minor_radius=0.016,
        location=(cx, cy + out_dir * 0.128, cz),
        rotation=(math.pi / 2, 0, 0),
    )
    lip = bpy.context.active_object
    bpy.ops.object.transform_apply(rotation=True)
    set_smooth(lip)
    lip.data.materials.append(m_alloy)
    parts.append(lip)

    # Metallic brake disc inside barrel
    parts.append(add_cyl(f"{name}_Brake", cx, cy + out_dir * 0.040, cz, 0.165, 0.032, 20, m_brake, rot=(math.pi / 2, 0, 0)))

    # 5-twin-spoke machined silver VinFast alloy face + chrome center hub
    out_y = cy + out_dir * 0.126
    parts.append(add_cyl(f"{name}_Hub", cx, out_y, cz, 0.056, 0.024, 18, m_chrome, rot=(math.pi / 2, 0, 0)))
    for k in range(5):
        ang = k * (2 * math.pi / 5)
        for off in (-0.12, 0.12):
            a = ang + off
            sx = cx + math.cos(a) * 0.135
            sz = cz + math.sin(a) * 0.135
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, out_y, sz))
            sp = bpy.context.active_object
            sp.scale = (0.175, 0.018, 0.023)
            sp.rotation_euler = (0, -a, 0)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            sp.data.materials.append(m_alloy)
            parts.append(sp)

    return join_objects(parts, name, origin=(cx, cy, cz))


def build_bus_arch_flare(name, ax, sy, mat):
    """Smooth manifold VinFast-style black wheel arch flare (no jagged cut edges)."""
    bm = bmesh.new()
    segs = 20
    r_in = 0.435
    r_out = 0.485
    y_in = sy * 0.86
    y_mid = sy * 0.985
    y_out = sy * 1.005
    rings = []
    for i in range(segs + 1):
        ang = math.radians(-6.0 + 192.0 * (i / segs))
        ca, sa = math.cos(ang), math.sin(ang)
        rings.append([
            bm.verts.new((ax + r_in * ca, y_in, 0.40 + r_in * sa)),
            bm.verts.new((ax + r_in * ca, y_out, 0.40 + r_in * sa)),
            bm.verts.new((ax + r_out * ca, y_mid, 0.40 + r_out * sa)),
            bm.verts.new((ax + r_out * ca, y_in, 0.40 + r_out * sa)),
        ])
    for i in range(segs):
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    set_smooth(obj)
    obj.data.materials.append(mat)
    return obj


def build_bus_arch_spandrel(name, ax, sy, mat, x_neg=0.56, x_pos=0.56):
    """Solid green body panel with exact semicircular wheel-arch cutout (zero corner gaps)."""
    bm = bmesh.new()
    segs = 20
    r_cut = 0.445
    z_top = 1.14
    y_in = sy * 0.895
    y_out = sy * 0.985
    # Build curved arch strip up to z_top
    for i in range(segs):
        t0 = i / segs
        t1 = (i + 1) / segs
        a0 = math.radians(180.0 * t0)
        a1 = math.radians(180.0 * t1)
        x0, z0 = ax + r_cut * math.cos(a0), 0.40 + r_cut * math.sin(a0)
        x1, z1 = ax + r_cut * math.cos(a1), 0.40 + r_cut * math.sin(a1)
        tx0 = ax + x_pos - (x_pos + x_neg) * t0
        tx1 = ax + x_pos - (x_pos + x_neg) * t1
        # Outer face
        o0 = bm.verts.new((x0, y_out, z0))
        o1 = bm.verts.new((x1, y_out, z1))
        o2 = bm.verts.new((tx1, y_out, z_top))
        o3 = bm.verts.new((tx0, y_out, z_top))
        # Inner face
        n0 = bm.verts.new((x0, y_in, z0))
        n1 = bm.verts.new((x1, y_in, z1))
        n2 = bm.verts.new((tx1, y_in, z_top))
        n3 = bm.verts.new((tx0, y_in, z_top))
        if sy > 0:
            bm.faces.new((o0, o1, o2, o3))
            bm.faces.new((n0, n3, n2, n1))
        else:
            bm.faces.new((o0, o3, o2, o1))
            bm.faces.new((n0, n1, n2, n3))
        bm.faces.new((o0, n0, n1, o1))
        bm.faces.new((o3, o2, n2, n3))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def build_vinbus():
    clear_scene()

    # VinBus Official Livery PBR Materials
    m_green = make_pbr_mat("VinBus_EcoGreen", "#58C405", roughness=0.22, metallic=0.18, coat=0.65)
    m_dark_green = make_pbr_mat("VinBus_DarkGreen", "#2F7A04", roughness=0.35, metallic=0.12)
    m_black = make_pbr_mat("VinBus_GlossBlack", "#11161C", roughness=0.16, metallic=0.18, coat=0.5)
    m_cladding = make_pbr_mat("VinBus_MatteBlack", "#1B2129", roughness=0.65)
    m_white = make_pbr_mat("VinBus_RoofWhite", "#F2F7F4", roughness=0.40)
    m_chrome = make_pbr_mat("VinBus_Chrome", "#DCE4EC", roughness=0.16, metallic=0.90)
    m_alloy = make_pbr_mat("VinBus_Alloy", "#CBD5E1", roughness=0.26, metallic=0.85)
    m_tire = make_pbr_mat("VinBus_Tire", "#14171B", roughness=0.84)
    m_brake = make_pbr_mat("VinBus_BrakeDisc", "#64748B", roughness=0.38, metallic=0.72)
    m_glass = make_pbr_mat("Glass_BusWindow", "#12242E", roughness=0.08, metallic=0.15, alpha=0.38)
    m_floor = make_pbr_mat("VinBus_Floor", "#334155", roughness=0.72)
    m_seat = make_pbr_mat("VinBus_SeatBlue", "#1D4ED8", roughness=0.58)
    m_rail_yellow = make_pbr_mat("VinBus_HandrailYellow", "#FACC15", roughness=0.32, metallic=0.30)
    m_dash = make_pbr_mat("VinBus_Dash", "#1E252E", roughness=0.62)
    m_int_led = make_pbr_mat("VinBus_CabinLED", "#FFFFFF", roughness=0.2, emission_hex="#F0FDF4", emission_strength=1.8)
    m_skin = make_pbr_mat("BusDriver_Skin", "#E2B28B", roughness=0.68)
    m_hair = make_pbr_mat("BusDriver_Hair", "#1A1716", roughness=0.72)
    m_uniform = make_pbr_mat("BusDriver_Shirt", "#166534", roughness=0.62)

    # Dynamic Lamps (driven by Vehicles.tsx!)
    m_headlight = make_pbr_mat("BusLamp_Headlight", "#F4FAFF", roughness=0.12, emission_hex="#FFFFFF", emission_strength=1.4)
    m_brakelight = make_pbr_mat("BusLamp_Brake", "#DC2626", roughness=0.18, emission_hex="#EF4444", emission_strength=0.5)
    m_indicator = make_pbr_mat("BusLamp_Indicator", "#F59E0B", roughness=0.18, emission_hex="#FBBF24", emission_strength=0.25)

    # Authentic Brand & LED Textures
    m_side_livery = make_textured_mat("VinBus_SideLivery", SIDE_LIVERY_PNG, roughness=0.25, emissive_strength=0.18, transparent=True)
    m_front_led = make_textured_mat("VinBus_FrontLED", FRONT_LED_PNG, roughness=0.20, emissive_strength=1.15)
    m_side_led = make_textured_mat("VinBus_SideLED", SIDE_LED_PNG, roughness=0.20, emissive_strength=1.05)
    m_rear_livery = make_textured_mat("VinBus_RearLivery", REAR_LIVERY_PNG, roughness=0.25, emissive_strength=0.20, transparent=True)
    m_plate = make_textured_mat("VinBus_Plate", PLATE_PNG, roughness=0.35, emissive_strength=0.15)
    m_vinfast = make_textured_mat("VinBus_VinFastV", VINFAST_PNG, roughness=0.18, metallic=0.65, emissive_strength=0.35, transparent=True)

    root = bpy.data.objects.new("Vehicle_Root", None)
    bpy.context.collection.objects.link(root)

    # -------------------------------------------------------------------------
    # 1. Modern Rounded VinBus Electric City Bus Body (Hollow Interior!)
    #    Length: 5.40m (X in [-2.70, 2.70]), Width: 1.98m (Y in [-0.99, 0.99]), Height: 2.58m (+ pod to 2.84m)
    # -------------------------------------------------------------------------
    body_parts = []

    # Underbody chassis floor (Z = 0.28..0.38)
    body_parts.append(add_box("VB_Chassis", 0.0, 0.0, 0.33, 5.24, 1.84, 0.12, m_cladding, bevel=0.02))

    # Rounded Roof Crown (Z = 2.40..2.58, sleek green outer band + white top)
    body_parts.append(add_box("VB_RoofMain", 0.0, 0.0, 2.49, 5.36, 1.96, 0.18, m_green, bevel=0.06, smooth=True))
    body_parts.append(add_box("VB_RoofTopWhite", -0.05, 0.0, 2.58, 4.95, 1.66, 0.04, m_white, bevel=0.015))

    # Iconic Roof-Mounted EV Battery & HVAC Equipment Pod (Z = 2.58..2.84)
    body_parts.append(add_box("VB_RoofPodMain", -0.15, 0.0, 2.71, 3.25, 1.54, 0.24, m_white, bevel=0.06, smooth=True))
    body_parts.append(add_box("VB_RoofPodStripe", -0.15, 0.0, 2.66, 3.28, 1.57, 0.07, m_green, bevel=0.02))
    body_parts.append(add_box("VB_RoofPodFront", 1.48, 0.0, 2.70, 0.34, 1.44, 0.20, m_black, bevel=0.04, smooth=True))
    for vx in (-1.2, -0.5, 0.2, 0.9):
        body_parts.append(add_box(f"VB_RoofVent_{vx}", vx, 0.0, 2.83, 0.36, 1.18, 0.025, m_cladding))

    # Rounded Front Mask & Bumper (X = +2.38..+2.70, below panoramic windshield)
    body_parts.append(add_box("VB_FrontLower", 2.52, 0.0, 0.72, 0.34, 1.96, 0.78, m_green, bevel=0.07, smooth=True))
    body_parts.append(add_box("VB_FrontBlackMask", 2.66, 0.0, 0.86, 0.08, 1.72, 0.36, m_black, bevel=0.025, smooth=True))
    body_parts.append(add_box("VB_FrontBumper", 2.62, 0.0, 0.38, 0.22, 1.94, 0.22, m_cladding, bevel=0.04, smooth=True))
    # Front Corner Pillars (rounded gloss-black A-pillars framing panoramic windshield)
    for sy in (-1, 1):
        body_parts.append(add_box(f"VB_FrontPillar_{sy}", 2.58, sy * 0.92, 1.76, 0.14, 0.12, 1.38, m_black, bevel=0.03, smooth=True))

    # Panoramic Front Windshield + Dual Windshield Wipers + Glowing Front LED Destination Display
    body_parts.append(add_box("VB_Windshield", 2.65, 0.0, 1.66, 0.035, 1.76, 1.12, m_glass))
    body_parts.append(add_box("VB_LedBox", 2.64, 0.0, 2.30, 0.08, 1.74, 0.38, m_black))
    # Front LED Route Display (1024:256 = 4:1 -> 1.48m x 0.37m)
    body_parts.append(add_decal_plane("VB_FrontLedScreen", 2.688, 0.0, 2.30, 1.48, 0.37, m_front_led, facing="+X"))
    # Windshield wipers
    for wy in (-0.36, 0.36):
        body_parts.append(add_box(f"VB_WiperArm_{wy}", 2.68, wy, 1.16, 0.025, 0.56, 0.028, m_cladding, rot=(0.18, 0, 0)))

    # Authentic VinFast V Emblem + Yellow License Plate on Front
    body_parts.append(add_decal_plane("VB_FrontVinFastV", 2.708, 0.0, 0.88, 0.26, 0.26, m_vinfast, facing="+X"))
    body_parts.append(add_decal_plane("VB_FrontPlate", 2.735, 0.0, 0.40, 0.48, 0.15, m_plate, facing="+X"))

    # Long Transit Bus Side Mirrors on sweeping black arms
    for sy in (-1, 1):
        body_parts.append(add_box(f"VB_MirrorArm_{sy}", 2.74, sy * 1.04, 1.92, 0.26, 0.16, 0.04, m_black, bevel=0.01))
        body_parts.append(add_box(f"VB_MirrorHead_{sy}", 2.84, sy * 1.12, 1.76, 0.09, 0.14, 0.34, m_black, bevel=0.02, smooth=True))

    # Rounded Rear Mask, Rear Bumper, Rear Livery & VinFast V Emblem (X = -2.70..-2.38)
    body_parts.append(add_box("VB_RearWall", -2.54, 0.0, 1.38, 0.30, 1.96, 2.12, m_green, bevel=0.07, smooth=True))
    body_parts.append(add_box("VB_RearUpperBlack", -2.66, 0.0, 1.98, 0.08, 1.76, 0.72, m_black, bevel=0.03, smooth=True))
    body_parts.append(add_box("VB_RearBumper", -2.62, 0.0, 0.38, 0.22, 1.94, 0.24, m_cladding, bevel=0.04, smooth=True))
    # Rear VinBus Branding (1024:512 = 2:1 -> 1.24m x 0.62m) + VinFast V + Yellow Plate
    body_parts.append(add_decal_plane("VB_RearLivery", -2.708, 0.0, 1.98, 1.24, 0.62, m_rear_livery, facing="-X"))
    body_parts.append(add_decal_plane("VB_RearVinFastV", -2.702, 0.0, 1.24, 0.26, 0.26, m_vinfast, facing="-X"))
    body_parts.append(add_decal_plane("VB_RearPlate", -2.735, 0.0, 0.42, 0.48, 0.15, m_plate, facing="-X"))

    # Left Side (Driver side, Y = +0.96): Continuous VinBus Green Lower Body (with recessed wheel openings!)
    # Split cleanly around wheel wells X=+1.62 and X=-1.58 so ZERO green clips tires!
    body_parts.append(add_box("VB_LeftMidLow", 0.02, 0.94, 0.74, 2.16, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_LeftFrontLow", 2.24, 0.94, 0.74, 0.42, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_LeftRearLow", -2.24, 0.94, 0.74, 0.46, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_LeftBelt", 0.0, 0.945, 1.06, 4.92, 0.09, 0.16, m_green, bevel=0.015))
    # Left Window Band (black pillars + transparent panoramic side windows)
    body_parts.append(add_box("VB_LeftWinGlass", 0.0, 0.955, 1.76, 4.86, 0.03, 1.18, m_glass))
    body_parts.append(add_box("VB_LeftWinTopBar", 0.0, 0.96, 2.36, 4.92, 0.06, 0.08, m_black))
    body_parts.append(add_box("VB_LeftWinBotBar", 0.0, 0.96, 1.15, 4.92, 0.06, 0.06, m_black))
    for px in (-2.42, -1.46, -0.48, 0.48, 1.46, 2.42):
        body_parts.append(add_box(f"VB_LeftPillar_{px}", px, 0.96, 1.76, 0.09, 0.06, 1.24, m_black))

    # Right Side (Curb side, Y = -0.96): Front Passenger Door (X=2.12), Middle Animated Door_RR opening (X=0.0)
    body_parts.append(add_box("VB_RightFrontMid", 0.86, -0.94, 0.74, 0.68, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_RightRearMid", -0.82, -0.94, 0.74, 0.68, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_RightRearLow", -2.24, -0.94, 0.74, 0.46, 0.09, 0.80, m_green, bevel=0.02))
    body_parts.append(add_box("VB_RightBeltRear", -1.42, -0.945, 1.06, 1.98, 0.09, 0.16, m_green, bevel=0.015))
    body_parts.append(add_box("VB_RightBeltFront", 1.18, -0.945, 1.06, 1.40, 0.09, 0.16, m_green, bevel=0.015))
    # Front Passenger Bi-Fold Door (closed, matching middle Door_RR styling exactly)
    body_parts.append(add_box("VB_FrontDoorGlass", 2.18, -0.955, 1.36, 0.58, 0.035, 1.92, m_glass))
    body_parts.append(add_box("VB_FrontDoorTop", 2.18, -0.955, 2.31, 0.64, 0.055, 0.06, m_black))
    body_parts.append(add_box("VB_FrontDoorBot", 2.18, -0.955, 0.42, 0.62, 0.055, 0.14, m_green))
    body_parts.append(add_box("VB_FrontDoorSill", 2.18, -0.84, 0.36, 0.62, 0.28, 0.08, m_cladding))
    body_parts.append(add_box("VB_FrontDoorBar", 2.18, -0.955, 1.15, 0.62, 0.055, 0.08, m_black))
    body_parts.append(add_box("VB_FrontDoorCenter", 2.18, -0.955, 1.36, 0.045, 0.05, 1.92, m_black))
    body_parts.append(add_box("VB_FrontDoorFrameL", 1.89, -0.96, 1.36, 0.06, 0.06, 1.96, m_black))
    body_parts.append(add_box("VB_FrontDoorFrameR", 2.48, -0.96, 1.36, 0.06, 0.06, 1.96, m_black))
    # Right Side Panoramic Windows (around middle animated door opening X in [-0.46, +0.46])
    body_parts.append(add_box("VB_RightWinFront", 1.16, -0.955, 1.76, 1.32, 0.03, 1.18, m_glass))
    body_parts.append(add_box("VB_RightWinRear", -1.44, -0.955, 1.76, 1.92, 0.03, 1.18, m_glass))
    body_parts.append(add_box("VB_RightWinTopBar", 0.0, -0.96, 2.36, 4.92, 0.06, 0.08, m_black))
    for px in (-2.42, -1.46, -0.48, 0.48, 1.86):
        body_parts.append(add_box(f"VB_RightPillar_{px}", px, -0.96, 1.76, 0.09, 0.06, 1.24, m_black))

    # Side Digital LED Route Display on Curb Side (1024:192 = 5.333:1 -> 1.12m x 0.21m)
    body_parts.append(add_decal_plane("VB_SideLedScreen", 1.16, -0.975, 2.22, 1.12, 0.21, m_side_led, facing="-Y"))

    # Authentic VinBus Side Livery Decals on Left & Right Sides (2048:512 = 4:1)
    # Left side: centered cleanly between wheel arches (X in [-0.94, +0.98], Z in [0.54, 1.02]) with zero arch overlap!
    body_parts.append(add_decal_plane("VB_SideLivery_L", 0.02, 0.996, 0.78, 1.92, 0.48, m_side_livery, facing="+Y"))
    # Right side: placed cleanly ABOVE the rear wheel arch (arch peak Z=0.885m; decal Z in [0.965, 1.355]) and behind middle door!
    body_parts.append(add_decal_plane("VB_SideLivery_R", -1.46, -0.996, 1.16, 1.56, 0.39, m_side_livery, facing="-Y"))

    # Smooth VinFast-style Black Wheel Arches, Sealed Green Spandrels & Deep Wheel Wells (4 arches at X=+1.62 and X=-1.58)
    for sy in (-1, 1):
        for wx in (-1.58, 1.62):
            body_parts.append(add_cyl(f"VB_Well_{wx}_{sy}", wx, sy * 0.76, 0.42, 0.44, 0.28, 20, m_cladding, rot=(math.pi / 2, 0, 0)))
            x_pos = 0.24 if (sy == -1 and wx > 0) else 0.56
            body_parts.append(build_bus_arch_spandrel(f"VB_Spandrel_{wx}_{sy}", wx, sy, m_green, 0.56, x_pos))
            body_parts.append(build_bus_arch_flare(f"VB_Arch_{wx}_{sy}", wx, sy, m_cladding))

    vehicle_body = join_objects(body_parts, "Vehicle_Body")
    vehicle_body.parent = root

    # -------------------------------------------------------------------------
    # 2. Animated Middle Passenger Door (Door_RR) — opens at bus stops (car.dwell > 0)
    #    Pivot at Blender (0.44, -0.95, 0.36) -> swings cleanly outward on curb side!
    # -------------------------------------------------------------------------
    door_parts = []
    door_parts.append(add_box("VB_MidDoorGlass", 0.0, -0.955, 1.36, 0.84, 0.035, 1.92, m_glass))
    door_parts.append(add_box("VB_MidDoorTop", 0.0, -0.955, 2.31, 0.88, 0.055, 0.06, m_black))
    door_parts.append(add_box("VB_MidDoorBot", 0.0, -0.955, 0.42, 0.88, 0.055, 0.14, m_green))
    door_parts.append(add_box("VB_MidDoorBar", 0.0, -0.955, 1.15, 0.88, 0.055, 0.08, m_black))
    door_parts.append(add_box("VB_MidDoorCenter", 0.0, -0.955, 1.36, 0.045, 0.05, 1.92, m_black))
    door_rr = join_objects(door_parts, "Door_RR", origin=(0.44, -0.95, 0.36))
    door_rr.parent = root

    # -------------------------------------------------------------------------
    # 3. Four VinFast-Style 5-Twin-Spoke Alloy Wheels (radius 0.40m, solidly grounded at Z=0.0!)
    # -------------------------------------------------------------------------
    wheel_mats = (m_tire, m_alloy, m_black, m_chrome, m_brake)
    for wname, wx, wy in (
        ("Wheel_FL", 1.62, 0.88),
        ("Wheel_FR", 1.62, -0.88),
        ("Wheel_RL", -1.58, 0.88),
        ("Wheel_RR", -1.58, -0.88),
    ):
        wobj = make_bus_wheel(wname, wx, wy, 0.40, wheel_mats)
        wobj.parent = root

    # -------------------------------------------------------------------------
    # 4. Dynamic LED Lights (Headlights, Brake_Lights, Indicator_R)
    # -------------------------------------------------------------------------
    hl_parts = []
    for sy in (-1, 1):
        hl_parts.append(add_box(f"VB_HL_{sy}", 2.69, sy * 0.72, 0.74, 0.05, 0.28, 0.11, m_headlight, bevel=0.015))
        hl_parts.append(add_box(f"VB_DRL_{sy}", 2.70, sy * 0.44, 0.86, 0.03, 0.40, 0.03, m_headlight, rot=(sy * 0.12, 0, -sy * 0.12)))
    headlights = join_objects(hl_parts, "Headlights")
    headlights.parent = root

    bl_parts = []
    for sy in (-1, 1):
        bl_parts.append(add_box(f"VB_BL_{sy}", -2.69, sy * 0.82, 1.06, 0.05, 0.16, 0.46, m_brakelight, bevel=0.015))
    bl_parts.append(add_box("VB_BLTop", -2.69, 0.0, 2.40, 0.04, 0.48, 0.045, m_brakelight))
    brake_lights = join_objects(bl_parts, "Brake_Lights")
    brake_lights.parent = root

    ind_parts = []
    for sy in (-1, 1):
        ind_parts.append(add_box(f"VB_IndF_{sy}", 2.69, sy * 0.86, 0.62, 0.05, 0.12, 0.06, m_indicator, bevel=0.01))
        ind_parts.append(add_box(f"VB_IndR_{sy}", -2.69, sy * 0.82, 0.76, 0.05, 0.16, 0.08, m_indicator, bevel=0.01))
    indicators = join_objects(ind_parts, "Indicator_R")
    indicators.parent = root

    # Dummy empty Taxi_Sign so Vehicles.tsx uniform rig lookup stays safe
    taxi_sign = bpy.data.objects.new("Taxi_Sign", None)
    taxi_sign.parent = root
    bpy.context.collection.objects.link(taxi_sign)

    # -------------------------------------------------------------------------
    # 5. Lightweight Passenger Interior Preview (Cabin + Steering_Wheel)
    #    Visible through panoramic windows, automatically culled at distance >= 16m!
    # -------------------------------------------------------------------------
    cabin_parts = []
    # Low-floor passenger floor & driver cockpit dashboard
    cabin_parts.append(add_box("VB_Floor", 0.0, 0.0, 0.40, 4.92, 1.78, 0.04, m_floor))
    cabin_parts.append(add_box("VB_DriverDash", 2.34, 0.36, 1.02, 0.44, 1.05, 0.38, m_dash, bevel=0.03))
    # Driver seat & Driver figure in dark green VinBus uniform
    cabin_parts.append(add_box("VB_DriverSeatBase", 1.88, 0.54, 0.68, 0.46, 0.46, 0.12, m_dash, bevel=0.02))
    cabin_parts.append(add_box("VB_DriverSeatBack", 1.66, 0.54, 1.06, 0.12, 0.44, 0.64, m_dash, bevel=0.02))
    cabin_parts.append(add_box("VB_DriverTorso", 1.82, 0.54, 1.08, 0.24, 0.36, 0.42, m_uniform, bevel=0.04, smooth=True))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.12, location=(1.84, 0.54, 1.42))
    head = bpy.context.active_object
    set_smooth(head)
    head.data.materials.append(m_skin)
    cabin_parts.append(head)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.126, location=(1.82, 0.54, 1.45))
    hair = bpy.context.active_object
    set_smooth(hair)
    hair.data.materials.append(m_hair)
    cabin_parts.append(hair)

    # Passenger Seats (blue transit seats along left & right aisles + rear bench)
    for sx in (-1.75, -1.05, -0.35, 0.72, 1.28):
        cabin_parts.append(add_box(f"VB_SeatL_B_{sx}", sx, 0.64, 0.74, 0.44, 0.42, 0.08, m_seat, bevel=0.015))
        cabin_parts.append(add_box(f"VB_SeatL_K_{sx}", sx - 0.19, 0.64, 1.06, 0.08, 0.40, 0.56, m_seat, bevel=0.015))
    for sx in (-1.75, -1.05, 0.92):
        cabin_parts.append(add_box(f"VB_SeatR_B_{sx}", sx, -0.64, 0.74, 0.44, 0.42, 0.08, m_seat, bevel=0.015))
        cabin_parts.append(add_box(f"VB_SeatR_K_{sx}", sx - 0.19, -0.64, 1.06, 0.08, 0.40, 0.56, m_seat, bevel=0.015))
    # Rear 4-seat bench
    cabin_parts.append(add_box("VB_RearBenchB", -2.18, 0.0, 0.80, 0.44, 1.66, 0.10, m_seat, bevel=0.02))
    cabin_parts.append(add_box("VB_RearBenchK", -2.36, 0.0, 1.14, 0.09, 1.66, 0.58, m_seat, bevel=0.02))

    # Yellow Standing Handrails + Overhead Grab Bars + Hanging Hand Grips
    for ry in (-0.32, 0.32):
        cabin_parts.append(add_cyl(f"VB_TopRail_{ry}", -0.20, ry, 2.16, 0.02, 3.80, 10, m_rail_yellow, rot=(0, math.pi / 2, 0)))
        for hx in (-1.40, -0.65, 0.15, 0.95):
            # Hanging hand grip strap + triangular handle
            cabin_parts.append(add_box(f"VB_Strap_{ry}_{hx}", hx, ry, 2.02, 0.02, 0.02, 0.24, m_cladding))
            cabin_parts.append(add_box(f"VB_Grip_{ry}_{hx}", hx, ry, 1.88, 0.08, 0.03, 0.08, m_rail_yellow, bevel=0.01))
    # Vertical stanchion poles
    for px, py in ((-1.35, 0.34), (-0.45, -0.34), (0.48, -0.34), (1.35, 0.34)):
        cabin_parts.append(add_cyl(f"VB_Pole_{px}_{py}", px, py, 1.40, 0.022, 1.96, 10, m_rail_yellow))

    # Interior Ceiling LED Light Strips (glows softly at night!)
    for ly in (-0.42, 0.42):
        cabin_parts.append(add_box(f"VB_CabinLED_{ly}", -0.10, ly, 2.38, 4.10, 0.07, 0.025, m_int_led))

    cabin = join_objects(cabin_parts, "Cabin")
    cabin.parent = root

    # Animated Steering Wheel (pivot at Blender (2.12, 0.54, 1.24))
    sw_parts = []
    bpy.ops.mesh.primitive_torus_add(
        major_segments=22, minor_segments=8, major_radius=0.20, minor_radius=0.024,
        location=(2.12, 0.54, 1.24), rotation=(0, math.pi / 2 - 0.55, 0)
    )
    sw_rim = bpy.context.active_object
    set_smooth(sw_rim)
    sw_rim.data.materials.append(m_cladding)
    sw_parts.append(sw_rim)
    sw_parts.append(add_cyl("VB_SWHub", 2.13, 0.54, 1.23, 0.06, 0.05, 14, m_dash, rot=(0, math.pi / 2 - 0.55, 0)))
    steering_wheel = join_objects(sw_parts, "Steering_Wheel", origin=(2.12, 0.54, 1.24))
    steering_wheel.parent = root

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
    print(f"Exported VinBus Electric Bus GLB to {GLB_OUT} and saved {BLEND_OUT}")


if __name__ == "__main__":
    build_vinbus()
