import sys; sys.path.insert(0, '.')
from staff import person
from PIL import Image
P = [
 ('female', {'shoes':'shoes-15','bottoms':'bottoms-6','top':'top-5','hair':'hair-1'}, '#4a3426', '#f6d2b0', {}),
 ('male', {'shoes':'shoes-6','bottoms':'bottoms-8','top':'top-7','hair':'hair-1'}, '#1e1e26', '#f0c49c', {}),
 ('female', {'shoes':'shoes-16','bottoms':'bottoms-8','top':'top-7','hair':'hair-20'}, '#8a4b2a', '#f8dcc0', {}),
 ('male', {'shoes':'shoes-17','bottoms':'bottoms-10','top':'top-9','hair':'hair-3'}, '#4a3426', '#f6d2b0', {}),
]
poses = [('sit','SE',6),('sit','SW',6),('sit','NE',6),('idle','SE',0),('idle','SW',0)]
W = Image.new('RGBA', (72*len(poses)*4, 72*len(P)*4), (230,230,235,255))
for r,(g,parts,h,s,c) in enumerate(P):
  for k,(a,d,f) in enumerate(poses):
    W.alpha_composite(person(g,parts,a,f,d,h,s,c).resize((288,288),Image.NEAREST),(k*288,r*288))
W.save('/private/tmp/claude-501/-Users-pc-2311001/07512048-2218-4172-a85a-7f1dba29dcd8/scratchpad/staff-sheet.png')
