"""Run via Blender runpy against the backed-up Main Street scene."""
import bpy,json,math,runpy
from pathlib import Path
from mathutils import Vector
base=Path(__file__).parent
repo=base.parents[2]
source=repo/'assets/backups/pre-alignment'
out=repo/'src/fe/public/assets/3d'
report=repo/'docs/world/alignment'
report.mkdir(exist_ok=True)
world=json.loads((source/'city/index.json').read_text())
maple=json.loads((source/'worlds/maple.json').read_text())
old=bpy.data.scenes['LifeLingo Main Street.001']
s=bpy.data.scenes.new('Main Street Aligned')
bpy.context.window.scene=s
def group(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
buildings=group('Preserved shops')
roads=group('Aligned streets')
markers=group('Navigation')
def copy(o,dx,dz):
 b=o.copy();buildings.objects.link(b)
 b.location.x+=dx;b.location.y-=dz
 return b
def marker(name,x,z):
 b=bpy.data.objects.new(name,None);markers.objects.link(b);b.location=(x,-z,0)
shops={o.name.split('.')[0][6:]:o for o in old.objects if o.name.startswith('store-')}
def extent(o,i):return max(v[i] for v in o.bound_box)
def width(o):return o.dimensions.x
R=3.4
F=R+2.45
W=round(max(sum(width(shops[l['site']])+.04 for l in c['lots'] if l['side']==t) for c in world['cells'] for t in [-1,1])+2*(R+2.2),1)
D=round(2*(F+max(extent(o,1) for o in shops.values()))+.15,2)
assert W<=48
half=W/2
depth=D/2
cross=R+1.36
grid=world['grid']=dict(width=W,depth=D,radius=R,front=F,crossing=cross,berth=2.33,pickup=4.27)
world.update(size=[2*W,2*D],bounds=[-half,-D-depth,3*half,depth])
for n in world['nodes']:
 i,j=map(int,n['id'].split(':'));n.update(x=(i+.5)*W,z=j*D);marker(n['id'],n['x'],n['z'])
sites={a['id']:a for a in world['sites']}
doors={m['locationId']:m['position'][:] for m in maple['markers'] if m['objectId'].startswith('DOOR_')}
maple['chunks']=[c for c in maple['chunks'] if c['locationId'] in doors]
legacy={}
for c in maple['chunks']:
 if '/buildings/' in c['assetPath']:
  a,b=c['boundingBox'];legacy[c['locationId']]=(b[0]-a[0],max(abs(a[2]),abs(b[2]))-7)
shifts={}
boxes=[]
for cell in world['cells']:
 i,j=map(int,cell['id'].split(':'));x,z=i*W,j*D
 cell.update(x=x,z=z,bounds=[x-half,z-depth,x+half,z+depth])
 original=cell['walls'];walls=cell['walls']=[]
 props=cell['props'];cell['props']=[]
 for t in [-1,1]:
  row=[(l['x'],l['site'],width(shops[l['site']]),extent(shops[l['site']],1),l) for l in cell['lots'] if l['side']==t]
  if i==j==0:row.extend((p[0],key,*legacy[key],None) for key,p in doors.items() if p[2]*t>0)
  row.sort()
  left=x-(sum(b[2] for b in row)+.04*(len(row)-1))/2
  for a,key,w,back,lot in row:
   xx=left+w/2
   front=z+t*(depth-.08-back)
   dx=xx-a
   boxes.append(dict(id=key,x=xx,z=front,width=w,rear=front+t*back,side=t,cell=cell['id']))
   left+=w+.04
   if lot is None:
    shifts[key]=(dx,front-doors[key][2]);continue
   site=sites[key]
   dz=front-lot['z']
   for o in old.objects:
    if o==shops[key] or (o.type=='MESH' and ((o.data.name.startswith('Lobby') and abs(o.location.x-a)<.01 and abs(o.location.y+lot['z'])<.01) or (o.data.name.startswith('Host') and abs(o.location.x-a)<.01 and abs(o.location.y+site['npc'][1])<.01))):copy(o,dx,dz)
   start=lot['collider']
   lot.update(x=xx,z=front,width=w,collider=len(walls))
   for u,v,g,h in original[start:start+13]:walls.append([u+dx,v+dz,g+dx,h+dz])
   for name in ['entrance','desk','exit','npc']:
    site[name][0]+=dx;site[name][1]+=dz;marker(name+'_'+key,*site[name])
   site['curb']=[xx,z+t*grid['pickup']]
  for name,px,pz,side in props:
   if (pz-j*48)*t<0:continue
   nx=x+px-i*48
   nz=z+t*(3.82 if name=='Bench' else 3.66)
   if name=='BusStop':nx=sites['bus-stop']['curb'][0]-1.88
   o=next(o for o in old.objects if o.name.startswith(name) and abs(o.location.x-px)<.01 and abs(o.location.y+pz)<.01)
   copy(o,nx-px,nz-pz)
   cell['props'].append([name,nx,nz,side])
   r,d=(1,.29) if name=='Bench' else (.2,.2)
   walls.append([nx-r,nz-d,nx+r,nz+d])
for o in old.objects:
 if 'Maple Street' not in o.users_collection[0].name or o.name.startswith('street'):continue
 t=-1 if sum(v[1] for v in o.bound_box)>0 else 1
 key=next(k for k,p in doors.items() if p[2]*t>0 and abs(next(c for c in maple['chunks'] if c['locationId']==k)['position'][0]-o.location.x)<.01)
 copy(o,*shifts[key])
for c in maple['chunks']:
 dx,dz=shifts[c['locationId']]
 for p in [c['position'],*c['boundingBox']]:p[0]+=dx;p[2]+=dz
for b in maple['collision']:
 key=min(doors,key=lambda k:abs(doors[k][0]-(b[0]+b[2])/2)+100*(doors[k][2]*b[1]<0))
 dx,dz=shifts[key]
 for k in [0,2]:b[k]+=dx;b[k+1]+=dz
for m in maple['markers']:
 p=m['position']
 if m['locationId'] in shifts:
  dx,dz=shifts[m['locationId']];p[0]+=dx;p[2]+=dz
 elif m['objectId']=='SPAWN_PLAYER':p[:]=[doors['cafe'][0]+shifts['cafe'][0],0,-3.65]
 else:p[2]=-cross
world['footprints']=boxes
print(W,D,len(boxes),len(buildings.objects))
exec((base/'streets.py').read_text(encoding='utf-8-sig'))

