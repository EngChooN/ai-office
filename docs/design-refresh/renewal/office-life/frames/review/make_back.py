import sys,os
from PIL import Image, ImageDraw
B='/Users/joonyoung/ai-office/docs/design-refresh/renewal/office-life/frames/'
HAIR_L=(127,83,52,255); HAIR_M=(119,78,51,255); HAIR_D=(97,64,42,255); HAIR_DD=(80,47,26,255)
NAVY=(41,58,96,255); NAVY_D=(27,41,72,255)
def dark(p): return p[3]>0 and max(p[:3])<25
def skin(p): r,g,b,a=p; return a>0 and r>180 and g>90 and b<170 and r>g
def whiteish(p): r,g,b,a=p; return a>0 and r>165 and g>165 and b>150
def tie(p): r,g,b,a=p; return a>0 and r>g+35 and r>85 and g<75 and b<75
def edge(im,x,y):
    W,H=im.size
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
        X,Y=x+dx,y+dy
        if not(0<=X<W and 0<=Y<H) or im.getpixel((X,Y))[3]==0: return True
    return False
def hairish(p): r,g,b,a=p; return a>0 and r>g>b and 55<r<160 and g<110 and g>=0.55*r
def headmask(src0):
    im=Image.open(src0).convert('RGBA'); W,H=im.size
    ys=[y for y in range(0,30) for x in range(W) if hairish(im.getpixel((x,y)))]
    top=min(ys)
    return top,{(x,y-top) for y in range(top,30) for x in range(W) if im.getpixel((x,y))[3]>0}
def make(src,src0=None):
    im=Image.open(src).convert('RGBA'); out=im.copy(); W,H=im.size
    mt,mask=headmask(src0 or src)
    xs=[x for y in range(10,19) for x in range(W) if hairish(im.getpixel((x,y)))]
    ys=[y for y in range(0,30) for x in range(W) if hairish(im.getpixel((x,y)))]
    x0,x1=min(xs)-1,max(xs)+1; top=min(ys)
    for y in range(top,30):
        for x in range(x0,x1+1):
            p=im.getpixel((x,y))
            if p[3]==0 or hairish(p): continue
            if (x,y-top) not in mask: continue
            if edge(im,x,y):
                out.putpixel((x,y),(3,1,5,255)); continue
            # 얼굴·눈·앞머리 줄 → 머리카락. 주변 머리 색을 따라 무늬를 살린다
            if y>=27: c=HAIR_D
            else:
                near=[im.getpixel((x+dx,y+dy)) for dx in(-2,-1,1,2) for dy in(-2,-1,0) if 0<=x+dx<W and 0<=y+dy<H]
                near=[q for q in near if hairish(q)]
                c=near[(x*7+y*3)%len(near)] if near else HAIR_M
                if x>=x1-3: c=HAIR_D
            out.putpixel((x,y),c)
    for y in range(30,39):
        for x in range(27,42):
            p=im.getpixel((x,y))
            if p[3]==0 or edge(im,x,y): continue
            if whiteish(p) or tie(p) or (not dark(p) and not (p[2]>p[0]) and not skin(p)):
                out.putpixel((x,y),NAVY if x<36 else NAVY_D)
    for x in (33,34):
        if out.getpixel((x,30))[3]>0: out.putpixel((x,30),(238,246,249,255))
    return out.transpose(Image.FLIP_LEFT_RIGHT)
if __name__=='__main__':
    for a in ['coffee','book','celebrate','wave']:
        d='/tmp/backgen/'+a; os.makedirs(d,exist_ok=True)
        for i in range(5):
            make(B+f'{a}/final/front/frame-{i:02d}.png',B+f'{a}/final/front/frame-00.png').save(f'{d}/frame-{i:02d}.png')
    # 비교 그림
    s=3; rows=[('raise back(기존)',[Image.open(B+f'raise/final/back/frame-{i:02d}.png') for i in range(5)])]
    for a in ['coffee','book','celebrate','wave']:
        rows.append((a+' front',[Image.open(B+f'{a}/final/front/frame-{i:02d}.png') for i in range(5)]))
        rows.append((a+' back(new)',[Image.open(f'/tmp/backgen/{a}/frame-{i:02d}.png') for i in range(5)]))
    out=Image.new('RGBA',(130+5*(72*s+4)+5*76,len(rows)*(72*s+4)),(60,60,70,255)); dr=ImageDraw.Draw(out)
    for r,(n,ims) in enumerate(rows):
        y=r*(72*s+4); dr.text((4,y+4),n,fill='white')
        for i,im in enumerate(ims):
            im=im.convert('RGBA')
            out.alpha_composite(im.resize((72*s,72*s),Image.NEAREST),(130+i*(72*s+4),y))
            out.alpha_composite(im,(130+5*(72*s+4)+i*76,y+70))
    out.save('/tmp/backgen/compare.png')
