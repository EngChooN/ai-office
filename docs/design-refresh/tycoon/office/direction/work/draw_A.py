# 방향 A 상황판 대략 그림 (base.png 위에 덧그림)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0): return ImageFont.truetype(F,sz,index=w)  # 0 Regular 4 SemiBold 6 Bold
INK=(28,28,30); SUB=(99,99,102); BLUE=(10,132,255)
GREEN=(52,199,89); YEL=(255,184,0); RED=(255,59,48); GRAY=(142,142,147)

im=Image.open('base.png').convert('RGBA')

def card(box,r=14):
    global im
    sh=Image.new('RGBA',im.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
    x0,y0,x1,y1=box
    sd.rounded_rectangle([x0,y0+4,x1,y1+4],radius=r,fill=(0,0,0,90))
    sh=sh.filter(ImageFilter.GaussianBlur(7))
    im=Image.alpha_composite(im,sh)
    ImageDraw.Draw(im).rounded_rectangle(box,radius=r,fill=(255,255,255))

def tail(p0,p1,col=(255,255,255),w=3):
    d=ImageDraw.Draw(im)
    d.line([p0,p1],fill=col,width=w)
    for p,rr in ((p0,4),(p1,3)):
        d.ellipse([p[0]-rr,p[1]-rr,p[0]+rr,p[1]+rr],fill=col)

def dot(d,c,col,r=7):
    x,y=c
    d.ellipse([x-r-2,y-r-2,x+r+2,y+r+2],fill=(255,255,255))
    d.ellipse([x-r,y-r,x+r,y+r],fill=col)

# 직원 머리(정수리 근처) 위치와 상태
# 직원 얼굴 가운데 (base.png 3배 확대로 잼)
staff={
 '정리드':((493,438),GREEN),'최가독':((438,468),GREEN),'한리뷰':((475,487),YEL),
 '오큐에이':((513,505),RED),'강백엔':((528,462),GREEN),'김버전':((583,432),GRAY),
 '임안드':((620,452),GREEN),'박패턴':((563,477),GRAY)}
OFF=(4,-24)  # 점은 머리 오른쪽 위

# ④ 한리뷰 말풍선 (왼쪽 위 검은 여백) - 꼬리 먼저
tail((474,460),(430,414))
# ③ 오큐에이 설명 카드 (아래 바닥) - 꼬리 먼저
tail((513,522),(470,600))

# ② 숫자 한 줄 띠
d=ImageDraw.Draw(im)
items=[('일하는 중',4,GREEN),('확인 필요',1,YEL),('문제',1,RED),('쉬는 중',2,GRAY)]
f=font(15,4); fn=font(15,6)
x=158; y=331
widths=[]
for lab,n,col in items:
    widths.append(18+d.textlength(lab+' ',font=f)+d.textlength(str(n),font=fn))
total=sum(widths)+ (len(items)-1)*d.textlength('  ·  ',font=f)
card((140,322,int(140+total+36),358),r=18)
d=ImageDraw.Draw(im)
for i,(lab,n,col) in enumerate(items):
    d.ellipse([x,y+5,x+11,y+16],fill=col)
    x+=18
    d.text((x,y),lab+' ',font=f,fill=INK); x+=d.textlength(lab+' ',font=f)
    d.text((x,y),str(n),font=fn,fill=INK); x+=d.textlength(str(n),font=fn)
    if i<len(items)-1:
        d.text((x,y),'  ·  ',font=f,fill=GRAY); x+=d.textlength('  ·  ',font=f)

# ④ 한리뷰 말풍선
card((222,378,440,414),r=14)
d=ImageDraw.Draw(im)
d.ellipse([236,390,248,402],fill=YEL)
d.text((256,386),'결재 기다려요: 파일 수정',font=font(15,4),fill=INK)

# ③ 오큐에이 설명 카드
bx0,by0,bx1,by1=300,600,640,742
card((bx0,by0,bx1,by1))
d=ImageDraw.Draw(im)
d.ellipse([bx0+18,by0+22,bx0+30,by0+34],fill=RED)
d.text((bx0+38,by0+16),'오큐에이 · 문제 생김',font=font(18,6),fill=INK)
d.text((bx0+18,by0+50),'폰 시험 화면에 연결이 안 돼요 · 3분째',font=font(15),fill=SUB)
d.rounded_rectangle([bx0+18,by0+84,bx1-18,by0+124],radius=10,fill=BLUE)
t='자세히 보기'; tw=d.textlength(t,font=font(15,6))
d.text(((bx0+bx1-tw)/2,by0+94),t,font=font(15,6),fill=(255,255,255))

# ① 머리 위 색 점 (오큐에이는 눌린 표시로 파란 고리)
d=ImageDraw.Draw(im)
qx,qy=staff['오큐에이'][0]
d.ellipse([qx-15,qy-15,qx+15,qy+17],outline=BLUE,width=3)
for name,(c,col) in staff.items():
    dot(d,(c[0]+OFF[0],c[1]+OFF[1]),col)

im.convert('RGB').save('A-dashboard.png')
