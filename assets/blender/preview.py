import bpy
s=bpy.data.scenes['LingoCity']
for name in ['Maple','Inside','Street']:
 s.camera=s.objects[name]
 s.render.filepath='//'+name+'.png'
 bpy.ops.render.render(scene=s.name,write_still=True)
