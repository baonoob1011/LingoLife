import bpy,bmesh,json,math,random,runpy
from pathlib import Path
from mathutils import Vector,Matrix,Euler
base=Path(__file__).parent
out=base.parents[1]/'src/fe/public/assets/3d'
for folder in 'worlds districts interiors buildings characters vehicles props textures'.split():
 (out/folder).mkdir(parents=True,exist_ok=True)
s=bpy.data.scenes.new('LingoCity')
bpy.context.window.scene=s
s.unit_settings.system='METRIC'
groups={}
for key in 'WORLD TERRAIN ROADS RESIDENTIAL COMMERCIAL EDUCATION PUBLIC_SERVICES ENTERTAINMENT TRANSPORTATION BUSINESS INTERIORS VEGETATION VEHICLES PROPS LIGHTING COLLISIONS GAMEPLAY_MARKERS'.split():
 c=groups[key]=bpy.data.collections.new(key)
 (s.collection if key=='WORLD' else groups['WORLD']).children.link(c)
def obj(name,data,p,group):
 o=bpy.data.objects.new(name,data)
 groups[group].objects.link(o)
 o.location=p
 return o
mats={}
for key,h in zip('cream coal slate honey brick mint pine sage sky milk rose grass bark glow lime'.split(),'ffe6b9 203643 465669 d78b47 b94c37 5caba0 176052 99bd77 87c4cc fff9ed e88372 75a953 784632 ffc759 b4ce58'.split()):
 m=mats[key]=bpy.data.materials.new(key)
 m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
 m.use_nodes=True
 n=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 n.inputs['Base Color'].default_value=m.diffuse_color
 if key=='glow':
  n.inputs['Emission Color'].default_value=m.diffuse_color
  n.inputs['Emission Strength'].default_value=2
# Shared primitive library, batched per chunk
shapes={}
for kind in ['box','ball','post']:
 bm=bmesh.new()
 if kind=='box': bmesh.ops.create_cube(bm,size=1)
 elif kind=='ball': bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.5)
 else: bmesh.ops.create_cone(bm,cap_ends=True,segments=12,radius1=.5,radius2=.5,depth=1)
 bm.verts.index_update()
 shapes[kind]=([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces])
 bm.free()
data=dict(worldId='lingocity',districtId='maple',chunks=[],markers=[],collision=[],doors=[])
batches={}
chunks={}
X=0
D=1
loc='street'
chunk='districts/maple'
group='ROADS'
def pos(x,y,z):return (X+D*x,D*y,z)
def world(x,y,z):return [X+D*x,z,-D*y]
# Separate overlapping outward-facing planes on intersecting architectural trim.
planes={}
def fit_box(p,w,d,h):
 size=Vector((w,d,h))
 for axis in range(3):
  for sign in [-1,1]:
   face=p[axis]+sign*size[axis]/2
   spans=[(p[i]-size[i]/2,p[i]+size[i]/2) for i in range(3) if i!=axis]
   while True:
    prior=planes.setdefault((axis,sign,round(face,4)),[])
    if not any(all(min(b,d)-max(a,c)>.0001 for (a,b),(c,d) in zip(spans,other)) for other in prior):break
    face+=sign*.003
    size[axis]+=.003
    p[axis]+=sign*.0015
   prior.append(spans)
 return size
def add(color,x,y,z,w,d,h,solid=False,k='box',a=0,r=0):
 p=Vector(pos(x,y,z))
 if k=="box" and not a and not r:w,d,h=fit_box(p,w,d,h)
 vs,fs=shapes[k]
 v,f,mi=batches.setdefault((chunk,group,loc),([],[],[]))
 rot=Euler((a,r,0 if D==1 else math.pi)).to_matrix()
 start=len(v)
 v.extend(p+rot@Vector((i*w,j*d,l*h)) for i,j,l in vs)
 f.extend([[start+i for i in face] for face in fs])
 mi.extend([color]*len(fs))
 if solid:
  u,t,b=world(x,y,z)
  data['collision'].append([u-w/2,b-d/2,u+w/2,b+d/2])
  o=obj('Collider '+loc,None,p,'COLLISIONS')
  o.empty_display_type='CUBE'
  o.scale=(w/2,d/2,h/2)
  o.hide_set(True)
