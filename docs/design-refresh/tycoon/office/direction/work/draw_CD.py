# C+D 섞은 안: C(키우기) 그림 바탕 + D(정 붙이기) 말풍선·직원 카드·도와주기 모양
# 그림 3장 → ../dir-CD-1-enter.png, ../dir-CD-2-card.png, ../dir-CD-3-praise.png
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0):
    return ImageFont.truetype(F,sz,index={0:0,1:4,2:6}[w])
BLUE=(10,132,255); INK=(28,28,30); SUB=(99,99,102); LINE=(229,229,234)
PINK=(255,45,85); PINK_BG=(255,234,239); RED=(215,58,50)
C='../../C/'

# ---------- 바탕: C 그림(fix_C와 같은 손질) + 오큐에이 카드 걷어 내기 ----------
def make_base():
    im=Image.open(C+'base-pc.png').convert('RGB')
    # 오큐에이 설명 카드 자리를 같은 시점의 다른 C 그림(카드 없음)으로 덮기
    im.paste(Image.open(C+'build-3-pc.png').convert('RGB').crop((490,405,750,560)),(490,405))
    # fix_C.py와 같은 손질: 성과판에 가려진 '최가독' 이름표 옮기기
    im.paste(im.crop((339,333,368,347)),(339,359))
    d=ImageDraw.Draw(im)
    f=ImageFont.truetype(F,10,index=6)
    w=d.textlength('최가독',font=f)
    d.rounded_rectangle([343,345,343+w+10,359],radius=3,fill=(32,27,38))
    d.text((348,346),'최가독',font=f,fill=(255,255,255))
    return im

BASE=make_base()

# ---------- 그리기 도구 (draw_D.py와 같은 모양) ----------
def shadow(im,box,r=14):
    sh=Image.new('L',im.size,0)
    ImageDraw.Draw(sh).rounded_rectangle((box[0],box[1]+4,box[2],box[3]+4),radius=r,fill=90)
    sh=sh.filter(ImageFilter.GaussianBlur(8))
    im.paste((0,0,0),(0,0),sh.point(lambda v:int(v*0.6)))

def card(im,box,r=14,fill=(255,255,255)):
    shadow(im,box,r)
    ImageDraw.Draw(im).rounded_rectangle(box,radius=r,fill=fill)

def tail(im,p0,p1,col=(255,255,255)):
    ImageDraw.Draw(im).line([p0,p1],fill=col,width=2)

def heart(d,cx,cy,s,col):
    d.ellipse((cx-s,cy-s*0.6,cx,cy+s*0.4),fill=col)
    d.ellipse((cx,cy-s*0.6,cx+s,cy+s*0.4),fill=col)
    d.polygon([(cx-s+1,cy),(cx+s-1,cy),(cx,cy+s)],fill=col)

def cup(d,cx,cy):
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

def wave(d,hx,hy):
    # 손 흔드는 표시
    d.ellipse((hx-8,hy-8,hx+8,hy+8),fill=(255,214,170),outline=(200,140,90),width=2)
    for k in range(3):
        d.line([(hx-6+k*5,hy-8),(hx-6+k*5,hy-14)],fill=(200,140,90),width=2)
    for rr in (13,19):
        d.arc((hx-rr,hy-rr,hx+rr,hy+rr),-70,-20,fill=(255,255,255),width=2)
        d.arc((hx-rr,hy-rr,hx+rr,hy+rr),200,250,fill=(255,255,255),width=2)

def ring(d,cx,cy):
    # 누른 직원 표시
    for k,col in ((0,BLUE),(3,(255,255,255))):
        d.ellipse((cx-24-k,cy-30-k,cx+24+k,cy+30+k),outline=col,width=2)

def resting_and_star(d):
    star(d,527,326)   # 강백엔: 막 일을 끝냄
    cup(d,608,700)    # 아래쪽 쉬는 직원

