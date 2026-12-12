from PIL import Image, ImageDraw, ImageFont
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def font(sz,bold=False):
    return ImageFont.truetype(F,sz,index=6 if bold else 0)
im=Image.open('../../now/inside-pc.png').convert('RGB')
d=ImageDraw.Draw(im)
# 위쪽 알림 지우기: 같은 줄 바깥 색으로 열마다 채움
for y in range(0,118):
    c=im.getpixel((1000,y))
    d.line([(420,y),(995,y)],fill=c)
# Lv 문구 바꾸기
d.rectangle([115,198,580,218],fill=(255,255,255))
d.text((120,201),'사무실 7단계 · 탕비실·휴게실',font=font(13,True),fill=(28,28,30))
d.rounded_rectangle([318,205,390,210],radius=3,fill=(229,229,234))
d.rounded_rectangle([318,205,327,210],radius=3,fill=(10,132,255))
d.text((398,201),'다음 단계까지 경험치 2,800',font=font(13),fill=(99,99,102))
d.text((563,201),'다음 확장 보기',font=font(13,True),fill=(10,132,255))
d.rectangle([432,152,560,172],fill=(255,255,255))
d.text((436,154),'3층 · 10단계에 열려요',font=font(13),fill=(99,99,102))
im.save('base.png')
