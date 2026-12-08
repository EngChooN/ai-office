# 도트 게임 UI 시안용 에셋 생성 (9칸 테두리·슬롯·아이콘·바닥 무늬)
from PIL import Image
import os, random

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
os.makedirs(OUT, exist_ok=True)
SCENE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app-theme", "scene.png")


def hx(c):
    if c is None:
        return (0, 0, 0, 0)
    c = c.lstrip("#")
    a = int(c[6:8], 16) if len(c) == 8 else 255
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def frame(name, size, layers, fill, cut=2):
    """layers: 바깥→안쪽 색. 각 항목은 색 하나 또는 (밝은 쪽, 어두운 쪽)."""
    im = Image.new("RGBA", (size, size))
    px = im.load()
    for y in range(size):
        for x in range(size):
            cx, cy = min(x, size - 1 - x), min(y, size - 1 - y)
            d = min(cx, cy)
            if cx + cy < cut:
                continue
            d = min(d, cx + cy - cut)
            if d < len(layers):
                c = layers[d]
                if isinstance(c, tuple):
                    lit = (x + y) < size - 1  # 왼쪽 위 = 밝게
                    c = c[0] if lit else c[1]
                px[x, y] = hx(c)
            else:
                px[x, y] = hx(fill)
    im.save(os.path.join(OUT, name + ".png"))


def brick_frame(name, size, b, mortar, outline, trim, fill):
    im = Image.new("RGBA", (size, size))
    px = im.load()
    bw = 6
    for y in range(size):
        for x in range(size):
            cx, cy = min(x, size - 1 - x), min(y, size - 1 - y)
            if cx + cy < 2:
                continue
            d = min(cx, cy, cx + cy - 2)
            if d == 0:
                c = outline
            elif d < bw:
                row = (y - 1) // 3
                off = 3 if row % 2 else 0
                mort = (y - 1) % 3 == 2 or (x + off) % 6 == 5
                c = mortar if mort else b
                if not mort and (x + y) % 7 == 0:
                    c = "#b85a48"
            elif d == bw:
                c = outline
            elif d == bw + 1:
                c = trim
            else:
                c = fill
            px[x, y] = hx(c)
    im.save(os.path.join(OUT, name + ".png"))


