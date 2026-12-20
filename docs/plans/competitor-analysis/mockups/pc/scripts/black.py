import sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('L'); w,h=im.size
x0,y0,x1,y1=[float(v) for v in sys.argv[2:6]]
c=im.crop((int(w*x0),int(h*y0),int(w*x1),int(h*y1)))
m=sum(c.getdata())/(c.size[0]*c.size[1]); print('black' if m<10 else 'ok')
