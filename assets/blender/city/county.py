"""Build an isolated visual belt around the aligned street graph (Blender background)."""
import bpy
import json
import math
import random
from pathlib import Path
from mathutils import Vector

base=Path(__file__).resolve().parent
root=base.parents[2]
out=root/'src/fe/public/assets/3d/environment'
out.mkdir(exist_ok=True)
views=root/'docs/world/boundary'
views.mkdir(exist_ok=True)
city=json.loads((out.parent/'city/index.json').read_text())
left,north,right,south=city['bounds']
cx,cz=(left+right)/2,(north+south)/2
xs=sorted({n['x'] for n in city['nodes']})
zs=sorted({n['z'] for n in city['nodes']})
r=city['grid']['radius']
rng=random.Random(731)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='Maple County'
mat=bpy.data.materials.new('County swatches')
mat.use_nodes=True
tree=mat.node_tree
color=tree.nodes.new('ShaderNodeVertexColor')
color.layer_name='Col'
shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
shader.inputs['Roughness'].default_value=.96
tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
verts,faces,colors=[],[],[]
manifest=dict(bounds=city['bounds'],connections=[],trees=[])
def face(points,c):
    start=len(verts)
    verts.extend((x,-z,h) for x,z,h in points)
    faces.append(tuple(range(start,len(verts))))
    colors.extend((tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,))*len(points))
def quad(x,z,w,d,y,c):
    a,b=x-w/2,x+w/2
    u,v=z-d/2,z+d/2
    face([(a,v,y),(b,v,y),(b,u,y),(a,u,y)],c)
def box(x,z,w,d,b,h,c,top=None):
    a,k=x-w/2,x+w/2
    u,v=z-d/2,z+d/2
    ring=[(a,v),(k,v),(k,u),(a,u)]
    for i,(p,q) in enumerate(ring):
        m,n=ring[(i+1)%4]
        face([(p,q,b),(m,n,b),(m,n,b+h),(p,q,b+h)],c)
    quad(x,z,w,d,b+h,top or c)
def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    assert not mesh.validate(),name
    mesh.materials.append(mat)
    layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
    layer.data.foreach_set('color',colors)
    o=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(o)
    verts.clear();faces.clear();colors.clear()
    return o

pave='d7bf9b'
road='475462'
white='fff4d6'
gold='ffbf32'
iron='394759'
grass='80ad69'
def tree_at(x,z,size):
    manifest['trees'].append([round(x,2),round(z,2),round(size,2)])
