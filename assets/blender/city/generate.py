"""Seeded LifeLingo City. Run via Blender 5.2 with this file's path."""
import bpy,bmesh,json,random,math
from pathlib import Path
from mathutils import Vector,Matrix
base=Path(__file__).parent
out=base.parents[2]/'src/fe/public/assets/3d/city'
out.mkdir(exist_ok=True,parents=True)
rng=random.Random(74321)
s=bpy.data.scenes.new('LifeLingo Town')
bpy.context.window.scene=s
groups={}
def collection(key,parent=None):
 c=bpy.data.collections.new(key)
 (groups[parent] if parent else s.collection).children.link(c)
 groups[key]=c
collection('CITY_MASTER')
for key in 'TERRAIN ROAD_NETWORK DISTRICTS BUILDINGS INTERIORS STREET_PROPS VEGETATION VEHICLES NPC_ASSETS COLLIDERS NAVIGATION INTERACTION_POINTS LIGHTING'.split():
 collection(key,'CITY_MASTER')
def place(name,mesh,x,z,side,group,y=0):
 o=bpy.data.objects.new(name,mesh)
 groups[group].objects.link(o)
 o.location=(x,-z,y)
 if side>0:o.rotation_euler.z=math.pi
 return o
# District | counter | role | request | price in cents
catalog="""Food|Bakery|Baker|croissant|325|Fast Food|Cashier|burger|495|Pizza House|Chef|slice|395|Ice Cream Shop|Server|vanilla scoop|320
Market|Convenience Store|Cashier|batteries|350|Clothing Store|Assistant|medium shirt|950|Shoe Store|Salesperson|size eight|0|Bookstore|Bookseller|paperback|600|Electronics Store|Clerk|charger|800
Garden|Flower Shop|Florist|bouquet|920|Pet Shop|Clerk|dog treats|450|Gift Shop|Assistant|gift bag|210|Public Park|Ranger|trail map|0
Civic|Union Bank|Teller|deposit slip|0|Post Office|Postal clerk|stamps|175|Police Station|Officer|report form|0|Information Center|Guide|city map|0
Health|Pharmacy|Clerk|prescription receipt|0|Medical Clinic|Receptionist|appointment|0|Dental Clinic|Scheduler|checkup|0|Barber Shop|Barber|haircut|0
Main Street|Laundry|Attendant|detergent|220|Hotel|Concierge|room key|0|Auto Repair|Mechanic|estimate|0|Gas Station|Attendant|fuel receipt|0
Leisure & Transit|Cinema|Usher|movie ticket|900|Gym|Coach|day pass|550|Bus Stop|Dispatcher|route map|0|Taxi Stand|Dispatcher|fare estimate|0"""
districts=[line.split('|') for line in catalog.splitlines()]
for row in districts:collection(row[0],'DISTRICTS')
world=dict(seed=74321,license='Original LingoLife procedural geometry',size=[192,96],bounds=[-72,-72,120,24],cells=[],nodes=[],sites=[],kit={})
cells=world['cells']
for j in [-1,0]:
 for i in range(-2,3):
  world['nodes'].append(dict(id=f'{i}:{j}',x=i*48+24,z=j*48,links=[f'{a}:{b}' for a,b in [(i-1,j),(i+1,j),(i,j-1),(i,j+1)] if -2<=a<=2 and -1<=b<=0]))
zones=iter([d[0] for d in districts])
for j in [-1,0]:
 for i in range(-1,3):
  zone='Maple Street' if (i,j)==(0,0) else next(zones)
  x,z=i*48,j*48
  cells.append(dict(id=f'{i}:{j}',x=x,z=z,bounds=[x-24,z-24,x+24,z+24],district=zone,nodes=[f'{i-1}:{j}',f'{i}:{j}'],lots=[],props=[],walls=[]))
# Reusable unit primitives in a single vertex-color material per asset.
shapes={}
for kind in ['box','leaf','round']:
 bm=bmesh.new()
 if kind=='box':bmesh.ops.create_cube(bm,size=1)
 elif kind=='leaf':bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.5)
 else:bmesh.ops.create_cone(bm,segments=12,cap_ends=True,radius1=.5,radius2=.5,depth=1)
 bm.verts.index_update()
 shapes[kind]=([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces])
 bm.free()
