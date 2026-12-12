# 그림마다 위에 방향 이름과 한 줄 정의 띠를 붙여 direction/ 폴더에 저장
import sys
from PIL import Image, ImageDraw, ImageFont
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,w=0): return ImageFont.truetype(F,sz,index=w)
ITEMS=[
 ('A-dashboard.png','A','상황판','회사가 지금 어떻게 돌아가는지 지도에서 한눈에 봐요',(52,199,89)),
 ('B-cockpit.png','B','조종실','사무실에서 직원을 눌러 바로 일을 맡기고 결재해요',(255,149,0)),
 ('C-tycoon.png','C','키우기(타이쿤)','일을 끝낼수록 사무실이 커지는 게임 같은 재미',(175,82,222)),
 ('D-bond.png','D','정 붙이기','직원을 동료처럼 대하고 친해지는 곳',(255,45,85)),
 ('E-minimal.png','E','줄이기','사무실은 구경·꾸미기만 남기고 다른 페이지에 힘을 실어요',(142,142,147)),
 ('mix.png','추천','섞은 안 (대표 미확인)','키우기를 중심으로, 지도에서 일 맡기기와 직원 한눈 카드만 얹어요',(10,132,255)),
]
for src,tag,name,line,col in ITEMS:
    try: pic=Image.open(src).convert('RGB')
    except FileNotFoundError: print('없음',src); continue
    BH=104
    im=Image.new('RGB',(1400,pic.height+BH),(255,255,255)); d=ImageDraw.Draw(im)
    f1=font(34,6); tw=d.textlength(tag,font=f1)
    d.rounded_rectangle([28,22,28+tw+32,78],radius=14,fill=col)
    d.text((44,27),tag,font=f1,fill=(255,255,255))
    x=28+tw+32+18
    d.text((x,22),name,font=font(34,6),fill=(28,28,30))
    d.text((x+d.textlength(name,font=font(34,6))+18,33),line,font=font(24),fill=(72,72,74))
    d.line([(0,BH-1),(1400,BH-1)],fill=(229,229,234),width=2)
    im.paste(pic,(0,BH))
    im.save('../'+('dir-'+src))
    print('ok',src,im.size)
