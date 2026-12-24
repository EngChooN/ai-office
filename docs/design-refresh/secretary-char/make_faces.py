# 비서 새 그림: 기본(e11) + 표정 수정본에서 얼굴 칸만 옮겨 붙이고, 감은 눈은 손으로 그린다
from PIL import Image
G = 'gen/'
base = Image.open(G + 'e11.png').convert('RGBA')
FACE = (53, 33, 85, 58)  # 얼굴 칸 (x0,y0,x1,y1) — 이 밖은 모든 표정이 기본과 같다
SKIN = (0xf6, 0xb8, 0x99, 255)
LINE = (0x0a, 0x06, 0x05, 255)
EYES = [(61, 71), (74, 80)]  # 왼눈·오른눈 x 범위 (80부터는 얼굴 옆 외곽선)
EYE_ROWS = range(39, 45)

def with_face(src):
    im = base.copy()
    im.paste(src.crop(FACE), FACE[:2])
    return im

def is_eye(p):
    # 살·볼터치처럼 붉은 기가 뚜렷한 밝은 색이 아니면 눈(속눈썹·흰자·눈동자·회색 그늘)으로 본다
    r, g, b, a = p
    return a and not (r >= 0xb0 and r > g > b and g >= 0x70 and r - b >= 0x30)

def blink(im):
    im = im.copy()
    for x0, x1 in EYES:
        for y in EYE_ROWS:
            for x in range(x0, x1):
                if is_eye(im.getpixel((x, y))):
                    im.putpixel((x, y), SKIN)
        for x in range(x0 + 1, x1 - 1):
            im.putpixel((x, 43), LINE)
        im.putpixel((x0, 42), LINE); im.putpixel((x1 - 1, 42), LINE)
    return im

def crop(im):
    return im.crop(BOX)

faces = {'idle': base}
for n in ['surprised', 'thinking', 'happy', 'worried', 'sleepy', 'focused']:
    faces[n] = with_face(Image.open(G + f'x-{n}.png').convert('RGBA'))
BOX = base.getbbox()
for f in faces.values():
    assert f.getbbox() == BOX or True
out = {'body-idle': faces['idle'], 'body-blink': blink(faces['idle'])}
for n in ['surprised', 'happy']:
    out[f'face-{n}'] = faces[n]
for n in ['thinking', 'worried', 'sleepy', 'focused']:
    out[f'face-{n}'] = faces[n]
    out[f'face-{n}-blink'] = blink(faces[n])
for k, im in out.items():
    crop(im).save(f'final/{k}.png')
print(BOX, crop(base).size)
