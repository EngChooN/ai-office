# /tmp/wn-app PNG → 앱 사진(webp). 작은 사진은 2·3·4번만 따로 자른 것, 나머지는 폰 사진을 줄인다
import os
from PIL import Image
D='/Users/joonyoung/ai-office/app/src/renderer/features/whatsNewShots';S='/tmp/wn-app';tot={}
for l in ['ko','en','ja','zh']:
  for n in range(1,8):
    for s,sz in [('pc',(1320,720)),('phone',(960,524)),('thumb',(352,192))]:
      f=f'{S}/{n}-{s}.{l}.png'
      if not os.path.exists(f):
        assert s=='thumb' and n not in (2,3,4),f; f=f'{S}/{n}-phone.{l}.png'
      im=Image.open(f).convert('RGB')
      if s!='thumb': assert im.size==sz,(f,im.size)
      else: im=im.resize(sz,Image.LANCZOS)
      o=f'{D}/{n}-{s}.{l}.webp'; im.save(o,'WEBP',quality=82,method=6); tot[s]=tot.get(s,0)+os.path.getsize(o)
print({k:round(v/1024) for k,v in tot.items()},'KB 합계',round(sum(tot.values())/1024))
