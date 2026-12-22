# Preserve the authored Maple GLBs. Adapt the width of their individual bays only.
source=base.parents[1]/'backups/pre-mainstreet'
maple=json.loads((source/'worlds/maple.json').read_text())
original=json.loads((source/'city/index.json').read_text())['sites']
anchors={m['locationId']:m['position'][0] for m in maple['markers'] if m['objectId'].startswith('ENTRANCE_')}
def newx(x,anchor):return anchor*8.8/12-4.4+(x-anchor)*.84
maple['chunks']=[a for a in maple['chunks'] if '/props/' not in a['assetPath']]
for chunk in maple['chunks']:
 if chunk['locationId'] in anchors:
  anchor=anchors[chunk['locationId']]
  chunk['scale'][0]=.84
  chunk['position'][0]=newx(0,anchor)
  for p in chunk['boundingBox']:p[0]=newx(p[0],anchor)
maple['markers']=[m for m in maple['markers'] if m['objectId']!='INTERACT_MAILBOX']
for m in maple['markers']:
 if m['locationId'] in anchors:m['position'][0]=newx(m['position'][0],anchors[m['locationId']])
 if m['objectId']=='SPAWN_PLAYER':m['position']=[newx(0,0),0,-3.62]
cut=maple['collision'].index(next(b for b in maple['collision'] if b[0]<-18))
maple['collision']=maple['collision'][:cut]
for b in maple['collision']:
 anchor=round((b[0]+b[2])/24)*12
 for i in [0,2]:b[i]=newx(b[i],anchor)
rows=[([0,1,2,3],[4,5,6,7,8]),([9,10,11,22,13],[12,14,15,16]),([21],[28]),([25,17,26,27],[18,19,20,23,24])]
colors.extend([(1,.96,.86,1),(.46,.21,.11,1)])
exec((base/'storefront.py').read_text(encoding='utf-8-sig'))
def wall(x,z,w,d):
 cell['walls'].append([round(a,3) for a in [x-w/2,z-d/2,x+w/2,z+d/2]])
def prop(key,x,z,t=-1):
 cell['props'].append([key,x,z,t])
 instance(key,x,z,t,'STREET_PROPS')
for cell,pair in zip(cells,rows):
 x,z=cell['x'],cell['z']
 for t,indices in zip([-1,1],pair):
  pitch=7.2 if len(indices)==5 else 8.8
  w=pitch-.4
  front=z+t*(7 if cell['id']=='0:0' else 8)
  for i,n in enumerate(indices):
   xx=x+(i-(len(indices)-1)/2)*pitch if len(indices)>1 else 13.2
   xx=round(xx,3)
   site=original[n].copy()
   v=n%4
   sid=site['id']
   uid='store-'+sid
   facade(n,w)
   kind='Shop'+str(n)
   instance(kind,xx,front,t,'BUILDINGS',uid)
   wallStart=len(cell['walls'])
   scale=min(1,w/8.4)
   for sign in [-1,1]:
    wall(xx+sign*(w/2-.1),front+4.78*t,.22,9.62)
    wall(xx+sign*(w/4+.46),front,w/2-.92,.52)
    wall(xx+sign*3*scale,front+2.85*t,.9*scale,2.2)
    wall(xx+sign*3.09*scale,front+8.45*t,1.76*scale,1.07)
    wall(xx+sign*(w/4+.475),front+t,1.84,.78)
   wall(xx,front+9.5*t,w,.23)
   wall(xx,front+5.44*t,4.18*scale,1)
   wall(xx,front+6.49*t,.72,.7)
   site.update(cell=cell['id'],entrance=[xx,front-t],exit=[xx,front+t],desk=[xx,front+4*t],npc=[xx,front+6.49*t],curb=[xx,z+t*4.7],side=t,variant=v,interior='Lobby'+str(v),bayScale=scale)
   world['sites'].append(site)
   instance(site['interior'],xx,front,t,'INTERIORS').scale.x=scale
   instance('Host'+str(v),*site['npc'],t,'NPC_ASSETS',site['staff'])
   place('DESK_'+sid,None,*site['desk'],t,'INTERACTION_POINTS')
   cell['lots'].append(dict(id=uid,asset=kind,x=xx,z=front,side=t,width=w,site=sid,collider=wallStart))
  for offset in [-9 if pitch==8.8 else -10.8,9 if pitch==8.8 else 10.8]:
   prop('Light',x+offset,z+t*4.42);wall(x+offset,z+t*4.42,.41,.41)
  bx=x-8 if pitch==8.8 else x-3.6
  prop('Bench',bx,z+t*5.04,t);wall(bx,z+t*5.04,2,.58)
  if 27 in indices:prop('BusStop',xx-1.88,z-4.73);wall(xx-1.88,z-4.73,.4,.37)
assert len(world['sites'])==len(original)==29
(out.parent/'worlds/maple.json').write_text(json.dumps(maple,separators=(',',':')))

