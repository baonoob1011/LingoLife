import bpy,json,runpy
from pathlib import Path
base=Path(__file__).parent
scene=bpy.data.scenes['LifeLingo Town']
bpy.context.window.scene=scene
scene.render.filepath=str(base/'Town-Overview.png')
bpy.ops.render.render(write_still=True)
qa=runpy.run_path(str(Path.home()/'.codex/skills/blender-asset-qa/scripts/qa_check.py'))['run']
catalog=json.loads((base.parents[2]/'src/fe/public/assets/3d/city/index.json').read_text())
results={}
for key in catalog['kit']:
 o=next((o for o in scene.objects if o.type=='MESH' and o.data.name.split('.')[0]==key),None)
 if o is None:continue
 o.location=(0,0,0)
 bpy.context.view_layer.update()
 results[key]=qa(objects=[o.name])
(base/'town-review.json').write_text(json.dumps(results,indent=2))