# 직원 카드: 강백엔 (step 2: 칭찬 전, step 3: 칭찬 후)
def staff_card(im,after):
    cb=(796,298,1028,656)
    tail(im,(796,360),(520,372))
    card(im,cb)
    d=ImageDraw.Draw(im)
    x0,y0=cb[0]+16,cb[1]+16
    face=BASE.crop((1080,526,1110,556)).resize((52,52),Image.NEAREST)
    m=Image.new('L',(52,52),0); ImageDraw.Draw(m).ellipse((0,0,51,51),fill=255)
    d.ellipse((x0-2,y0-2,x0+53,y0+53),fill=(242,242,247))
    im.paste(face,(x0,y0),m)
    d.ellipse((x0-2,y0-2,x0+53,y0+53),outline=LINE,width=2)
    d.text((x0+64,y0+4),'강백엔',font=font(19,2),fill=INK)
    d.text((x0+64,y0+30),'백엔드 개발자',font=font(14),fill=SUB)
    y=y0+66
    d.text((x0,y),'특기',font=font(13,1),fill=SUB)
    x=x0+34
    for t in ('버그 잡기 달인','빠른 손'):
        w=d.textlength(t,font=font(13,1))
        d.rounded_rectangle((x,y-3,x+w+18,y+21),radius=12,fill=(230,242,255))
        d.text((x+9,y),t,font=font(13,1),fill=BLUE)
        x+=w+24
    y+=32
    d.line([(x0,y),(cb[2]-16,y)],fill=LINE,width=1)
    y+=10
    d.text((x0,y),'오늘 끝낸 일 4건',font=font(15,1),fill=INK)
    d.text((x0,y+22),'함께한 지 42일',font=font(14),fill=SUB)
    y+=52
    # 친해짐 단계 (하트)
    box=(x0,y,cb[2]-16,y+64)
    d.rounded_rectangle(box,radius=10,fill=PINK_BG)
    lv=3 if after else 2
    d.text((x0+10,y+8),f'친해짐 {lv}단계',font=font(15,2),fill=INK)
    for i in range(3):
        heart(d,box[2]-62+i*20,y+16,7,PINK if i<lv else (255,190,204))
    n=8 if after else 7
    d.text((x0+10,y+36),f'하트 {n} · 칭찬하면 쌓여요' if not after else f'하트 {n} · 자리 꾸밈 열림',font=font(13),fill=SUB)
    y+=76
    by=y
    if not after:
        d.rounded_rectangle((x0,by,cb[2]-16,by+40),radius=12,fill=BLUE)
        heart(d,x0+56,by+18,8,(255,255,255))
        d.text((x0+72,by+10),'칭찬하기',font=font(16,2),fill=(255,255,255))
    else:
        d.rounded_rectangle((x0,by,cb[2]-16,by+40),radius=12,fill=(242,242,247))
        d.text((x0+40,by+10),'오늘 칭찬했어요 ✓',font=font(16,2),fill=SUB)
    d.text((x0,by+50),'칭찬해도 일 결과는 바뀌지 않아요',font=font(12),fill=SUB)

def save(im,name,step,line):
    BH=104
    out=Image.new('RGB',(1400,im.height+BH),(255,255,255)); d=ImageDraw.Draw(out)
    tag='C+D'
    f1=font(34,2); tw=d.textlength(tag,font=f1)
    # C 보라 → D 분홍 띠
    g=Image.new('RGB',(int(tw+32),56))
    for xx in range(g.width):
        t=xx/(g.width-1)
        c=tuple(int(a+(b-a)*t) for a,b in zip((175,82,222),(255,45,85)))
        ImageDraw.Draw(g).line([(xx,0),(xx,55)],fill=c)
    m=Image.new('L',g.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,g.width-1,55),radius=14,fill=255)
    out.paste(g,(28,22),m)
    d.text((44,27),tag,font=f1,fill=(255,255,255))
    x=28+tw+32+18
    nm='섞은 안 (대표 미확인)'
    d.text((x,22),nm,font=font(34,2),fill=INK)
    d.text((x+d.textlength(nm,font=font(34,2))+18,33),line,font=font(24),fill=(72,72,74))
    sw=d.textlength(step,font=font(20,2))
    d.rounded_rectangle((1372-sw-28,30,1372,70),radius=20,fill=(242,242,247))
    d.text((1372-sw-14,38),step,font=font(20,2),fill=INK)
    d.line([(0,BH-1),(1400,BH-1)],fill=LINE,width=2)
    out.paste(im,(0,BH))
    out.save('../'+name); print('ok',name,out.size)

