import os, sys
REPO=os.environ.get("AO_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../..")))
FONTS=os.environ.get("AO_FONTS", "/tmp/ao-fonts")  # Galmuri woff2를 ttf로 바꾼 폴더(README 참고)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw, ImageFont
import importlib, os
OUT=REPO+'/docs/design-refresh/renewal/win-installer/after2/'
os.makedirs(OUT,exist_ok=True)
SHOT=REPO+'/docs/design-refresh/renewal/win-installer/actual/shot-020.png'
LBL=ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc',26)
LBLs=ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc',20)
FPS=10; DUR=30
for key,mod,name in [('1-inside','gen1','1안 사무실 안'),('2-outside','gen2','2안 사무실 밖')]:
    g=importlib.import_module(mod)
    frames=[g.frame(i/FPS) for i in range(DUR*FPS)]
    # 공통 팔레트(깜박임 방지)
    probe=Image.new('RGB',(320,200*6))
    for k,tt in enumerate([0,2,4,6,10,29]): probe.paste(frames[int(tt*FPS)],(0,200*k))
    pal=probe.quantize(colors=255,method=Image.Quantize.MEDIANCUT)
    q=[f.quantize(palette=pal,dither=Image.Dither.NONE) for f in frames]
    # loop 인자를 주지 않음 → 반복 표시(NETSCAPE) 없이 한 번만 재생, 마지막 장면에서 멈춤
    q[0].save(OUT+f'option-{key}.gif',save_all=True,append_images=q[1:],duration=int(1000/FPS),optimize=False,disposal=1)
    rep=frames[int(4.5*FPS)]
    rep.save(OUT+f'option-{key}.png')
    rep.resize((640,400),Image.NEAREST).save(OUT+f'option-{key}-2x.png')
    # 시간대별 장면
    ts=[0,2,4,6,10,20,30]
    strip=Image.new('RGB',(len(ts)*330+10,250),(245,246,250)); d=ImageDraw.Draw(strip)
    for i,tt in enumerate(ts):
        fr=frames[min(int(tt*FPS),len(frames)-1)]; strip.paste(fr,(10+i*330,40))
        d.text((10+i*330,8),f'{tt}초',font=LBLs,fill=(40,40,50))
    strip.save(OUT+f'option-{key}-timeline.png')
    # 실제 설치 창 캡처 위 전·후 비교
    shot=Image.open(SHOT).convert('RGB')
    after=shot.copy(); after.paste(rep,(352,260))
    cmp=Image.new('RGB',(2088,1325),(245,246,250)); d=ImageDraw.Draw(cmp)
    d.text((20,12),'지금: 실제 설치 창 캡처 · 268×167',font=LBL,fill=(30,30,40))
    d.text((1064,12),f'{name}: 같은 자리에 합성 · 320×200',font=LBL,fill=(30,30,40))
    cmp.paste(shot,(20,52)); cmp.paste(after,(1064,52))
    d.text((20,836),'시안 2배',font=LBL,fill=(30,30,40)); cmp.paste(rep.resize((640,400),Image.NEAREST),(20,876))
    d.text((700,836),'윈도우 화면 배율 150%일 때(흐려짐 확인용)',font=LBL,fill=(30,30,40))
    cmp.paste(rep.resize((480,300),Image.BILINEAR),(700,876))
    d.text((1220,836),'움직임: 0초 · 6초 · 30초',font=LBL,fill=(30,30,40))
    for k,tt in enumerate([0,6,29.9]):
        cmp.paste(frames[int(tt*FPS)],(1220+(k%2)*340,876+(k//2)*210))
    d.text((20,1290),'막대는 실제 진행률이 아닙니다: 6초에 90%까지 차고, 그 뒤엔 98% 근처까지 아주 천천히 갑니다. 100%는 그리지 않습니다. 그림 창이 뜨기 전 빈 시간은 그림으로 해결되지 않습니다.',font=LBLs,fill=(90,90,100))
    cmp.save(OUT+f'option-{key}-comparison.png')
    print(key, os.path.getsize(OUT+f'option-{key}.gif'))
