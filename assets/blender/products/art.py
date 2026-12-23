"""Original English retail artwork, no third party photos included."""
from pathlib import Path
import json,random,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[3]/'src/fe'
out=root/'public/assets/3d/products'
data=json.loads((root/'src/engine/store/products.json').read_text(encoding='utf-8'))
atlas=Image.new('RGB',(4096,2048))
surface=Image.new('RGB',(2048,1024))
palette=['bd2427','196d58','ef8121','712d47','194885','6339a1','008c95','df3868','724027','166950','005f94','c23b18']
cream='#fff3d7'
def font(size,bold=True):
    return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd' if bold else 'arial')+'.ttf',size)
for i,item in enumerate(data):
    family,title=item['family'],item['title']
    random.seed(i)
    base='#'+palette[(i+i//8*3)%12]
    accent=['#ffcc42','#98e6d1','#ffa85c','#fde8bd'][i%4]
    if i==64:base='#4195c5'
    if i==81:base='#203c2c'
    image=Image.new('RGB',(1024,512),base)
    pen=ImageDraw.Draw(image)
    orm=Image.new('RGB',image.size,(255,122,0))
    surf=ImageDraw.Draw(orm)
    def line(txt,y,size,color=cream,width=240,x=512):
        while pen.textlength(txt,font=font(size))>width:size-=1
        pen.text((x,y),txt,font=font(size),anchor='mm',fill=color)
    def band(t,b,color,r=118,m=0):
        pen.rectangle((0,t,1024,b),color)
        surf.rectangle((0,t,1024,b),(255,r,m))
    for j in range(55):
        x=random.randrange(1024);y=random.randrange(512)
        pen.ellipse((x,y,x+15,y+15),outline=accent,width=1)
    pen.polygon([(0,390),(1024,305),(1024,512),(0,512)],accent)
    pen.polygon([(0,408),(1024,323),(1024,512),(0,512)],'#143146')
    if family=='can':
        for t,b in [(0,41),(473,511)]:band(t,b,'#cbd1d3',62,255)
    if family=='bottle':
        band(0,61,'#13548c',95);band(62,164,'#a9d5de',42);band(398,511,'#96cbd8',43)
        band(162,171,cream);band(389,398,cream)
    if family=='carton':
        band(0,111,cream);band(0,27,base)
    if family in ('coffee','cup','tub','tray'):
        band(0,58,'#213140' if family=='coffee' else cream,68)
        band(57,65,accent)
    if family in ('bag','bar','tube'):
        for y in [0,478]:
            band(y,y+34,base,86)
            for j in range(0,1024,7):pen.line((j,y,j,y+32),fill='#f9ac6d',width=1)
    if family=='soap':band(0,50,cream,72)
    if family=='onigiri':
        band(0,511,'#1e3428',95)
    if family=='sandwich':
        for y,c in enumerate(['#da9c4d',cream,'#71af31','#ea5141','#fff1bd','#e3ab64']):band(y*86,y*86+85,c)
    # Printed illustration and irregular crumbs, seeds, rice grains and fruit.
    if family not in ('bottle','sandwich','onigiri'):
        pen.ellipse((439,248,585,390),fill=cream)
        if i//8 in (0,3,6,7,10,11):
            food=['#eaac41','#50a65d','#fff2c2','#b77e3d'][i%4]
            for j in range(7):
                x=random.randint(473,545);y=random.randint(284,341)
                pen.ellipse((x-33,y-19,x+33,y+20),fill=food,outline='#98522c',width=3)
                for k in range(18):
                    a=x+random.randint(-24,24);b=y+random.randint(-13,13)
                    pen.ellipse((a,b,a+4,b+3),fill=random.choice([cream,'#aa5c2c','#754526']))
        elif i//8==2:
            for j in range(7):
                pen.line([(x,290+j*9+7*math.sin(x*.15)) for x in range(456,568)],fill='#e49822',width=6)
            pen.arc((452,263,572,370),0,180,fill='#d12e19',width=14)
        else:
            pen.ellipse((457,264,567,374),fill=accent)
            for j in range(8):pen.line((512,319,512+51*math.cos(j*.785),319+51*math.sin(j*.785)),fill=cream,width=4)
    y=192 if family=='bottle' else 133 if family=='carton' else 96
    if family in ('sandwich','onigiri'):
        pen.rounded_rectangle((399,175,625,390),radius=14,fill='#153443')
        y=218
    pen.rounded_rectangle((435,y-19,589,y+18),radius=17,fill=cream)
    line("MAPLE & CO.",y,20,'#163453')
    words=title.upper().split(' ',1)
    for j,word in enumerate(words):line(word,y+58+j*54,55,cream,221)
    if family!='bottle':line(item['size'].upper(),429,22,cream)
    else:line(item['size'].upper(),354,21)
    # Nutrition and barcode reverse panel.
    pen.rectangle((86,131,297,400),fill=cream)
    line("NUTRITION",153,25,'#182530',180,190)
    for j in range(7):pen.rectangle((102,180+j*14,270-random.randrange(36),186+j*14),fill='#182530')
    for x in range(104,278,4):pen.rectangle((x,298,x+random.randrange(3),367),fill='black')
    line(str(250000000000+i),383,17,'#151a1f',180,190)
    line('MAPLE STREET',238,30,cream,180,835)
    line('QUALITY SELECTION',275,18,cream,180,835)
    if family in ('tray','loaf','tub','can','coffee','cup'):
        plate=Image.new('RGB',(280,512),'#192723')
        brush=ImageDraw.Draw(plate)
        if family=='can':
            brush.rectangle((0,0,280,512),fill='#acb9c2')
            brush.ellipse((24,34,256,478),outline='#64727f',width=9)
            brush.ellipse((91,95,189,240),fill='#394955')
            brush.rounded_rectangle((101,205,179,366),31,fill='#d6dbdc',outline='#778084',width=5)
            brush.ellipse((113,267,167,343),fill='#637178')
            surf.rectangle((734,0,1014,512),(255,80,255))
        elif family in ('cup','tub','coffee'):
            brush.rectangle((0,0,280,512),fill=base)
            brush.ellipse((28,42,252,470),outline=cream,width=10)
            brush.text((140,256),"MAPLE",font=font(47),fill=cream,anchor='mm')
        else:
            def morsel(x,y,w,h,c):
                brush.ellipse((x-w-3,y-h+6,x+w+4,y+h+10),fill='#351e10')
                for layer in range(11):
                    t=layer/18
                    value=tuple(min(255,round(channel*(.63+.055*layer))) for channel in bytes.fromhex(c))
                    brush.ellipse((x-w*(1-t),y-h*(1-t*1.24),x+w*(1-t),y+h*(1-1.5*t)),fill=value)
                for _ in range(w):
                    dx=random.randint(-w,w);dy=random.randint(-h,h)
                    if (dx/w)**2+(dy/h)**2<.75:
                        brush.ellipse((x+dx,y+dy,x+dx+3,y+dy+4),fill=random.choice(['#fff1b5','#a15824', '#ffd298']))
            colors={48:'ef6b32',49:'77af34',50:'fff4d8',51:'713758',52:'d93722',53:'ff9114',54:'f7c839',55:'d62a38',56:'df8125',59:'ca5133',60:'edac31',61:'ead8ae',62:'ec8d1a',63:'cd6321',82:'263428',86:'e8a278',87:'f9d28b'}
            if i in (83,87,86,82):
                for _ in range(2500):
                    x=random.randint(10,270);y=random.randint(9,503)
                    brush.ellipse((x,y,x+5,y+11),fill=random.choice(['#cabb8f','#fbf2d4','#fff9ed']))
            if i in (24,26,27,28,29,30,31,58):
                morsel(140,256,127,218,'cd7826')
                for y in range(130,400,82):brush.arc((65,y,215,y+35),0,175,fill=cream,width=11)
            elif i==54:
                for x in (58,103,153,209):brush.arc((x-108,55,x+50,446),-65,65,fill='#f7c839',width=37)
            else:
                for index in range(8):
                    x=73+132*(index%2);y=69+(index//2)*125
                    if i==83 and index>3:continue
                    morsel(x,y,61,60,colors.get(i,'df8534'))
                    if i==82:morsel(x,y,45,44,'f9ead3');morsel(x,y,22,22,'e56624')
                    if i==50:morsel(x,y,32,32,'ffbc20')
                    if i==49 or i==83:morsel(x-23,y+14,22,25,'ce3927')
            surf.rectangle((734,0,1014,512),(255,90,0))
        image.paste(plate,(734,0))
    noise=np.random.default_rng(i).normal(0,2 if family!='onigiri' else 21,(512,1024,1))
    image=Image.fromarray(np.clip(np.asarray(image)+noise,0,255).astype('uint8'))
    image.save(out/f'{i}.webp',quality=85)
    x=i%8;y=i//8
    atlas.paste(image.resize((512,128),Image.Resampling.LANCZOS),(x*512,y*128))
    surface.paste(orm.resize((256,64)),(x*256,y*64))
atlas.save(out/'labels.png')
atlas.save(out/'labels.webp',quality=90)
surface.save(out/'coating.png',optimize=True)
