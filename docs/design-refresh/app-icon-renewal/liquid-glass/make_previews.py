from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
OUT = Path(__file__).resolve().parent
source = Image.open(ROOT / 'app/build/icon.png').convert('RGBA')
assert source.size == (1024, 1024)
a = np.asarray(source).astype(np.float32)
alpha = a[:,:,3] / 255
Y, X = np.mgrid[0:1024,0:1024].astype(np.float32)
mask = Image.fromarray(np.uint8(alpha*255))

def overlay(base, color, strength):
    p = np.asarray(base).astype(np.float32).copy()
    s = np.clip(strength, 0, 1)[:,:,None]
    p[:,:,:3] = p[:,:,:3]*(1-s) + np.array(color)*s
    p[:,:,3] = a[:,:,3]
    return Image.fromarray(np.uint8(np.clip(p,0,255)), 'RGBA')

def rim(width):
    inside = np.asarray(mask.filter(ImageFilter.MinFilter(width))).astype(float)/255
    return np.maximum(0,alpha-inside)

def save(im, name):
    im.save(OUT / name)

edge = rim(17)
top = np.exp(-((Y-108)/27)**2) * np.exp(-((X-510)/340)**6) * alpha
side = edge * (0.22 + 0.35*(1-Y/1024))
a_img = overlay(source, (224,245,255), 0.035*alpha + .19*top + .45*side)
save(a_img, 'A-thin-glass.png')

blur = np.asarray(source.filter(ImageFilter.GaussianBlur(3))).astype(float)
base = a.copy()
band = np.clip((Y-718)/12,0,1)*alpha
# Keep the pixel lettering sharp, lightly frost only the dark band.
dark = np.clip((150-a[:,:,:3].mean(axis=2))/110,0,1)*band
base[:,:,:3] = base[:,:,:3]*(1-(.23*dark)[:,:,None]) + blur[:,:,:3]*(.23*dark)[:,:,None]
b_img = Image.fromarray(np.uint8(np.clip(base,0,255)), 'RGBA')
b_img = overlay(b_img, (160,205,235), .15*dark + .23*np.exp(-((Y-723)/3)**2)*band + .12*edge*band)
save(b_img, 'B-glass-band.png')
# Refract the original pixels only near the edge, without recreating the artwork.
dist = np.minimum.reduce([X-100, 924-X, Y-100, 924-Y])
refraction = np.clip((95-dist)/95,0,1)*alpha
sx = np.clip(np.rint(X+(512-X)*.022*refraction),0,1023).astype(int)
sy = np.clip(np.rint(Y+(512-Y)*.022*refraction),0,1023).astype(int)
c = a.copy()
c[:,:,:3] = a[sy,sx,:3]*refraction[:,:,None]*.55 + a[:,:,:3]*(1-refraction[:,:,None]*.55)
c_img = Image.fromarray(np.uint8(c))
c_img = overlay(c_img,(5,24,44),.12*np.exp(-((Y-882)/55)**2)*alpha)
c_img = overlay(c_img,(221,243,255),.035*alpha+.26*top+.58*rim(29)*(.45+.55*(1-Y/1024)))
save(c_img,'C-thick-glass.png')
# Clear-inspired appearance retains the same source and its text, with less saturation.
d_img = ImageEnhance.Color(source).enhance(.30)
d_img = overlay(d_img,(211,232,238),.12*alpha+.13*top+.32*side)
save(d_img,'D-clear.png')

items=[('Original',source),('A',a_img),('B',b_img),('C',c_img),('D',d_img)]
W,H=1380, 1540
sheet=Image.new('RGB',(W,H),'white'); draw=ImageDraw.Draw(sheet)
font_path='/System/Library/Fonts/Supplemental/Arial.ttf'
font=ImageFont.truetype(font_path,25); bold=ImageFont.truetype(font_path,32)
draw.text((38,22),'App icon / Liquid Glass',font=bold,fill='#172034')
draw.text((38,67),'Original and A–D  ·  128 / 64 / 192 px',font=font,fill='#526070')
for section, (background,foreground) in enumerate([('#f1f3f6','#253348'),('#202633','#f1f3f6')]):
    y0=110+section*710
    draw.rounded_rectangle((20,y0,W-20,y0+680),radius=18,fill=background)
    draw.text((42,y0+20),'LIGHT' if section==0 else 'DARK',font=bold,fill=foreground)
    for i,(name,im) in enumerate(items):
        x=90+i*255
        draw.text((x+60,y0+65),name,font=font,fill=foreground,anchor='mm')
        for size,yy in [(128,y0+100),(64,y0+290),(192,y0+420)]:
            scaled=im.resize((size,size),Image.Resampling.LANCZOS)
            px=x+(192-size)//2
            sheet.paste(scaled,(px,yy),scaled)
            draw.text((x+96,yy+size+15),f'{size} px',font=font,fill=foreground,anchor='ma')
sheet.save(OUT/'comparison.png')