palette='fff1cf 2a4350 82c3cb d86145 f2ba58 378e80 874833 8fb65d 488557 fb9b7e 526279 c8d8b0 3f5969 c9b099 936779 ffeaa3 6ba7bb'.split()
colors=[tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,) for h in palette]
vertices,faces,values=[],[],[]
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

material=bpy.data.materials.new('City swatches')
material.use_nodes=True
tree=material.node_tree
shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
attr=tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name='Col'
tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
def box(c,x,y,z,w,d,h,kind='box',angle=0):
 p=Vector((x,y,z))
 if kind=='box' and not angle:w,d,h=fit_box(p,w,d,h)
 v,f=shapes[kind]
 offset=len(vertices)
 rot=Matrix.Rotation(angle,3,'X')
 vertices.extend(p+rot@Vector((a*w,b*d,l*h)) for a,b,l in v)
 for polygon in f:
  faces.append([idx+offset for idx in polygon])
  values.extend([colors[c]]*len(polygon))
kit={}
def finish(key):
 mesh=bpy.data.meshes.new(key)
 mesh.from_pydata(vertices,[],faces)
 mesh.update()
 mesh.materials.append(material)
 uv=mesh.uv_layers.new()
 for poly in mesh.polygons:
  axis=max(range(3),key=lambda i:abs(poly.normal[i]))
  for j in poly.loop_indices:
   v=mesh.vertices[mesh.loops[j].vertex_index].co
   uv.data[j].uv=(v[(axis+1)%3],v[(axis+2)%3])
 planes.clear()
 layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
 mesh.color_attributes.active_color=layer
 layer.data.foreach_set('color',[channel for color in values for channel in color])
 kit[key]=mesh
 world['kit'][key]={'triangles':len(mesh.loop_triangles),'url':'/assets/3d/city/'+key+'.glb'}
 o=place(key,mesh,0,0,-1,'BUILDINGS')
 o.select_set(True)
 bpy.context.view_layer.update()
 assert 'FINISHED' in bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),use_selection=True,use_active_scene=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True)
 bpy.data.objects.remove(o,do_unlink=True)
 vertices.clear();faces.clear();values.clear()
def save(name):
 assert 'FINISHED' in bpy.ops.wm.save_as_mainfile(filepath=str(base/(name+'.blend')),copy=True,compress=True)
def instance(key,x,z,side,group,name=None):
 return place(name or key,kit[key],x,z,side,group)
box(11,0,0,-.31,48,48,.4)
box(10,0,0,-.075,40,8,.09)
for t in [-1,1]:
 box(10,t*22,0,-.075,4,48,.09)
 box(13,0,t*5.7,-.055,40,3.4,.11)
 box(13,t*18.75,t*15.7,-.06,2.5,16.6,.12)
 box(0,0,t*4.1,.018,40,.19,.036)
 for k in range(9):
  box(0,t*17.8,k*.85-3.4,-.021,1.48,.39,.018)
 for k in range(5):
  box(0,t*(20.4+.8*k),6,-.021,.4,1.4,.018)
 for k in range(6):
  box(4,t*23.89,8+k*3,-.022,.075,1.8,.016)
  box(4,t*23.89,-8-k*3,-.022,.075,1.8,.016)
for k in range(-5,6):
 for y in [-.105,.105]:box(4,k*3,y,-.02,1.8,.07,.02)
finish('Avenue')
for cell in cells:
 if cell['district']!='Maple Street':instance('Avenue',cell['x'],cell['z'],-1,'ROAD_NETWORK')
for n in world['nodes']:place(n['id'],None,n['x'],n['z'],-1,'NAVIGATION')
save('Town-01-Streets')
for variant in range(3):
 box(6,0,0,1.6,.36,.36,3.3,'round')
 for k in range(5):
  box([7,8,7,4,8][(variant+k)%5] if variant==2 else [7,8][(variant+k)%2],math.cos(k*2)*.65,math.sin(k*2)*.6,2.9+k*.42,2.45,2.5,2.4+variant*.4,'leaf')
 finish('Elm'+str(variant))
box(1,0,0,1.7,.14,.14,3.5,'round')
box(1,0,0,.19,.4,.4,.38,'round')
box(15,0,0,3.63,.45,.45,.6,'round')
box(1,0,0,3.99,.72,.72,.14,'round')
finish('Light')
for t in [-1,1]:
 box(1,t*.77,0,.53,.09,.46,1.04)