def label(body,x,y,z,size,col='milk'):
 font=bpy.data.curves.new(body,'FONT')
 font.body=body
 font.align_x=font.align_y='CENTER'
 font.size=size
 font.extrude=.009
 font.resolution_u=3
 font.materials.append(mats[col])
 o=obj(body,font,pos(x,y,z),group)
 o.rotation_euler=(math.pi/2,0,0 if D==1 else math.pi)
 bpy.context.view_layer.update()
 mesh=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
 mesh.transform(o.matrix_world)
 bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.curves.remove(font)
 chunks.setdefault(chunk,[]).append(obj(body,mesh,(0,0,0),group))
def flush(i):
 for (path,g,l),(v,f,mi) in batches.items():
  mesh=bpy.data.meshes.new(l)
  mesh.from_pydata(v,[],f)
  palette=list(dict.fromkeys(mi))
  for key in palette:mesh.materials.append(mats[key])
  mesh.polygons.foreach_set('material_index',[palette.index(key) for key in mi])
  mesh.update()
  chunks.setdefault(path,[]).append(obj(l+' '+g,mesh,(0,0,0),g))
 batches.clear()
 bpy.context.view_layer.update()
 if i:save(i)
def save(i):
 assert 'FINISHED' in bpy.ops.wm.save_as_mainfile(filepath=str(base/f'Maple-{i}.blend'),copy=True,compress=True)
sites=[(-12,1,'home','MAPLE HOUSE','mint','RESIDENTIAL'),(0,1,'cafe','JUNIPER COFFEE','pine','COMMERCIAL'),(12,1,'market','MAPLE MARKET','brick','COMMERCIAL'),(12,-1,'diner','SUNNY DINER','rose','COMMERCIAL'),(0,-1,'school','ENGLISH SCHOOL','honey','EDUCATION'),(-12,-1,'library','PUBLIC LIBRARY','slate','PUBLIC_SERVICES')]
group='TERRAIN'
add('grass',0,0,-.4,48,38,.42)
group='ROADS'
add('slate',0,0,-.11,48,8,.18)
for sign in [-1,1]:
 add('cream',0,sign*11.5,-.095,38,15,.19)
 for j in range(-18,19,2):
  add('milk',j,sign*4.1,.028,1.97,.2,.056)
  add('slate',j,sign*5.65,.002,.018,2.84,.004)
 add('slate',sign*21.5,0,-.11,5,38,.17)
for j in range(-18,19,3):
 for side in [-.1,.1]:add('glow',j,side,-.014,1.65,.055,.012)
for x in [-16,5,16]:
 for j in range(10):add('milk',x,j*.8-3.6,-.012,2,.43,.016)
flush(1)
for X,D,loc,title,col,group in sites:
 chunk='buildings/'+loc
 height=4.6 if loc in ['home','diner'] else 7.5
 add('cream',0,16,2,10,.25,4,True)
 for t in [-1,1]:
  add('cream',4.9*t,11.5,2,.2,8.75,4,True)
  add(col,2.95*t,7,.44,4.1,.24,.88,True)
  for j in [1,4.8]:add('cream',j*t,7,1.88,.25,.31,3.76)
  for j in [1.2,2.9,4.6]:add('coal',j*t,7,1.85,.08,.13,2)
  for z in [.9,2.63]:add('cream',2.94*t,7,z,3.8,.34,.12)
  for j in range(7):
   add(col if j%2==0 else 'milk',t*(1.24+.52*j),6.48,2.85,.52,1.23,.12,a=.29)
   add(col if j%2==0 else 'milk',t*(1.24+.52*j),5.91,2.59,.506,.09,.22)
 add(col,0,7,3.54,10,.34,1.05)
 add('cream',0,11.5,4.12,10.45,9.64,.22)
 add('coal',0,6.77,3.55,7.6,.16,.84)
 label(title,0,6.682,3.55,.62)
 if height>5:
  add('brick' if loc in ['cafe','library'] else col,0,11.5,5.75,9.92,9,3.04)
  for j in [-3.6,-1.2,1.2,3.6]:
   add('cream',j,6.9,5.7,1.62,.18,2.18)
   add('coal',j,6.79,5.7,1.4,.09,1.94)
   for dx in [-.33,.33]:add('sky',j+dx,6.73,5.72,.58,.05,1.76)
   add('cream',j,6.69,5.92,1.44,.055,.075)
   add('cream',j,6.72,4.62,1.84,.46,.16)
  add('cream',0,11.5,7.32,10.4,9.5,.24)
  add('coal',0,11.5,7.53,10.17,9.36,.18)
  add('slate',2,12,8,2,2,.78)
 else:
  for t in [-1,1]:add('brick' if loc=='home' else 'mint',0,11.5+t*2.55,5.06,10.65,5.43,.21,a=-t*.32)
  add('brick',3,12,5.66,1,.86,2)
  add('cream',3,12,6.74,1.16,1,.16)
