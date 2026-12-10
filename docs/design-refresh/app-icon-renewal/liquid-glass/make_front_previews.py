from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
OUT = Path(__file__).resolve().parent
source = Image.open(ROOT / 'app/build/icon.png').convert('RGBA')
a_img = Image.open(OUT / 'A-thin-glass.png').convert('RGBA')
assert source.size == a_img.size == (1024, 1024)
Y, X = np.mgrid[0:1024,0:1024].astype(np.float32)

# Front reflection: a soft glow from the top-left and one diagonal streak across the face.
glow = np.clip(1 - (X+Y-150)/900, 0, 1)**1.8
streak = np.exp(-((X+Y-640)/70)**2) * np.clip(1 - (X-Y)**2/700**2, 0, 1)
fade = np.clip(1 - (Y-500)/450, 0, 1)

def front(base, strength):
    p = np.asarray(base).astype(np.float32).copy()
    s = (strength*(.55*glow + streak) * fade)[:,:,None]
    # Screen blend keeps the pixel lettering readable while lifting the face.
    p[:,:,:3] = 255 - (255-p[:,:,:3]) * (1 - np.clip(s,0,1))
    return Image.fromarray(np.uint8(np.clip(p,0,255)), 'RGBA')

def save(im, name):
    # The alpha channel must stay identical to the base image.
    im.save(OUT / name)
    return im

a0 = save(front(source, .26), 'A0-front-only.png')
a1 = save(front(a_img, .16), 'A1-front-light.png')
a2 = save(front(a_img, .26), 'A2-front-medium.png')
a3 = save(front(a_img, .38), 'A3-front-strong.png')

items=[('원본',source),('A 얇은 유리',a_img),('A0 원본+앞면',a0),('A1 약',a1),('A2 중',a2),('A3 강',a3)]
W,H=1640, 1540
sheet=Image.new('RGB',(W,H),'white'); draw=ImageDraw.Draw(sheet)
font_path='/System/Library/Fonts/AppleSDGothicNeo.ttc'
font=ImageFont.truetype(font_path,25); bold=ImageFont.truetype(font_path,32,index=6)
draw.text((38,22),'앱 아이콘 / 앞면 반사',font=bold,fill='#172034')
draw.text((38,67),'원본 · A · A0~A3  ·  128 / 64 / 192 px',font=font,fill='#526070')
for section, (background,foreground) in enumerate([('#f1f3f6','#253348'),('#202633','#f1f3f6')]):
    y0=110+section*710
    draw.rounded_rectangle((20,y0,W-20,y0+680),radius=18,fill=background)
    draw.text((42,y0+20),'밝은 바탕' if section==0 else '어두운 바탕',font=bold,fill=foreground)
    for i,(name,im) in enumerate(items):
        x=70+i*255
        draw.text((x+96,y0+75),name,font=font,fill=foreground,anchor='mm')
        for size,yy in [(128,y0+100),(64,y0+290),(192,y0+420)]:
            scaled=im.resize((size,size),Image.Resampling.LANCZOS)
            px=x+(192-size)//2
            sheet.paste(scaled,(px,yy),scaled)
            draw.text((x+96,yy+size+15),f'{size} px',font=font,fill=foreground,anchor='ma')
sheet.save(OUT/'comparison-front.png')
