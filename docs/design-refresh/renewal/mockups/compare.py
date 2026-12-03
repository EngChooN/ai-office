#!/usr/bin/env python3
"""captures/{a,b,c}/ 의 캡처를 세 칸으로 나란히 붙여 비교 그림 1장을 만든다.

사용: python3 compare.py 출력.png [mid|final]
  mid   : 1440 오늘 + 390 오늘·상세 + 부품 윗부분
  final : 1440 오늘·완료 + 768 상세 + 390 오늘·상세·결과물 + 부품 윗부분
"""
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent
COL = 760
GAP = 24
NAMES = {"a": "A. 오늘의 데스크", "b": "B. 함께 일하는 라운지", "c": "C. 픽셀 컨트롤룸"}


def font(size):
    for p in ["/System/Library/Fonts/AppleSDGothicNeo.ttc", "/System/Library/Fonts/Supplemental/AppleGothic.ttf"]:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()


def fit(img, w):
    return img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)


def column(k, mode):
    d = ROOT / "captures" / k
    parts = []
    big = ["1440-1-today"] + (["1440-3-done"] if mode == "final" else [])
    for n in big:
        parts.append((n, fit(Image.open(d / f"{n}.png"), COL)))
    if mode == "final":
        parts.append(("768-2-detail", fit(Image.open(d / "768-2-detail.png"), COL)))
    phones = ["390-1-today", "390-2-detail"] + (["390-4-reports"] if mode == "final" else [])
    pw = (COL - GAP * (len(phones) - 1)) // len(phones)
    ims = [fit(Image.open(d / f"{n}.png"), pw) for n in phones]
    row = Image.new("RGB", (COL, max(i.height for i in ims)), "white")
    for i, im in enumerate(ims):
        row.paste(im, (i * (pw + GAP), 0))
    parts.append((" · ".join(phones), row))
    comp = Image.open(d / "components.png")
    comp = comp.crop((0, 0, comp.width, min(comp.height, round(comp.width * 0.75))))
    parts.append(("부품 (윗부분)", fit(comp, COL)))
    return parts


def main():
    out = sys.argv[1]
    mode = sys.argv[2] if len(sys.argv) > 2 else "mid"
    cols = {k: column(k, mode) for k in "abc"}
    label_h = 30
    heights = [sum(label_h + im.height + GAP for _, im in parts) for parts in cols.values()]
    W = 3 * COL + 4 * GAP
    H = 90 + max(heights)
    canvas = Image.new("RGB", (W, H), "#E9ECF1")
    dr = ImageDraw.Draw(canvas)
    title = "개편 3안 비교 — " + ("중간" if mode == "mid" else "최종") + " · 비교용 시안, 대표 미확정 · 예시 자료"
    dr.text((GAP, 22), title, fill="#172033", font=font(30))
    for ci, k in enumerate("abc"):
        x = GAP + ci * (COL + GAP)
        y = 70
        dr.text((x, y - 4), NAMES[k], fill="#172033", font=font(26))
        y += 36
        for name, im in cols[k]:
            dr.text((x, y), name, fill="#526078", font=font(18))
            y += label_h
            canvas.paste(im, (x, y))
            y += im.height + GAP
    canvas.save(out, optimize=True)
    print(out, canvas.size)


if __name__ == "__main__":
    main()