for z in [.46,.73,.95]:box(6,0,0 if z<.5 else .18,z,2,.55 if z<.5 else .11,.13)
finish('Bench')
box(16,0,0,-.03,39,15,.12)
for y in [-6,-4,-2]:box(6,0,y,.14,18,1.96,.22)
finish('Harbor')
box(10,0,0,-.026,33,13,.09)
for i in range(11):box(0,-15+i*3,0,.025,.09,6,.012)
finish('Parking')
for n in range(18):
 home=n<4
 high=n>=12
 floors=[1,2,2,3,1,2,3,2,1,3,4,2,5,7,9,12,6,4][n]
 wall=[5,9,13,3,3,5,14,4,16,6,13,5,10,16,1,12,14,0][n]
 w=8.65+(n%4)*.45
 h=4+3*(floors-1)
 top=1 if n%2 else 6
 # Origin is the middle of the front threshold, facade faces local -Y.
 box(13,0,4.8,.01,w,9.6,.08)
 box(wall,0,9.5,2,w,.2,4)
 box(1,1.8,9.67,1.12,1.48,.14,2.24)
 box(4,2.28,9.77,1.14,.12,.12,.08)
 box(10,-2,9.72,.81,1.15,.38,.52)
 box(10,-2,9.71,2.92,1.48,.26,.44)
 for t in [-1,1]:
  for y in [2.12,6.87]:
   box(0,t*(w/2+.024),y,2.1,.13,1.65,1.28)
   box(2,t*(w/2+.103),y,2.11,.048,1.39,1.03)
   box(1,t*(w/2+.13),y,2.12,.046,.077,1.05)
   box(0,t*(w/2+.139),y,1.53,.34,1.73,.12)
 for t in [-1,1]:
  box(wall,t*(w/2-.1),4.7,2,.2,9.4,4)
  box(wall,t*(w/4+.48),0,1.51,w/2-.96,.21,3.02)
  box(0,t*(w/4+.48),-.137,1.7,w/2-1.51,.12,2.03)
  box(1,t*(w/4+.48),-.212,1.71,w/2-1.68,.06,1.83)
  for a in [-1,1]:box(2,t*(w/4+.48)+a*(w/8-.42),-.256,1.71,w/4-.94,.035,1.69)
  box(0,t*.99,-.08,1.48,.16,.37,2.96)
  box(0,t*(w/4+.48),-.24,.67,w/2-1.37,.42,.13)
  if home:box(6,t*(w/2-.44),-1.04,1.37,.15,.15,2.74)
 box(wall,0,0,3.48,w,.24,1.02)
 box(1,0,-.21,3.48,w-.42,.22,.82)
 if home:
  box(0,0,-.59,2.81,w,1.34,.16)
 elif n%3!=1:
  for a in range(13):box(0 if a%2 else [5,3,4][n%3],(a-6)*w/13,-.6,2.8,w/13,1.21,.114,angle=.24)
 else:box(4,0,-.52,2.88,w+.25,1.4,.16)
 box(0,0,4.75,4,w+.24,9.88,.21)
 if floors>1:
  box(wall,0,4.78,(4+h)/2,w,9.5,h-4)
  for k in range(floors-1):
   height=5.45+k*3
   if high:
    for t in [-1,1]:
     box(2 if k%4 else 16,0,4.78+t*4.79,height,w-.32,.13,2.26)
     box(16,t*(w/2+.036),4.78,height,.12,9.09,2.26)
   else:
    for a in range(3):
     x=(a-1)*w*.305
     box(0,x,-.07,height,1.9,.22,2.03)
     box(1,x,-.21,height,1.67,.1,1.81)
     box(2 if (a+k+n)%4 else 15,x,-.277,height,1.48,.06,1.55)
     box(0,x,-.32,height,.07,.08,1.73)
     box(0,x,-.38,height-1.03,2.05,.52,.13)
    if n in [2,3,6,10]:
     box(0,0,-.63,height-1.24,w-.8,1.26,.16)
     for a in range(-5,6):box(1,a*.69,-1.18,height-.79,.056,.056,.82)
     box(1,0,-1.18,height-.36,7.03,.09,.1)
  if high:
   for a in [-2,-1,0,1,2]:
    box(0 if n%2 else 1,a*w*.234,-.124,(4+h)/2,.155,.15,h-4)
 if home:
  for t in [-1,1]:box(top,0,4.8+t*2.58,h+.89,w+.67,5.5,.21,angle=-t*.32)
  box(3,2,6,h+1.36,.83,.8,2.61)
 else:
  box(0,0,4.75,h+.17,w+.46,10,.24)
  box(1,0,4.75,h+.34,w+.19,9.71,.12)
  box(10,1.9,6,h+.91,2.4,2.4,1.04)
  if n==15:
   box(1,0,4.8,h+1.7,5.1,4.6,2.7)
   box(4,0,4.8,h+5,.26,.26,5,'round')
  if n==17:
   for x in [-3.8,-1.57,1.57,3.8]:box(0,x,-1.04,2,.39,.39,4,'round')
   box(0,0,-.67,4.18,w+.44,1.82,.33)
   box(16,0,4.8,h+.48,5,5,4.72,'leaf')
 finish('Facade'+str(n))

