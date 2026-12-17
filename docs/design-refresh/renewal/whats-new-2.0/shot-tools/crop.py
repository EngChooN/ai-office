# python3 crop.py → /tmp/wn-app/*.png + 모아 보기 sheet-{언어}.png
import json
from PIL import Image
O='/tmp/wn-app/';PC,PH,TH=(1320,720),(960,524),(528,288)
def J(n,l): return json.load(open(f'raw/{n}.{l}.json'))
def cut(s,l,x,y,w,o,size):
    im=s if not isinstance(s,str) else Image.open(f'raw/{s}.{l}.png').convert('RGB');h=w*size[1]/size[0]
    assert x>=0 and y>=0 and (x+w)*3<=im.width+1 and (y+h)*3<=im.height+1,(o,l,x,y,w,h,im.size)
    im.resize(size,Image.LANCZOS,box=(x*3,y*3,min(im.width,(x+w)*3),min(im.height,(y+h)*3))).save(f'{O}{o}.{l}.png',optimize=True)
    for e in J(s,l) if isinstance(s,str) else []:   # 잘린 글자 찾기
        if e['t'] in('SPAN','B','P','TD','TH','BUTTON','H1','H2','SMALL','I') and e['s'] and e['r']>x and e['x']<x+w and e['b']>y and e['y']<y+h:
            if e['x']<x-1 or e['r']>x+w+1 or e['y']<y-1 or e['b']>y+h+1: print('걸침',o,l,e['t'],e['s'][:30].replace('\n','|'),[round(e[k]) for k in 'xyrb'],(x,y,round(x+w),round(y+h)))
for l in ('ko','en','ja','zh'):
    A,B=[Image.open(f'raw/{n}.{l}.png').convert('RGB') for n in 'LD']
    c=[e for e in J('L',l) if e['t']=='CANVAS'][0];W=A.width//3;S=round(W*497/1320)*3
    bx=(round(c['x']+24)*3,round(c['y']+1)*3,S,round(c['b']-1)*3)
    if A.getpixel((bx[0],bx[1]+30))!=B.getpixel((bx[0],bx[1]+30)): print('지도 바탕색 다름',l)
    m=A.copy();m.paste(B.crop(bx),bx[:2]);m.paste(B.crop((S,0,B.width,B.height)),(S,0))
    cut(m,l,0,0,W,'1-pc',PC)
    cx=(c['x']+c['r'])/2; z=(c['b']-c['y'])/370;cut(m,l,cx-215*z,c['y']+11*z,540*z,'1-phone',PH)
    cut('thr-pc',l,488,202,896,'2-pc',PC); cut('thr-ph',l,0,444,515,'2-phone',PH)
    k=[e for e in J('thr-th',l) if e['t']=='B' and e['x']==102 and e['b']-e['y']<30][0]; cut('thr-th',l,54,k['y']-43,262,'2-thumb',TH)
    cut('memo',l,507,127,590,'3-pc',PC); cut('memo2',l,424,183,540,'3-phone',PH)
    cut('memoT',l,422,238 if l=='en' else 239,288 if l=='en' else 266,'3-thumb',TH)
    cut('doc-pc',l,30,66,780,'4-pc',PC)
    d=J('doc-ph2',l);T=[e for e in d if e['t']=='TABLE'][0];vw=Image.open(f'raw/doc-ph2.{l}.png').width/3
    w=vw-8;h=w*524/960; cut('doc-ph2',l,4,T['b']+11-h,w,'4-phone',PH)
    d=J('doc-ph',l);T=[e for e in d if e['t']=='TABLE'][0];g=[e for e in d if e['t']=='LI'][0]
    w=T['r']-T['x']+22;h=w*288/528; cut('doc-ph',l,T['x']-11,(g['y']+T['b']-h)/2,w,'4-thumb',TH)
    s=Image.new('RGB',(1980,1560),'red')
    for i in range(4):
        for k,x,z in(('pc',0,(704,384)),('phone',710,(704,384)),('thumb',1420,TH)):
            if i or k!='thumb': s.paste(Image.open(f'{O}{i+1}-{k}.{l}.png').resize(z,Image.LANCZOS),(x,i*390))
    s.save(f'sheet-{l}.png')
