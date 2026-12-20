from PIL import Image, ImageDraw, ImageFont
D='/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone/06-phone-notify/'
FONT='/System/Library/Fonts/AppleSDGothicNeo.ttc'
f=lambda s,b=False: ImageFont.truetype(FONT,s,index=6 if b else 0)
src=Image.open(D+'before-settings-end-360.png').convert('RGB')
BG=(249,250,251); LINE=(215,219,225); BLUE=(25,103,210)
def wrap(d,text,font,w):
    out=[];cur=''
    for word in text.split(' '):
        t=(cur+' '+word).strip()
        if d.textlength(t,font=font)>w: out.append(cur); cur=word
        else: cur=t
    out.append(cur); return out
def make(name, on=True, note=True):
    H=2400; c=Image.new('RGB',(1080,H),BG)
    c.paste(src.crop((0,0,1080,290)),(0,0))
    body=src.crop((0,770,1080,2160)); c.paste(body,(0,290)); y=290+(2160-770)
    sec=Image.new('RGB',(1080,620),(255,255,255)); d=ImageDraw.Draw(sec)
    d.rectangle([0,0,48,620],fill=BG); d.rectangle([1032,0,1080,620],fill=BG)
    d.line([(49,0),(49,620)],fill=LINE,width=3); d.line([(1031,0),(1031,620)],fill=LINE,width=3)
    d.line([(96,20),(984,20)],fill=(232,234,238),width=2)
    yy=60
    d.text((96,yy),'알림 받지 않는 시간',font=f(46,True),fill=(28,28,30))
    # switch
    sx,sy=852,yy-6
    d.rounded_rectangle([sx,sy,sx+132,sy+76],radius=38,fill=BLUE if on else (200,203,210))
    kx=sx+64 if on else sx+8
    d.ellipse([kx,sy+8,kx+60,sy+68],fill=(255,255,255))
    yy+=90
    t='켜 두면 이 시간에는 알림 소리·진동을 내지 않아요. 쉬는 동안 온 일은 끝나는 시각에 한 번에 알려 드려요.' if note else ''
    for ln in wrap(d,t,f(38),880): d.text((96,yy),ln,font=f(38),fill=(95,99,104)); yy+=54
    yy+=26
    chips=[('시작','22:00'),('다음 날 종료','08:00')]
    x=96
    for lab,v in chips:
        w=420
        d.rounded_rectangle([x,yy,x+w,yy+150],radius=28,fill=(240,242,246) if on else (246,247,249),outline=LINE,width=2)
        d.text((x+32,yy+20),lab,font=f(36),fill=(95,99,104) if on else (170,172,178))
        d.text((x+32,yy+66),v,font=f(50,True),fill=(28,28,30) if on else (170,172,178))
        x+=w+48
    yy+=150+30
    if not on: d.text((96,yy),'스위치를 켜면 시간을 고를 수 있어요',font=f(38),fill=(120,124,130)); yy+=60
    sec=sec.crop((0,0,1080,yy+10))
    c.paste(sec,(0,y)); y+=sec.height
    c.paste(src.crop((0,2160,1080,2225)),(0,y)); y+=65
    c.save(D+name); print(name, y)
make('after-settings-360.png', on=True)
make('after-settings-off-360.png', on=False)
