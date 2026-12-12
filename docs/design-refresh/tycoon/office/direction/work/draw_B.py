# 방향 B 조종실 대략 그림 (base.png 위에 덧그림)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0): return ImageFont.truetype(F,sz,index=w)  # 0 Regular 4 SemiBold 6 Bold
INK=(28,28,30); SUB=(99,99,102); BLUE=(10,132,255); LINE=(229,229,234)
RED=(255,59,48); ORANGE=(255,149,0); WHITE=(255,255,255)

im=Image.open('base.png').convert('RGBA')
def D(): return ImageDraw.Draw(im)

def card(box,r=14,outline=None):
    global im
    sh=Image.new('RGBA',im.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
    x0,y0,x1,y1=box
    sd.rounded_rectangle([x0,y0+4,x1,y1+4],radius=r,fill=(0,0,0,90))
    im=Image.alpha_composite(im,sh.filter(ImageFilter.GaussianBlur(7)))
    D().rounded_rectangle(box,radius=r,fill=WHITE,outline=outline,width=2 if outline else 0)

def tail(p0,p1,col=WHITE,w=3):
    d=D(); d.line([p0,p1],fill=col,width=w)
    for p,rr in ((p0,4),(p1,3)): d.ellipse([p[0]-rr,p[1]-rr,p[0]+rr,p[1]+rr],fill=col)

def btn(d,box,text,fill,fg,f,outline=None):
    d.rounded_rectangle(box,radius=(box[3]-box[1])//2,fill=fill,outline=outline,width=2 if outline else 0)
    tw=d.textlength(text,font=f); th=f.getbbox(text)
    d.text(((box[0]+box[2]-tw)/2,(box[1]+box[3])/2-(th[1]+th[3])/2),text,font=f,fill=fg)

def ring(d,c,r,col=BLUE,w=3):
    d.ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],outline=col,width=w)

def warn_tri(d,cx,cy,s,col=ORANGE):
    d.polygon([(cx,cy-s),(cx+s,cy+s*0.8),(cx-s,cy+s*0.8)],fill=col)
    d.rectangle([cx-1,cy-s*0.35,cx+1,cy+s*0.3],fill=WHITE)
    d.ellipse([cx-1.5,cy+s*0.45,cx+1.5,cy+s*0.65],fill=WHITE)

# 얼굴 가운데 (base.png 3배 확대로 잼)
KANG=(528,462); KIM=(583,432); LIM=(620,452)

# 꼬리 먼저
tail((536,476),(540,580))          # 강백엔 -> 지시 카드
tail((640,456),(706,418))          # 임안드 -> 결과 카드
tail((583,416),(590,392),w=2)      # 김버전 -> 말풍선

# ① 강백엔: 깜빡이는 표시(겹 고리 + 아래 화살표)
d=D()
ring(d,KANG,15,BLUE,3)
ring(d,KANG,21,(10,132,255),1)
ax,ay=KANG[0],KANG[1]-34
d.polygon([(ax-9,ay-10),(ax+9,ay-10),(ax,ay+2)],fill=BLUE,outline=WHITE)
# "눌러서 일 맡기기" 파란 딱지 (화살표 왼쪽 위)
d.line([(500,392),(ax-6,ay-8)],fill=BLUE,width=2)
btn(d,(372,380,508,404),'눌러서 일 맡기기',BLUE,WHITE,font(13,6))

# ① 지시 카드 (아래 가운데 바닥)
x0,y0,x1,y1=300,580,640,780
card((x0,y0,x1,y1))
d=D()
d.text((x0+18,y0+14),'강백엔에게 일 맡기기',font=font(18,6),fill=INK)
d.text((x0+18,y0+42),'직원을 눌러서 바로 일을 맡겨요',font=font(13),fill=SUB)
d.rounded_rectangle([x0+18,y0+66,x1-18,y0+106],radius=10,fill=(242,242,247),outline=LINE)
d.text((x0+38,y0+76),'무엇을 맡길까요?',font=font(15),fill=(142,142,147))
d.line([(x0+31,y0+75),(x0+31,y0+97)],fill=BLUE,width=2)  # 커서
fx=x0+18; f=font(14,4)
for t in ['버그 고치기','기능 추가','코드 정리']:
    w=d.textlength(t,font=f)+26
    btn(d,(fx,y0+118,fx+w,y0+148),t,(235,244,255),BLUE,f)
    fx+=w+8
btn(d,(x1-96,y0+158,x1-18,y0+190),'보내기',BLUE,WHITE,font(15,6))
d.text((x0+18,y0+166),'고르면 바로 일 시작',font=font(13),fill=SUB)

# ② 김버전: 파란 고리 + "일 시작!" 말풍선 (위 검은 여백)
d=D()
ring(d,KIM,15,BLUE,3)
card((548,354,640,390),r=14)
d=D()
d.ellipse([560,366,572,378],fill=BLUE)
d.text((578,361),'일 시작!',font=font(15,6),fill=INK)

# ③ 임안드: 편지 아이콘(빨간 점) — 머리 위
d=D()
ex,ey=LIM[0],LIM[1]-34
d.rounded_rectangle([ex-12,ey-8,ex+12,ey+9],radius=3,fill=WHITE,outline=BLUE,width=2)
d.line([(ex-11,ey-7),(ex,ey+2),(ex+11,ey-7)],fill=BLUE,width=2)
d.ellipse([ex+7,ey-14,ex+17,ey-4],fill=RED,outline=WHITE)

# ③ 결과 카드 (오른쪽 위 검은 여백)
x0,y0,x1,y1=706,326,1024,500
card((x0,y0,x1,y1))
d=D()
d.text((x0+18,y0+14),'임안드',font=font(13,4),fill=SUB)
d.text((x0+18,y0+34),'안드로이드 화면 고치기 끝',font=font(18,6),fill=INK)
d.ellipse([x1-34,y0+18,x1-22,y0+30],fill=RED)
btn(d,(x0+18,y0+72,x0+128,y0+106),'결과 보기',(235,244,255),BLUE,font(15,6))
# 위험 표시가 붙은 [승인]
btn(d,(x0+140,y0+72,x0+230,y0+106),'승인',BLUE,WHITE,font(15,6))
d.rounded_rectangle([x0+136,y0+68,x0+234,y0+110],radius=21,outline=ORANGE,width=3)
# "주의" 딱지
d.rounded_rectangle([x0+244,y0+76,x1-14,y0+102],radius=13,fill=(255,243,224),outline=ORANGE,width=2)
warn_tri(d,x0+260,y0+89,8)
d.text((x0+272,y0+80),'주의',font=font(14,6),fill=(201,52,0))
# 한 줄 경고
d.rounded_rectangle([x0+14,y0+120,x1-14,y0+156],radius=10,fill=(255,243,224))
warn_tri(d,x0+32,y0+138,8)
d.text((x0+46,y0+128),'주의: 내용을 덜 읽고 누를 수 있어요',font=font(14,4),fill=(201,52,0))

im.convert('RGB').save('B-cockpit.png')
