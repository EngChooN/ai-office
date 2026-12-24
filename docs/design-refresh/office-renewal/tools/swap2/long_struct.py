# 호두나무·이사회 5~7칸: 가이드 N칸 모양 그대로, 점마다 4칸 확정본에서 같은 부분을 찾아 재질을 옮긴다
import sys, importlib.util
from collections import Counter, defaultdict
from PIL import Image
spec=importlib.util.spec_from_file_location('ao','/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py'); ao=importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)
S='/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/swap2/'
def edge(p,x,y,w,h): return any(not(0<=x+dx<w and 0<=y+dy<h) or p[x+dx,y+dy][3]<128 for dx,dy in((1,0),(-1,0),(0,1),(0,-1)))
def build(kind,n,out):
    g4=Image.open(S+f'guides/guide-meet-table-{kind}-4.png').convert('RGBA'); f4=Image.open(S+f'final-meet-table-{kind}-4.png').convert('RGBA')
    gN=Image.open(S+f'guides/guide-meet-table-{kind}-{n}.png').convert('RGBA')
    g4p,f4p,gNp=g4.load(),f4.load(),gN.load(); w,h=g4.size; W,H=gN.size; k=n-4
    # 안쪽 점 기준 색 대응표(가이드 색 → 확정본 색)
    M=defaultdict(Counter)
    for y in range(h):
        for x in range(w):
            if g4p[x,y][3]==255 and not edge(f4p,x,y,w,h): M[g4p[x,y]][f4p[x,y]]+=1
    M={c:v.most_common(1)[0][0] for c,v in M.items()}
    r=Image.new('RGBA',(W,H)); rp=r.load(); stat=Counter()
    for y in range(H):
        for x in range(W):
            c=gNp[x,y]
            if c[3]<255: continue
            # 같은 모양 자리 후보: 축 방향으로 0~k칸 당긴 자리
            src=None
            for j in sorted(range(0,k+1),key=lambda j:abs(j-k*((x+2*y)>110))):
                sx,sy=x-16*j,y-8*j
                if 0<=sx<w and 0<=sy<h and g4p[sx,sy]==c and not edge(f4p,sx,sy,w,h): src=(sx,sy); break
            if src: rp[x,y]=f4p[src]; stat['copy']+=1
            elif c in M: rp[x,y]=M[c]; stat['map']+=1
            else: rp[x,y]=c; stat['raw']+=1
    r=ao.outline(r); rp=r.load()
    for y in range(H):
        for x in range(W):
            if rp[x,y][3]==0 and 0<gNp[x,y][3]<255: rp[x,y]=M.get(gNp[x,y],gNp[x,y]) if False else f4p[min(x,w-1),min(y,h-1)] if (x<w and y<h and 0<f4p[x,y][3]<255) else (0,0,0,0)
    # 그림자: 확정본 4칸의 그림자 색을 가이드 N칸 그림자 자리에 깐다
    shc=Counter(p for p in f4.getdata() if 0<p[3]<255).most_common(1)[0][0]
    for y in range(H):
        for x in range(W):
            if rp[x,y][3]==0 and 0<gNp[x,y][3]<255: rp[x,y]=shc
    r.save(out); return r,dict(stat)
if __name__=='__main__':
    kind=sys.argv[1]
    for n in (4,5,6,7):
        r,stat=build(kind,n,f'/tmp/swapwork/long/final-meet-table-{kind}-{n}.png' if n>4 else f'/tmp/swapwork/long/check-{kind}-4.png')
        if n==4:
            f4=Image.open(S+f'final-meet-table-{kind}-4.png').convert('RGBA')
            a,b=list(r.getdata()),list(f4.getdata())
            print(kind,'4칸 재현: 다른 점',sum(1 for p,q in zip(a,b) if p!=q and (p[3]==255 or q[3]==255)),'/',sum(1 for q in b if q[3]==255),stat)
        else: print(kind,n,stat)
