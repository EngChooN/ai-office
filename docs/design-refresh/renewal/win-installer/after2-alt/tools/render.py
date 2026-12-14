# 설치 그림 시안(after2) 출력 — 장면(scene_*.py) 위에 '설치하는 중' 글자와 가상 막대를 그리고 PNG·GIF·2배·시간대 장면·100/150% 미리보기·전후 비교를 뽑는다.
# 쓰는 법: python3 render.py [indoor|outdoor ...]   (인자 없으면 둘 다)
# 원본 그림은 읽기만 한다. 확대는 정수배(NEAREST)만. 150% 미리보기만 예외로 실제 윈도우 배율을 흉내 낸 근사(선형 1.5배)다.
import importlib
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
from common import END, FPS, H, OUT, PANEL_H, SCENE_H, W, progress  # noqa: E402

OPTIONS = {
    'indoor': ('option-a-indoor', '가안 · 사무실 안'),
    'outdoor': ('option-b-outdoor', '나안 · 사무실 밖'),
}
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
LABEL = '설치하는 중'
SHOTS = (0, 5, 10, 20)
GIF_LAST_MS = 600_000   # 마지막 장면은 10분 동안 머문다(GIF 한 칸 최대 655초)

# 실제 캡처(before-actual.png) 안 위치 — 1024×768 화면, 배율 100%
CAP = OUT.parent / 'before-actual.png'
EMPTY_DESKTOP = (40, 150)      # ① 더블클릭 직후(설치 창 없음) 칸의 화면 왼쪽 위
OLD_DESKTOP = (1096, 150)      # ② 지금 설치 그림 창이 뜬 칸
SCREEN = (1024, 768)
TASKBAR_H = 48                 # 창은 작업 표시줄을 뺀 영역 가운데에 뜬다(지금 창 268×167이 x 378, y 276에 뜸)
OLD_WIN = (268, 167)


def x2(im, k=2):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def font(size):
    return ImageFont.truetype(FONT, size, index=6)  # SemiBold


def text_1bit(draw, xy, s, f, fill):
    # 글자 가장자리에 중간색이 섞이지 않게 1비트로 찍는다(도트 그림과 맞추기)
    mask = Image.new('1', (W, PANEL_H))
    ImageDraw.Draw(mask).text(xy, s, font=f, fill=1)
    draw.bitmap((0, 0), mask, fill=fill)


def panel(t, c):
    p = Image.new('RGB', (W, PANEL_H), c['bg'])
    d = ImageDraw.Draw(p)
    d.line([(0, 0), (W - 1, 0)], fill=c['edge'])
    # 13px 보통 굵기가 1비트로 찍었을 때 획이 가장 덜 뭉개진다(11·12px·굵게는 '중'이 뭉개짐)
    f = ImageFont.truetype(FONT, 13, index=0)
    text_1bit(d, (12, 2), LABEL, f, c['text'])
    # 막대: 2px 테두리 없는 도트 막대, 안쪽 4px
    x0, x1, y0, y1 = 12, W - 13, 20, 26
    d.rectangle([x0, y0, x1, y1], fill=c['edge'])
    d.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=c['track'])
    inner = x1 - x0 - 1
    fw = int(inner * progress(t))
    if fw > 0:
        d.rectangle([x0 + 1, y0 + 1, x0 + fw, y1 - 1], fill=c['fill'])
        d.line([(x0 + 1, y0 + 1), (x0 + fw, y0 + 1)], fill=c.get('shine', c['text']))
        # 대기 중에도 멈춘 것처럼 보이지 않게 채운 칸 안을 작은 빛이 2초마다 지나간다
        if t >= 6:
            ph = ((t - 6) % 2.0) / 2.0
            sx = x0 + 1 + int(ph * (fw + 8)) - 8
            for i in range(4):
                xx = sx + i
                if x0 + 1 <= xx <= x0 + fw:
                    d.line([(xx, y0 + 2), (xx, y1 - 1)], fill=c.get('shine', c['text']))
    return p


def compose(scene, t):
    s = scene.frame(t)
    assert s.size == (W, SCENE_H) and s.mode == 'RGB', f'장면 크기·모드가 다름: {s.size} {s.mode}'
    im = Image.new('RGB', (W, H))
    im.paste(s, (0, 0))
    im.paste(panel(t, scene.PANEL), (0, SCENE_H))
    return im


def frames_of(scene):
    n = int(END * FPS)
    return [compose(scene, i / FPS) for i in range(n + 1)]


