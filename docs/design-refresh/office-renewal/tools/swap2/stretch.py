# 4칸 확정본을 긴 축(오른쪽 아래, 칸당 16·8점)으로 늘려 5~7칸 후보를 만든다
import sys
from PIL import Image
S='/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/swap2/'
def stretch(img, k, s0):
    w,h=img.size; W,H=w+16*k,h+8*k
    out=Image.new('RGBA',(W,H)); ip,op=img.load(),out.load()
    for y in range(H):
        for x in range(W):
            s=x+2*y
            if s<s0: sx,sy=x,y
            elif s>=s0+32*k: sx,sy=x-16*k,y-8*k
            else:
                j=(s-s0)//32+1; sx,sy=x-16*j,y-8*j
            if 0<=sx<w and 0<=sy<h: op[x,y]=ip[sx,sy]
    return out
def sil_diff(a,b):
    ap,bp=a.load(),b.load(); w,h=a.size
    out=sum(1 for y in range(h) for x in range(w) if ap[x,y][3]==255 and bp[x,y][3]<255)
    miss=sum(1 for y in range(h) for x in range(w) if bp[x,y][3]==255 and ap[x,y][3]<255)
    return out,miss
if __name__=='__main__':
    kind=sys.argv[1]; s0=int(sys.argv[2])
    f=Image.open(S+f'final-meet-table-{kind}-4.png').convert('RGBA')
    for k in (1,2,3):
        g=Image.open(S+f'guides/guide-meet-table-{kind}-{4+k}.png').convert('RGBA')
        r=stretch(f,k,s0); assert r.size==g.size,(r.size,g.size)
        print(kind,4+k,'outside guide',*sil_diff(r,g))
        r.save(f'/tmp/swapwork/long/{kind}-{4+k}.png')
