# (나)안 아이콘을 실제 앱·사이트 파일로 내보내기 (정리드 2026-12-20)
# 쓰는 법: python3 final_icons.py (이 폴더에서)
#  1) scale_fix.json의 'na' 설정으로 방 층을 만들고 office_bg.ART_LAYER(직원·책상·말풍선, 15배 원본 점)를 얹음
#     → out/final/ 에 room-1024·art-1024·full-1024·square-824(모서리 없는 몸통) 저장 (안드로이드 스크립트 입력)
#  2) 맥: icon-5-office-na.png와 같은 그림을 app/build/icon.png로, 16~1024 크기별로 줄여 iconutil로 icon.icns
#  3) 윈도우: 몸통(824)을 맥과 같은 둥근 사각 모양으로 꽉 채운 판(16·24·32·48·64·128·256)을 PNG 항목 ICO로 묶어 icon.ico
#  4) 사이트: icon.png(512, 맥 판), apple-touch-icon.png(180, 모서리 없는 불투명 몸통 — iOS가 둥글게 자름), favicon-32.png(윈도우 32 판)
#  5) 안드로이드 연결 첫 화면 그림 drawable-nodpi/app_icon.png(288, 윈도우 판 모양)
# 줄이기는 LANCZOS(고품질 축소)만. 직원 층 점은 바꾸지 않음(1024 판에서 원본 ⑤안과 비교 검사).
import io, os, shutil, struct, subprocess, tempfile, json
import numpy as np
from PIL import Image
import scale_fix as F, office_bg as O, compose as C

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = C.ROOT
OUT = os.path.join(HERE, 'out', 'final')
SHOTS = os.path.join(HERE, '..', '..', 'final')  # docs/design-refresh/app-icon-renewal/final (크기별 PNG 보관)
os.makedirs(OUT, exist_ok=True); os.makedirs(SHOTS, exist_ok=True)
MAC_SIZES = [16, 32, 64, 128, 256, 512, 1024]
WIN_SIZES = [16, 24, 32, 48, 64, 128, 256]

def layers():
    v = next(x for x in F.CFG['variants'] if x['key'] == 'na')
    room = F.body_of(v)
    full = room.copy(); full.alpha_composite(O.ART_LAYER)
    mac = O.make(room)
    ref = Image.open(os.path.join(F.DST, 'icon-5-office-na.png'))
    assert (np.asarray(mac) == np.asarray(ref)).all(), '맥 판이 icon-5-office-na.png와 다릅니다'
    room.save(os.path.join(OUT, 'room-1024.png')); O.ART_LAYER.save(os.path.join(OUT, 'art-1024.png'))
    full.save(os.path.join(OUT, 'full-1024.png'))
    sq = full.crop((C.B0, C.B0, C.B1, C.B1)); sq.save(os.path.join(OUT, 'square-824.png'))
    return mac, sq

def shrink(im, n):
    return im if im.width == n else im.resize((n, n), Image.LANCZOS)

def win_icon(sq, n):
    """몸통을 꽉 채운 둥근 사각 (모양은 맥 아이콘 몸통 마스크 COV를 몸통 크기로 잘라 줄인 것)"""
    mask = C.COV.crop((C.B0, C.B0, C.B1, C.B1)).resize((n, n), Image.LANCZOS)
    im = shrink(sq, n).copy(); im.putalpha(mask)
    return im

def png_bytes(im):
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return b.getvalue()

def write_ico(path, ims):
    """PNG 항목으로 ICO 묶기 (윈도우 비스타 이후 모든 크기 지원)"""
    data = [png_bytes(im) for im in ims]
    head = struct.pack('<HHH', 0, 1, len(ims))
    off = 6 + 16 * len(ims); ent = b''
    for im, d in zip(ims, data):
        w = 0 if im.width >= 256 else im.width
        ent += struct.pack('<BBBBHHII', w, w, 0, 0, 1, 32, len(d), off); off += len(d)
    open(path, 'wb').write(head + ent + b''.join(data))

def write_icns(path, mac):
    tmp = tempfile.mkdtemp(); ics = os.path.join(tmp, 'icon.iconset'); os.makedirs(ics)
    for n in [16, 32, 128, 256, 512]:
        shrink(mac, n).save(os.path.join(ics, f'icon_{n}x{n}.png'))
        shrink(mac, n * 2).save(os.path.join(ics, f'icon_{n}x{n}@2x.png'))
    subprocess.run(['iconutil', '-c', 'icns', '-o', path, ics], check=True)
    shutil.rmtree(tmp)

if __name__ == '__main__':
    mac, sq = layers()
    build = os.path.join(ROOT, 'app', 'build'); site = os.path.join(ROOT, 'site', 'assets')
    mac.save(os.path.join(build, 'icon.png'))
    for n in MAC_SIZES: shrink(mac, n).save(os.path.join(SHOTS, f'mac-{n}.png'))
    write_icns(os.path.join(build, 'icon.icns'), mac)
    wins = [win_icon(sq, n) for n in WIN_SIZES]
    for n, im in zip(WIN_SIZES, wins): im.save(os.path.join(SHOTS, f'win-{n}.png'))
    write_ico(os.path.join(build, 'icon.ico'), wins)
    shrink(mac, 512).save(os.path.join(site, 'icon.png'))
    shrink(sq, 180).save(os.path.join(site, 'apple-touch-icon.png'))
    wins[WIN_SIZES.index(32)].save(os.path.join(site, 'favicon-32.png'))
    # 안드로이드 연결 첫 화면 그림 (런처 아이콘은 app/scripts/icon-android.mjs)
    win_icon(sq, 288).save(os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable-nodpi', 'app_icon.png'))
    log = dict(art=O.check(mac))
    json.dump(log, open(os.path.join(SHOTS, 'check.json'), 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(log, ensure_ascii=False))
