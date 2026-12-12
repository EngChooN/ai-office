# 추천 섞은 안: C 기본 + 일 맡기기 장면을 나란히
from PIL import Image, ImageDraw, ImageFont
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0): return ImageFont.truetype(F,sz,index=w)
W,H=1400,900
a=Image.open('C-tycoon.png'); b=Image.open('C-assign.png')
# 지도+오른쪽 목록 부분만 잘라 크게 보이게
box=(108,128,1050,880)
a=a.crop(box); b=b.crop(box)
s=680/a.width
a=a.resize((680,int(a.height*s)),Image.LANCZOS); b=b.resize((680,int(b.height*s)),Image.LANCZOS)
im=Image.new('RGB',(W,H),(242,242,247)); d=ImageDraw.Draw(im)
top=110
for i,(pic,t,sub) in enumerate([(a,'① 들어오면: 오늘 성과판 + 직원 한눈 카드','키우기(C) 그대로 · 직원을 누르면 오늘 한 일이 보여요'),
                                (b,'② [일 맡기기]를 누르면: 맡길 수 있는 직원이 빛나요','조종실(B)에서는 이것만 가져와요')]):
    x=13+i*694
    d.text((x+4,top-74),t,font=font(20,6),fill=(28,28,30))
    d.text((x+4,top-44),sub,font=font(15),fill=(99,99,102))
    im.paste(pic,(x,top))
    d.rounded_rectangle([x-1,top-1,x+680,top+pic.height],radius=6,outline=(209,209,214))
y=top+a.height+26
d.rounded_rectangle([13,y,W-13,y+110],radius=14,fill=(255,255,255),outline=(229,229,234))
d.text((36,y+18),'가져오는 것',font=font(16,6),fill=(10,132,255))
d.text((150,y+18),'키우기(성과판·우편함·다음 확장 안내) + 지도에서 일 맡기기 + 직원 한눈 카드',font=font(16),fill=(28,28,30))
d.text((36,y+60),'빼는 것',font=font(16,6),fill=(215,0,21))
d.text((150,y+60),'지도에서 바로 승인(내용을 덜 읽고 누를 수 있음) · 기분이 일에 영향 주는 규칙 · 방 직접 짓기(2차로)',font=font(16),fill=(28,28,30))
im=im.crop((0,0,W,y+130))
im.save('mix.png'); print(im.size)
