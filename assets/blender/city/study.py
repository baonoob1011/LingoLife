import bpy,math
from mathutils import Vector
from pathlib import Path
base=Path(__file__).parent
folder=base.parents[2]/'docs/world/mainstreet'
folder.mkdir(exist_ok=True)
def review(s,views):
 cam=bpy.data.objects.new('Street camera',bpy.data.cameras.new('Pedestrian'))
 s.collection.objects.link(cam);s.camera=cam
 s.render.engine='BLENDER_WORKBENCH'
 sh=s.display.shading
 sh.color_type='VERTEX'
 sh.light='STUDIO';sh.show_cavity=True;sh.show_shadows=True
 s.render.resolution_x=740;s.render.resolution_y=396;s.render.resolution_percentage=100
 for name,eye,at,lens in views:
  cam.location=eye;cam.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
  cam.data.lens=lens
  s.render.filepath=str(folder/(name+'.png'))
  bpy.ops.render.render(write_still=True)
if __name__=='__main__':
 s=bpy.data.scenes.new('Maple master')
 bpy.context.window.scene=s
 for part in ['buildings','interiors']:
  bpy.ops.import_scene.gltf(filepath=str(base.parents[2]/'src/fe/public/assets/3d'/part/'cafe.glb'))
 for o in s.objects:
  if o.type=='MESH':
   mesh=o.data;layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
   for p in mesh.polygons:
    for i in p.loop_indices:layer.data[i].color=mesh.materials[p.material_index].diffuse_color
 review(s,[('Juniper',(4,-4,1.62),(0,7,3.35),28)])
