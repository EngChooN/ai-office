from PIL import Image, ImageDraw, ImageFont
F='/System/Library/Fonts/AppleSDGothicNeo.ttc'
ft=ImageFont.truetype(F,44,index=6); fs=ImageFont.truetype(F,30,index=6); fl=ImageFont.truetype(F,26,index=2)
NAMES={'A':'A안 · 옅은 파란 판 + 굵은 글자','B':'B안 · 막대 (PC·태블릿 왼쪽 세로, 폰 아이콘 위)','C':'C안 · 작은 파란 점','D':'D안 · 파란 꽉 찬 판 + 흰 아이콘'}
def get(v,s,m):
    im=Image.open(f'{v}-{s}-{m}-full.png')
    if s=='pc': im=im.crop((0,0,472,1000))
    if s=='tab': im=im.crop((0,460,280,1240))
    if s=='phone': im=im.crop((0,1500,780,1688))
    return im
for v in NAMES:
    W=2*(780*2+40)+60; rows=[]
    secs=[('PC 사이드바 (1400폭)','pc'),('태블릿 메뉴 막대','tab'),('폰 아래 탭바','phone')]
    H=120+sum((60+get('now',s,'light').height+60) if s!='phone' else (60+2*(188+50)) for _,s in secs)+20
    c=Image.new('RGB',(W,H),'#ffffff'); d=ImageDraw.Draw(c)
    d.text((30,30),f'{NAMES[v]}   —   지금 vs 시안',font=ft,fill='#111')
    y=120
    for title,s in secs:
        d.text((30,y),title,font=fs,fill='#333'); y+=50
        if s!='phone':
            x=30
            for m,mk in [('light','밝은'),('dark','어두운')]:
                for vv,lab in [('now','지금'),(v,'시안')]:
                    im=get(vv,s,m); d.text((x,y),f'{lab} · {mk} 화면',font=fl,fill='#0A64E6' if vv!='now' else '#666')
                    c.paste(im,(x,y+40)); x+=im.width+(30 if vv=='now' else 90)
            y+=40+get('now',s,'light').height+40
        else:
            for i,(m,mk) in enumerate([('light','밝은'),('dark','어두운')]):
                x=30+i*(780*2+70)
                for j,(vv,lab) in enumerate([('now','지금'),(v,'시안')]):
                    yy=y+j*238
                    d.text((x,yy),f'{lab} · {mk} 화면',font=fl,fill='#0A64E6' if vv!='now' else '#666')
                    c.paste(get(vv,s,m),(x,yy+40))
            y+=2*238+20
    c=c.crop((0,0,W,y)); c.thumbnail((2400,4000)); c.save(f'compare-{v}.png')
    print(v,c.size)
