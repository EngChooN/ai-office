# Scale2x(EPX) 자동 2배: python3 -I scale2x.py — now-{SE,NE}.png(테두리 1칸 포함 34x50) -> auto-{SE,NE}.png + compare.png
from PIL import Image
def s2x(im):
    w,h=im.size;p=im.load();o=Image.new('RGBA',(w*2,h*2));q=o.load()
    g=lambda x,y:p[min(max(x,0),w-1),min(max(y,0),h-1)]
    for y in range(h):
        for x in range(w):
            P=g(x,y);A=g(x,y-1);B=g(x+1,y);C=g(x-1,y);D=g(x,y+1)
            e=[P]*4
            if C==A and C!=D and A!=B: e[0]=A
            if A==B and A!=C and B!=D: e[1]=B
            if D==C and D!=B and C!=A: e[2]=C
            if B==D and B!=A and D!=C: e[3]=D
            q[2*x,2*y],q[2*x+1,2*y],q[2*x,2*y+1],q[2*x+1,2*y+1]=e
    return o
bg='#DCDFE4';row=Image.new('RGB',(34*8*4+60,50*8+20),bg)
for i,d in enumerate(['SE','NE']):
    a=Image.open(f'now-{d}.png').convert('RGBA');b=s2x(a);b.save(f'auto-{d}.png')
    row.paste(a.resize((34*8,50*8),Image.NEAREST),(10+i*(34*8*2+30),10))
    row.paste(b.resize((34*8,50*8),Image.NEAREST),(10+i*(34*8*2+30)+34*8+10,10))
row.save('compare.png')
