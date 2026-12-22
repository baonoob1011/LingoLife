"""Run from Blender with runpy.run_path. Town assets are left untouched."""
import bpy, math
from pathlib import Path
out=Path(__file__).resolve().parents[3]/'src/fe/public/assets/3d/resident.glb'
old=bpy.context.window.scene
scene=bpy.data.scenes.new('Resident Studio')
bpy.context.window.scene=scene
verts=[]; faces=[]; colors=[]; weights={}
def shape(b,c,x,y,z,w,d,h,profile=None):
    base=len(verts)
    rings=profile or [(-1,.23),(-.78,.7),(-.25,.98),(.28,1),(.8,.68),(1,.2)]
    for k,(v,r) in enumerate(rings):
        for i in range(12):
            a=i*math.pi/6
            weights.setdefault(b,[]).append(len(verts))
            verts.append((x+w*r*math.cos(a),y+d*r*math.sin(a),z+h*v))
            colors.append(tuple((int(c[j:j+2],16)/255)**2.2 for j in (0,2,4))+(1,))
            p=base+k*12+i;q=base+k*12+(i+1)%12
            if k:faces.append((p-12,q-12,q,p))
    for i in range(1,11):
        faces.append((base,base+i+1,base+i))
        t=len(verts)-12
        faces.append((t,t+i,t+i+1))
skin='dc935f';hair='392735';top='fc783a';jeans='294362';white='fff3d8'
bones={'Body':(0,0,.84),'Head':(0,0,1.36)}
shape('Body',jeans,0,0,.84,.19,.137,.14)
shape('Body',top,0,0,1.1,.223,.153,.275,[(-1,.9),(-.92,.95),(-.5,.83),(.43,1),(.76,.99),(1,.47)])
shape('Body',skin,0,0,1.36,.078,.08,.1)
shape('Body',top,0,0,1.34,.122,.114,.05)
shape('Head',skin,0,-.012,1.55,.183,.173,.211)
shape('Head',hair,0,.027,1.641,.201,.187,.158)
shape('Head',hair,-.064,-.108,1.69,.134,.084,.065)
shape('Head',skin,0,-.18,1.51,.024,.023,.023)
shape('Head','893d39',0,-.164,1.46,.036,.009,.009)
for s,l in [(-1,'L'),(1,'R')]:
    a='Arm'+l;b='Thigh'+l;k='Knee'+l
    x=s*.101;u=s*.244
    bones[a]=(u,0,1.25);bones[b]=(x,0,.82);bones[k]=(x,0,.456)
    shape('Head',skin,s*.18,0,1.52,.03,.031,.051)
    shape('Head',hair,s*.069,-.172,1.551,.017,.012,.029)
    shape('Head',hair,s*.069,-.163,1.604,.033,.01,.009)
    shape('Head',hair,s*.158,-.061,1.625,.036,.054,.085)
    shape(a,skin,u,0,.966,.056,.062,.228)
    shape(a,top,u,0,1.17,.082,.099,.166)
    shape(a,skin,u,-.013,.768,.061,.068,.092)
    shape(b,jeans,x,0,.648,.093,.108,.241)
    shape(k,jeans,x,0,.293,.077,.088,.212)
    shape(k,white,x,-.042,.088,.087,.154,.079)
    shape(k,hair,x,-.042,.022,.087,.15,.022)
arm=bpy.data.armatures.new('Resident')
rig=bpy.data.objects.new('Rig',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for name,p in bones.items():
    bone=arm.edit_bones.new(name)
    bone.head=p;bone.tail=(p[0],p[1],p[2]+.12)
    if name!='Body':bone.parent=arm.edit_bones['Thigh'+name[-1] if name.startswith('Knee') else 'Body']
bpy.ops.object.mode_set(mode='OBJECT')
mesh=bpy.data.meshes.new('Resident')
mesh.from_pydata(verts,[],faces)
attr=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
for i,c in enumerate(colors):attr.data[i].color=c
mesh.materials.append(bpy.data.materials.new("Fabric"))
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    x,y,z=verts[loop.vertex_index]
    uv.data[loop.index].uv=(.5+x+.12*y,.5*z+.06*y)
obj=bpy.data.objects.new('Walker',mesh)
scene.collection.objects.link(obj)
obj.parent=rig
obj.modifiers.new('Skin','ARMATURE').object=rig
for n,ids in weights.items():obj.vertex_groups.new(name=n).add(ids,1,'REPLACE')
assert not mesh.validate() and all(len(v.groups)==1 for v in mesh.vertices)
obj.select_set(True);rig.select_set(True)
assert bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,use_active_scene=True,export_all_vertex_colors=True,export_vertex_color='ACTIVE',export_animations=False)=={'FINISHED'}
print(obj.name,len(verts),out)
bpy.context.window.scene=old