LINE1='일을 끝내면 사무실이 크고, 칭찬하면 직원과 친해져요'

# ---------- ① 들어오면 ----------
im=BASE.copy(); d=ImageDraw.Draw(im)
# 문 옆 직원: 큰 인사 말풍선
b1=(150,588,392,640)
tail(im,(392,620),(418,552))
card(im,b1)
d=ImageDraw.Draw(im)
d.text((168,601),'안녕하세요, 대표님!',font=font(19,2),fill=INK)
wave(d,447,540)
# 임안드: 작은 인사
b2=(690,330,846,368)
tail(im,(690,352),(664,360))
card(im,b2,r=12)
d=ImageDraw.Draw(im)
d.text((704,339),'오셨어요, 대표님!',font=font(15,2),fill=INK)
wave(d,676,336)
resting_and_star(d)
save(im,'dir-CD-1-enter.png','① 들어오면',LINE1)

# ---------- ② 직원 카드 ----------
im=BASE.copy(); d=ImageDraw.Draw(im)
resting_and_star(d)
ring(d,497,372)
staff_card(im,after=False)
save(im,'dir-CD-2-card.png','② 직원을 누르면',LINE1)

# ---------- ③ 칭찬한 뒤 ----------
im=BASE.copy(); d=ImageDraw.Draw(im)
resting_and_star(d)
ring(d,497,372)
staff_card(im,after=True)
d=ImageDraw.Draw(im)
# 강백엔 머리 위 하트 +1
hb=(532,344,596,370)
d.rounded_rectangle(hb,radius=13,fill=PINK)
heart(d,550,355,7,(255,255,255))
d.text((562,347),'+1',font=font(16,2),fill=(255,255,255))
# 친해짐 단계 오름 안내 (아래쪽 알림)
nb=(556,556,786,652)
card(im,nb,r=14,fill=(255,255,255))
d=ImageDraw.Draw(im)
d.rounded_rectangle((nb[0],nb[1],nb[0]+6,nb[3]),radius=3,fill=PINK)
d.text((nb[0]+18,nb[1]+12),'친해짐 3단계!',font=font(17,2),fill=PINK)
d.text((nb[0]+18,nb[1]+38),'강백엔 자리 꾸밈이 열렸어요',font=font(14,1),fill=INK)
d.text((nb[0]+18,nb[1]+64),'명패 · 화분',font=font(13),fill=SUB)
d.rounded_rectangle((nb[2]-96,nb[3]-36,nb[2]-14,nb[3]-10),radius=9,fill=BLUE)
d.text((nb[2]-86,nb[3]-32),'꾸미러 가기',font=font(14,2),fill=(255,255,255))
# 돈과 하트는 따로 (성과판 아래)
rb=(132,418,340,470)
d.rounded_rectangle(rb,radius=12,fill=(32,30,36))
d.text((146,426),'코인은 일을 끝내야만',font=font(13,1),fill=(255,214,10))
d.text((146,446),'하트는 칭찬해야만 쌓여요',font=font(13,1),fill=(255,140,165))
# 오큐에이 막힘
sx,sy=494,450
d.polygon([(sx,sy-9),(sx-5,sy),(sx+5,sy)],fill=(90,170,255))
d.ellipse((sx-5,sy-4,sx+5,sy+5),fill=(90,170,255),outline=(255,255,255))
b4=(140,600,392,722)
tail(im,(360,600),(462,462))
card(im,b4)
d=ImageDraw.Draw(im)
d.text((158,614),'막혔어요…',font=font(18,2),fill=INK)
d.text((158,639),'도와주실래요?',font=font(18,2),fill=INK)
d.text((158,670),'오큐에이 · 문제 생김',font=font(13),fill=RED)
d.text((158,692),'누르면 오큐에이 대화로 가요',font=font(12),fill=SUB)
d.rounded_rectangle((292,664,378,694),radius=10,fill=BLUE)
d.text((305,669),'도와주기',font=font(15,2),fill=(255,255,255))
save(im,'dir-CD-3-praise.png','③ 칭찬한 뒤',LINE1)
