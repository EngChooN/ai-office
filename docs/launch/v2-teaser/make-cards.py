from PIL import Image,ImageDraw,ImageFont,ImageFilter
import glob
S=[Image.open(f).convert('RGB') for f in sorted(glob.glob('shots/*png'))]
P='#6041db';N='#1B1930';G='#55516e'
def label(x,y,t,s,c=N,b=None,m=840):
 while True:
  f=ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc',s,index=6)
  w=f.getlength(t)
  if w<=m:break
  s-=1
 if b:d.rounded_rectangle((x-w/2-28,y-s*.8,x+w/2+28,y+s*.8),50,b)
 d.text((x,y),t,font=f,fill=c,anchor='mm')
def shot(i,x,y,w,h,top=0,sw=None):
 a=S[i];sw=sw or a.width
 a=a.crop((0,top,sw,top+round(sw*h/w))).resize((w,h),Image.Resampling.LANCZOS)
 mask=Image.new('L',(w,h));ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),30,255)
 x-=w//2
 d.rounded_rectangle((x-6,y-6,x+w+5,y+h+5),36,N if i not in [1,3,5,8,10] else '#bdb8cf')
 A.paste(a,(x,y),mask)
titles=['처음 써도 쉬운 5가지 변화','켜자마자 오늘 할 일','메모 한 줄로 일 맡기기','어디까지 했는지 보여요','결과는 엑셀 파일로','뭘 시킬지 몰라도 괜찮아요','이것도 달라져요']
subs=['곧 출시','자주 쓰는 메뉴는 6개로 줄였어요','[시키기]를 누르고 직원을 골라요','단계마다 쉬운 말로 알려 줘요','엑셀·워드·파워포인트를 앱에서 바로 봐요','예시 고르고 빈칸만 채워요']
sheet=Image.new('RGB',(1080,676))
for k in range(8):
 A=Image.new('RGB',(1080,1350),'#FBFAFF');d=ImageDraw.Draw(A)
 if k<7:
  label(540,98,'AI Office 2.0    /    0%d  ·  08'%(k+1),32,P,'#eeeaff')
  label(540,230,titles[k],78)
  if k<6:label(540,332,subs[k],46,P)
 if k==0:
  shot(0,540,448,800,895)
 elif k<6:
  i,j,u,v,h=[(1,2,94,104,774),(3,4,560,0,701),(5,6,0,372,726),(8,9,0,0,764),(10,11,336,350,705)][k-1]
  label(290,452,'지금  1.0',35,'white',G);label(790,452,'2.0',35,'white',P)
  y=530
  if k in [2,5]:
   label(290,550,'메모가 없었어요' if k==2 else '예시 몇 줄만 있었어요',36,G)
   y=610
  shot(i,290,y,418,{3:713,5:618}.get(k,h-55),u,350 if k==1 else None)
  shot(j,790,520,462,h,v,413 if k==1 else None)
 elif k==6:
  for r,(i,t,z,u) in enumerate([(12,'밝게 또는 어둡게','눈이 편한 쪽을 골라요',0),(13,'생활 심부름','항공권 가격도 비교해 줘요',220),(14,'페이지 지켜보기','바뀐 내용만 알려 줘요',0)]):
   y=350+r*310;shot(i,307,y,374,238,u);label(742,y+80,t,48,P);label(742,y+156,z,37,G,m=440)
   if r==1:label(742,y+214,'결제·예약 확정은 직원이 하지 않아요',30,m=440)
 else:
  A=Image.blend(S[0].resize((1080,2337)).crop((0,0,1080,1350)).filter(ImageFilter.GaussianBlur(24)),A,.8);d=ImageDraw.Draw(A)
  a=Image.open('../../../app/build/icon.png').convert('RGBA').resize((386,386));A.paste(a,(347,289),a)
  label(540,781,'AI Office 2.0',118);label(540,930,'곧 출시',76,P);label(540,1120,'@ai_office_hq',42,G)
 f='cards/%02d.png'%(k+1);A.save(f);a=Image.open(f);assert a.size==(1080,1350);sheet.paste(a.resize((270,338)),(k%4*270,k//4*338))
sheet.save('overview.png')
