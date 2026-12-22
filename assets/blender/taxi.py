"""Maple sedan rig. Local +X forward, +Y left, Z up."""
import bpy,bmesh,math
from pathlib import Path
from mathutils import Matrix,Vector
base=Path(__file__).parent
s=bpy.data.scenes.new("Maple Motors")
bpy.context.window.scene=s
colors={}
for name,h in zip("TaxiPaint Rubber Trim Glass Fabric Ivory Red Amber Skin Hair Blue".split(),"ffb419 182128 414c54 83cadd 4a625e fff4d4 d43323 f78012 b97550 382321 227b83".split()):
 m=colors[name]=bpy.data.materials.new(name)
 m.use_nodes=True
 n=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
 m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
 n.inputs['Base Color'].default_value=m.diffuse_color
 if name=='Glass':
  n.inputs['Alpha'].default_value=.16
  m.surface_render_method='BLENDED'
def node(name,p,parent=None):
 o=bpy.data.objects.new(name,None)
 s.collection.objects.link(o)
 o.parent=parent
 o.location=p
 return o
root=node("Vehicle_Root",(0,0,0))
def part(name,p,items,parent=root):
 bm=bmesh.new()
 palette=[]
 for item in items:
  col,x,y,z,w,d,h,*args=item
  if col not in palette:palette.append(col)
  matrix=Matrix.Translation((x,y,z))@Matrix.Rotation(args[1] if len(args)>1 else 0,4,'Y')@Matrix.Diagonal((w,d,h,1))
  before=len(bm.faces)
  kind=args[0] if args else ''
  if kind=='wheel':
   bmesh.ops.create_cone(bm,cap_ends=True,segments=16,radius1=.5,radius2=.5,depth=1,matrix=matrix@Matrix.Rotation(math.pi/2,4,'X'))
  elif kind=='ball':bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.5,matrix=matrix)
  else:bmesh.ops.create_cube(bm,size=1,matrix=matrix)
  bm.faces.ensure_lookup_table()
  for f in list(bm.faces)[before:]:f.material_index=palette.index(col)
 mesh=bpy.data.meshes.new(name)
 bm.to_mesh(mesh)
 bm.free()
 for col in palette:mesh.materials.append(colors[col])
 o=bpy.data.objects.new(name,mesh)
 s.collection.objects.link(o)
 o.parent=parent
 o.location=p
 return o
part('Vehicle_Body',(0,0,0),[
 ('Trim',0,0,.38,3.95,1.53,.18),('TaxiPaint',1.53,0,.69,1,1.71,.51),('TaxiPaint',-1.54,0,.68,.98,1.71,.49),
 ('TaxiPaint',0,0,1.65,2.2,1.72,.105),('Rubber',2.04,0,.64,.06,.8,.23),
 ('Trim',2.04,0,.43,.1,1.79,.11),('Trim',-2.04,0,.43,.1,1.79,.11),('Ivory',-2.044,0,.65,.04,.5,.16),
 ('Glass',1.05,0,1.28,.026,1.57,.68),('Glass',-1.06,0,1.27,.026,1.57,.7),
 *[('TaxiPaint',x,y,1.26,.086,.08,.75) for y in [-.811,.811] for x in [-1.06,0,1.05]]])
for t,side in [(1,'L'),(-1,'R')]:
 for j,end in [(1,'F'),(-1,'R')]:
  part('Wheel_'+end+side,(j*1.4,t*.84,.34),[('Rubber',0,0,0,.68,.24,.68,'wheel'),('Ivory',0,t*.122,0,.43,.03,.43,'wheel'),('Trim',0,t*.147,0,.31,.04,.08)])
  part('Door_'+end+side,(.99 if j>0 else -.05,t*.858,.46),[('TaxiPaint',-.477,0,.24,.954,.085,.52),('Glass',-.477,0,.82,.95,.026,.64),('Trim',-.477,0,.5,.96,.09,.05),('Rubber',-.8,t*.055,.39,.18,.04,.044)])
 part('Indicator_'+side,(0,0,0),[('Amber',j*2.047,t*.783,.8,.06,.1,.14) for j in [-1,1]])
for name,col,x in [('Headlights','Ivory',2.05),('Brake_Lights','Red',-2.05)]:
 part(name,(x,0,.79),[(col,0,t*.566,0,.06,.306,.17) for t in [-1,1]])
for name,x,y,w in [('Driver_Seat',.32,.41,.62),('Passenger_Seat',.32,-.41,.62),('Rear_Passenger_Seat',-.66,0,1.45)]:
 part(name,(x,y,.57),[('Fabric',0,0,0,.51,w,.18),('Fabric',-.23,0,.26,.13,w-.012,.62),('Trim',-.24,0,.63,.13,w*.58,.19)])
part('Dashboard',(.91,0,.93),[('Trim',0,0,0,.3,1.59,.2),('Blue',-.16,0,0,.03,.28,.15)])
part('Steering_Wheel',(.707,.41,1.02),[('Rubber',0,.165*math.sin(i*math.pi/8),.165*math.cos(i*math.pi/8),.064,.08,.08,'ball') for i in range(16)]+[('Trim',0,0,0,.045,.33,.042)])
part('Driver_Maya',(.34,.41,.91),[('Blue',0,0,0,.32,.45,.56,'ball'),('Skin',0,0,.39,.31,.31,.37,'ball'),('Hair',-.04,0,.5,.35,.36,.24,'ball'),('Hair',-.15,0,.36,.13,.31,.32,'ball'),*[('Rubber',.144,t*.063,.41,.027,.032,.033,'ball') for t in [-1,1]],*[('Blue',.19,t*.185,.04,.38,.113,.12,'ball') for t in [-1,1]]])
sign=part('Taxi_Sign',(0,0,1.83),[('Ivory',0,0,0,.66,.41,.255),('Rubber',0,0,-.1,.73,.45,.06)])
for t in [1,-1]:
 f=bpy.data.curves.new('Taxi lettering','FONT')
 f.body='TAXI'
 f.size=.2
 f.align_x=f.align_y='CENTER'
 f.extrude=.004
 f.materials.append(colors['Rubber'])
 o=bpy.data.objects.new('Lettering',f)
 s.collection.objects.link(o)
 o.parent=sign
 o.location=(0,-t*.21,.018)
 o.rotation_euler=(math.pi/2,0,0 if t==1 else math.pi)
 bpy.context.view_layer.update()
 mesh=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
 transform=o.matrix_basis.copy()
 bpy.data.objects.remove(o,do_unlink=True)
 o=bpy.data.objects.new('Taxi lettering',mesh)
 s.collection.objects.link(o)
 o.parent=sign
 o.matrix_basis=transform
node('Board_RR',(-.6,-1.45,0),root)
node('Rear_Camera',(-.68,-.4,1.34),root)
bpy.context.view_layer.update()
for o in s.objects:
 if o.type=='MESH':
  uv=o.data.uv_layers.active or o.data.uv_layers.new()
  for f in o.data.polygons:
   k=max(range(3),key=lambda i:abs(f.normal[i]))
   for i in f.loop_indices:
    p=o.data.vertices[o.data.loops[i].vertex_index].co
    uv.data[i].uv=(p[(k+1)%3],p[(k+2)%3])
assert 'FINISHED' in bpy.ops.export_scene.gltf(filepath=str(base.parents[1]/'src/fe/public/assets/3d/vehicles/taxi.glb'),use_active_scene=True,export_format='GLB')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Taxi.blend'),copy=True,compress=True)
print(len(s.objects),sum(len(o.data.loop_triangles) for o in s.objects if o.type=='MESH'))

