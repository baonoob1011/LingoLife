from pathlib import Path
from PIL import Image
import numpy as np
out=Path(__file__).resolve().parents[3]/'src/fe/public/assets/3d/products'
y,x=np.mgrid[0:256,0:512]
height=np.sin(x*.5+y*.05)*.22+np.cos(x*.13+y*.24)*.25
height+=np.random.default_rng(25).normal(0,.06,height.shape)
height+=np.where((y<17)|(y>238),np.sin(x*1.6)*.76,0)
dy,dx=np.gradient(height)
norm=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1)
norm/=np.linalg.norm(norm,axis=2,keepdims=True)
Image.fromarray(((norm+1)*127.5).astype('uint8')).save(out/'film.png')
