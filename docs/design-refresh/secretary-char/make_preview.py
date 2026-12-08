# 시안: 예전/새 비서 바탕화면 비교 · 표정 모음 · 깜빡임/표정 GIF
from PIL import Image, ImageDraw, ImageFont
OLD = '../../../app/src/renderer/deskPet/sprites/'
NEW = 'final/'
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f13 = ImageFont.truetype(FONT, 15); f18 = ImageFont.truetype(FONT, 20, index=6)
H = 112

def scaled(path, h=H):
    im = Image.open(path).convert('RGBA')
    return im.resize((round(im.width * h / im.height), h), Image.NEAREST)

def bubble(d, x, y, text, color=(0, 0, 0)):
    w = d.textlength(text, font=f13) + 24
    d.rounded_rectangle((x - w / 2, y, x + w / 2, y + 32), 12, fill='white', outline=(210, 214, 222))
    d.polygon([(x - 6, y + 31), (x + 6, y + 31), (x, y + 39)], fill='white')
    d.text((x - w / 2 + 12, y + 7), text, font=f13, fill=color)

def sparkle(d, x, y, s=12, c=(99, 102, 241)):
    m = s / 2
    d.polygon([(x + m, y), (x + m * 1.25, y + m * .75), (x + s, y + m), (x + m * 1.25, y + m * 1.25), (x + m, y + s), (x + m * .75, y + m * 1.25), (x, y + m), (x + m * .75, y + m * .75)], fill=c)

def desk(bg):
    W = Image.new('RGBA', (760, 300), bg)
    d = ImageDraw.Draw(W)
    for x, label, path, txt, col in [(190, '지금', OLD + 'body-idle.png', '결재 2건', (234, 88, 12)), (570, '새 그림', NEW + 'body-idle.png', '결재 2건', (234, 88, 12))]:
        im = scaled(path)
        W.alpha_composite(im, (x - im.width // 2, 280 - H))
        sparkle(d, x + im.width // 2 + 2, 280 - H + int(H * .3))
        bubble(d, x, 280 - H - 50, txt, col)
        d.text((x - d.textlength(label, font=f18) / 2, 14), label, font=f18, fill=(255, 255, 255) if sum(bg[:3]) < 300 else (30, 30, 40))
    return W

light = desk((205, 220, 238, 255)); dark = desk((32, 36, 48, 255))
S = Image.new('RGBA', (760, 600)); S.alpha_composite(light, (0, 0)); S.alpha_composite(dark, (0, 300))
S.save('preview/desk-before-after.png')

# 표정 모음 (2배)
names = [('평소', 'body-idle'), ('깜빡', 'body-blink'), ('놀람', 'face-surprised'), ('기쁨', 'face-happy'), ('생각', 'face-thinking'), ('걱정', 'face-worried'), ('졸림', 'face-sleepy'), ('집중', 'face-focused')]
T = Image.new('RGBA', (8 * 110, 270), (238, 241, 247, 255)); d = ImageDraw.Draw(T)
for k, (lab, n) in enumerate(names):
    im = Image.open(NEW + n + '.png').convert('RGBA')
    im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    T.alpha_composite(im, (k * 110 + (110 - im.width) // 2, 50))
    d.text((k * 110 + 55 - d.textlength(lab, font=f18) / 2, 12), lab, font=f18, fill=(30, 30, 40))
T.save('preview/expressions.png')

# GIF: 평소(깜빡임 포함) → 표정 차례로, 숨쉬기 1px
seq = []
def add(n, ms, dy=0): seq.append((n, ms, dy))
for face, blinkable in [('body-idle', 'body-blink'), ('face-thinking', 'face-thinking-blink'), ('face-surprised', None), ('face-happy', None), ('face-worried', 'face-worried-blink'), ('face-sleepy', 'face-sleepy-blink'), ('face-focused', 'face-focused-blink')]:
    add(face, 600); add(face, 500, -2)
    if blinkable: add(blinkable, 130)
    add(face, 600)
frames, durs = [], []
for n, ms, dy in seq:
    F = Image.new('RGBA', (160, 160), (205, 220, 238, 255))
    im = scaled(NEW + n + '.png', 2 * 100 * 0 + 112 * 1) if False else Image.open(NEW + n + '.png').convert('RGBA').resize((76, 200), Image.NEAREST)
    F = Image.new('RGBA', (200, 230), (205, 220, 238, 255))
    F.alpha_composite(im, (62, 20 + dy))
    frames.append(F.convert('P', palette=Image.ADAPTIVE)); durs.append(ms)
frames[0].save('preview/expressions.gif', save_all=True, append_images=frames[1:], duration=durs, loop=0, disposal=2)
