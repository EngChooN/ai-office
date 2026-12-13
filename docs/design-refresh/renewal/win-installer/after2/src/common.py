import os, sys
REPO=os.environ.get("AO_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../..")))
FONTS=os.environ.get("AO_FONTS", "/tmp/ao-fonts")  # Galmuri woff2를 ttf로 바꾼 폴더(README 참고)
from PIL import Image, ImageDraw, ImageFont
import math
W,H=320,200
SCENE_H=152
FB=ImageFont.truetype(FONTS+'/Galmuri11-Bold.ttf',12)
FR=ImageFont.truetype(FONTS+'/Galmuri11.ttf',12)
F9=ImageFont.truetype(FONTS+'/Galmuri9.ttf',10)
def progress(t):
    # 6초 동안 90%까지 빨리→천천히, 그 뒤는 98% 근처까지 아주 느리게. 100%는 그리지 않는다
    if t<=6: return 0.9*(1-(1-t/6)**2.2)
    return 0.9+0.08*(1-math.exp(-(t-6)/10))
def panel(img,t,theme):
    d=ImageDraw.Draw(img)
    bg,line,text,sub,track,fill=theme
    d.rectangle((0,SCENE_H,W,H),fill=bg)
    d.line((0,SCENE_H,W,SCENE_H),fill=line)
    dots='.'*(int(t*2)%4)
    d.text((16,SCENE_H+9),'설치하는 중'+dots,font=FB,fill=text)
    tw=d.textlength('AI Office',font=FR)
    d.text((W-16-tw,SCENE_H+9),'AI Office',font=FR,fill=sub)
    x0,y0,x1,y1=16,SCENE_H+30,W-16,SCENE_H+37
    d.rounded_rectangle((x0,y0,x1,y1),radius=3,fill=track)
    p=progress(t); xf=x0+round((x1-x0)*p)
    if xf-x0>=6: d.rounded_rectangle((x0,y0,xf,y1),radius=3,fill=fill)
    return img
