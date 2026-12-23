import bpy,bmesh,sys
from mathutils import Matrix
from pathlib import Path
sys.path.insert(0,r'C:/Users/ACER/.codex/skills/blender-asset-qa/scripts')
import qa_check
old=bpy.context.window.scene
stage=bpy.data.scenes.new('Maple Cinema')
bpy.context.window.scene=stage
colors={}
def piece(c,x,y,z,w,h,d,r=.015,cylinder=False):
    mesh=bpy.data.meshes.new(name)
    bm=bmesh.new()
    if cylinder:
        bmesh.ops.create_cone(bm,cap_ends=True,segments=16,radius1=w/2,radius2=w/2,depth=h)
    else:
        bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((w,d,h,1)))
    bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(r,min(w,h,d)*.3),segments=2)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    o=bpy.data.objects.new(name,mesh)
    stage.collection.objects.link(o)
    o.location=(x,-z,y)
    if c not in colors:
        m=bpy.data.materials.new('Cinema '+c)
        m.use_nodes=True
        color=tuple((i/255)**2.2 for i in bytes.fromhex(c))+(1,)
        next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=color
        m.diffuse_color=color
        colors[c]=m
    mesh.materials.append(colors[c])
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
red,black,gold='ce2146','211f31','f6be61'
def export():
    bpy.ops.object.join()
    o=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    print(name,str(qa_check.run(objects=[o.name]))[:275])
    bpy.ops.export_scene.gltf(filepath=str(Path(__file__).parent/'public/assets/3d'/(name+'.glb')),use_active_scene=True,use_selection=True,export_yup=True)
    bpy.data.objects.remove(o,do_unlink=True)
try:
    name='Velvet'
    piece(black,0,.2,0,.42,.4,.43)
    piece(red,0,.47,-.04,.67,.18,.61,.08)
    piece('941637',0,.84,.23,.69,.99,.2,.09)
    piece(red,0,.91,.13,.57,.67,.13,.06)
    piece('eb3953',0,1.21,.115,.58,.2,.12,.05)
    for i in [-.396,.396]:
        piece(black,i,.4,0,.12,.65,.63,.04)
        piece('49354a',i,.74,0,.13,.075,.65)
        piece(gold,i,.79,-.21,.115,.03,.115,.01,True)
        piece(black,i,.808,-.21,.085,.012,.085,.005,True)
    export()
    name='Kiosk'
    piece(black,0,.09,0,.8,.18,.52)
    piece('993150',0,1,0,.69,1.8,.35,.07)
    piece(black,0,1.4,.18,.61,.84,.09)
    piece('329599',0,1.48,.23,.51,.55,.02)
    for j in range(3):piece(gold,0,1.6-j*.13,.25,.37,.05,.024)
    piece(black,0,.83,.21,.39,.08,.13)
    piece('fff4dd',0,.81,.27,.2,.11,.036)
    export()
    name='Popper'
    piece(red,0,.12,0,.85,.24,.57)
    for i in [-.38,.38]:
        for j in [-.22,.22]:piece(gold,i,.55,j,.052,.707,.052)
    piece(red,0,.96,0,.89,.2,.6)
    piece(gold,0,.85,0,.902,.04,.617)
    piece(black,0,.72,0,.39,.283,.39,.02,True)
    piece(gold,0,.31,0,.772,.169,.481)
    for i in range(7):
        for j in range(4):piece('ffe298',(i-3)*.104,.4+.02*((i+j)%3),(j-1.5)*.105,.101,.12,.102,.04)
    export()
finally:
    bpy.context.window.scene=old
    bpy.data.scenes.remove(stage)
