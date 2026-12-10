import sys,glob
from PIL import Image,ImageDraw,ImageFont
out=sys.argv[1]; files=sys.argv[2:]; cols=4 if len(files)>3 else len(files)
ims=[Image.open(f).convert('RGB') for f in files]
tw=700; ths=[int(i.height*tw/i.width) for i in ims]
rows=(len(ims)+cols-1)//cols
rh=[max(ths[r*cols:(r+1)*cols])+30 for r in range(rows)]
S=Image.new('RGB',(cols*tw+(cols-1)*10,sum(rh)),'white');d=ImageDraw.Draw(S)
f=ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc',20)
y=0
for r in range(rows):
  for c in range(cols):
    k=r*cols+c
    if k>=len(ims):break
    S.paste(ims[k].resize((tw,ths[k])),(c*(tw+10),y+28)); d.text((c*(tw+10),y+2),files[k].split('/')[-1],fill='black',font=f)
  y+=rh[r]
S.save(out)
