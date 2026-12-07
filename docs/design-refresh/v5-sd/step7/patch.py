import re,sys
p='hair8.mjs'; s=open(p).read()
def block(slot,d):
    a=s.index(f"slot: {slot},"); a=s.index(f"{d}: `",a)+len(f"{d}: `"); b=s.index("`",a); return a,b
def setrows(slot,d,rows):
    """rows: dict 'y' -> list of 'y x0 pat' lines (replaces all lines with that y); None = delete"""
    global s
    a,b=block(slot,d); lines=[l for l in s[a:b].strip().split('\n')]
    out=[]; done=set()
    for l in lines:
        y=l.split()[0]
        if y in rows:
            if y not in done:
                done.add(y); out+= rows[y] or []
            continue
        out.append(l)
    for y,v in rows.items():
        if y not in done and v: out+=v
    out.sort(key=lambda l:(int(l.split()[0]),int(l.split()[1])))
    s=s[:a]+'\n'+'\n'.join(out)+s[b:]
def R(*ls):
    d={}
    for l in ls:
        y=l.split()[0]; d.setdefault(y,[]).append(l)
    return d
# 2 단발 시스루뱅
setrows(2,'SE',R("8 8 ommmmmmmmmmmmmmmmo","9 8 ommmmmmmmmsmsmsmmo","10 8 ommmmmmmmm.s...mmo","11 8 ommmmmmmms.....mmo"))
setrows(2,'NE',R("12 9 mmmmmmmmmmmmmmmmm"))
# 3 포니테일 옆 앞머리
setrows(3,'SE',R("6 9 omhhmmmmmmmm","7 9 ommmmmmmmmmmm","8 9 ommmmmmmmmmms","9 9 ommmmmmmmmms","10 9 ommmdmmmmms","11 9 ommd.mms","12 9 omm","12 14 ss"))
# 4 울프컷
setrows(4,'SE',R("8 7 oommmmmmmmmmmmmmmmo","9 7 ommmmmmmmmmsmmmmmmo","10 7 ommmmmmmmmm.mmmsmmo","11 7 ommmmmm.sms.sms.mmo","12 7 ommmmm...s......mmo"))
# 5 애즈펌
setrows(5,'SE',R("8 8 ommmmmmmmmmmmmmmmo","9 8 ommmmmmmmmmmsmmmmo","10 8 odmmmmmmmmmm.mmmdo","11 9 ommd..sssmm...do"))
setrows(5,'NE',R("13 11 ddmmmmdd","14 13 ddddd"))
# 6 가르마펌
setrows(6,'SE',R("8 9 ommmmmmmmmsmmmmmo","9 9 ommmmmmmmm.sssmmo","10 9 omd..mmmmms...mdo","11 9 od...ssmmms...do","12 16 sm","13 17 s"))
setrows(6,'NE',R("14 12 ddmmmdd","15 13 dddd"))
# 7 크롭
setrows(7,'SE',R("9 9 odmmmmmmmsmmms","10 11 m..smms.s","11 11 m...ss","12 11 d"))
setrows(7,'NE',R("9 11 ddmmmmmmmd","10 12 ddmmmdd","11 13 ddddd","12 13 "))
s=re.sub(r"\n12 13 \n","\n",s)
open(p,'w').write(s)
