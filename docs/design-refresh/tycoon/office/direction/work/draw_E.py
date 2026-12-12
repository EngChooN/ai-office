from PIL import Image, ImageDraw, ImageFont, ImageFilter
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0):
    return ImageFont.truetype(F,sz,index={0:0,1:4,2:6}[w])
BLUE=(10,132,255); INK=(28,28,30); GRAY=(150,150,156)
WHITE=(255,255,255)

base=Image.open('base.png').convert('RGB')
im=base.copy()
d=ImageDraw.Draw(im)

# ---------- ① 걷어 내기 ----------
# 경험치 줄 + 층 카드 2개 (흰 판 안쪽 → 흰색)
d.rectangle([114,194,660,306],fill=WHITE)
# 지도 아래 범례 두 줄
d.rectangle([114,818,720,868],fill=WHITE)
# 사무실 설정 버튼 (그림자 포함)
d.rectangle([916,134,1026,142],fill=WHITE); d.rectangle([916,142,1040,192],fill=WHITE)
# 오른쪽 직원 목록 판 → 바깥 바탕색(줄마다 왼쪽·오른쪽 색 사이를 잇기)
L,R=1057,1396
for y in range(116,900):
    cl=base.getpixel((L,y)); cr=base.getpixel((R,y))
    for x in range(L,R+1):
        t=(x-L)/(R-L)
        im.putpixel((x,y),tuple(int(cl[i]+(cr[i]-cl[i])*t) for i in range(3)))
d=ImageDraw.Draw(im)

def dashed_box(box,label,r=12,col=(170,170,176)):
    ov=Image.new('RGBA',im.size,(0,0,0,0))
    od=ImageDraw.Draw(ov)
    x0,y0,x1,y1=box
    dash,gap=8,6
    def hline(y,a,b):
        x=a
        while x<b:
            od.line([(x,y),(min(x+dash,b),y)],fill=col+(200,),width=2); x+=dash+gap
    def vline(x,a,b):
        y=a
        while y<b:
            od.line([(x,y),(x,min(y+dash,b))],fill=col+(200,),width=2); y+=dash+gap
    hline(y0,x0+r,x1-r); hline(y1,x0+r,x1-r); vline(x0,y0+r,y1-r); vline(x1,y0+r,y1-r)
    for (cx,cy,a0,a1) in ((x0,y0,180,270),(x1-2*r,y0,270,360),(x1-2*r,y1-2*r,0,90),(x0,y1-2*r,90,180)):
        od.arc((cx,cy,cx+2*r,cy+2*r),a0,a1,fill=col+(200,),width=2)
    im.paste(ov,(0,0),ov)
    dd=ImageDraw.Draw(im)
    dd.text(label[0],label[1],font=font(14,1),fill=GRAY)

dashed_box((116,196,640,302),((132,240),'지움 · 사무실 단계·경험치 줄, 층 카드 2개'))
dashed_box((116,820,420,866),((132,834),'지움 · 상태 범례'))
dashed_box((924,140,1036,186),((958,154),'지움'))
dashed_box((1066,128,1376,875),((1150,490),'지움 · 직원 목록 판'))

# ---------- ② 오늘 페이지로 가기 ----------
bx0,by0,bx1,by1=444,818,714,868
sh=Image.new('L',im.size,0)
ImageDraw.Draw(sh).rounded_rectangle((bx0,by0+4,bx1,by1+4),radius=14,fill=70)
sh=sh.filter(ImageFilter.GaussianBlur(6))
im.paste((10,80,180),(0,0),sh)
d=ImageDraw.Draw(im)
d.rounded_rectangle((bx0,by0,bx1,by1),radius=14,fill=BLUE)
t='오늘 페이지로 가기 →'
w=d.textlength(t,font=font(19,2))
d.text(((bx0+bx1-w)/2,by0+12),t,font=font(19,2),fill=WHITE)

# ---------- ③ 꾸미기만 강조 ----------
d.rounded_rectangle((815,137,917,189),radius=18,outline=BLUE,width=3)
# 꼬리 말풍선 (아래쪽)
bb=(690,214,1036,262)
sh=Image.new('L',im.size,0)
ImageDraw.Draw(sh).rounded_rectangle((bb[0],bb[1]+4,bb[2],bb[3]+4),radius=14,fill=80)
sh=sh.filter(ImageFilter.GaussianBlur(8))
im.paste((0,0,0),(0,0),sh.point(lambda v:int(v*0.5)))
d=ImageDraw.Draw(im)
d.rounded_rectangle(bb,radius=14,fill=(230,242,255),outline=BLUE,width=2)
d.polygon([(856,215),(866,196),(876,215)],fill=(230,242,255))
d.line([(856,215),(866,196),(876,215)],fill=BLUE,width=2)
d.line([(858,215),(874,215)],fill=(230,242,255),width=2)
t='여기서 할 수 있는 건 꾸미기뿐'
w=d.textlength(t,font=font(17,2))
d.text(((bb[0]+bb[2]-w)/2,bb[1]+13),t,font=font(17,2),fill=BLUE)

im.save('E-minimal.png')