def crown(x,z,h,w,height,c,n=7):
    rings=[]
    for k,(scale,y) in enumerate([(.52,0),(1,.37),(.77,.78),(.28,1)]):
        rings.append([(x+w*scale*math.cos(i*math.tau/n+k*.24),z-w*scale*math.sin(i*math.tau/n+k*.24),h+height*y) for i in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):face([a[i-1],a[i],b[i],b[i-1]],c)
    face(rings[-1],c)
    face(rings[0][::-1],c)
def oak(detail):
    box(0,0,.36,.36,0,3.4,'805038')
    if detail:
        crown(-.73,0,2,1.65,3,'488257')
        crown(.83,.23,2.46,1.51,2.68,'71a34d')
        crown(0,-.28,3.3,1.68,3.1,'569449')
    else:crown(0,0,2,2.1,4,'508654',5)

# Soil covers every seam beneath the roads. The playable surface stays untouched.
quad(cx,cz,780,780,-.13,'779660')
for i in range(2):
    distance=197+i*39
    count=96
    ridge=[]
    for j in range(count):
        t=j*math.tau/count
        radius=distance+rng.uniform(-10,12)
        h=16+i*15+10*math.sin(5*t+i)+rng.uniform(2,11)
        ridge.append([(cx+radius*k*math.cos(t),cz+radius*k*math.sin(t),y) for k,y in [(.89,-.4),(1,h),(1.34,-.4)]])
    for j,a in enumerate(ridge):
        b=ridge[j-1]
        for q in range(2):
            face([b[q],a[q],a[q+1],b[q+1]],['558771','5a7790'][i])
finish('Foothills')
# Perimeter roads are split at every crossing. Local u follows the route.
def local(x,z,dx,dz):
    def rect(u,v,length,width,b,h,c):
        a=x+dx*u-dz*v
        t=z+dz*u+dx*v
        w,d=(length,width) if dx else (width,length)
        if h:box(a,t,w,d,b,h,c)
        else:quad(a,t,w,d,b,c)
    return rect

lights=[]
def lamp(f,u,v):
    sign=1 if v>0 else -1
    f(u,v,.14,.14,0,5.1,iron)
    f(u,v-sign*.65,.12,1.42,5,.12,iron)
    f(u,v-sign*1.23,.37,.71,4.83,.18,'ffe2a0')
    lights.append((f,u,v-sign*1.23))
def gate(f):
    for t in (-1,1):
        f(.11,t*1.69,.24,3.32,-.03,.38,'969a99')
        f(.11,t*1.69,.17,3.32,.35,.42,'ebe1c9')
        for k in range(4):f(-.002,t*(.45+k*.78),.07,.44,.44,.26,'e46c29')
        f(.1,t*3.12,.15,.15,.76,.32,iron)
        f(.1,t*3.12,.24,.24,1.08,.22,gold)
    f(.12,0,.09,.09,.75,.83,iron)
    f(.12,0,.12,.89,1.21,.67,'bf3527')
    f(.044,0,.04,.61,1.48,.14,white)

def extension(x,z,dx,dz,start,district):
    f=local(x,z,dx,dz)
    end=54
    manifest['connections'].append(dict(id=district,origin=[x,z],direction=[dx,dz],length=end))
    gate(f)
    if district in ('Airport','Downtown','Shopping'):
        # A local rail viaduct crosses the road, clear of the 6.8 m carriageway.
        for t in (-1,1):
            f(18,t*4.85,2.1,.82,0,5.24,'9d9e96')
            f(18,t*4.85,2.6,1.45,4.55,.72,iron)
        f(18,0,4.8,21,5.25,.88,'9d9e96')
        for u in (15.7,20.3):
            for h in (6.3,6.81):f(u,0,.09,21,h,.12,iron)
            for j in range(-10,11,2):f(u,j,.1,.11,6.07,.85,iron)
        f(15.55,0,.16,5.3,5.19,1.48,'216856')
        for t in (-1,1):
            f(15.45,1.98*t,.085,.09,5.48,.85,white)
            for j in range(4):f(15.45,(1.98+.085*j)*t,.085,.13,6.22-.09*j,.11,white)
        for j in range(4):f(15.45,(-1.98+.085*j),.085,.13,6.22-.09*j,.11,white)
    if district in ('Residential','North Park','University'):
        for t in (-1,1):
            for j in range(15):f(9+j*.68,5.56*t,.31,.1,0,1.07,'e5d4ad')
            for h in (.25,.83):f(13.8,5.55*t,10,.12,h,.1,'eee0c6')
    f((end+start)/2,0,end-start,2*r,-.025,0,road)
    for t in (-1,1):
        f((end+start)/2,t*.105,end-start,.085,-.008,0,gold)
        f((end+start)/2,t*(r+1),end-start,2,-.12,.12,pave)
        f((end+start)/2,t*(r+.07),end-start,.13,0,.012,white)
        for u in (7,20,33,46):
            lamp(f,u,t*4.04)
            v=t*6.65
            tree_at(x+dx*u-dz*v,z+dz*u+dx*v,rng.uniform(.83,1.26))
        for u in (12,31,48):
            f(u,t*7,6.2,2.6,-.08,1.07,'507a45')
    f(5,4.34,.16,.16,0,3.84,iron)
    f(5,4.34,.38,.51,2.8,1.32,iron)
    for i,c in enumerate(('253933','443d33','dd4b32')):
        f(4.79,4.34,.06,.25,2.94+i*.39,.26,c)
    for u in (10,28,45):
        f(u,-5,.2,.2,0,7,'77533e')
        f(u,-5,.16,2.2,6.52,.14,'604431')
        if u<45:f(u+(9 if u==10 else 8.5),-5,18 if u==10 else 17,.035,6.8,.035,iron)

# Finish the missing half lanes along the west and east edges.
for x,t,names in [(left,-1,['University','West Hills']),(right,1,['Downtown','Business'])]:
    quad(x+t*r/2,cz,r,south-north,-.025,road)
    for z,name in zip(zs,names):
        extension(x,z,t,0,r,name)
    for a,b in [(north,zs[0]-r),(zs[0]+r,zs[1]-r),(zs[1]+r,south)]:
        mid=(a+b)/2
        box(x+t*(r+1),mid,2,b-a,-.12,.12,pave)
        box(x+t*(r+.06),mid,.12,b-a,0,.012,white)
        # Steel median separates the playable lane from the outer lane.
        for h in (.38,.85):box(x+t*.07,mid,.12,b-a,h,.13,'a8b9b9')
        count=math.ceil((b-a)/2.6)
        for j in range(count):
            box(x+t*.07,a+(j+.5)*(b-a)/count,.16,.16,-.03,1.04,iron)
        for j in range(2,int(b-a),6):
            tree_at(x+t*6.7,a+j,1.15)
            crown(x+t*6.7,a+j+2,-.1,1.42,1.4,'599743',6)

for z,t,names in [(north,-1,['North Park','Airport','Medical']),(south,1,['Residential','Shopping','Arts'])]:
    for x,name in zip(xs,names):extension(x,z,0,t,0,name)
    for a,b in zip(xs,xs[1:]):
        width=b-a-2*r
        mid=(a+b)/2
        box(mid,z+t*.16,width,.32,-.1,.45,'9d8266')
        box(mid,z+t*.16,width,.24,.35,.66,'527e45')
        for i in range(3,int(width),5):tree_at(a+r+i,z+t*2.8,1)
# Cross streets receive all ten continuations. Each end meets a T or a bend.
for z in (north-54-r,south+54+r):
    quad(cx,z,right-left+108+4*r,2*r,-.025,road)
    quad(cx,z,right-left+108, .13,-.008,gold)
for x in (left-54-r,right+54+r):
    quad(x,cz,2*r,south-north+108,-.025,road)
    quad(x,cz,.13,south-north+108,-.008,gold)
finish('Extensions')
for f,u,v in lights:
    f(u,v,.41,.76,4.76,.12,'ffdb88')
finish('Lanterns')
lit=[]

def house(x,z,w,d,floors,style):
    h=floors*3.16
    wall=rng.choice(['c26852','ebb881','e3dbbb','c2cfca','d68c6d','9faeb6'])
    roof=rng.choice(['475664','6e4c48','405267'])
    box(x,z,w,d,-.15,h+.15,wall)
    box(x,z,w+.4,d+.4,h,.24,roof)
    if style==0:
        a,b=x-w/2-.24,x+w/2+.24
        u,v=z-d/2-.24,z+d/2+.24
        y=h+.22
        face([(a,v,y),(b,v,y),(b,z,y+2),(a,z,y+2)],roof)
        face([(a,z,y+2),(b,z,y+2),(b,u,y),(a,u,y)],roof)
        face([(a,u,y),(a,v,y),(a,z,y+2)],wall)
        face([(b,v,y),(b,u,y),(b,z,y+2)],wall)
        box(x+w*.31,z,1,1,h,2.68,wall)
    else:
        box(x-1,z,3,2,h+.24,1.27,roof)
    for dx,dz,span,depth in [(0,1,w,d),(0,-1,w,d),(1,0,d,w),(-1,0,d,w)]:
        f=local(x,z,dx,dz)
        if style==2 and floors>2:
            for i in range(floors):
                f(depth/2+.035,0,.09,span-.72,1.01+i*3.16,1.59,'45697a')
            continue
        for i in range(floors):
            for j in (-1,0,1):
                door=i==0 and j==0
                y=0 if door else 1+i*3.16
                f(depth/2+.03,j*span*.3,.075,1.56,y,2.35 if door else 1.46,roof if door else '476571')
                f(depth/2+.08,j*span*.3,.17,1.86,y+(2.36 if door else 1.46),.13,white)
        if style==1:f(depth/2+.41,0,.89,span*.8,2.64,.24,'387467')
    quad(x+.36,z+.47,w+1,d+1,-.067,'5e804f')

# Separate blocks between the outgoing streets, with variable setbacks.
for sx in (-1,1):
    for sz in (-1,1):
        x=(left if sx<0 else right)+sx*28.5
        z=(north if sz<0 else south)+sz*27
        for i in (-12,3,16):
            for j in (-13,2,15):
                if i==3 and j==2:continue
                house(x+i,z+j,10,9,rng.randint(2,5),rng.choice([1,2]))
        for j in range(8):tree_at(x+rng.uniform(-6,6),z+rng.uniform(-6,6),1.2)
    for i in (14,29,44):
        house((left if sx<0 else right)+sx*i,cz,10,11,rng.randint(2,4),1)
    for edge in (left,right):
        if (edge-cx)*sx<0:continue
        for z in (north+8,south-8):
            for u in (14,29,44):house(edge+sx*u,z,9,7,rng.randint(1,2),0)
    finish('West blocks' if sx<0 else 'East blocks')

for sz in (-1,1):
    edge=north if sz<0 else south
    for x in (0,47.6):
        for i in (-10,8):
            for j in (13,29,44):
                house(x+i,edge+sz*j,11,10,rng.randint(1,3),0 if j!=44 else 1)
                tree_at(x+i+6.7,edge+sz*j,1.23)
        for j in range(7):tree_at(x-1,edge+sz*(6+6*j),rng.uniform(.68,1.05))
    finish('North blocks' if sz<0 else 'South blocks')

for sector in range(8):
    for j in range(7):
        angle=math.tau*(sector+j/7)/8
        distance=rng.uniform(115,135)
        # Keep the belt outside the rectangular ring road.
        x=cx+math.cos(angle)*distance*1.21
        z=cz+math.sin(angle)*distance*1.1
        w=rng.uniform(9,15)
        d=rng.uniform(10,14)
        h=rng.uniform(15,36)+(18 if sector in (0,6,7) else 0)
        c=rng.choice(['647e93','929eab','638693','8b7c78','647287'])
        box(x,z,w,d,-.2,h,c)
        box(x,z,w*.76,d*.77,h-.2,3.1,c)
        if j%3==0:box(x,z,.43,.43,h+2.9,6,iron)
        for i in range(3,int(h)-2,4):
            pane='587180' if j%2 else 'adc4c8'
            a=1 if x>cx else -1
            b=1 if z>cz else -1
            box(x-a*w/2,z,.16,d-.9,i,1.68,pane)
            box(x,z-b*d/2,w-.9,.16,i,1.68,pane)
            if (i+j)%3!=0:
                lit.append((x+math.sin(i)*w*.24,z-b*(d/2+.12),i+.26))
    for j in range(38):
        t=math.tau*(sector+rng.random())/8
        dist=rng.uniform(1,1.15)
        tree_at(cx+math.cos(t)*149*dist,cz+math.sin(t)*129*dist,rng.uniform(1,2.6))
    finish('Skyline '+str(sector))
for i in range(4):
    for j in range(20):
        t=math.tau*(i+j/20)/4
        tree_at(cx+math.cos(t)*171,cz+math.sin(t)*154,2.6)
for x,z,h in lit:box(x,z,2.7,.09,h,1.13,'ffd799')
finish('Office lights')
oak(True)
near=finish('Maple near')
oak(False)
far=finish('Maple distant')
for obj in scene.objects:obj.select_set(True)
assert bpy.ops.export_scene.gltf(filepath=str(out/'County.glb'),use_selection=True,use_active_scene=True,export_vertex_color='ACTIVE',export_animations=False)=={'FINISHED'}
(out/'county.json').write_text(json.dumps(manifest,indent=2))
near.hide_render=far.hide_render=True
for x,z,size in manifest['trees']:
    tree=bpy.data.objects.new('Maple grove',near.data if math.hypot(x-cx,z-cz)<85 else far.data)
    scene.collection.objects.link(tree)
    tree.location=(x,-z,-.15)
    tree.scale=(size,)*3
bpy.ops.import_scene.gltf(filepath=str(out.parent/'city/Streets.glb'))
cam=bpy.data.objects.new('Pedestrian',bpy.data.cameras.new('County view'))
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.lens=20
cam.data.clip_end=500
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.color_type='VERTEX'
scene.display.shading.show_cavity=True
scene.render.resolution_x=640
scene.render.resolution_y=360
scene.render.resolution_percentage=100
for point in manifest['connections']:
    x,z=point['origin']
    a,b=point['direction']
    cam.location=(x-6*a,-z+6*b,1.62)
    cam.rotation_euler=Vector((a,-b,.08)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(views/(point['id']+'.png'))
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(base/'County.blend'),compress=True)

