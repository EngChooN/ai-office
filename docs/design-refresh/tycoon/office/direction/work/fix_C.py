# C안 그림: 성과판에 가려진 '최가독' 이름표를 성과판 오른쪽 위로 옮김
from PIL import Image, ImageDraw, ImageFont
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
def fix(src,dst):
    im=Image.open(src).convert('RGB')
    im.paste(im.crop((339,333,368,347)),(339,359))  # 잘린 옛 이름표를 위 벽돌 무늬로 덮기
    d=ImageDraw.Draw(im)
    f=ImageFont.truetype(F,10,index=6)
    w=d.textlength('최가독',font=f)
    x0,y0=343,345
    d.rounded_rectangle([x0,y0,x0+w+10,y0+14],radius=3,fill=(32,27,38))
    d.text((x0+5,y0+1),'최가독',font=f,fill=(255,255,255))
    im.save(dst)
fix('../../C/base-pc.png','C-tycoon.png')
fix('../../C/assign-1-pc.png','C-assign.png')
