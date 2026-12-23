import bpy
import bmesh
import json
import math
import struct
from pathlib import Path
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_3D = ROOT / "src" / "fe" / "public" / "assets" / "3d"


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


def glb_triangle_count(path: Path) -> int:
    data = path.read_bytes()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    total = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            total += gltf["accessors"][prim["indices"]]["count"] // 3
    return total


def build_starbucks_preview():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = bmesh.new()
    col_layer = bm.loops.layers.color.new("Col")

    def box(color_hex, cx, cy, cz, sx, sy, sz):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        rgba = hex_rgba(color_hex)
        for f in {f for v in res["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col_layer] = rgba

    def cyl(color_hex, cx, cy, cz, r, h, segs=16, rot_x=0.0):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_x, 4, "X")
        res = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h, matrix=m
        )
        rgba = hex_rgba(color_hex)
        for f in {f for v in res["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[col_layer] = rgba

    # Bounds: x in [-3.82, 3.82], y in [0.45, 8.30] (-> glTF z in [-8.30, -0.45]), z in [0, 3.30]
    # 1. Warm walnut plank floor & center woven rug (matches RealCafeContent!)
    box("#B98B5E", 0.0, 4.35, 0.02, 7.56, 7.75, 0.04)
    for i in range(-6, 7):
        box("#A2744B" if i % 2 else "#C6986A", i * 0.58, 4.35, 0.042, 0.54, 7.65, 0.006)
    # Center runner rug (terracotta red + forest green border + gold stripe)
    box("#124734", 0.0, 2.75, 0.050, 1.82, 3.65, 0.008)
    box("#B8452C", 0.0, 2.75, 0.056, 1.56, 3.38, 0.008)
    box("#E4BE7B", 0.0, 2.75, 0.061, 1.38, 3.18, 0.005)
    box("#A63A24", 0.0, 2.75, 0.064, 1.24, 3.02, 0.005)

    # 2. Warm cream plaster walls + deep Starbucks forest-green wainscoting & back wall
    box("#142C24", 0.0, 8.20, 1.65, 7.56, 0.12, 3.30)  # deep forest-green back wall
    box("#E6D5BE", -3.76, 4.35, 1.65, 0.12, 7.75, 3.30)  # warm plaster left wall
    box("#E6D5BE", 3.76, 4.35, 1.65, 0.12, 7.75, 3.30)  # warm plaster right wall
    # Forest-green lower wainscoting & dark walnut rail on side walls
    for t in (-1, 1):
        box("#133B2E", 3.67 * t, 4.35, 0.56, 0.06, 7.55, 1.12)
        box("#4E3220", 3.66 * t, 4.35, 1.14, 0.08, 7.58, 0.06)
        # Side framed windows (warm off-white backlight + dark mullion grid)
        for wy in (2.2, 4.8):
            box("#1E2825", 3.67 * t, wy, 2.02, 0.06, 1.90, 1.48)
            box("#FFF4E0", 3.65 * t, wy, 2.02, 0.04, 1.72, 1.30)
            box("#1E2825", 3.63 * t, wy, 2.02, 0.05, 0.05, 1.32)
            box("#1E2825", 3.63 * t, wy, 2.02, 0.05, 1.74, 0.05)

    # Warm walnut ceiling + timber beams + 6 cream dome pendant lamps
    box("#5E4330", 0.0, 4.35, 3.24, 7.56, 7.75, 0.08)
    for bx in (-2.4, 0.0, 2.4):
        box("#3D281B", bx, 4.35, 3.14, 0.16, 7.60, 0.14)
    for px in (-2.2, 0.0, 2.2):
        for py in (2.3, 5.2):
            box("#24201E", px, py, 2.94, 0.03, 0.03, 0.42)
            cyl("#EFE6D6", px, py, 2.62, 0.24, 0.24, segs=14)
            cyl("#FFF4CF", px, py, 2.48, 0.16, 0.08, segs=12)

    # 3. STARBUCKS BACK BAR COUNTER & SIGNAGE (centered at y = 6.2..8.1)
    # Main counter body (dark espresso wood + Starbucks green fluted panels + cream marble top)
    box("#2A1B12", 0.0, 6.20, 0.54, 4.30, 0.86, 1.08)
    box("#00704A", 0.0, 5.76, 0.54, 4.10, 0.05, 0.88)
    box("#143B2E", 0.0, 5.75, 0.54, 1.30, 0.07, 0.46)  # PICK UP center plaque
    box("#EAE0D0", 0.0, 6.20, 1.11, 4.44, 0.96, 0.08)  # marble countertop
    # Circular white/green Starbucks emblems on counter front
    for ex in (-1.45, 1.45):
        cyl("#FFFFFF", ex, 5.73, 0.54, 0.22, 0.04, segs=18, rot_x=math.pi / 2)
        cyl("#00704A", ex, 5.72, 0.54, 0.17, 0.04, segs=16, rot_x=math.pi / 2)

    # Espresso machine (left of counter)
    box("#1A2022", -1.45, 6.18, 1.44, 0.78, 0.54, 0.60)
    box("#C8D0D4", -1.45, 5.90, 1.34, 0.62, 0.05, 0.26)
    cyl("#00704A", -1.45, 5.89, 1.56, 0.12, 0.04, segs=14, rot_x=math.pi / 2)

    # Glass pastry display case (center-right of counter)
    box("#3B2618", 0.48, 6.12, 1.34, 1.04, 0.52, 0.42)
    box("#D9EAE6", 0.48, 5.85, 1.36, 0.96, 0.04, 0.34)
    for k in range(4):
        box("#D99B48" if k % 2 else "#7A3E24", 0.12 + k * 0.24, 6.08, 1.24, 0.15, 0.14, 0.10)

    # POS terminal (right of counter)
    box("#1B2226", 1.52, 6.15, 1.34, 0.38, 0.26, 0.34)
    box("#8EE0C0", 1.52, 6.01, 1.38, 0.30, 0.03, 0.20)

    # Back wall Starbucks green header sign + circular emblem + menu board (NO Juniper Coffee!)
    box("#0D3B2C", 0.0, 8.08, 2.38, 3.60, 0.10, 0.54)
    box("#00704A", 0.0, 8.02, 2.38, 3.44, 0.04, 0.42)
    box("#F4EFE6", 0.0, 7.99, 2.38, 2.45, 0.03, 0.12)  # crisp bright header lettering bar
    # Circular Starbucks wall medallion (left of header)
    cyl("#FFFFFF", -2.55, 8.06, 2.35, 0.34, 0.06, segs=20, rot_x=math.pi / 2)
    cyl("#00704A", -2.55, 8.02, 2.35, 0.28, 0.05, segs=18, rot_x=math.pi / 2)
    # Dark-green menu board (right of header)
    box("#0B2E23", 2.50, 8.06, 1.98, 1.55, 0.08, 0.86)
    box("#00704A", 2.50, 8.01, 1.98, 1.44, 0.03, 0.76)
    for row in range(4):
        box("#E8F2EC", 2.50, 7.99, 2.18 - row * 0.15, 1.12, 0.02, 0.04)

    # Back wooden shelves with coffee bags & mugs
    for sx in (-2.5, 2.5):
        box("#4A2F1D", sx, 7.92, 1.28, 1.50, 0.36, 0.06)
        for j in range(5):
            c = ["#00704A", "#F4EFE6", "#6D412A", "#133B2E", "#D6A868"][j]
            box(c, sx - 0.52 + j * 0.26, 7.88, 1.44, 0.15, 0.14, 0.24)

    # 4. CAFE SEATING: Warm Walnut Tables, Dark Chairs & Starbucks Cups
    for tx, ty in ((-2.45, 2.2), (2.45, 2.2), (-2.45, 4.4), (2.45, 4.4)):
        # Table base & walnut top
        box("#232221", tx, ty, 0.37, 0.16, 0.16, 0.74)
        box("#7A4B2A", tx, ty, 0.76, 1.12, 0.86, 0.07)
        # Starbucks white & green cups on table
        cyl("#FFFFFF", tx - 0.18, ty - 0.08, 0.86, 0.045, 0.13, segs=10)
        cyl("#00704A", tx - 0.18, ty - 0.08, 0.86, 0.048, 0.04, segs=10)
        cyl("#FFFFFF", tx + 0.20, ty + 0.10, 0.86, 0.045, 0.13, segs=10)
        # Two dark chairs flanking each table
        for cy_off in (-0.64, 0.64):
            box("#242927", tx, ty + cy_off, 0.24, 0.44, 0.44, 0.48)
            box("#1E2422", tx, ty + cy_off + (0.20 if cy_off > 0 else -0.20), 0.64, 0.44, 0.07, 0.46)

    # Potted greenery near front corners
    for px in (-3.25, 3.25):
        cyl("#3D2C22", px, 1.15, 0.24, 0.22, 0.48, segs=12)
        cyl("#226846", px, 1.15, 0.66, 0.32, 0.46, segs=12)

    mesh = bpy.data.meshes.new("Starbucks_WindowDisplay")
    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new(name="Starbucks_PreviewVCol")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    obj = bpy.data.objects.new("Starbucks_WindowDisplay", mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)

    glb_out = PUBLIC_3D / "previews" / "cafe.glb"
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

    prev_path = PUBLIC_3D / "previews" / "index.json"
    previews = json.loads(prev_path.read_text(encoding="utf-8"))
    previews["cafe"]["triangles"] = tris
    prev_path.write_text(json.dumps(previews, indent=2) + "\n", encoding="utf-8")
    print(f"Exported Starbucks window preview -> {glb_out} ({tris} triangles)")


if __name__ == "__main__":
    build_starbucks_preview()
