# 소나무·참나무 5~7칸: 4칸 확정본을 늘리되, 소품(종이·컵)은 가이드 위치 그대로
import importlib.util
from PIL import Image
spec=importlib.util.spec_from_file_location('st','/tmp/swapwork/scripts/stretch.py'); st=importlib.util.module_from_spec(spec); spec.loader.exec_module(st)
S=st.S; S0=104
PAPER=(255,252,245,255)
MUG={(187,108,79,255),(246,181,149,255),(216,121,79,255),(240,131,78,255)}
for kind in ['pine','oak']:
    f=Image.open(S+f'final-meet-table-{kind}-4.png').convert('RGBA'); g4=Image.open(S+f'guides/guide-meet-table-{kind}-4.png').convert('RGBA')
    pal4={c for c in g4.getdata() if c[3]==255}
    gp4=g4.load(); fp=f.load(); w,h=f.size
    edge4=lambda x,y:any(not(0<=x+a<w and 0<=y+b<h) or fp[x+a,y+b][3]<255 for a,b in((1,0),(-1,0),(0,1),(0,-1)))
    # 소품 자리: 가이드에서 종이·컵인 점
    dec=lambda c,known: c[3]==255 and (c==PAPER or c in MUG or c not in known)
    clean=f.copy(); cp=clean.load()
    deco4=[(x,y) for y in range(h) for x in range(w) if dec(gp4[x,y],pal4)]
    # 종이 둘레의 어두운 테두리·그림자도 함께 지운다
    deco4=set(deco4)|{(x+dx,y+dy) for (x,y) in deco4 for dx in(-1,0,1) for dy in(-1,0,1,2) if 0<=x+dx<w and 0<=y+dy<h and fp[x+dx,y+dy][3]==255 and sum(fp[x+dx,y+dy][:3])<450 and not edge4(x+dx,y+dy)}
    deco4=list(deco4)
    for (x,y) in deco4:
        for d in range(1,20):
            for sgn in (1,-1):
                nx,ny=x+2*d*sgn,y+d*sgn
                if 0<=nx<w and 0<=ny<h and (nx,ny) not in deco4 and fp[nx,ny][3]==255:
                    cp[x,y]=fp[nx,ny]; break
            else: continue
            break
    for k in (1,2,3):
        n=4+k; g=Image.open(S+f'guides/guide-meet-table-{kind}-{n}.png').convert('RGBA'); gp=g.load()
        r=st.stretch(clean,k,S0); rp=r.load(); W,H=r.size
        for y in range(H):
            for x in range(W):
                if x+2*y<S0: rp[x,y]=fp[x,y] if x<w and y<h else (0,0,0,0)
                elif dec(gp[x,y],pal4): rp[x,y]=gp[x,y]
        o,m=st.sil_diff(r,g)
        # 그림자(반투명)도 비교
        sh=sum(1 for y in range(H) for x in range(W) if (0<rp[x,y][3]<255)!=(0<gp[x,y][3]<255))
        print(kind,n,'out',o,'miss',m,'shadow-diff',sh)
        r.save(f'/tmp/swapwork/long/final-meet-table-{kind}-{n}.png')
