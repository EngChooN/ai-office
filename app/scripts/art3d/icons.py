# 앱 아이콘 파일 만들기: out/all.png(1024, 몸통 100~924) · 64px 이하는 out/small-all.png(얼굴 + 체크) → 맥 icon.png·icns, 윈도우 ico, 사이트, 안드로이드 연결 첫 화면
# 사용(app 폴더에서): python3 scripts/art3d/icons.py   (Pillow 필요, 맥 전용 iconutil)
# 몸통 모양과 그림자는 out/body-mask.png · out/body-shadow.png (예전 앱 아이콘에서 떼어 둔 맥 둥근 사각)
import io, os, shutil, struct, subprocess, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..')); BODY = (100, 100, 924, 924)
art, tiny = (Image.open(os.path.join(OUT, f)).convert('RGBA') for f in ('all.png', 'small-all.png'))
TINY = 64 # 이 크기까지는 이름표 글자가 안 읽혀 전용 그림을 쓴다
mask = Image.open(os.path.join(OUT, 'body-mask.png')).convert('L')
shadow = Image.open(os.path.join(OUT, 'body-shadow.png')).convert('L')
small = lambda im, n: im if im.width == n else im.resize((n, n), Image.LANCZOS)

def framed(src):
    im = Image.new('RGBA', src.size, (0, 0, 0, 0)); im.putalpha(shadow)
    top = src.copy(); top.putalpha(mask); im.alpha_composite(top); return im
mac, mac_tiny = framed(art), framed(tiny)
square, square_tiny = art.crop(BODY), tiny.crop(BODY)
def macAt(n): return small(mac_tiny if n <= TINY else mac, n)
def full(n):
    im = small(square_tiny if n <= TINY else square, n).copy(); im.putalpha(small(mask.crop(BODY), n)); return im

build = os.path.join(ROOT, 'app', 'build'); site = os.path.join(ROOT, 'site', 'assets')
mac.save(os.path.join(build, 'icon.png'), optimize=True)
tmp = tempfile.mkdtemp(); ics = os.path.join(tmp, 'icon.iconset'); os.makedirs(ics)
for n in (16, 32, 128, 256, 512):
    macAt(n).save(os.path.join(ics, f'icon_{n}x{n}.png')); macAt(n * 2).save(os.path.join(ics, f'icon_{n}x{n}@2x.png'))
subprocess.run(['iconutil', '-c', 'icns', '-o', os.path.join(build, 'icon.icns'), ics], check=True); shutil.rmtree(tmp)

sizes = (16, 24, 32, 48, 64, 128, 256); data = []
for n in sizes:
    b = io.BytesIO(); full(n).save(b, 'PNG', optimize=True); data.append(b.getvalue())
head = struct.pack('<HHH', 0, 1, len(sizes)); off = 6 + 16 * len(sizes)
for n, d in zip(sizes, data): head += struct.pack('<BBBBHHII', n % 256, n % 256, 0, 0, 1, 32, len(d), off); off += len(d)
open(os.path.join(build, 'icon.ico'), 'wb').write(head + b''.join(data))

small(mac, 512).save(os.path.join(site, 'icon.png'), optimize=True)
small(square, 180).convert('RGB').save(os.path.join(site, 'apple-touch-icon.png'), optimize=True)
full(32).save(os.path.join(site, 'favicon-32.png'))
full(288).save(os.path.join(ROOT, 'android/app/src/main/res/drawable-nodpi/app_icon.png'), optimize=True)
print('아이콘 완료')
