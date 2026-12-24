import bpy, pathlib
root = pathlib.Path(__file__).resolve().parents[3]
scene = bpy.context.scene
old_selection = list(bpy.context.selected_objects)
active = bpy.context.view_layer.objects.active
bpy.ops.object.select_all(action='DESELECT')
parts = []
def material(name, rgb, metal):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    node.inputs['Base Color'].default_value = (*rgb, 1)
    node.inputs['Metallic'].default_value = metal
    node.inputs['Roughness'].default_value = .34
    return mat
brass = material('Cinema brushed bronze', (.55,.24,.065), .72)
shade = material('Cinema enamel', (.042,.021,.019), .18)
bulb = material('Cinema opal', (1,.68,.33), 0)
shader = next(n for n in bulb.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
shader.inputs['Emission Color'].default_value = (1,.49,.15,1)
shader.inputs['Emission Strength'].default_value = 3
def cone(z, bottom, top, height, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=bottom, radius2=top, depth=height, location=(0,0,z))
    obj = bpy.context.object
    obj.data.materials.append(mat)
    parts.append(obj)
    bevel = obj.modifiers.new('Rolled edge', 'BEVEL')
    bevel.width = min(.008, height/5)
    bevel.segments = 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
try:
    cone(-.035,.14,.14,.07,brass)
    cone(-.39,.014,.014,.64,shade)
    cone(-.76,.09,.06,.1,brass)
    cone(-.93,.39,.09,.24,shade)
    cone(-1.06,.397,.397,.022,brass)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.145,location=(0,0,-1.075))
    parts.append(bpy.context.object)
    parts[-1].data.materials.append(bulb)
    for obj in parts:
        obj.select_set(True)
    bpy.ops.object.join()
    lamp = bpy.context.object
    lamp.name = 'CGV Opal Pendant'
    lamp.data.transform(lamp.matrix_world)
    lamp.matrix_world.identity()
    lamp.location = (0,0,0)
    print('triangles',sum(len(p.vertices)-2 for p in lamp.data.polygons))
    bpy.ops.export_scene.gltf(filepath=str(root/'src/fe/public/assets/3d/CinemaPendant.glb'),use_selection=True,export_format='GLB')
finally:
    for obj in list(bpy.context.selected_objects):
        if obj not in old_selection:
            bpy.data.objects.remove(obj,do_unlink=True)
    for obj in old_selection:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = active