for n in range(4):
 box([5,3,14,10][n],0,5.44,.55,4,.85,1.1)
 box(0,0,5.44,1.15,4.16,.98,.12)
 box(1,1,5.38,1.43,.62,.36,.45)
 box(2,1,5.18,1.45,.49,.05,.27)
 box(1,0,9.28,2.13,4.19,.1,1.54)
 for t in [-1,1]:
  for y in [2.2,3.5]:
   box(6,t*3,y,.32,.81,.75,.64)
   box([5,9,4,16][n],t*3,y+.32,.92,.85,.15,.67)
  box(6,t*3.09,8.62,1.24,1.65,.55,2.48)
  for k in range(4):
   box(0,t*3.09,8.22,.29+k*.54,1.72,.38,.081)
   for a in range(5):box([9,2,4,5,0][(a+k+n)%5],t*3.09+(a-2)*.29,8.17,.5+k*.54,.245,.23,.34,'round' if n==1 else 'box')
  box(15,t*2,4,3.83,1.46,.53,.11)
  box(1,t*2,4,3.918,.17,.17,.11)
 finish('Lobby'+str(n))
for n in range(4):
 for t in [-1,1]:
  box(1,t*.137,0,.414,.21,.25,.708)
  box(6,t*.137,-.054,.097,.23,.38,.19)
  box([3,16,5,14][n],t*.323,0,1.06,.146,.25,.47)
  box([13,6,9,13][n],t*.325,0,.76,.145,.23,.22)
  box(1,t*.087,-.209,1.574,.042,.038,.05)
 box([3,16,5,14][n],0,0,1,.51,.35,.69)
 box([13,6,9,13][n],0,0,1.55,.46,.42,.48,'round')
 box(1 if n%2 else 6,0,.018,1.78,.5,.49,.17,'round')
 finish('Host'+str(n))
box(5,0,0,1,.19,.24,2)
box(4,0,0,2,.93,.28,.59)
finish('BusStop')
box(1,0,0,1.47,1.82,.13,2.94)
box(2,0,-.079,1.81,1.61,.042,1.88)
box(4,.49,-.156,1.2,.12,.16,.15)
finish('Door')
def beacon():
 box(0,0,0,3,1.3,1.3,6,'round')
 box(3,0,0,5,1.4,1.4,1.51,'round')
 box(15,0,0,6.55,1.52,1.52,1.11,'round')
 box(1,0,0,7.19,1.88,1.88,.23,'round')
 finish('Beacon')
beacon()
sets={'Residential':[0,1,2,3],'Countryside':[0,1],'Downtown':[12,13,14,15,16],'Technology':[10,12,13,16],'Industry':[4,7,8],'Education':[5,6,10,17],'Healthcare':[8,12,17],'Tourism':[6,10,11,12,13]}
def wall(x,z,w,d):
 cell['walls'].append([round(a,3) for a in [x-w/2,z-d/2,x+w/2,z+d/2]])
def prop(key,x,z,t=-1):
 cell['props'].append([key,x,z,t])
 instance(key,x,z,t,'VEGETATION' if key.startswith('Elm') else 'STREET_PROPS')
