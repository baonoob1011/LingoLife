"""Build independent service rooms in an isolated Blender background process."""
import bpy, bmesh, json, math
from pathlib import Path
from mathutils import Vector
from functools import lru_cache

base=Path(__file__).resolve().parent
root=base.parents[2]
out=root/'src/fe/public/assets/3d/rooms'
views=root/'docs/world/rooms'
for path in (out,views): path.mkdir(parents=True,exist_ok=True)
city=json.loads((out.parent/'city/index.json').read_text())
rooms={}
cream,oak,dark,sea,gold,red,sky,ink,white,green='F9EACD A76541 55352D 24736D E8A63E C95044 A3DCE3 213646 FFF9ED 789949'.split()
palette=[sea,red,gold,green,sky,cream,oak,ink]
@lru_cache(None)
def shape(w,d,h,style):
    bm=bmesh.new()
    if style=='box':
        bmesh.ops.create_cube(bm,size=1)
        bmesh.ops.scale(bm,vec=(w,d,h),verts=list(bm.verts))
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(.035,min(w,d,h)*.18),segments=1 if max(w,d,h)<.9 else 2,affect='EDGES')
    else:
        if style=='fruit': bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.5)
        else: bmesh.ops.create_cone(bm,cap_ends=True,segments=16,radius1=.5,radius2=.35 if style=='shade' else .5,depth=1)
        bmesh.ops.scale(bm,vec=(w,d,h),verts=list(bm.verts))
    bm.verts.index_update()
    result=([tuple(v.co) for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return result

def box(x,y,z,w,d,h,c,style='box',group='Furniture'):
    verts,faces,colors=parts.setdefault(group,([],[],[]))
    points,polys=shape(w,d,h,style)
    n=len(verts)
    verts.extend((x+a,y+b,z+k) for a,b,k in points)
    rgba=tuple((i/255)**2.2 for i in bytes.fromhex(c))+(1,)
    for poly in polys:
        faces.append([i+n for i in poly])
        colors.extend(rgba*len(poly))

def link(group,name,data,pos):
    o=bpy.data.objects.new(key+' '+name,data)
    collections[group].objects.link(o)
    o.location=pos
    return o

def solid(x,y,w,d,h=1):
    walls.append([round(x-w/2,3),round(-y-d/2,3),round(x+w/2,3),round(-y+d/2,3)])
    mesh=bpy.data.meshes.new('Collision volume')
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bm.to_mesh(mesh)
    bm.free()
    o=link('Colliders','Collision',mesh,(x,y,h/2))
    o.scale=(w,d,h)
    o.hide_render=True
    o.display_type='WIRE'

def label(text,x,y,z,size=.22):
    data=bpy.data.curves.new(text,'FONT')
    data.body=text
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.size=size
    data.extrude=.004
    o=link('Props',text,data,(x,y,z))
    o.rotation_euler.x=math.pi/2
    data.materials.append(letter)

def table(x,y,w=2,d=1,h=.8,c=oak):
    solid(x,y,w,d,h)
    box(x,y,h-.05,w,d,.1,c)
    for i in (-1,1):
        for j in (-1,1):box(x+i*(w/2-.09),y+j*(d/2-.09),h/2,.09,.09,h-.1,ink)
def chair(x,y,c=sea):
    table(x,y,.58,.56,.47,c)
    box(x,y+.24,.73,.56,.09,.55,c)
def plant(x,y):
    solid(x,y,.62,.62)
    box(x,y,.28,.54,.54,.56,oak,'round')
    for i in range(7):
        box(x+.2*math.sin(i),y+.2*math.cos(i),.86,.28,.26,.8+.3*math.sin(i*4),[sea,green][i%2],'fruit','Props')
def screen(x,y,z):
    box(x,y,z+.15,.12,.1,.3,ink)
    box(x,y,z+.42,.65,.09,.43,ink)
    box(x,y-.05,z+.42,.59,.02,.37,sky)
    box(x,y-.22,z+.025,.56,.19,.04,dark)
def books(x,y,count=4):
    solid(x,y,2.5,.5,2)
    for sign in (-1,1):box(x+sign*1.22,y,1,.08,.5,2,oak)
    for k in range(count):
        box(x,y,.2+k*.46,2.4,.5,.07,dark)
        for i in range(18):
            h=.25+.04*((i+k)%4)
            box(x-1.1+i*.13,y,.24+k*.46+h/2,.115,.36,h,palette[(i*3+k)%8])
def counter(x,y,w):
    if key=='school':
        table(x,y,w,.95,.82)
        box(x-.8,y,.88,.52,.4,.12,red)
        return
    solid(x,y,w+.08,.99,1)
    box(x,y,.48,w,.88,.95,accent)
    for i in range(0 if key in clinical|studio else int(w*6)):
        box(x-w/2+.09+i/6,y-.45,.46,.055,.04,.82,oak)
    box(x,y,.98,w+.08,.99,.1,cream)
    screen(x+w/2-.5,y,1.03)
    box(x,y-.49,.64,2,.07,.4,ink)
    label(station.get(key,'CHECKOUT'),x,y-.54,.64,.17)

station={
'cafe':'PICK UP','market':'CHECKOUT','diner':'HOST','union-bank':'TELLER  1',
'library':'BORROW','hotel':'CHECK IN','police-station':'REPORTS',
'medical-clinic':'CHECK IN','dental-clinic':'CHECK IN','pharmacy':'PICK UP',
'barber-shop':'BOOKINGS','auto-repair':'ESTIMATES','information-center':'INFO',
'public-park':'TRAIL MAPS','cinema':'TICKETS','bus-stop':'TICKETS','taxi-stand':'RIDES',
'gym':'PASSES','laundry':'DROP OFF','post-office':'MAIL','gas-station':'PAY HERE'}
clinical={'medical-clinic','pharmacy','dental-clinic','laundry'}
studio={'electronics-store','gym','auto-repair','gas-station','bus-stop','taxi-stand','police-station','school'}
formal={'hotel','union-bank','library','bookstore','gift-shop'}
def flooring():
    if key in clinical|studio|{'diner','market','ice-cream-shop','cinema'}:
        pair=('CCE1DE','EAF3EE') if key in clinical else ('8D9699','969E9D')
        if key in {'diner','ice-cream-shop'}:pair=('383F46','F1E5C9')
        if key=='market':pair=('CFBDA9','EBD9BF')
        if key=='cinema':pair=('7A303A','772B36')
        for i in range(12):
            for j in range(12):box(i-5.5,j+.5,-.05,1,1,.1,pair[(i+j)%2],group='Architecture')
    else:
        for i in range(24):
            box(0,.25+i*.5,-.065,12,.5,.13,['D6AE82','E1BD93','D8B588'][i%3],group='Architecture')
    box(0,6,-.2,12.2,12.2,.24,dark,group='Architecture')
    if key in formal|{'home'}:
        box(0,4.3,.009,2.13,6,.018,gold)
        box(0,4.3,.02,1.98,5.86,.015,red if key!='union-bank' else sea)
    if key in formal:
        for i in (-1,1):
            for y in (1.1,4.6,8.2,11.6):
                box(i*5.91,y,1.98,.47,.43,4,dark,group='Architecture')
                for z in (.25,3.72):box(i*5.91,y,z,.56,.53,.18,gold,group='Architecture')
                solid(i*5.91,y,.56,.53,4)
def fixtures(x,y):
    if key in clinical|studio|{'market','convenience-store'}:
        box(x,y,3.81,1.91,.58,.13,ink,group='Lighting')
        box(x,y,3.74,1.81,.49,.06,white,group='Lighting')
    elif key in formal|{'home','clothing-store'}:
        box(x,y,3.71,.03,.03,.56,gold,'round','Lighting')
        box(x,y,3.36,.59,.59,.59,cream,'fruit','Lighting')
        box(x,y,3.36,.62,.62,.055,gold,'round','Lighting')
    elif key=='cinema':
        box(x,y,3.88,.32,.32,.15,red,'round','Lighting')
    else:
        box(x,y,3.65,.04,.04,.58,ink,'round','Lighting')
        box(x,y,3.31,.68,.68,.38,gold,'shade','Lighting')
        box(x,y,3.11,.54,.54,.05,white,'round','Lighting')
def architecture():
    flooring()
    for y in (-.1,12.1):box(0,y,2,12.3,.2,4.15,cream if y<0 else accent,group='Architecture')
    for x in (-6.1,6.1):
        box(x,6,2,.2,12.2,4.13,cream,group='Architecture')
        box(x*.98,6,.46,.08,12,.92,oak,group='Architecture')
        for y in (2,6,10):
            box(x*.98,y,2.14,.12,3.15,2.2,dark,group='Architecture')
            for i in (-1,1):
                for j in (-1,1):box(x*.968,y+i*.76,2.14+j*.52,.08,1.45,.97,sky,group='Architecture')
    box(0,6,4.09,12.3,12.3,.24,cream,group='Architecture')
    box(0,.055,1.27,2,.1,2.54,ink,group='Doors')
    for x in (-.48,.48):
        box(x,.12,1.45,.86,.06,1.8,sky,group='Doors')
        box(x*.32,.2,1,.06,.09,.56,gold,group='Doors')
    box(0,.09,2.82,1.25,.15,.39,sea,group='Doors')
    label('EXIT',0,.18,2.82)
    collections['Props'].objects[-1].rotation_euler.z=math.pi
    for x in (-3,0,3):
        box(x,6,3.94,.18,12,.18,dark,group='Architecture')
        for y in (2,6,10):
            fixtures(x,y)
    if key=='home':
        for i in (-1,0,1):
            box(i*1.7,11.89,2,1.5,.2,2.2,dark)
            box(i*1.7,11.77,2,1.34,.1,2,[sky,gold,sea][i+1])
        return
    box(0,11.91,2.75,7,.15,.88,ink,group='Architecture')
    label(name.upper(),0,11.81,2.76,.4)
    for x in (-5.2,5.2):plant(x,11.2)

def cafe():
    for y in (2,5,8):
        for x in (-3.8,4):
            table(x,y,1.6,.95)
            for a in (-.5,.5):
                chair(x+a,y+.86,red)
                box(x+a,y,.91,.16,.16,.22,cream,'round')
            box(x,y,.96,.12,.12,.32,green,'round')
    for i in range(3):
        x=-1.8+.42*i
        box(x,8,1.5,.38,.6,.85,red)
        box(x,7.68,1.54,.32,.04,.37,ink)
        box(x,7.57,1.39,.06,.25,.09,gold)
        box(x,7.56,1.14,.18,.18,.21,white,'round')
        box(x,8,2,.27,.27,.18,dark,'shade')
    for x,t in [(-3.8,'LATTE   4'),(0,'MOCHA   5'),(3.8,'TEA   3')]:
        box(x,11.88,1.77,1.91,.1,.72,dark)
        label(t,x,11.8,1.78,.19)
    for i in range(8):box(.33+i%4*.28,7.8+i//4*.29,1.12,.23,.22,.16,gold,'fruit')
def market():
    for x in (-3.8,3.8):
        for k,y in enumerate((2.4,5.4,8.4)):
            table(x,y,2.45,1.65,.78,sea)
            for i in range(9):
                for j in range(6):
                    box(x-1+i*.25,y-.61+j*.245,.91,.24,.23,.26,[red,gold,green][(k+int(x>0))%3],'fruit','Props')
            box(x,y+.73,1.2,2,.08,.55,ink)
            label(['APPLES','ORANGES','PEARS'][(k+int(x>0))%3],x,y+.68,1.2)
    for i,t in enumerate(['DAIRY','FROZEN','DRINKS','MEAT','BREAD']):
        x=(i-2)*1.85
        solid(x,11.4,1.8,1,2)
        box(x,11.7,1,1.8,.5,2,ink)
        label(t,x,11.42,1.83,.17)
        for k in range(4):
            box(x,11.25,.19+k*.39,1.75,.6,.07,white)
            for j in range(7):box(x-.7+j*.23,11.19,.37+k*.39,.16,.18,.28,[cream,sky,green,red,gold][i],'round')
    for x in (-1.85,1.85):
        solid(x,2,.8,.8)
        box(x,2,.47,.72,.68,.94,sea)
        screen(x,2,.94)
def diner():
    for x in (-3.75,3.75):
        for y in (2.5,6.5):
            table(x,y,2.85,1.08,.78,cream)
            for j in (-1,1):
                solid(x,y+j*1.07,2.95,.82)
                box(x,y+j*1.07,.27,2.95,.82,.54,red)
                box(x,y+j*1.42,.81,2.95,.18,.86,red)
                box(x+j*.8,y,.82,.42,.42,.06,white,'round')
            for i in (-1,1):box(x+.11*i,y,.96,.14,.14,.36,red if i<0 else gold,'round')
    for x in (-4,-3,3,4):
        solid(x,9,.56,.56)
        box(x,9,.38,.16,.16,.76,ink,'round')
        box(x,9,.77,.56,.56,.12,red,'round')
def school():
    for x in (-3.6,-1.7,1.7,3.6):
        for y in (3,5.2,7.4):
            table(x,y,1.35,.75)
            chair(x,y-.73,gold)
            box(x,y,.84,.48,.34,.06,white)
    box(0,11.9,1.57,7,.1,1.56,sea)
    label('Today   /   How was your weekend?',0,11.8,1.7,.31)
def library():
    for x in (-4,4):
        for y in (3.3,6,8.7):books(x,y)
    for x in (-2,2):
        table(x,1.55,2,.85)
        screen(x,1.55,.8)
        chair(x,2.32)
    for i in (-1,1):books(2*i,11.47)
def home():
    solid(-3.75,8.4,3.2,4)
    box(-3.75,8.4,.34,3.2,4,.68,cream)
    box(-3.75,7.75,.7,3.26,2.75,.26,sea)
    for x in (-4.5,-3):box(x,9.8,.78,1.2,.69,.29,white,'fruit')
    for i in range(4):
        x=2.35+i*.88
        solid(x,10,.87,1)
        box(x,10,.48,.87,1,.96,oak)
        box(x,10,.99,.88,1.03,.08,white)
        box(x,9.48,.78,.47,.05,.05,gold)
    for x in (3.1,3.56):box(x,10,1.05,.38,.38,.04,ink,'round')
    table(3.6,4,2.3,1.3)
    for x in (3,4.2):chair(x,5)
    solid(-3.5,3,3.4,1.3)
    box(-3.5,3,.33,3.4,1.3,.66,red)
    box(-3.5,3.5,.84,3.4,.32,.76,red)
    table(-3.5,1.55,2,.75,.44)

def bank():
    for x in (-4,4):
        solid(x,4,1.55,1.1,2)
        box(x,4,1,1.55,1.1,2,ink)
        box(x,3.43,1.4,1,.07,.62,sky)
        box(x,3.36,.94,.88,.36,.09,gold)
        label('ATM',x,3.42,1.87)
        table(x,8,2,1.1)
        screen(x,8,.8)
        chair(x,9)
    for x in (-1.65,1.65):
        solid(x,4.5,.19,4)
        for y in range(3,7):
            box(x,y,.49,.14,.14,.98,gold,'round')
            box(x,y,.06,.35,.35,.12,ink,'round')
        box(x,4.5,.88,.08,3,.08,red)
    label('NOW SERVING     024',0,11.86,1.9,.27)
def clinic():
    for y in (2.6,4.35):
        for x in (-4.8,-3.9,-3,3,3.9,4.8):chair(x,y,sea)
    for x in (-4,4):
        solid(x,8.6,2.8,4.4,2)
        table(x,8.5,1.5,3,.87,white)
        box(x,8.5,.93,1.48,2.96,.2,sky)
        box(x,9.6,1.14,1.25,.58,.3,white,'fruit')
        box(x,6.5,1.25,3.2,.14,2.5,sea)
        for w,h in ((.84,.24),(.24,.84)):box(x,6.4,1.6,w,.07,h,white)
        table(x+1.04,9,.54,.68,.95)
        screen(x+1,9,.95)
def laundry():
    for x in (-4,4):
        for y in (3,6.6,10):
            solid(x,y,3,1.4,1.7)
            for a in (x-.76,x+.76):
                box(a,y,.84,1.48,1.4,1.68,white)
                box(a,y-.69,.8,1.16,.26,1.16,ink,'fruit')
                box(a,y-.76,.8,.95,.27,.95,sky,'fruit')
                box(a,y-.71,1.49,.84,.1,.2,sea)
    table(-1.68,4.5,1.35,2,.95)
def gym():
    for x in (-4,-2,2,4):
        solid(x,3.4,1.4,3)
        box(x,3.4,.14,1.4,3,.28,ink)
        box(x,3.4,.28,1.19,2.8,.06,dark)
        for s in (-1,1):box(x+s*.62,4.5,.8,.1,.1,1.6,sea)
        box(x,4.5,1.56,1.35,.17,.48,ink)
        box(x,4.4,1.56,.58,.05,.29,sky)
    for x in (-3.8,3.8):
        table(x,8,2.9,.74,.53,ink)
        for j in (-1,1):
            box(x+j,8,.87,.11,.13,1.73,ink)
            box(x+j*1.15,8,1.7,.26,.72,.72,red,'fruit')
        box(x,8,1.7,2.95,.09,.09,cream)
def clothes():
    for x in (-3.8,3.8):
        for y in (3.6,6.8):
            solid(x,y,3.2,.9,2)
            for j in (-1,1):
                box(x+j*1.5,y,1,.08,.08,2,ink)
                box(x+j*1.5,y,.05,.19,.9,.1,ink)
            box(x,y,2,3.1,.08,.08,gold)
            for i in range(12):
                a=x-1.32+i*.24
                box(a,y,1.87,.04,.05,.26,gold)
                box(a,y,1.43,.18,.6,.67,palette[i%8])
                box(a,y,1.6,.15,.87,.28,palette[i%8])
        solid(x,10,2.6,2)
        for i in range(12):box(x-1.1+i*.2,9.1,1.29,.25,.23,2.55,red,'round')
        label('FITTING',x,8.94,2.22)
def pharmacy():
    for x in (-4,4):
        for y in (4.5,8.5):
            solid(x,y,3,.65,2)
            for k in range(4):
                box(x,y,.22+k*.44,3,.65,.09,white)
                for i in range(10):
                    a=x-1.35+i*.3
                    box(a,y,.41+k*.44,.22,.22,.29,cream,'round')
                    box(a,y,.57+k*.44,.23,.23,.07,[sea,red,gold][k%3],'round')
            label('PERSONAL CARE' if x>0 else 'PHARMACY',x,y-.32,2.1)
    for i in range(3):chair(-4+i*.9,1.55)
    for w,h in ((1,.28),(.28,1)):box(0,11.78,1.66,w,.13,h,white)


def bakery():
    for x,y in [(-3.8,3),(-3.8,6),(3.8,5)]:
        table(x,y,2.8,1.5)
        for j in range(3):
            for i in range(4):
                a=x-.99+i*.66
                box(a,y-.45+j*.45,.94,.58,.31,.27,gold,'fruit')
                for s in (-1,0,1):box(a+.12*s,y-.45+j*.45,1.06,.04,.17,.04,cream)
    for x in (-3.9,3.9):
        solid(x,10,2,1.5)
        for i in range(3):
            box(x,10,.38+i*.76,2,1.5,.75,ink)
            box(x,9.23,.38+i*.76,1.72,.1,.48,dark)
            box(x,9.14,.64+i*.76,1.4,.09,.06,cream)
def fastfood():
    for x in (-4,-2.5):
        solid(x,3,1,.7)
        box(x,3,1,1,.65,2,red)
        box(x,2.65,1.4,.82,.1,1,sky)
        label('ORDER',x,2.59,1.42)
    for y in (2,4,6,8):
        table(4,y,2.45,.86,.77,gold)
        for x in (3.3,4.7):chair(x,y+.8,red)
    for i in range(4):
        x=-4.7+i*.72
        solid(x,8,.71,.9)
        box(x,8,.87,.7,.9,1.74,palette[i])
        box(x,7.52,1,.53,.13,.69,ink)
        box(x,7.43,.87,.24,.24,.41,cream,'shade')
def pizza():
    for x in (-3.7,3.7):
        for y in (3,7):
            table(x,y,2.7,2,.76)
            for j in (-1,0,1):chair(x+j*.91,y+1.4,green)
            box(x,y,.82,1.35,1.35,.12,gold,'round')
            for i in range(8):box(x+.42*math.cos(i*.79),y+.42*math.sin(i*.79),.9,.22,.22,.05,red,'round')
    box(0,11.55,1.03,4.2,1,2.43,red,'fruit')
    box(0,11.18,1,2.8,.9,1.4,ink,'fruit')
    solid(0,11.44,4.2,1.1)
def ice():
    table(-3.5,5,3.6,1.8,.9,sky)
    for i in range(6):
        for j in range(3):box(-4.9+i*.55,4.45+j*.56,.99,.53,.53,.43,palette[i+j],'fruit')
    for y in (2,4,6,8):
        table(3.8,y,1.5,.89,.76,red)
        chair(3.8,y+.89,sky)
        box(3.8,y,.91,.22,.22,.29,gold,'round')
        box(3.8,y,1.14,.34,.34,.34,cream,'fruit')
def convenience():
    for x in (-4,-2,3.6):
        for y in (3,6,9):
            solid(x,y,1.45,1)
            for k in range(3):
                box(x,y,.35+k*.54,1.45,1,.08,cream)
                for i in range(5):
                    box(x-.56+i*.28,y-.17,.61+k*.54,.24,.35,.42,palette[(k+i+int(y))%8],'round' if x>0 else 'box')
def shoes():
    for y in (3,6,9):
        table(-3.6,y,3.2,1.24)
        for i in range(5):
            x=-4.8+i*.6
            box(x,y,.88,.37,.74,.16,white,'fruit')
            box(x,y+.11,1,.35,.55,.29,palette[i],'fruit')
        table(3.7,y,2.4,1,.5,red)
        for i in range(4):
            box(4.4, y,.61+i*.19,.73,.45,.18,oak)
            box(4.4,y,.7+i*.19,.75,.46,.05,cream)
def bookstore():
    for y in (2.5,5,7.5,10):books(-4,y)
    for y in (3,7):
        table(3.5,y,3,2)
        for i in range(4):
            for j in range(5):box(2.5+i*.65,y, .85+j*.1,.51,.76,.09,palette[(i+j)%8])
    chair(4,10,red)
def electronics():
    for x in (-3.55,3.55):
        for y in (3,6):
            table(x,y,3.2,1.25,.92,cream)
            for i in (-1,0,1):
                if x<0:screen(x+i,y,.92)
                else:
                    box(x+i,y,1,.38,.72,.16,ink)
                    box(x+i,y,1.09,.32,.64,.04,sky)
        solid(x,10,3.6,.64)
        box(x,10,1.68,3.6,.35,2.2,ink)
        box(x,9.8,1.68,3.42,.08,2,sky)
        label('Ultra HD',x,9.74,1.7,.39)
def flowers():
    for x,y in [(-4,3),(-3.2,6),(3.6,4),(4,8),(-4,9)]:
        table(x,y,2.6,1.4,.63,green)
        for i in range(4):
            a=x-.93+i*.62
            box(a,y,.89,.48,.48,.51,cream,'round')
            for j in range(7):
                b=a+.18*math.sin(j)
                d=y+.19*math.cos(j)
                box(b,d,1.31,.03,.03,.6,green)
                box(b,d,1.61+.08*math.cos(j),.21,.21,.2,palette[(i+int(y))%6],'fruit')
def pet():
    for x in (-4,4):
        for y in (3,7):
            table(x,y,2.82,1.3,.76)
            box(x,y,1.31,2.76,1.21,1.1,sky)
            box(x,y,1.91,2.84,1.3,.13,ink)
            for i in range(6):box(x-1+i*.38,y-.6,1.32+.29*math.sin(i*2),.33,.14,.18,palette[i],'fruit')
    for i in (-1,1):plant(i*2.5,10)
def gifts():
    for x,y in [(-3,3),(3,5),(-4,7),(4,9)]:
        table(x,y,2.6,1.9)
        for i in (-1,0,1):
            for j in range(2):
                a=x+i*.8
                b=y-.4+j*.8
                box(a,b,1.1,.7,.7,.6,palette[2+i+j])
                box(a,b,1.1,.1,.73,.64,gold)
                box(a,b,1.1,.73,.1,.64,gold)
def hotel():
    for x in (-4,4):
        solid(x,10,2.9,.5)
        for i in (-1,1):box(x+i*.68,10,1.45,1.35,.32,2.9,ink)
        label('ELEVATOR',x,9.8,2.46)
    for y in (2.2,5.4):
        table(-3.6,y,2,.9,.48)
        for x in (-4.3,-3):chair(x,y+.95,red)
    plant(4,4)
    plant(4,6)
    for i in range(9):box(-1.6+i*.4,11.89,1.7,.34,.13,.49,gold)
def post():
    for y in (4,8):
        solid(-4,y,3,1)
        for j in range(5):
            for i in range(6):
                box(-5.25+i*.5,y,.25+j*.49,.49,.95,.48,ink)
                box(-5.25+i*.5,y-.5,.3+j*.49,.33,.08,.07,cream)
    for y in (2,5,8):
        table(3.7,y,2.5,1.5)
        for i in range(int(y/2)):box(3.7,y,.99+.38*i,1.26,.82,.37,oak)
def police():
    for i in range(4):chair(-4.3,2+i*1.1,ink)
    for y in (3,6,9):
        table(3.9,y,2.62,1.4,.8,dark)
        screen(3.9,y,.8)
        chair(4,y+1.1,ink)
    solid(-4,9,3,.6)
    box(-4,9,1.5,3,.6,2.6,ink)
    label('REPORTS',-4,8.68,1.7,.31)
def guide():
    for x in (-3.65,3.65):
        solid(x,6,3.4,1)
        box(x,6,1.53,3.4,.28,2.7,green)
        for j in range(6):
            box(x,5.8,.53+j*.38,3,.06,.08,cream)
            box(x-1.26+j*.5,5.76,1.52,.08,.04,2.15,cream)
        label('CITY MAP',x,5.78,2.67)
    table(-3.6,2,2.8,.75)
    for i in range(6):box(-4.7+i*.42,2,.86,.32,.52,.12,palette[i])
    for i in range(3):chair(2.6+i,9)
def park():
    for x in (-4,4):
        for y in (2.6,5.8,9):
            plant(x,y)
            plant(x+.75,y)
            plant(x-.75,y)
    for x in (-2,2):table(x,4,.8,3,.46)
    label('TRAILHEAD   /   RANGER STATION',0,11.8,1.83)
def transit():
    for x in (-3.6,3.6):
        if key=='bus-stop':
            for i in range(4):
                for y in (3,5,7):chair(x-1.2+i*.8,y,sea)
        else:
            table(x,5,2.9,1.1)
            for i in (-.8,.8):
                screen(x+i,5,.8)
                chair(x+i,6)
        solid(x,9,3.7,.6)
        box(x,9,1.76,3.7,.44,2.36,ink)
        for i,t in enumerate(['ROUTE 2   09:10','ROUTE 4   09:25','ROUTE 8   09:50'] if key=='bus-stop' else ['CAB   12     FREE','CAB   24     BUSY','CAB   35     FREE']):
            label(t,x,8.75,2.35-i*.54,.24)
def cinema():
    for x in (-4,-2.95,-1.9,1.9,2.95,4):
        for y in (2,3.7,5.4):
            chair(x,y,red)
            box(x,y,.37,.58,.56,.46,red)
    box(0,11.75,1.82,10,.2,3.46,cream)
    box(0,11.58,2.6,6,.08,1,ink)
    label('COMING SOON',0,11.51,2.6,.52)
def salon():
    for x in (-3.7,3.7):
        for y in (3.5,8.1):
            solid(x,y,2.5,2.8)
            box(x,y+1,1.5,2.4,.19,2.5,oak)
            box(x,y+.88,1.57,2.14,.09,2.08,sky)
            box(x,y-.6,.34,.46,.46,.68,ink,'round')
            box(x,y-.6,.77,.95,.95,.22,red)
            box(x,y-1,1.1,.92,.22,.68,red)
            for i in (-1,1):box(x+i*.5,y-.6,1,.1,.84,.12,ink)
def dental():
    for i in range(4):chair(-4.8+i*.92,2.3)
    for x in (-3.9,3.9):
        solid(x,7,3,4)
        box(x,7,.4,.76,2,.8,white)
        box(x,7,.9,1.2,3,.28,sky)
        box(x,8.55,1.08,.68,.55,.25,sky,'fruit')
        box(x+1.17,8,1.36,.14,.14,2.72,white)
        box(x+.58,8,2.67,1.3,.14,.14,white)
        box(x,8,2.5,.59,.59,.32,cream,'shade')
        table(x-1.04,8,.61,.8,1)
        screen(x-1.04,8,1)
def repair():
    solid(-3.4,5.6,3.4,5.5)
    for x in (-5,-1.8):
        box(x,5.6,1.57,.28,.42,3.14,red)
        box(x,5.6,.53,.34,5,.3,ink)
    box(-3.4,5.6,1.28,2.38,4.75,.99,sea)
    box(-3.4,5.9,2.05,2.15,2.74,.92,ink)
    for x in (-4.6,-2.2):
        for y in (4,7.15):box(x,y,.98,.49,.98,.98,ink,'fruit')
    table(3.65,5,3.15,1.43)
    for i in range(6):box(3.65,5,1+i*.39,1.31,1.31,.37,ink,'round')
def gas():
    for x in (-3.6,3.6):
        solid(x,5,2,2.6)
        box(x,5,.13,2,2.6,.26,ink)
        box(x,5,1.25,1.5,1,2.35,red)
        box(x,4.45,1.63,1.34,.15,.93,ink)
        label('87   91   93',x,4.34,1.63,.19)
        for i in (-1,1):box(x+i*.84,5,1,.13,.3,1.81,dark)
    table(-3.4,9,2.8,1)
    for i in range(7):box(-4.4+i*.34,9,1.06,.28,.28,.56,gold,'round')

def finish():
    mat=bpy.data.materials.new('Warm satin')
    mat.use_nodes=True
    tree=mat.node_tree
    attr=tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Col'
    shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
    for group,(verts,faces,colors) in parts.items():
        mesh=bpy.data.meshes.new(key+' '+group)
        mesh.from_pydata(verts,[],faces)
        mesh.materials.append(mat)
        layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
        layer.data.foreach_set('color',colors)
        link(group,group,mesh,(0,0,0))
    for group,title,y in [('Portals','Exit',.5),('NPCSpawnPoints','Staff',depth+1.2),('InteractionPoints','Talk',depth-1),('Navigation','Arrival',1.25),('AudioZones','Ambience',5)]:
        link(group,title,None,(0,y,0))
    cam=link('Lighting','Walkthrough',bpy.data.cameras.new(name),(0,.9,1.62))
    scene.camera=cam
    cam.rotation_euler=(Vector((0,8,1.4))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=19
    scene.render.engine='BLENDER_WORKBENCH'
    sh=scene.display.shading
    sh.color_type='VERTEX'
    sh.show_cavity=True
    scene.render.resolution_x=640
    scene.render.resolution_y=360
    scene.render.resolution_percentage=100
    scene.render.filepath=str(views/(key+'.png'))
    bpy.ops.render.render(write_still=True)
    for o in scene.objects:
        o.select_set(o.type in ('MESH','FONT') and not o.hide_render)
    assert bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),use_active_scene=True,use_selection=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_animations=False,export_apply=True)=={'FINISHED'}
    rooms[key]=dict(name=name,role=role,walls=walls,spawn=[0,-1.25],exit=[0,-.5],staff=[0,-depth-1.2],talk=[0,1-depth],asset='/assets/3d/rooms/'+key+'.glb')

catalog=[
 ('cafe','Juniper Coffee','Barista',cafe,8,sea,4.5),
 ('market','Maple Market','Cashier',market,8.7,green,3),
 ('diner','Sunny Diner','Waiter',diner,9,red,5),
 ('library','Public Library','Librarian',library,7,oak,3.7),
 ('school','English School','Teacher',school,9.5,sea,2.7),
 ('home','Maple House','Neighbor',home,6,oak,0),
 ('union-bank','Union Bank','Teller',bank,8,ink,4),
 ('medical-clinic','Medical Clinic','Receptionist',clinic,7,sea,3.7),
 ('laundry','Laundry','Attendant',laundry,8,sea,3.3),
 ('gym','Gym','Coach',gym,7.6,ink,3.6),
 ('clothing-store','Clothing Store','Assistant',clothes,8.8,dark,3.3),
 ('pharmacy','Pharmacy','Clerk',pharmacy,7.5,sea,4)]
extra={
 'bakery':(bakery,7,oak,3.6),'fast-food':(fastfood,9,red,4.8),
 'pizza-house':(pizza,9.3,green,3),'ice-cream-shop':(ice,8,sky,4),
 'convenience-store':(convenience,7,red,2.1),'shoe-store':(shoes,7.5,ink,3.2),
 'bookstore':(bookstore,8.5,dark,3),'electronics-store':(electronics,8,ink,4.1),
 'flower-shop':(flowers,7.8,green,3),'pet-shop':(pet,8.6,sky,3.2),
 'gift-shop':(gifts,7.5,red,3),'hotel':(hotel,7.2,dark,5.4),
 'post-office':(post,8,ink,4),'police-station':(police,7.6,ink,3.7),
 'information-center':(guide,8,green,3.1),'public-park':(park,8,sea,3.4),
 'taxi-stand':(transit,7,gold,3.3),'bus-stop':(transit,9,sea,3.3),
 'cinema':(cinema,8,ink,2.7),'barber-shop':(salon,9,oak,3.6),
 'dental-clinic':(dental,6,sky,3.4),'auto-repair':(repair,9.4,ink,3.7),
 'gas-station':(gas,7.5,red,3.2)}
for site in city['sites']:
    if site['id'] in extra:
        catalog.append((site['id'],site['name'],site['role'],*extra[site['id']]))
assert set(v[0] for v in catalog)==set(f['id'] for f in city['footprints'])
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    letter=bpy.data.materials.new('Ivory lettering')
    letter.diffuse_color=(1,.89,.65,1)
    for key,name,role,layout,depth,accent,width in catalog:
        scene=bpy.data.scenes.new(name)
        bpy.context.window.scene=scene
        collections={}
        for group in 'Interior Exterior Architecture Furniture Equipment Props Lighting Doors Colliders Navigation Portals NPCSpawnPoints InteractionPoints AudioZones'.split():
            col=bpy.data.collections.new(key+' '+group)
            (collections.get('Interior',scene.collection) if group!='Exterior' else scene.collection).children.link(col)
            collections[group]=col
        parts={}
        walls=[]
        architecture()
        if width:counter(0,depth,width)
        layout()
        finish()
    bpy.ops.wm.save_as_mainfile(filepath=str(base/'Services.blend'),compress=True)
    (out/'index.json').write_text(json.dumps(rooms,indent=2))
