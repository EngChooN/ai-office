# 직원 시트 → 실제 색 기준 그림 (PixelLab 그림체 기준용). habboSheet.ts paletteOf와 같은 비율
import sys, glob
from PIL import Image
import os
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../app/src')+'//renderer/map/iso/sheet/'
SH='#4a4f80'
rgb=lambda h:[int(h[i:i+2],16) for i in (1,3,5)]
mix=lambda a,b,t:[round(x+(y-x)*t) for x,y in zip(rgb(a),rgb(b))]
def pal(hair,hairLt,skin,top,topSh,pants):
    t={'hair':[rgb(hairLt),rgb(hair),mix(hair,SH,.38)],'skin':[mix(skin,'#ffffff',.4),rgb(skin),mix(skin,SH,.26)],
       'top':[mix(top,'#ffffff',.28),rgb(top),rgb(topSh)],'pants':[mix(pants,'#ffffff',.16),rgb(pants),mix(pants,SH,.38)]}
    K={'hair':['#ffff80','#ffff00','#c0c000'],'skin':['#ff8080','#ff0000','#c00000'],'top':['#80ff80','#00ff00','#00c000'],'pants':['#8080ff','#0000ff','#0000c0']}
    return {tuple(rgb(k)):tuple(t[p][i]) for p in K for i,k in enumerate(K[p])}
def person(col,row,hairStyle,topN,P):
    out=Image.new('RGBA',(32,48))
    for f in ('habbo-sheet.png',f'habbo-top-{topN}.png',f'habbo-hair-{hairStyle}.png'):
        out.alpha_composite(Image.open(S+f).crop((col*32,row*48,col*32+32,row*48+48)))
    px=out.load()
    for y in range(48):
        for x in range(32):
            r,g,b,a=px[x,y]
            if a and (r,g,b) in P: px[x,y]=P[(r,g,b)]+(a,)
    return out
if __name__=='__main__':
  A=pal('#4a3426','#6e5040','#f6d2b0','#e8835a','#c0603c','#3d4a6a')
  B=pal('#1e1e26','#3a3a48','#f0c49c','#5a8ae8','#3f68c0','#2e3240')
  ref=Image.new('RGBA',(64,64))
  ref.alpha_composite(person(0,0,5,4,A),(0,12)); ref.alpha_composite(person(0,1,6,4,B),(32,12))
  o=sys.argv[1]; ref.save(o+'/style-staff-64.png'); ref.resize((512,512),Image.NEAREST).save(o+'/style-staff-64-x8.png')