def populate(cell):
 x,z=cell['x'],cell['z']
 zone=cell['district']
 if zone=='Maple Street':return
 idx=next(i for i,v in enumerate(districts) if v[0]==zone)
 entries=[districts[idx][i:i+4] for i in range(1,len(districts[idx]),4)]
 for t in [-1,1]:
  for a in [-1,0,1]:
   slot=(0 if t<0 else 3)+a+1
   if slot>=len(entries):
    xx=x+a*12
    prop('Elm'+str(slot%3),xx,z+t*12)
    wall(xx,z+t*12,.46,.46)
    continue
   xx=x+a*12
   front=z+t*8
   live=True
   n=(idx*5+slot*3)%12
   w=8.65+(n%4)*.45
   kind='Facade'+str(n)
   uid='lot-'+str(cell['id'])+'-'+str(a)+'-'+str(t)
   wallStart=len(cell['walls'])
   instance(kind,xx,front,t,zone,uid)
   if live:
    name,role,item,price=entries[slot]
    sid=name.lower().replace(' ','-')
    v=(idx+(t>0))%4
    for sign in [-1,1]:
     wall(xx+sign*(w/2-.1),front+4.78*t,.22,9.62)
     wall(xx+sign*(w/4+.46),front,w/2-.92,.52)
     wall(xx+sign*3,front+2.85*t,.9,2.2)
     wall(xx+sign*3.09,front+8.45*t,1.76,1.07)
    wall(xx,front+9.5*t,w,.23)
    wall(xx,front+5.44*t,4.18,1)
    wall(xx,front+6.49*t,.72,.7)
    host=['Avery','Rowan','Jordan','Riley','Kai','Alex','Sky'][idx]+' '+['Clark','Davis','Wells','Miller','Reed','Nguyen'][slot]
    site=dict(id=sid,name=name,cell=cell['id'],district=zone,role=role,staff=host,item=item,price=int(price),entrance=[xx,front-t],exit=[xx,front+t],desk=[xx,front+4*t],npc=[xx,front+6.49*t],curb=[xx,z+t*4.7],side=t,variant=v,interior='Lobby'+str(v),scenario='request-'+sid,hours='24h',topic=role,vocabulary=[item,'please','thank you'],mission=f'Ask for {item} at {name}.',dialogue=[f'Hi! How can I help?',f'Could I get {item}, please?','Of course. Here you go.'],description=f'Ask the {role.lower()} for {item} at {name}.')
    world['sites'].append(site)
    instance(site['interior'],xx,front,t,'INTERIORS')
    instance('Host'+str(v),*site['npc'],t,'NPC_ASSETS',host)
    place('DESK_'+sid,None,*site['desk'],t,'INTERACTION_POINTS')
   else:
    wall(xx,front+t*4.7,w,9.91)
    prop('Door',xx,front,t)
   cell['lots'].append(dict(id=uid,asset=kind,x=xx,z=front,side=t,width=w,site=sid if live else '',collider=wallStart))
  for offset in [-6,6]:
   prop('Elm'+str(rng.randrange(3)),x+offset,z+t*8.3);wall(x+offset,z+t*8.3,.46,.46)
  prop('Light',x+15,z+t*4.52);wall(x+15,z+t*4.52,.4,.4)
  prop('Bench',x-8,z+t*5.04,t);wall(x-8,z+t*5.04,2,.58)
  if t<0:prop('BusStop',x+8,z-4.73);wall(x+8,z-4.73,.4,.37)
for cell in cells:
 populate(cell)
save('Town-02-Blocks')
# Compact catalog: one shared kit and independent cells.
(out/'index.json').write_text(json.dumps(world,separators=(',',':')))
collection('Maple Street','DISTRICTS')
for entry in json.loads((out.parent/'worlds/maple.json').read_text())['chunks']:
 if 'vehicles/' in entry['assetPath']:continue
 bpy.ops.import_scene.gltf(filepath=str(out.parents[2]/entry['assetPath'].lstrip('/')))
 for o in bpy.context.selected_objects:
  for c in list(o.users_collection):c.objects.unlink(o)
  groups['Maple Street'].objects.link(o)
cam=place('City view',bpy.data.cameras.new('Aerial'),114,151,-1,'LIGHTING',155)
cam.rotation_euler=(Vector((24,24,0))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=248
cam.data.clip_end=1500
s.camera=cam
s.render.engine='BLENDER_WORKBENCH'
s.display.shading.color_type='VERTEX'
s.display.shading.show_shadows=True
s.display.shading.show_cavity=True
s.render.resolution_x=1440
s.render.resolution_y=1050
s.render.resolution_percentage=100
s.render.filepath='//Overview.png'
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':
  a.spaces.active.shading.color_type='VERTEX'
  a.spaces.active.overlay.show_overlays=False
  a.spaces.active.region_3d.view_perspective='CAMERA'
save('Town-03-Complete')
print(len(kit),len(world['sites']),sum(len(c['lots']) for c in cells))