flush(2)
def chair(x,y):
 add('bark',x,y,.24,.12,.12,.48)
 add('honey',x,y,.48,.58,.55,.09,True)
 add('honey',x,y+.24,.77,.58,.08,.56)
def table(x,y):
 add('coal',x,y,.39,.17,.17,.78)
 add('honey',x,y,.8,1.35,.88,.1,True)
 chair(x,y+.86)
def shelf(x,y):
 add('bark',x,y,1,2,.44,2,True)
 for i in range(4):
  add('honey',x,y-.3,.14+i*.47,2.08,.32,.06)
  for j in range(8):add(['rose','cream','mint','glow','sky'][(i+j)%5],x-.84+j*.24,y-.34,.32+i*.47+j%3*.02,.19,.2,.31+j%3*.04)
def light(x,y,z,power):
 l=bpy.data.lights.new('Warm light','POINT')
 l.energy=power
 l.color=(1,.76,.49)
 l.shadow_soft_size=.7
 obj('Warm light',l,pos(x,y,z),'LIGHTING')
for X,D,loc,title,col,_ in sites:
 group='INTERIORS'
 chunk='interiors/'+loc
 for j in range(24):add('honey' if j%3 else 'bark',0,7.25+.36*j,.013,9.6,.36,.026)
 for t in [-1,1]:
  add('coal',t*2,11,3.65,.04,.04,.7)
  add(col,t*2,11,3.29,.65,.65,.31,k='post')
  add('glow',t*2,11,3.1,.38,.38,.28,k='ball')
  light(t*2,11,2.88,210)
 if loc=='home':
  add('sage',-2.8,10,.04,3,3,.026)
  add('pine',-3,10,.36,2.5,1,.68,True)
  add('mint',-3,10.45,.9,2.5,.25,.6)
  for j in [-3.8,-2.2]:add('cream',j,10,.87,.6,.34,.53,k='ball')
  add('bark',3,14,.35,2.4,3,.65,True)
  add('milk',3,14,.74,2.38,3,.2)
  add('rose',3,13.6,.9,2.42,2.1,.16)
  add('cream',3,15,.96,1.5,.67,.28,k='ball')
  add('milk',-2,14.9,1,1.1,1,2,True)
  add('coal',-2,14.38,1.4,1.1,.05,.04)
  table(2.9,9)
 else:
  add(col,0,13,.55,4,.87,1.1,True)
  add('cream',0,13,1.14,4.18,1,.11)
  add('coal',1,13,1.38,.48,.36,.38)
  add('sky',1,12.816,1.42,.4,.03,.19)
  for t in [-1,1]:
   shelf(t*3.42,15.47)
   if loc in ['market','library']:
    for j in [9.5,11.6]:shelf(t*3,j)
   else:table(t*2.68,9.48)
  add('pine',0,15.8,2.26,4.45,.1,1.52)
  label(dict(cafe='LATTE   $4     TEA   $3',market='FRESH PRODUCE',diner='PIE   $5    EGGS   $4',school='Good morning!',library='CHECK OUT')[loc],0,15.744,2.29,.35)
  if loc in ['cafe','diner']:
   add('slate',-1,13,1.54,.82,.6,.68)
   add('coal',-1,12.68,1.54,.67,.08,.46)
   for j in [-1.2,-.8]:add('milk',j,12.61,1.32,.21,.21,.22,k='post')
