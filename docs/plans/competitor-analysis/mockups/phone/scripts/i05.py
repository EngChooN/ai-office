from PIL import Image, ImageDraw, ImageFont
D='/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone/05-connect-by-place/'
FONT='/System/Library/Fonts/AppleSDGothicNeo.ttc'
f=lambda s,b=False: ImageFont.truetype(FONT,s,index=6 if b else 0)
def base():
    im=Image.open(D+'before-fail-360.png').convert('RGB'); d=ImageDraw.Draw(im)
    bg=im.getpixel((540,1900)); d.rectangle([0,1240,1080,2300],fill=bg); return im,d
def wrap(d,text,font,w):
    lines=[];cur=''
    for word in text.split(' '):
        t=(cur+' '+word).strip()
        if d.textlength(t,font=font)>w: lines.append(cur); cur=word
        else: cur=t
    lines.append(cur); return lines
def btn(d,y,label,primary):
    d.rounded_rectangle([72,y,1008,y+174],radius=36,fill=(25,103,210) if primary else (232,234,238))
    fo=f(48,True); tw=d.textlength(label,font=fo)
    d.text(((1080-tw)/2,y+58),label,font=fo,fill=(255,255,255) if primary else (25,103,210))
def after(name, head, body, hints, retry='다시 시도'):
    im,d=base(); y=1255
    d.rounded_rectangle([72,y,1008,y+30],radius=0,fill=None)
    for ln in wrap(d,head,f(46,True),936): d.text((72,y),ln,font=f(46,True),fill=(179,38,30)); y+=66
    for ln in wrap(d,body,f(42),936): d.text((72,y),ln,font=f(42),fill=(60,60,67)); y+=60
    y+=16
    for h in hints:
        for i,ln in enumerate(wrap(d,h,f(40),900)): d.text((72 if i==0 else 108,y),ln,font=f(40),fill=(90,90,98)); y+=58
    y+=36; btn(d,y,retry,True); y+=174+30
    fo=f(46,True); t='돌아가기'; d.text(((1080-d.textlength(t,font=fo))/2,y+40),t,font=fo,fill=(25,103,210))
    im.save(D+name); print(name)
after('after-fail-360.png','PC에 닿지 않았어요','PC에서 AI Office 앱이 열려 있는지 확인해 주세요. 입력한 주소와 코드는 그대로 있어요.',
  ['· 같은 와이파이에서 쓰면: 휴대폰이 PC와 같은 와이파이에 있는지','· 밖에서 쓰면: 휴대폰 Tailscale이 켜져 있는지'])
after('after-fail-wifi-360.png','PC에 닿지 않았어요','PC에서 AI Office 앱이 열려 있는지 확인해 주세요. 입력한 주소와 코드는 그대로 있어요.',
  ['· 휴대폰이 PC와 같은 와이파이에 있는지 확인해 주세요'])