ICONS = {
    "office": [
        ".....KK.....",
        "....KRRK....",
        "...KRRRRK...",
        "..KRRRRRRK..",
        ".KRRRRRRRRK.",
        "KKKKKKKKKKKK",
        ".KWWWWWWWWK.",
        ".KWBBWWBBWK.",
        ".KWBBWWBBWK.",
        ".KWWWDDWWWK.",
        ".KWWWDDWWWK.",
        ".KKKKKKKKKK.",
    ],
    "chat": [
        "............",
        ".KKKKKKKKKK.",
        "KWWWWWWWWWWK",
        "KWWWWWWWWWWK",
        "KWKKWKKWKKWK",
        "KWWWWWWWWWWK",
        "KWWWWWWWWWWK",
        ".KKKWWKKKKK.",
        "...KWK......",
        "...KK.......",
        "............",
        "............",
    ],
    "scroll": [
        "..KKKKKKKK..",
        ".KYYYYYYYYK.",
        ".KKKKKKKKKK.",
        "..KWWWWWWK..",
        "..KWKKKKWK..",
        "..KWWWWWWK..",
        "..KWKKKWWK..",
        "..KWWWWWRK..",
        "..KWWWWRRK..",
        ".KKKKKKKKKK.",
        ".KYYYYYYYYK.",
        "..KKKKKKKK..",
    ],
    "board": [
        "....KKKK....",
        ".KKKYYYYKKK.",
        ".KDKKKKKKDK.",
        ".KDWWWWWWDK.",
        ".KDWGWKKWDK.",
        ".KDWWWWWWDK.",
        ".KDWGWKKWDK.",
        ".KDWWWWWWDK.",
        ".KDWRWKKWDK.",
        ".KDWWWWWWDK.",
        ".KDDDDDDDDK.",
        ".KKKKKKKKKK.",
    ],
    "meet": [
        "............",
        "..KKK..KKK..",
        ".KSSSKKSSSK.",
        ".KSSSKKSSSK.",
        "..KKK..KKK..",
        ".KBBBKKGGGK.",
        "KBBBBBKGGGGK",
        "KBBBBBKGGGGK",
        "KKKKKKKKKKKK",
        "KDDDDDDDDDDK",
        ".K........K.",
        ".K........K.",
    ],
    "shop": [
        "............",
        "....KKKK....",
        "...K....K...",
        "..KKKKKKKK..",
        ".KRRRRRRRRK.",
        ".KRRRRRRRRK.",
        ".KRRYYYRRRK.",
        ".KRYKKKYRRK.",
        ".KRRYYYRRRK.",
        ".KRRRRRRRRK.",
        "..KKKKKKKK..",
        "............",
    ],
    "staff": [
        "....KKKK....",
        "...KDDDDK...",
        "..KDDDDDDK..",
        "..KSSSSSSK..",
        "..KSKSSKSK..",
        "..KSSSSSSK..",
        "...KSSSSK...",
        "..KKBBBBKK..",
        ".KBBBWWBBBK.",
        ".KBBBWWBBBK.",
        ".KBBBBBBBBK.",
        ".KKKKKKKKKK.",
    ],
    "gear": [
        ".....KK.....",
        "..KK.KK.KK..",
        "..KGKGGKGK..",
        "...KGGGGK...",
        "KKKGGKKGGKKK",
        "KGGGK..KGGGK",
        "KGGGK..KGGGK",
        "KKKGGKKGGKKK",
        "...KGGGGK...",
        "..KGKGGKGK..",
        "..KK.KK.KK..",
        ".....KK.....",
    ],
    "coin": [
        "...KKKKKK...",
        "..KYYYYYYK..",
        ".KYYWYYYOYK.",
        "KYYWYYYYYOYK",
        "KYWYYOOYYYOK",
        "KYWYYOYYYYOK",
        "KYWYYOYYYYOK",
        "KYWYYOOYYYOK",
        "KYYYYYYYYOYK",
        ".KYYYYYYOYK.",
        "..KOOOOOOK..",
        "...KKKKKK...",
    ],
    "sun": [
        ".....Y......",
        ".Y...Y...Y..",
        "..Y.....Y...",
        "....KKK.....",
        "...KYYYK....",
        "YY.KYYYK.YY.",
        "...KYYYK....",
        "....KKK.....",
        "..Y.....Y...",
        ".Y...Y...Y..",
        ".....Y......",
        "............",
    ],
    "moon": [
        "....KKKK....",
        "..KKWWK.....",
        ".KWWWK......",
        ".KWWK.......",
        "KWWWK.......",
        "KWWWK.......",
        "KWWWWK......",
        "KWWWWWK...K.",
        ".KWWWWWKKKK.",
        ".KKWWWWWWK..",
        "...KKWWKK...",
        ".....KK.....",
    ],
    "hand": [
        "....KK......",
        "...KWWK.....",
        "...KWWK.....",
        "...KWWKKK...",
        "...KWWKWWKK.",
        "KK.KWWKWWKWK",
        "KWKKWWWWWWWK",
        "KWWKWWWWWWWK",
        ".KWWWWWWWWWK",
        "..KWWWWWWWK.",
        "...KWWWWWK..",
        "....KKKKK...",
    ],
}


def icon(name, rows, pal):
    im = Image.new("RGBA", (12, 12))
    px = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != ".":
                px[x, y] = hx(pal.get(ch, "#ff00ff"))
    im.save(os.path.join(OUT, f"ic-{name}.png"))


def tile(name, w, h, base, dots, seed=1, density=0.12, stars=False):
    random.seed(seed)
    im = Image.new("RGBA", (w, h), hx(base))
    px = im.load()
    for y in range(h):
        for x in range(w):
            if random.random() < density:
                px[x, y] = hx(random.choice(dots))
    im.save(os.path.join(OUT, name + ".png"))


def planks(name, colors, seam, w=32, h=24):
    im = Image.new("RGBA", (w, h))
    px = im.load()
    for y in range(h):
        row = y // 6
        c = colors[row % len(colors)]
        for x in range(w):
            off = (row * 13) % w
            if y % 6 == 5 or (x + off) % w == 0:
                px[x, y] = hx(seam)
            else:
                px[x, y] = hx(c)
                if (x * 7 + y * 3) % 23 == 0:
                    px[x, y] = hx(seam + "80")
    im.save(os.path.join(OUT, name + ".png"))


def portrait(name, box, bg):
    s = Image.open(SCENE).convert("RGBA")
    c = s.crop(box)
    b = Image.new("RGBA", c.size, hx(bg))
    b.alpha_composite(c)
    b.save(os.path.join(OUT, name + ".png"))


ICON_PAL = {"K": "#2b1a12", "W": "#fff6e4", "R": "#d9512f", "Y": "#f6c445", "O": "#c98a1c",
            "B": "#4f7fbf", "D": "#8a5a32", "G": "#5aa04a", "S": "#f2c29a"}
for n, rows in ICONS.items():
    p = dict(ICON_PAL)
    if n == "gear":
        p["G"] = "#a7a9b5"
    icon(n, rows, p)

