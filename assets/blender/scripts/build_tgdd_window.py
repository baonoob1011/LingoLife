# Street-only asset. Run with Blender --background --factory-startup --python.
from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).parent))
import build_tgdd_exterior as kit

if not bpy.app.background:
    raise RuntimeError("Build in an isolated background process")
kit.clear_scene()
col = kit.ensure_collection("Window")
black = kit.make_pbr_mat("Graphite", "#19191B", emission_hex="#19191B", emission_strength=.6)
white = kit.make_pbr_mat("Porcelain", "#FAFAF7", emission_hex="#FAFAF7", emission_strength=.48)
gold = kit.make_pbr_mat("LightStrip", "#FFD100", emission_hex="#FFD100", emission_strength=.8)
def box(name, mat, *bounds):
    kit.add_box(name, col, mat, *bounds)

# Bridge the existing display bays. Leave the entrance and host position clear.
box("Aisle", white, -.98,.98, .05,2.38, 0,.08)
box("Floor", white, -3.15,3.15, 2.38,8.25, 0,.08)
box("Soffit", white, -.98,.98, .05,2.38, 2.88,2.96)
box("Ceiling", white, -3.15,3.15, 2.38,8.25, 2.88,2.96)
box("Feature", black, -3.15,3.15, 8.2,8.3, .08,2.88)
box("Desk", black, -1.35,1.35, 5.7,6.32, .08,.99)
box("Trim", gold, -1.36,1.36, 5.68,6.34, .84,.91)
box("Worktop", white, -1.4,1.4, 5.64,6.38, .99,1.05)
kit.add_laptop(col, 10, .72,6,1.05,white,black,black,white)
for side in [-1,1]:
    x = side * 1.88
    box("Pier", gold, x-.05,x+.05, 8.12,8.2, .08,2.88)
    box("LED", white, x-.95,x+.95, 4,4.36, 2.84,2.88)
    for z in [.92,1.56]:
        box("Shelf", white, x+side*.55-.65,x+side*.55+.65, 7.8,8.2, z-.04,z)
        kit.add_headphones(col, str((side,z)), x+side*.55,8,z,white,black,gold)
for x in [1.79,2.41]:
    kit.add_smartwatch(col, str(x), x,.72,.90,black,gold,black,white)
sign = kit.make_image_mat("ShowroomLogo", str(Path(kit.TEX_DIR)/"interior-main-wall.png"))
kit.add_front_quad("Sign",col,sign,-1.8,1.8,8.17,1.98,2.5425)
# Bake the furniture into one vertex-colour primitive, keeping the sign UVs.
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = bpy.data.objects["Desk"]
bpy.ops.object.join()
obj = bpy.context.object
obj.name = "ElectronicsWindow"
mesh = obj.data
colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
mesh.color_attributes.active_color = colors
paint = kit.make_pbr_mat("Display", "#FFFFFF")
tree = paint.node_tree
vertex = tree.nodes.new("ShaderNodeVertexColor")
vertex.layer_name = colors.name
shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
tree.links.new(vertex.outputs["Color"], shader.inputs["Base Color"])


sign_faces = []
for face in mesh.polygons:
    mat = mesh.materials[face.material_index]
    if mat == sign:
        sign_faces.append(face.index)
    color = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value
    for i in face.loop_indices:
        colors.data[i].color = color
mesh.materials.clear()
mesh.materials.append(paint)
mesh.materials.append(sign)
for i in sign_faces:
    mesh.polygons[i].material_index = 1
root = Path(kit.REPO_ROOT)
bpy.ops.wm.save_as_mainfile(filepath=str(root/"assets/blender/buildings/TGDD_Window.blend"))
bpy.ops.export_scene.gltf(filepath=str(Path(kit.OUT_GLB).with_name("pet-shop.glb")),export_format="GLB", export_vertex_color="ACTIVE")


