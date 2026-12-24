from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0):
    return ImageFont.truetype(F,sz,index={0:0,1:4,2:6}[w])
BLUE=(10,132,255); INK=(28,28,30); SUB=(99,99,102); LINE=(229,229,234)

base=Image.open('base.png').convert('RGB')
im=base.copy()

def shadow(box,r=14):
    sh=Image.new('L',im.size,0)
    ImageDraw.Draw(sh).rounded_rectangle((box[0],box[1]+4,box[2],box[3]+4),radius=r,fill=90)
    sh=sh.filter(ImageFilter.GaussianBlur(8))
    im.paste((0,0,0),(0,0),sh.point(lambda v:int(v*0.6)))

def card(box,r=14):
    shadow(box,r)
    ImageDraw.Draw(im).rounded_rectangle(box,radius=r,fill=(255,255,255))

def tail(p0,p1,col=(255,255,255)):
    d=ImageDraw.Draw(im)
    d.line([p0,p1],fill=col,width=2)

def heart(d,cx,cy,s,col):
    d.ellipse((cx-s,cy-s*0.6,cx,cy+s*0.4),fill=col)
    d.ellipse((cx,cy-s*0.6,cx+s,cy+s*0.4),fill=col)
    d.polygon([(cx-s+1,cy),(cx+s-1,cy),(cx,cy+s)],fill=col)

def cup(d,cx,cy):
    # 흰 동그라미 + 커피잔
    d.ellipse((cx-12,cy-12,cx+12,cy+12),fill=(255,255,255),outline=(200,200,205))
    d.rounded_rectangle((cx-7,cy-4,cx+4,cy+7),radius=2,fill=(140,90,60))
    d.arc((cx+1,cy-2,cx+9,cy+5),-90,90,fill=(140,90,60),width=2)
    for dx in (-4,0):
        d.line([(cx+dx,cy-7),(cx+dx+1,cy-10)],fill=(150,150,155),width=1)

def star(d,cx,cy,R=11):
    d.ellipse((cx-14,cy-14,cx+14,cy+14),fill=(255,255,255),outline=(200,200,205))
    pts=[]
    for i in range(10):
        a=-math.pi/2+i*math.pi/5
        rr=R if i%2==0 else R*0.45
        pts.append((cx+rr*math.cos(a),cy+rr*math.sin(a)))
    d.polygon(pts,fill=(255,204,0),outline=(220,160,0))

# ---------- ① 정리드 인사 ----------
jr=(493,430)
b1=(140,326,372,384)
tail((372,368),(478,420))
card(b1)
d=ImageDraw.Draw(im)
d.text((158,343),'안녕하세요, 대표님!',font=font(19,2),fill=INK)
# 손 흔드는 표시 (정리드 오른쪽 위)
hx,hy=505,403
d.ellipse((hx-9,hy-9,hx+9,hy+9),fill=(255,214,170),outline=(200,140,90),width=2)
for k in range(3):
    d.line([(hx-7+k*5,hy-9),(hx-7+k*5,hy-15)],fill=(200,140,90),width=2)
for rr in (14,20):
    d.arc((hx-rr,hy-rr,hx+rr,hy+rr),-70,-20,fill=(255,255,255),width=2)
    d.arc((hx-rr,hy-rr,hx+rr,hy+rr),200,250,fill=(255,255,255),width=2)

# ---------- ② 쉬는 직원 커피잔 · 끝낸 직원 별 ----------
cup(d,584,400)   # 김버전
cup(d,589,478)   # 박패턴 (머리 오른쪽)
star(d,535,426)  # 강백엔

# ---------- ③ 강백엔 직원 카드 ----------
cb=(822,322,1030,604)
tail((822,380),(551,424))
card(cb)
d=ImageDraw.Draw(im)
x0,y0=cb[0]+16,cb[1]+16
# 얼굴: 오른쪽 목록에서 잘라 원으로
face=base.crop((1082,505,1110,533)).resize((56,56),Image.NEAREST)
m=Image.new('L',(56,56),0); ImageDraw.Draw(m).ellipse((0,0,55,55),fill=255)
d.ellipse((x0-2,y0-2,x0+57,y0+57),fill=(242,242,247))
im.paste(face,(x0,y0),m)
d.ellipse((x0-2,y0-2,x0+57,y0+57),outline=LINE,width=2)
d.text((x0+68,y0+6),'강백엔',font=font(19,2),fill=INK)
d.text((x0+68,y0+33),'백엔드 개발자',font=font(14),fill=SUB)
# 특기 뱃지
y=y0+72
d.text((x0,y),'특기',font=font(13,1),fill=SUB)
y+=20
for t in ('버그 잡기 달인','빠른 손'):
    w=d.textlength(t,font=font(14,1))
    d.rounded_rectangle((x0,y,x0+w+22,y+26),radius=13,fill=(230,242,255))
    d.text((x0+11,y+4),t,font=font(14,1),fill=BLUE)
    y+=32
y+=4
d.line([(x0,y),(cb[2]-16,y)],fill=LINE,width=1)
y+=10
d.text((x0,y),'오늘 3건 끝냄',font=font(15,1),fill=INK)
d.text((x0,y+22),'함께한 지 42일',font=font(14),fill=SUB)
# 칭찬 버튼
by=cb[3]-56
d.rounded_rectangle((x0,by,cb[2]-16,by+40),radius=12,fill=BLUE)
heart(d,x0+50,by+18,8,(255,255,255))
d.text((x0+66,by+10),'칭찬하기',font=font(16,2),fill=(255,255,255))

# ---------- ④ 오큐에이 막힘 ----------
oq=(508,500)
# 땀방울 + 파란 물결
sx,sy=524,488
d.polygon([(sx,sy-9),(sx-5,sy),(sx+5,sy)],fill=(90,170,255))
d.ellipse((sx-5,sy-4,sx+5,sy+5),fill=(90,170,255),outline=(255,255,255))
s2x,s2y=532,481
d.polygon([(s2x,s2y-6),(s2x-3,s2y),(s2x+3,s2y)],fill=(90,170,255))
d.ellipse((s2x-3,s2y-2,s2x+3,s2y+4),fill=(90,170,255),outline=(255,255,255))
b4=(132,628,382,738)
tail((340,628),(500,514))
card(b4)
d=ImageDraw.Draw(im)
d.text((150,645),'막혔어요…',font=font(18,2),fill=INK)
d.text((150,670),'도와주실래요?',font=font(18,2),fill=INK)
d.text((150,700),'오큐에이 · 문제 생김',font=font(13),fill=(215,58,50))
d.rounded_rectangle((280,694,368,724),radius=10,fill=BLUE)
d.text((294,699),'도와주기',font=font(15,2),fill=(255,255,255))

im.save('D-bond.png')