def save_gif(frames, path):
    # 모든 장면을 한 팔레트로 묶어 장면마다 색이 튀지 않게 한다(디더링 없음)
    sheet = Image.new('RGB', (frames[0].width, frames[0].height * len(frames)))
    for i, f in enumerate(frames):
        sheet.paste(f, (0, i * f.height))
    colors = sheet.getcolors(1 << 24)
    if colors is not None and len(colors) <= 256:
        pal = Image.new('P', (1, 1))
        flat = [v for _, c in colors for v in c]
        pal.putpalette(flat + [0] * (768 - len(flat)))
    else:
        pal = sheet.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    dur = [1000 // FPS] * (len(q) - 1) + [GIF_LAST_MS]
    # loop 값을 주지 않으면 반복 표시(NETSCAPE)가 빠져 한 번만 재생된다
    q[0].save(path, save_all=True, append_images=q[1:], duration=dur, disposal=1, optimize=False)
    return len(colors) if colors else None


def label_sheet(items, scale, title):
    f, fs = font(22), font(15)
    cw, ch = W * scale, H * scale
    pad, top = 24, 70
    sheet = Image.new('RGB', (pad + len(items) * (cw + pad), top + ch + 40), (246, 247, 249))
    d = ImageDraw.Draw(sheet)
    d.text((pad, 20), title, font=f, fill=(30, 30, 36))
    for i, (cap, im) in enumerate(items):
        x = pad + i * (cw + pad)
        sheet.paste(x2(im, scale), (x, top))
        d.text((x, top + ch + 10), cap, font=fs, fill=(80, 80, 90))
    return sheet


def desktop(origin):
    cap = Image.open(CAP).convert('RGB')
    return cap.crop((origin[0], origin[1], origin[0] + SCREEN[0], origin[1] + SCREEN[1]))


def win_pos(size):
    return ((SCREEN[0] - size[0]) // 2, (SCREEN[1] - TASKBAR_H - size[1]) // 2)


def previews(key, still):
    name, title = OPTIONS[key]
    # 100%: 1배 그대로
    d100 = desktop(EMPTY_DESKTOP)
    d100.paste(still, win_pos(still.size))
    # 150%: 실제 1.5배 화면 배율 근사 — 화면 전체를 1.5배(선형) 늘린 뒤 창 둘레를 자른다. 3배 확대가 아님.
    big = desktop(EMPTY_DESKTOP).resize((SCREEN[0] * 3 // 2, SCREEN[1] * 3 // 2), Image.BILINEAR)
    win = still.resize((W * 3 // 2, H * 3 // 2), Image.BILINEAR)
    px, py = win_pos(still.size)
    bx, by = px * 3 // 2, py * 3 // 2
    big.paste(win, (bx, by))
    m = 60
    crop100 = d100.crop((px - m, py - m, px + W + m, py + H + m))
    crop150 = big.crop((bx - m * 3 // 2, by - m * 3 // 2, bx + win.width + m * 3 // 2, by + win.height + m * 3 // 2))
    for pct, im, note in (
        (100, crop100, '화면 배율 100% · 1배 그대로 (320×200)'),
        (150, crop150, '화면 배율 150% 근사 · 윈도우가 그림을 1.5배(480×300)로 늘린 모습을 선형 확대로 흉내 냄 · 3배 확대 아님'),
    ):
        f = font(17)
        s = Image.new('RGB', (max(im.width, 760) + 48, im.height + 96), (246, 247, 249))
        dd = ImageDraw.Draw(s)
        dd.text((24, 16), f'{title} · {pct}%', font=font(22), fill=(30, 30, 36))
        s.paste(im, (24, 56))
        dd.text((24, 56 + im.height + 10), note, font=f, fill=(80, 80, 90))
        s.save(OUT / f'{name}-preview-{pct}.png')
    return d100


def compare(key, after_desk):
    name, title = OPTIONS[key]
    before = desktop(OLD_DESKTOP)
    s = Image.new('RGB', (24 + 2 * (SCREEN[0] + 24), SCREEN[1] + 110), (246, 247, 249))
    d = ImageDraw.Draw(s)
    d.text((24, 18), '지금 (실제 캡처 · 268×167 기본 그림)', font=font(24), fill=(30, 30, 36))
    d.text((48 + SCREEN[0], 18), f'시안 {title} (같은 바탕에 합성 · 320×200 · 10초 장면)', font=font(24), fill=(30, 30, 36))
    s.paste(before, (24, 64))
    s.paste(after_desk, (48 + SCREEN[0], 64))
    d.text((24, 64 + SCREEN[1] + 12), '1024×768 · 배율 100% 가상 PC 화면 · 설치 파일을 누른 뒤 그림 창이 뜨기 전 빈 시간은 그림으로 해결되지 않음 · 막대는 실제 진행률이 아님(약 6초 동안 차고 90% 근처에서 대기)',
           font=font(15), fill=(80, 80, 90))
    s.save(OUT / f'{name}-compare.png')


def run(key):
    name, title = OPTIONS[key]
    scene = importlib.import_module(f'scene_{key}')
    frames = frames_of(scene)
    ncol = save_gif(frames, OUT / f'{name}.gif')
    save_gif([x2(f) for f in frames], OUT / f'{name}-2x.gif')
    still = frames[10 * FPS]
    still.save(OUT / f'{name}.png')
    x2(still).save(OUT / f'{name}-2x.png')
    shots = []
    for t in SHOTS:
        im = frames[t * FPS]
        im.save(OUT / f'{name}-t{t:02d}.png')
        shots.append((f'{t}초 · 막대 {round(progress(t) * 100)}%', im))
    label_sheet(shots, 2, f'{title} · 시간대 장면 (2배) · 막대는 가상 값, 100%가 되지 않음').save(OUT / f'{name}-timeline-2x.png')
    compare(key, previews(key, still))
    print(name, 'frames', len(frames), 'colors', ncol)


def overview():
    items = [(f'{title} · 10초 장면', Image.open(OUT / f'{name}.png')) for name, title in OPTIONS.values() if (OUT / f'{name}.png').exists()]
    label_sheet(items, 2, '설치 그림 시안 after2 · 대표 장면 (2배) · 320×200 불투명').save(OUT / 'overview-2x.png')


if __name__ == '__main__':
    for k in sys.argv[1:] or list(OPTIONS):
        run(k)
    overview()