# ---- 시안 1: 원목 사무실 (스타듀식 주황 원목 + 양피지) ----
frame("t1-panel", 18, ["#4a2416", ("#f0a04b", "#a5521f"), ("#d97b2e", "#b5602a"), ("#d97b2e", "#b5602a"), "#6b3418", "#c98e52"], "#f9d9a3", cut=3)
frame("t1-sub", 12, ["#4a2416", ("#d9a26a", "#b07a48"), "#7a4a28"], "#f4c98d", cut=2)
frame("t1-slot", 12, ["#6b3418", ("#b47a46", "#fbe0b0"), ("#e8b880", "#fbe0b0")], "#f4cf98", cut=1)
frame("t1-slot-on", 12, ["#8a1e10", "#e8402a", ("#b47a46", "#fbe0b0")], "#f4cf98", cut=1)
frame("t1-btn", 12, ["#4a2416", ("#ffd27a", "#c07a1c"), ("#f6b33c", "#d48a20")], "#f6b33c", cut=2)
frame("t1-btn-down", 12, ["#4a2416", ("#c07a1c", "#ffd27a"), ("#d48a20", "#f6b33c")], "#e9a52f", cut=2)
frame("t1-btn2", 12, ["#4a2416", ("#fbe5c0", "#c9965f"), ("#efcf9c", "#dbb07a")], "#efcf9c", cut=2)
frame("t1-plate", 12, ["#4a2416", ("#f0a04b", "#a5521f"), "#d97b2e"], "#d97b2e", cut=2)
planks("t1-void", ["#3a2418", "#35201a", "#3e281b"], "#24140e")

# ---- 시안 2: 벽돌 골목 ----
brick_frame("t2-panel", 22, "#a9483a", "#6b2b22", "#2e1612", "#fff1dc", "#fbf1e2")
frame("t2-sub", 12, ["#2e1612", ("#d8c6ad", "#9d8a74"), "#7e6c58"], "#efe3cf", cut=2)
frame("t2-slot", 12, ["#3c3a36", ("#8f8b82", "#d9d4c8"), ("#b6b0a3", "#d9d4c8")], "#cfc9bb", cut=1)
frame("t2-slot-on", 12, ["#163c22", "#5fbf6a", ("#8f8b82", "#d9d4c8")], "#cfc9bb", cut=1)
frame("t2-btn", 12, ["#163c22", ("#7fd08a", "#2f6e3d"), ("#4f9a5b", "#3c7c48")], "#4f9a5b", cut=2)
frame("t2-btn-down", 12, ["#163c22", ("#2f6e3d", "#7fd08a"), ("#3c7c48", "#4f9a5b")], "#468f52", cut=2)
frame("t2-btn2", 12, ["#2e1612", ("#fff8ec", "#c7b49a"), ("#f1e4cf", "#ddcbb0")], "#f1e4cf", cut=2)
frame("t2-plate", 12, ["#163c22", ("#7fd08a", "#2f6e3d"), "#4f9a5b"], "#4f9a5b", cut=2)
tile("t2-void", 16, 16, "#5c9e44", ["#4f8f3a", "#6db250", "#78bd58", "#467f33"], seed=3, density=0.22)

# ---- 시안 3: 야근 밤 사무실 ----
frame("t3-panel", 18, ["#0b0c14", ("#6c74a8", "#2c3152"), ("#454c7a", "#353b62"), ("#454c7a", "#353b62"), "#0b0c14", "#2a2e48"], "#1c1f33", cut=3)
frame("t3-sub", 12, ["#0b0c14", ("#5a6290", "#2c3152"), "#141626"], "#252942", cut=2)
frame("t3-slot", 12, ["#0b0c14", ("#121424", "#4a5180"), ("#1a1d30", "#3a4068")], "#23263c", cut=1)
frame("t3-slot-on", 12, ["#5a3208", "#f0a95b", ("#121424", "#4a5180")], "#2b2a36", cut=1)
frame("t3-btn", 12, ["#3a1e06", ("#ffd29b", "#b86a1e"), ("#f0a95b", "#d88a3a")], "#f0a95b", cut=2)
frame("t3-btn-down", 12, ["#3a1e06", ("#b86a1e", "#ffd29b"), ("#d88a3a", "#f0a95b")], "#e09a4c", cut=2)
frame("t3-btn2", 12, ["#0b0c14", ("#6c74a8", "#2c3152"), ("#3e4570", "#353b62")], "#3e4570", cut=2)
frame("t3-plate", 12, ["#3a1e06", ("#ffd29b", "#b86a1e"), "#f0a95b"], "#f0a95b", cut=2)
tile("t3-void", 32, 32, "#10121f", ["#1a1d30", "#161828", "#c9d4ff", "#7ebbcc"], seed=7, density=0.018)

portrait("pt-jung", (40, 82, 62, 104), "#7ebbcc")
portrait("pt-lee", (103, 111, 125, 133), "#e8b887")
print("ok", len(os.listdir(OUT)))
