"""Run in Blender 5.2. Mesh profiles are normalized, +Y up in glTF."""
from math import sin, cos, pi, copysign
from pathlib import Path
import bpy, mathutils, tempfile, os, runpy, json
out=Path(tempfile.gettempdir())/'gs-tools'
out.mkdir(exist_ok=True)
profiles={
'can':[(0,.82),(.025,.87),(.05,.87),(.09,1),(.88,1),(.94,.87),(.952,.91),(.983,.91),(.992,.83),(.978,.78)],
'bottle':[(0,.83),(.033,.97),(.13,1),(.17,.93),(.19,1),(.68,1),(.7,.94),(.72,.99),(.78,.91),(.86,.46),(.89,.38),(.9,.48),(.92,.48),(.93,.45),(.995,.45),(1,.39)],
'carton':[(0,.94),(.02,1),(.78,1),(.93,1,.08),(.94,1,.1),(1,1,.1)],
'bag':[(0,.92,.07),(.05,.94,.08),(.11,.94,.56),(.33,1,.94),(.6,.95,1),(.87,.98,.62),(.95,1,.08),(1,1,.06)],
'cup':[(0,.66),(.04,.69),(.055,.665),(.12,.68),(.86,.92),(.9,.93),(.91,1),(.97,1),(.99,.96),(1,.92)],
'tray':[(0,.79),(.04,.84),(.45,.94),(.48,1),(.54,1),(.58,.95),(.92,.9),(1,.82)],
'box':[(0,.96),(.022,1),(.97,1),(1,.96)],
'bar':[(0,1,.12),(.065,1,.14),(.11,.94),(.89,.94),(.935,1,.14),(1,1,.12)],
'loaf':[(0,.8),(.09,.98),(.48,1),(.73,.94),(.87,.8),(.96,.56),(1,.24)],
'soap':[(0,.79),(.06,.93),(.18,1),(.76,1),(.84,.88),(.89,.49),(.91,.51),(.99,.51),(1,.46)],
'coffee':[(0,.68),(.05,.7),(.79,.92),(.82,.97),(.85,1),(.9,1),(.92,.94),(.98,.9),(1,.85)],
'onigiri':[(0,.89),(.05,1),(.13,1),(.92,.22),(.98,.13),(1,.06)],
'sandwich':[(0,.95),(.04,1),(.12,1),(.96,.105),(1,.05)],
'tub':[(0,.79),(.05,.83),(.83,.94),(.84,1),(.95,1),(1,.95)],
'tube':[(0,.65),(.12,.66),(.14,.62),(.18,.87),(.43,.94),(.94,1,.11),(1,1,.09)],
}
rounds={'bottle','can','cup','coffee','tub'}
def make(name,high):
    n=(40 if name=="bottle" else 64) if high else (12 if name in rounds else 8)
    rows=profiles[name]
    if high:
        rows=[tuple(a[k]+(b[k]-a[k])*t/4 for k in range(3)) for u,v in zip(rows,rows[1:]) for a,b in [(u if len(u)==3 else (*u,1 if name in ('onigiri','sandwich') else u[1]),v if len(v)==3 else (*v,1 if name in ('onigiri','sandwich') else v[1]))] for t in range(4)]+[rows[-1]]
    vertices=[];faces=[];uvs=[]
    power=1 if name in rounds else (.57 if name in ('soap','bag','loaf') else .18)
    def bend(x):return copysign(abs(x)**power,x) if abs(x)>1e-8 else 0
    for r,row in enumerate(rows):
        h,w=row[:2]
        d=row[2] if len(row)>2 else (1 if name in ('onigiri','sandwich') else w)
        for j in range(n):
            t=2*pi*(j/n-.5)
            x,y=bend(sin(t)), -bend(cos(t))
            if power < .6:
                # Evenly sample flat panels while rounding their corners.
                u=sin(t); v=-cos(t)
                norm=(abs(u)**6+abs(v)**6)**(1/6)
                x,y=u/norm,v/norm
            if name=='sandwich':x=x*w+w-1
            else:x*=w
            if high and name in ('bar','bag','tube'):
                y*=1+.044*sin(t*13+4*h)+.028*cos(t*19-9*h)
            if high and name=='bottle' and h>.93:wobble=1+.035*cos(t*32)
            else:wobble=1
            vertices.append((x*.5*wobble,y*d*.5*wobble,h))
            if r:
                a=(r-1)*n+j;b=(r-1)*n+(j+1)%n
                faces.append((a,b,b+n,a+n))
                uvs.append([(j/n,rows[r-1][0]),((j+1)/n,rows[r-1][0]),((j+1)/n,h),(j/n,h)])
    for top in (False,True):
        start=(len(rows)-1)*n if top else 0
        center=len(vertices)
        vertices.append(tuple(sum(v[k] for v in vertices[start:start+n])/n for k in range(3)))
        for j in range(n):
            f=(center,start+j,start+(j+1)%n)
            faces.append(f if top else f[::-1])
            if top and name in ('tray','loaf','tub','can','coffee','cup'):
                uvs.append([(.854+vertices[a][0]*.268,.5+vertices[a][1]*.94) for a in faces[-1]])
                continue
            uvs.append([(.5+vertices[a][0]*.18,(.997 if top else .003)+vertices[a][1]*.005) for a in faces[-1]])
    mesh=bpy.data.meshes.new(name)
    mesh.materials.append(mat)
    mesh.from_pydata(vertices,[],faces);mesh.update()
    uv=mesh.uv_layers.new()
    for face,coords in zip(mesh.polygons,uvs):
        face.use_smooth=name in rounds or name in ('bag','soap','loaf')
        for k,p in zip(face.loop_indices,coords):uv.data[k].uv=p
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj
previous=bpy.context.selected_objects[:]
active=bpy.context.view_layer.objects.active
for o in previous:o.select_set(False)
mat=bpy.data.materials.new("Printed coating")
mat.use_nodes=True
checks={}
for high in (False,True):
    level='inspect' if high else 'shelf'
    models=[make(name,high) for name in profiles]
    try:
        for obj in models:
            obj.select_set(True)
            assert obj.name in profiles
            checks[level+obj.name]=sum(len(p.vertices)-2 for p in obj.data.polygons)
        result=bpy.ops.export_scene.gltf(filepath=str(out/(level+'.glb')),use_selection=True,export_format='GLB',export_yup=True)
        assert 'FINISHED' in result
        qa=runpy.run_path(os.path.expanduser('~/.codex/skills/blender-asset-qa/scripts/qa_check.py'))['run']
        reports={o.name:qa(objects=[o.name],profile='game') for o in models}
        (out/(level+'.json')).write_text(json.dumps(reports,default=str))
    finally:
        for o in models:
            data=o.data
            bpy.data.objects.remove(o,do_unlink=True)
            bpy.data.meshes.remove(data)
for o in previous:o.select_set(True)
bpy.context.view_layer.objects.active=active
bpy.data.materials.remove(mat)
print(checks)