flush(3)
X=0
D=1
loc='street'
chunk='props/maple'
group='VEGETATION'
random.seed(42)
for x in [-18,-6,6,18]:
 for t in [-1,1]:
  y=t*7.8
  add('bark',x,y,1.52,.42,.42,3.04,True,'post')
  for j in range(6):
   add(random.choice(['sage','grass','lime']),x+math.sin(j)*.77,y+math.cos(j)*.84,3.3+j*.33,2.34,2.28,2.62,k='ball')
  for j in range(6):add('pine',x,y+t*(1.5+j),.54,1.6,1.5,1.28,True,'ball')
group='PROPS'
for t in [-1,1]:
 for x in [-17,-7,7,17]:
  y=t*4.5
  add('coal',x,y,1.69,.14,.14,3.34,True,'post')
  add('coal',x,y,.22,.36,.36,.44,k='post')
  add('glow',x,y,3.56,.45,.45,.55,k='post')
  add('coal',x,y,3.9,.69,.69,.15,k='post')
  light(x,y,3.47,45)
 for x in [-9,3,10]:
  y=t*4.65
  for j in [-.7,.7]:add('coal',x+j,y,.25,.11,.48,.5)
  add('honey',x,y,.51,1.9,.58,.1,True)
  for j in [.78,1]:add('bark',x,y-t*.26,j,1.9,.1,.17)
  for j in [-.76,.76]:add('coal',x+j,y-t*.26,.81,.09,.12,.62)
 for x in [-15,-3,9]:
  y=t*6.44
  add('brick',x,y,.29,1,.56,.58,True)
  for j in range(7):
   add('grass',x-.42+.14*j,y,.71+.012*(j%3),.32,.4,.49,k='ball')
   add('rose' if j%2 else 'glow',x-.42+.14*j,y,.96+.012*(j%3),.18,.18,.2,k='ball')
add('pine',-7,4.5,2.54,2,.15,.5)
label('MAPLE ST',-7,4.418,2.54,.32)
add('bark',-14,5,.54,.15,.15,1.08,True)
add('slate',-14,5,1.19,.48,.63,.39)
add('brick',-13.74,5,1.42,.06,.18,.28)
group='VEHICLES'
chunk='vehicles/maple'
for x,y,col in [(-10,2.84,'rose'),(10,-2.84,'mint'),(-4,-2.84,'glow')]:
 add(col,x,y,.64,3.86,1.65,.66,True)
 add('coal',x,y,1.24,2.48,1.53,.65)
 add(col,x,y,1.6,2.54,1.57,.12)
 for t in [-1,1]:
  for j in [-1,1]:
   add('sky',x+.59*j,y+t*.77,1.25,1.04,.04,.48)
   add('coal',x+1.23*j,y+t*.81,.36,.76,.24,.76,k='post',a=math.pi/2)
   add('cream',x+1.23*j,y+t*.94,.36,.4,.05,.4,k='post',a=math.pi/2)
   add('glow' if j==1 else 'brick',x+j*1.94,y+t*.55,.75,.08,.36,.21)
flush(4)
def marker(key,x,y,name='',category='place'):
 p=world(x,y,0)
 entry=dict(objectId=key,locationId=loc,position=p)
 if name:entry.update(englishName=name,category=category,interactionType='learn',vocabularyId=name.lower().replace(' ','-'))
 data['markers'].append(entry)
 o=obj(key,None,pos(x,y,0),'GAMEPLAY_MARKERS')
 o.empty_display_size=.2
 o.hide_set(True)
 return key
