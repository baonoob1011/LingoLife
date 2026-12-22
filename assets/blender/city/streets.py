"""Non-overlapping planar street tiles, coordinates in game XZ."""
from collections import defaultdict
tiles=defaultdict(list)
surface=[]
def tile(name,a,b,c,d,h,color):
 assert a<c and b<d
 rect=[round(q,6) for q in [a,b,c,d]]
 tiles[name].append((rect,h,color))
 if h==0 or h==-.025:surface.append([name,*rect])
asphalt='475462';paving='d7bf9b';yellow='ffbf32';white='fff4d6'
def paint(x,z,w,d,col):
 tile('Paint',x-w/2,z-d/2,x+w/2,z+d/2,-.008,col)
# Intersections own the full carriageway across both axes. The two existing
# perimeter streets carry a single inward lane each.
for n in world['nodes']:
 x,z=n['x'],n['z']
 tile('Junction '+n['id'],max(-half,x-R),z-R,min(3*half,x+R),z+R,-.025,asphalt)
for c in world['cells']:
 x,z=c['x'],c['z']
 a=x-half+R;b=x+half-R
 tile('Boulevard',a,z-R,b,z+R,-.025,asphalt)
 for t in [-1,1]:
  paint(x,z+t*.105,W-2*(cross+1.22),.085,yellow)
  for k in range(-4,5):paint(x+t*(half-cross),z+k*.718,1.55,.36,white)
  lo,hi=sorted([z+t*R,z+t*depth])
  tile('Pavement',a,lo,b,hi,0,paving)
  tile('Kerbs',a,z+t*(R+.065)-.055,b,z+t*(R+.065)+.055,.006,white)
for x in [-half,half,3*half]:
 a=max(x-R,-half);b=min(x+R,3*half)
 for lo,hi in [(-D-depth,-D-R),(-D+R,-R),(R,depth)]:
  tile('Avenue',a,lo,b,hi,-.025,asphalt)
  if x==half:
   for t in [-1,1]:paint(x+t*.105,(lo+hi)/2,.085,hi-lo-5,yellow)
 for z in [-D,0]:
  for t in [-1,1]:
   for k in range(-4,5):
    if a<x+k*.718-.18 and x+k*.718+.18<b:paint(x+k*.718,z+t*cross,.36,1.55,white)
# Paint is above the asphalt. A separate closed foundation under the sidewalks
# covers the 25 mm step at the edge, with no shared top faces.
foundation=[]
for name,a,b,c,d in surface:
 if name!='Pavement':continue
 for u,v,g,h in [(a,b,c,b),(c,b,c,d),(c,d,a,d),(a,d,a,b)]:
  foundation.append([(u,-v,0),(g,-h,0),(g,-h,-.025),(u,-v,-.025)])
def overlap(p,q):return min(p[2],q[2])-max(p[0],q[0])>1e-5 and min(p[3],q[3])-max(p[1],q[1])>1e-5
assert not any(overlap(p[1:],q[1:]) for i,p in enumerate(surface) for q in surface[:i])
area=sum((c-a)*(d-b) for _,a,b,c,d in surface)
assert abs(area-W*D*4)<.001
for rect,h,col in tiles['Paint']:
 assert any(n!='Pavement' and a<=rect[0] and b<=rect[1] and c>=rect[2] and d>=rect[3] for n,a,b,c,d in surface)
assert not any(overlap(p[0],q[0]) for i,p in enumerate(tiles['Paint']) for q in tiles['Paint'][:i])
material=bpy.data.materials.new('Street colors')
material.use_nodes=True
tree=material.node_tree
shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
attr=tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Col'
tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
for name,items in tiles.items():
 verts={};faces=[];colors=[]
 def face(points,color):
  faces.append([verts.setdefault(p,len(verts)) for p in points])
  colors.extend([tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)]*4)
 for (a,b,c,d),h,col in items:face([(a,-b,h),(a,-d,h),(c,-d,h),(c,-b,h)],col)
 if name=='Pavement':
  for points in foundation:
   if points[0][1]==points[1][1] and abs(abs(points[0][1]-D/2)-D)<.001:continue
   if abs(points[0][1]-D/2)<.001 and points[0][1]==points[1][1]:continue
   face(points,'ae9e89')
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(list(verts),[],faces);mesh.update()
 assert not mesh.validate() and all(p.normal.z>-.001 for p in mesh.polygons)
 mesh.materials.append(material)
 layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
 layer.data.foreach_set('color',[value for rgba in colors for value in rgba])
 obj=bpy.data.objects.new(name,mesh);roads.objects.link(obj);obj.select_set(True)
bpy.context.view_layer.update()
for o in s.objects:o.select_set(o in list(roads.objects))
bpy.context.view_layer.update()
assert bpy.ops.export_scene.gltf(filepath=str(out/'city/Streets.glb'),use_selection=True,use_active_scene=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_animations=False)=={'FINISHED'}
world['kit'].pop('Avenue',None)
world['surface']=surface
for file,data in [('city/index.json',world),('worlds/maple.json',maple)]:
 (out/file).write_text(json.dumps(data,separators=(',',':')))
(report/'coverage.json').write_text(json.dumps(dict(area=area,tiles=surface,markings=len(tiles['Paint']),grid=grid,footprints=boxes),indent=2))
cam=bpy.data.objects.new('Plan',bpy.data.cameras.new('Plan'))
s.collection.objects.link(cam);s.camera=cam
cam.location=(half,D/2,120);cam.data.type='ORTHO';cam.data.ortho_scale=W*2+4;cam.data.clip_end=300
s.render.engine='BLENDER_WORKBENCH'
sh=s.display.shading;sh.color_type='VERTEX';sh.light='STUDIO';sh.show_cavity=True
s.render.resolution_x=1150;s.render.resolution_y=800;s.render.resolution_percentage=100
s.render.filepath=str(report/'plan.png')
bpy.ops.render.render(write_still=True)
cam.data.type='PERSP';cam.data.lens=21
cam.location=(-18,D-4.8,1.62)
cam.rotation_euler=(Vector((1,D+5,2.4))-cam.location).to_track_quat('-Z','Y').to_euler()
s.render.filepath=str(report/'street.png')
bpy.ops.render.render(write_still=True)
assert bpy.ops.wm.save_as_mainfile(filepath=str(base/'Aligned.blend'),copy=True,compress=True)=={'FINISHED'}
print(grid,area,len(surface),len(tiles['Paint']),len(buildings.objects))


