import bpy, os, runpy
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'src/fe/public/assets/3d/rooms/coffee-unit.glb'
scene=bpy.context.scene
bpy.ops.wm.save_as_mainfile(filepath=str(Path(os.environ['TEMP'])/'before-store.blend'),copy=True)
bpy.ops.object.select_all(action='DESELECT')
parts=[]
def part(name,x,y,z,w,d,h,color):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    ob=bpy.context.object
    ob.name=name
    ob.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=bpy.data.materials.get(color) or bpy.data.materials.new(color)
    m.use_nodes=True
    shader=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)
    ob.data.materials.append(m)
    mod=ob.modifiers.new('Edge','BEVEL')
    mod.width=min(w,d,h)*.09
    mod.segments=2
    bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(ob)
dark='192b3a'
steel='a9bec4'
part('Brewer',0,.08,.39,.58,.39,.78,dark)
part('Control',0,-.21,.59,.6,.19,.37,steel)
part('OLED',0,-.31,.61,.38,.02,.23,dark)
part('Display',0,-.325,.65,.31,.01,.09,'28cadd')
part('Tray',0,-.225,.045,.57,.215,.09,steel)
for i in range(-4,5):
    part('Slot',i*.055,-.22,.093,.022,.18,.006,dark)
for i in [-1,1]:
    part('Hopper',i*.14,.05,.87,.25,.32,.18,'654337')
    part('Lid',i*.14,.05,.97,.27,.34,.02,dark)
    part('Spout',i*.064,-.2,.365,.055,.07,.08,dark)
    part('Key',i*.08,-.325,.55,.08,.01,.04,'ffa335')
for o in parts:o.select_set(True)
qa=runpy.run_path(os.path.expanduser('~/.codex/skills/blender-asset-qa/scripts/qa_check.py'))['run'](objects=[o.name for o in parts],profile='game')
print(str(qa)[:320])
assert bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_format='GLB')=={'FINISHED'}
print(out.stat().st_size)
