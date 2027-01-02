"""폰 편 녹화(412×720)를 폰 모양 틀에 넣어 1080×1920 녹화로 바꾼다. python3 phone-frame.py pr-look pr-ask … → rec/<이름>-f.mp4·json. PHONE_Y=600처럼 주면 폰을 아래로 내린다 (첫 장면은 표시가 두 줄이라)"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
D = Path('/tmp/reel-3d'); REC = D / 'rec'; FF = '/opt/homebrew/bin/ffmpeg'
W, H, B = 800, 1398, 14; X, Y = (1080 - W) // 2, int(__import__('os').environ.get('PHONE_Y', 492))  # 화면 크기, 테두리 두께, 자리
S = 3
def rr(size, box, r):
    m = Image.new('L', (size[0] * S, size[1] * S)); ImageDraw.Draw(m).rounded_rectangle([v * S for v in box], r * S, fill=255); return m.resize(size, Image.LANCZOS)
full = (1080, 1920)
body = rr(full, (X - B, Y - B, X + W + B, Y + H + B), 84); hole = rr(full, (X, Y, X + W, Y + H), 70)
bg = Image.new('RGBA', full, '#6A4FE0')
sh = Image.new('RGBA', full, (20, 10, 70, 0)); sh.putalpha(body.filter(ImageFilter.GaussianBlur(34)).point(lambda v: int(v * .55))); bg.alpha_composite(sh)
ink = Image.new('RGBA', full, '#15161C'); ink.putalpha(body); bg.alpha_composite(ink)
a = bg.getchannel('A'); inv = hole.point(lambda v: 255 - v); bg.putalpha(Image.composite(a, Image.new('L', full, 0), inv)); bg.save(D / 'work/phone.png')
def one(k):
    subprocess.run([FF, '-v', 'error', '-y', '-i', REC / f'{k}.mp4', '-loop', '1', '-framerate', '60', '-i', D / 'work/phone.png', '-filter_complex', f'[0:v]scale={W}:{H}:flags=lanczos,crop={W}:{min(H, 1920 - Y)}:0:0,pad=1080:1920:{X}:{Y}[v];[v][1:v]overlay=shortest=1,format=yuv420p[o]', '-map', '[o]', '-r', '60', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', REC / f'{k}-f.mp4'], check=True)
    j = json.loads((REC / f'{k}.json').read_text()); j['css'] = [1080, 1920]; (REC / f'{k}-f.json').write_text(json.dumps(j))
with ThreadPoolExecutor(3) as ex: list(ex.map(one, sys.argv[1:]))