marker('SPAWN_PLAYER',0,1)
marker('INTERACT_MAILBOX',-14,5,'Mailbox','street')
for i in range(7):marker('WAYPOINT_PEDESTRIAN_'+str(i),i*5-15,5.5)
for X,D,loc,title,col,g in sites:
 tag=loc.upper()
 data['doors'].append(dict(trigger=marker('DOOR_'+tag,0,7),entrance=marker('ENTRANCE_'+tag,0,6),exit=marker('EXIT_'+tag,0,8)))
 marker('SPAWN_'+tag,0,9)
 marker('NPC_'+dict(home='RESIDENT',school='TEACHER',cafe='BARISTA',market='CASHIER',diner='SERVER',library='LIBRARIAN')[loc],0,14)
 marker('QUEST_'+tag,0,10)
 if loc!='home':marker('COUNTER_'+tag,0,12)
 if loc not in ['market','library']:marker('SEAT_'+tag,2.9 if loc=='home' else 2.68,9.86 if loc=='home' else 10.34)
 name,x,y=dict(home=('Refrigerator',-2,14),cafe=('Coffee machine',-1,12),market=('Cash register',1,12),school=('Desk',2.68,9),library=('Bookshelf',3,9),diner=('Menu',0,14))[loc]
 marker('INTERACT_'+tag,x,y,name,'furniture' if loc in ['school','library'] else 'daily')
save(5)
s.world=bpy.data.worlds.new('Apricot sky')
s.world.use_nodes=True
sky=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND')
sky.inputs['Color'].default_value=(.48,.73,1,1)
sky.inputs['Strength'].default_value=.85
sun=bpy.data.lights.new('Afternoon','SUN')
sun.energy=3
sun.angle=.15
sun.color=(1,.82,.62)
obj('Afternoon',sun,(0,0,20),'LIGHTING').rotation_euler=(.52,-.43,-.22)
for name,p,target,lens in [('Maple',(10,-4,8),(0,7,3),25),('Street',(-5,1,1.7),(2,8,2.8),22),('Inside',(0,7.4,1.65),(0,13,1.6),21)]:
 cam=obj(name,bpy.data.cameras.new(name),p,'LIGHTING')
 cam.data.lens=lens
 cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
s.camera=groups['LIGHTING'].objects['Maple']
s.render.engine='CYCLES'
s.cycles.samples=5
s.cycles.use_denoising=True
s.render.resolution_x=960
s.render.resolution_y=540
s.render.resolution_percentage=100
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active
  space.shading.color_type='MATERIAL'
  space.overlay.show_overlays=False
  space.region_3d.view_perspective='CAMERA'
bpy.context.view_layer.update()
# Per-face planar coordinates for solid-color materials.
for objects in chunks.values():
 for o in objects:
  mesh=o.data
  uv=mesh.uv_layers.active or mesh.uv_layers.new()
  for face in mesh.polygons:
   axis=max(range(3),key=lambda i:abs(face.normal[i]))
   for index in face.loop_indices:
    point=mesh.vertices[mesh.loops[index].vertex_index].co
    uv.data[index].uv=(point[(axis+1)%3],point[(axis+2)%3])
for path,objects in chunks.items():
 for o in objects:o.select_set(True)
 file=out/(path+'.glb')
 assert 'FINISHED' in bpy.ops.export_scene.gltf(filepath=str(file),use_active_scene=True,use_selection=True,export_format='GLB')
 for o in objects:o.select_set(False)
 pts=[(x,z,-y) for o in objects for x,y,z in o.bound_box]
 data['chunks'].append(dict(locationId=path.split('/')[-1],assetPath='/assets/3d/'+path+'.glb',position=[0]*3,rotation=[0]*3,scale=[1]*3,boundingBox=[[fn(axis) for axis in zip(*pts)] for fn in (min,max)],triangles=sum(len(o.data.loop_triangles) for o in objects)))
(out/'worlds/maple.json').write_text(json.dumps(data,indent=2))
save(6)
print(len(data['chunks']),sum(c['triangles'] for c in data['chunks']))

