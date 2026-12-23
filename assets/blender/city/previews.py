"""Build the street LODs with Blender -b --factory-startup -P previews.py."""
import bpy
import sys
import json
import math
from pathlib import Path
from functools import lru_cache
from mathutils import Vector

base = Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0, str(base))
import services as s

out = s.out.parent / 'previews'
out.mkdir(exist_ok=True)
views = s.root / 'docs/world/windows'
views.mkdir(exist_ok=True)
manifest = {}
lots = {f['id']: f for f in s.city['footprints']}
sites = {p['id']: p for p in s.city['sites']}
bpy.ops.wm.read_factory_settings(use_empty=True)

@lru_cache(None)
def lightweight(w,d,h,style):
    if style == 'box':
        return ([(x*w/2,y*d/2,z*h/2) for z in (-1,1) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]],
                [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    if style=='fruit' and w<.3:
        return ([(w/2,0,0),(0,d/2,0),(-w/2,0,0),(0,-d/2,0),(0,0,h/2),(0,0,-h/2)],
                [(i,(i+1)%4,4) for i in range(4)]+[((i+1)%4,i,5) for i in range(4)])
    n = 5 if w<.36 else 8
    rings = [(-.5,.45),(0,1),(.5,.45)] if style=='fruit' else [(-.5,1),(.5,.65 if style=='shade' else 1)]
    verts = [(math.cos(i*math.tau/n)*w*r/2,math.sin(i*math.tau/n)*d*r/2,h*z) for z,r in rings for i in range(n)]
    faces = [list(reversed(range(n))),list(range(len(verts)-n,len(verts)))]
    for j in range(len(rings)-1):
        for i in range(n):
            a,b=j*n+i,j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    return verts,faces

box = s.box
def display(x,y,z,w,d,h,c,style='box',group='Furniture'):
    if group=='Doors' or y<0 :
        return
    if group=='Architecture' and abs(x)>5.6 and c==s.sky:c='769995'
    if group=='Lighting':
        z-=.32
    if group=='Architecture' and z<0 and h>.2:return
    if group=='Architecture' and z<0:h=.08;z=-.04
    if group=='Architecture' and z==2:h=4
    box(x,y,z,w,d,h,c,style,group)

def ground_shadow(x,y,w,d,h=1):
    box(x,y,.035,w*1.04,d*1.04,.009,'886749' if s.key not in s.clinical|s.studio else '677579','round')

def props(key):
    if key=='cafe':
        box(-3,3.6,.42,2.7,.95,.75,s.sea)
        box(-3,4,1,2.7,.2,.77,s.sea)
        for x in (-4.2,-1.8):box(x,3.6,.72,.24,.92,.58,s.sea)
        s.plant(1.92,2)
    if key in ('cafe','bakery'):
        x=2.95 if key=='cafe' else 2.6
        s.table(x,2.43,2.2,1,.92)
        for z in (1,1.42,1.84):
            box(x,2.43,z,2.26,1.04,.068,s.gold if z>1.8 else s.dark)
            if z<1.8:
                for i in range(4):
                    for j in (-1,0,1):
                        box(x-.75+i*.5+j*.12,2.4+.07*abs(j),z+.15,.21,.4-.14*abs(j),.22,s.gold,'fruit')
        for a in (-1,1):
            for b in (-.45,.45):box(x+a,2.43+b,1.42,.045,.045,.9,s.gold)
        box(x,1.935,1.62,1.96,.022,.32,s.dark)
        s.label('PASTRIES   $3',x,1.92,1.62,.19)
    if key=='market':
        for i in range(4):
            box(-1.75,3.4,.19+i*.19,.96,.68,.36,s.red)
            box(-1.75,3.4,.38+i*.19,1,.73,.07,s.ink)
        box(3.6,2,2.13,2.15,.1,.54,s.red)
        s.label('SALE   $1 / lb',3.6,1.93,2.13,.26)
    if key=='clothing-store':
        for x in (-3.5,3.5):
            for a in (-1,1):
                box(x+a*.17,1.58,.49,.19,.22,.95,s.cream)
                box(x+a*.45,1.58,1.17,.16,.22,.64,s.cream)
                box(x+a*.17,1.48,.12,.25,.4,.19,s.ink,'fruit')
            box(x,1.58,1.22,.83,.43,.86,s.red if x<0 else s.sea,'shade')
            box(x,1.58,1.87,.4,.38,.47,s.cream,'fruit')
        box(2,2,1.7,1.6,.08,.52,s.red)
        s.label('30% OFF',2,1.94,1.7,.24)
    if key in ('union-bank','barber-shop','bookstore','pharmacy'):
        for x in (2.5,3.6,4.7):s.chair(x,1.55)
    if key in ('gym','barber-shop','clothing-store'):
        box(-3.5,11.53,1.74,3.6,.1,2.12,s.sky)
    if key=='hotel':
        box(3.75,2.6,.43,3,1,.72,s.red)
        box(3.75,3,1,3,.24,.82,s.red)
    if key=='diner':
        box(-3.4,10,1.85,3.7,.12,.85,s.ink)
        s.label('ALL DAY  /  $9',-3.4,9.92,1.85,.29)
        for x in (-3.75,3.75):
            for i in (-1,1):box(x+i*.8,2.5,.94,.36,.36,.2,s.gold,'fruit')

def showcase(key):
    # Coordinates in meters behind the storefront, independent of room compression.
    def item(x,y,z,w,d,h,c,shape='box'):
        box(x/sx,(y-inset)/sy,(z-.065)/.87,w/sx,d/sy,h/.87,c,shape)
    for sign in (-1,1):
        x=sign*(f['width']/4+.32)
        y=1
        if key=='post-office':
            for i in (-1,1):
                item(x+i*.41,y,1.22,.76,.51,.56,s.oak)
                item(x+i*.41,y,1.22,.12,.52,.58,s.cream)
                item(x+i*.41+.18,y-.27,1.34,.18,.04,.12,s.white)
            item(x,y,1.71,1.02,.51,.41,s.cream)
            item(x,y,1.71,.14,.53,.44,s.red)
        elif key=='hotel':
            item(x,y,1.25,1.36,.63,.63,s.dark)
            for t in (-1,1):item(x+t*.42,y,1.25,.09,.65,.65,s.gold)
            item(x,y,1.65,.44,.12,.17,s.gold)
            item(x,y,1.91,.94,.29,.36,s.red)
        elif key=='police-station':
            item(x,y,1.48,1.75,.08,1.06,s.ink)
            item(x,y-.08,1.7,.44,.08,.42,s.gold,'fruit')
            s.label('REPORTS' if sign<0 else 'HELP DESK',x/sx,(y-.15-inset)/sy,1.35,.23/sx)
        elif key=='information-center':
            item(x,y,1.55,1.58,.1,1.22,s.sea)
            for i in range(4):
                item(x-.54+i*.36,y-.07,1.55,.035,.04,1.12,s.cream)
                item(x,y-.09,1.12+i*.28,1.45,.04,.035,s.cream)
            item(x+sign*.17,y-.16,1.69,.23,.11,.23,s.red,'fruit')
        elif key=='gas-station':
            item(x,y,1.49,1.65,.13,1,s.ink)
            s.label('FUEL',x/sx,(.91-inset)/sy,1.92,.29/sx)
            s.label('87   91   93',x/sx,(.91-inset)/sy,1.51,.21/sx)
        elif key=='auto-repair':
            for i in range(3):
                item(x,y,1.12+i*.35,1.23,.72,.32,s.ink,'round')
                item(x,y,1.12+i*.35,1.24,.73,.034,s.dark,'round')
        elif key=='barber-shop':
            for i in range(9):item(x,y,1+i*.12,.28,.28,.12,[s.red,s.white,s.sea][i%3],'round')
            item(x,y,2.09,.33,.33,.17,s.gold,'fruit')
            for t in (-1,1):
                item(x+t*.53,y,1.18,.21,.2,.47,s.sea,'round')
                item(x+t*.53,y,1.49,.09,.1,.16,s.gold)
        elif key=='fast-food':
            for i in (-1,1):
                for j,c in enumerate((s.gold,s.dark,s.green,s.red,s.gold)):
                    item(x+i*.4,y,1.04+j*.115,.75,.59,.22 if j in (0,4) else .12,c,'fruit' if j in (0,4) else 'round')
        elif key=='pet-shop':
            item(x,y,1.44,1.62,.52,1,s.sky)
            for i in range(4):item(x-.57+i*.38,y-.27,1.45+.21*math.sin(i*2),.35,.11,.23,s.palette[i],'fruit')
            item(x,y,1.99,1.7,.58,.11,s.ink)
        elif key in ('medical-clinic','pharmacy','dental-clinic'):
            if sign<0:
                for w,h in [(.92,.28),(.28,.92)]:
                    item(x,y,1.52,w,.09,h,s.sea)
            else:
                for i in range(5):
                    a=x+.31*(i-2)
                    item(a,y,1.24,.24,.24,.61,s.cream,'round')
                    item(a,y,1.56,.25,.25,.09,s.sea,'round')
                    item(a,y,1.27,.25,.25,.19,s.red,'round')
        elif key=='clothing-store':
            item(x,y,1.35,.57,.36,.82,s.cream,'shade')
            item(x,y,1.96,.33,.29,.44,s.cream,'fruit')
            item(x,y,1.43,.74,.45,.64,s.red if sign>0 else s.sea,'shade')
            for t in (-1,1):
                item(x+t*.43,y,1.55,.23,.37,.31,s.red if sign>0 else s.sea)
        elif key=='bookstore':
            for i in range(10):
                h=.47+.12*(i%3)
                item(x+.16*(i-4.5),y,.94+h/2,.14,.44,h,s.palette[(i+sign)%8])
                item(x+.16*(i-4.5),y,1.1,.145,.45,.04,s.cream)
        elif key=='shoe-store':
            for i in (-1,0,1):
                a=x+i*.56
                item(a,y,1.02,.44,.65,.16,s.cream,'fruit')
                item(a,y+.07,1.17,.41,.56,.33,s.palette[i+2],'fruit')
        elif key in ('laundry','convenience-store'):
            for i in range(5):
                a=x+.32*(i-2)
                item(a,y,1.22,.25,.29,.52,s.palette[i],'round')
                item(a,y,1.56,.13,.14,.16,s.cream,'round')
                item(a,y,1.64,.23,.14,.08,s.ink)
        elif key=='gym':
            for i in (-1,1):
                a=x+i*.45
                item(a,y,1.22,.85,.11,.11,s.cream)
                for j in (-1,1):item(a+j*.26,y,1.22,.27,.53,.56,s.ink,'fruit')
        elif key in ('cinema','ice-cream-shop'):
            for i in (-1,0,1):
                a=x+i*.54
                item(a,y,1.19,.39,.38,.49,s.red,'round')
                item(a,y,1.19,.4,.39,.11,s.cream,'round')
                item(a,y,1.47,.47,.45,.32,s.gold if key!='ice-cream-shop' else s.palette[i+2],'fruit')
        elif key=='gift-shop':
            for i in (-1,0,1):
                a=x+i*.56
                item(a,y,1.2,.51,.45,.52,s.palette[i+2])
                item(a,y,1.2,.11,.48,.56,s.gold)
                item(a,y,1.46,.55,.51,.07,s.cream)
        elif key in ('bus-stop','taxi-stand','union-bank','electronics-store'):
            item(x,y,1.46,1.52,.24,.94,s.ink)
            item(x,.86,1.46,1.39,.08,.81,s.sea)
            title={'union-bank':'ATM','bus-stop':'ROUTE 2','taxi-stand':'TAXI','electronics-store':'4K   UHD'}[key]
            s.label(title,x/sx,(.79-inset)/sy,1.62,.28/sx)
        elif key=='pizza-house':
            for i in (-1,1):
                item(x+i*.45,y,1.03,.78,.63,.13,s.gold,'round')
                for j in (-1,0,1):item(x+i*.45+j*.19,y,1.13,.18,.18,.09,s.red,'round')
        elif key=='bakery':
            for i in (-1,0,1):
                item(x+i*.54,y,1.12,.5,.53,.34,s.gold,'fruit')
            for j in (-1,1):item(x+j*.84,y,1.31,.05,.05,.77,s.gold)
            item(x,y,1.7,1.8,.72,.07,s.dark)

def prepare_shell(key):
    # Preserve historic GLBs. Replace only the generic merchandise above each sill.
    lot=next(l for cell in s.city['cells'] for l in cell['lots'] if l['site']==key)
    source=s.city['kit'][lot['asset']]['url']
    bpy.ops.import_scene.gltf(filepath=str(s.root/'src/fe/public'/source.lstrip('/')))
    shell=bpy.context.selected_objects[0]
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(shell.data)
    old=[v for v in bm.verts if .57<v.co.y<1.44 and .95<v.co.z<1.89 and 1.22<abs(v.co.x)<f['width']/2-.36]
    assert old,(key,source)
    bmesh.ops.delete(bm,geom=old,context='VERTS')
    bm.to_mesh(shell.data)
    bm.free()
    shell.name=key+' original facade'
    asset=key+'-exterior.glb'
    bpy.ops.export_scene.gltf(filepath=str(out/asset),use_selection=True,use_active_scene=True,export_vertex_color='ACTIVE',export_animations=False)
    shell.select_set(False)
    return '/assets/3d/previews/'+asset

def letters():
    bpy.context.view_layer.update()
    for obj in scene.objects:
        if obj.type=='FONT':
            obj.data.resolution_u=2
            obj.data.extrude=0
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    for o in list(scene.objects):
        if o.type!='FONT':continue
        if o.data.body!='EXIT':
            obj=o.evaluated_get(deps)
            m=obj.to_mesh()
            start=len(verts)
            verts.extend(tuple(o.matrix_world@v.co) for v in m.vertices)
            for p in m.polygons:
                faces.append([start+i for i in p.vertices])
                colors.extend([1,.93,.69,1]*len(p.vertices))
            obj.to_mesh_clear()
        bpy.data.objects.remove(o,do_unlink=True)

s.box=display
s.solid=ground_shadow
s.shape=lightweight
s.letter=bpy.data.materials.new('Window type')
mat=bpy.data.materials.new('Window baked light')
mat.use_nodes=True
tree=mat.node_tree
attr=tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name='Col'
shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
for key,name,role,layout,depth,accent,width in s.catalog:
    s.key,s.name,s.accent=key,name,accent
    f=lots[key]
    scene=bpy.data.scenes.new(name+' window')
    bpy.context.window.scene=scene
    exterior=None
    if key in sites and key not in ('flower-shop','public-park'):
        exterior=prepare_shell(key)
    s.collections={'Props':scene.collection}
    s.parts={}
    s.architecture()
    if width:s.counter(0,depth,width)
    layout()
    props(key)
    inset=1.46 if key in sites else .28
    # Footprints include window trim. Reserve 22 cm for trim, 20 cm
    # for masonry and 4 cm clearance per side. Include both preview walls.
    inner_width=f['width']-2*(.22+.20+.04)
    sx=inner_width/12.4
    sy=(min(8.45,abs(f['rear']-f['z'])-.52)-inset)/12
    if exterior:showcase(key)
    verts,faces,colors=[],[],[]
    for pts,polys,rgba in s.parts.values():
        start=len(verts)
        verts.extend(pts)
        faces.extend([i+start for i in p] for p in polys)
        colors.extend(rgba)
    letters()
    mesh=bpy.data.meshes.new(name+' street LOD')
    assert max(abs(x*sx) for x,y,z in verts) <= inner_width/2+.001,key
    mesh.from_pydata([(x*sx,y*sy+inset,z*.87+.065) for x,y,z in verts],[],faces)
    mesh.materials.append(mat)
    layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
    # Bake warm overhead light, corner falloff and directional shading into vertex colors.
    for poly in mesh.polygons:
        light=.79+.21*poly.normal.z-.15*poly.normal.y
        for i in poly.loop_indices:
            x,y,z=verts[mesh.loops[i].vertex_index]
            ao=1-.16*(abs(x)/6)**4-.09*max(0,1-z)
            for k,tint in enumerate((1.13,1.02,.88)):
                colors[4*i+k]*=light*ao*tint
    layer.data.foreach_set('color',colors)
    o=s.link('Props',name+' street preview',mesh,(0,0,0))
    o.select_set(True)
    assert bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),use_active_scene=True,use_selection=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_normals=False,export_animations=False)=={'FINISHED'}
    manifest[key]=dict(exterior=exterior,asset='/assets/3d/previews/'+key+'.glb',staffDepth=inset+(depth+1.15)*sy,triangles=sum(len(p)-2 for p in faces))
    if key in ('cafe','market','bakery','union-bank'):
        cam=s.link('Props','Pavement',bpy.data.cameras.new(name),(0,-3,1.62))
        scene.camera=cam
        scene.render.engine='BLENDER_WORKBENCH'
        scene.display.shading.color_type='VERTEX'
        scene.display.shading.show_cavity=True
        scene.render.resolution_x=620
        scene.render.resolution_y=340
        scene.render.resolution_percentage=100
        cam.data.lens=24
        for i,x in enumerate([0,3]):
            cam.location.x=x
            cam.rotation_euler=(Vector((0,4,1.4))-cam.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath=str(views/(key+str(i)+'.png'))
            bpy.ops.render.render(write_still=True)
assert manifest.keys()==lots.keys()
(out/'index.json').write_text(json.dumps(manifest,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Windows.blend'),compress=True)
