from pathlib import Path
import runpy
base=Path(__file__).parent
src=(base/'generate.py').read_text()
src=src[:src.index('for n in range(18)')].replace("save('Town-01-Streets')","").replace("assert 'FINISHED' in bpy.ops.export_scene.gltf","if False:bpy.ops.export_scene.gltf").replace("for cell in cells:","for cell in []:")
exec(src)
colors.extend([(1,.96,.86,1),(.46,.21,.11,1)])
exec((base/'storefront.py').read_text(encoding='utf-8-sig'))
exec((base/'generate.py').read_text().split("finish('Facade'+str(n))")[1].split('def beacon')[0])
instance('Avenue',0,0,-1,'ROAD_NETWORK')
for i,title in enumerate(['BAKERY','FAST FOOD','PIZZA HOUSE','ICE CREAM SHOP']):
 x=(i-1.5)*8.8
 facade(i,8.4)
 instance('Shop'+str(i),x,-8,-1,'BUILDINGS')
 instance('Lobby'+str(i),x,-8,-1,'INTERIORS')
 f=bpy.data.curves.new(title,'FONT')
 f.body=title;f.size=.61;f.align_x=f.align_y='CENTER'
 o=place(title,f,x,-7.65,-1,'BUILDINGS',3.52)
 o.rotation_euler.x=math.pi/2
print(world['kit']['Shop0'])
runpy.run_path(str(base/'study.py'))['review'](s,[('row',(-17,-3,1.62),(-4,8,3.46),18),('rear',(0,32,1.62),(0,16,3.2),15),('left',(-28,9,1.62),(-16,12,3),24),('right',(27,7,1.62),(16,12,3),24),('inside',(-13.2,8.23,1.62),(-13.2,14,1.4),18)])

