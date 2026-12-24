import struct, io, sys
from PIL import Image, ImageDraw, ImageFont
# 적용된 실제 아이콘 파일(ico·icns·안드로이드 mipmap)에서 크기별 그림을 꺼내 확인 그림을 만든다.
from pathlib import Path
R=str(Path(__file__).resolve().parents[4])+'/'
def ico():
    d=open(R+'app/build/icon.ico','rb').read(); out={}
    for i in range(struct.unpack('<H',d[4:6])[0]):
        e=d[6+16*i:22+16*i]; sz,off=struct.unpack('<II',e[8:16]); out[e[0] or 256]=Image.open(io.BytesIO(d[off:off+sz])).convert('RGBA')
    return out
def icns():
    d=open(R+'app/build/icon.icns','rb').read(); p=8; out={}
    while p<len(d):
        t=d[p:p+4].decode(); l=struct.unpack('>I',d[p+4:p+8])[0]; out[t]=Image.open(io.BytesIO(d[p+8:p+l])).convert('RGBA'); p+=l
    return out
I=ico(); M=icns()
res=R+'android/app/src/main/res/mipmap-xxxhdpi/'
bg=Image.open(res+'ic_launcher_background.png').convert('RGBA'); fg=Image.open(res+'ic_launcher_foreground.png').convert('RGBA')
full=Image.alpha_composite(bg,fg); n=full.size[0]; v=n*72//108; o=(n-v)//2
vis=full.crop((o,o,o+v,o+v)).resize((256,256),Image.LANCZOS)
def masked(im,shape):
    m=Image.new('L',(im.size[0]*4,)*2,0); d=ImageDraw.Draw(m); s=im.size[0]*4
    if shape=='circle': d.ellipse((0,0,s-1,s-1),fill=255)
    else: d.rounded_rectangle((0,0,s-1,s-1),radius=int(s*0.22),fill=255)
    m=m.resize(im.size,Image.LANCZOS); out=im.copy(); out.putalpha(m); return out
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
f=ImageFont.truetype(F,24); b=ImageFont.truetype(F,32,index=6)
W,H=1760,1500; sh=Image.new('RGB',(W,H),'white'); dr=ImageDraw.Draw(sh)
dr.text((30,20),'새 앱 아이콘 (A3 유리막) — 실제 파일에서 꺼낸 크기별 그림',font=b,fill='#172034')
for sec,(bgc,fgc) in enumerate([('#eef1f5','#253348'),('#1e2430','#eef1f5')]):
    y0=80+sec*700
    dr.rounded_rectangle((20,y0,W-20,y0+680),18,fill=bgc)
    dr.text((40,y0+15),('밝은 바탕' if sec==0 else '어두운 바탕'),font=b,fill=fgc)
    # windows ico row: 1x and 4x zoom for 16/32
    x=40; y=y0+80
    dr.text((x,y),'윈도우 (icon.ico)',font=f,fill=fgc)
    for s in [16,32,64,128]:
        im=I[s]; sh.paste(im,(x,y+40),im); dr.text((x,y+50+s),f'{s}px',font=f,fill=fgc); x+=s+40
    for s in [16,32]:
        z=I[s].resize((s*6,s*6),Image.NEAREST); sh.paste(z,(x,y+40),z); dr.text((x,y+50+s*6),f'{s}px 6배 확대',font=f,fill=fgc); x+=s*6+40
    # mac icns
    x=40; y=y0+330
    dr.text((x,y),'맥 (icon.icns)',font=f,fill=fgc)
    for t,s in [('icp4',16),('icp5',32),('ic12',64),('ic07',128)]:
        im=M[t]; sh.paste(im,(x,y+40),im); dr.text((x,y+50+s),f'{s}px',font=f,fill=fgc); x+=s+40
    im=M['ic09'].resize((256,256),Image.LANCZOS); sh.paste(im,(x,y+20),im); dr.text((x,y+285),'512px (반 크기로 표시)',font=f,fill=fgc); x+=300
    x=1150
    # android
    dr.text((x,y0+80),'안드로이드 (적응형 배경+전경)',font=f,fill=fgc)
    for k,(shape,label) in enumerate([('circle','원형'),('sq','둥근 네모')]):
        im=masked(vis,shape); sh.paste(im,(x+k*290,y0+120),im); dr.text((x+k*290,y0+390),label,font=f,fill=fgc)
        sm=masked(vis.resize((96,96),Image.LANCZOS),shape); sh.paste(sm,(x+k*290,y0+440),sm); dr.text((x+k*290+105,y0+470),'48dp(2배)',font=f,fill=fgc)
sh.save(Path(__file__).resolve().parent/'applied-check.png'); print('ok')
