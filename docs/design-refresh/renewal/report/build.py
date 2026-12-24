#!/usr/bin/env python3
"""보고서 한 파일 만들기: index.src.html + pages.js + core.js + A안(a/) 코드 + 그림 → index.html

사용: python3 build.py
- a/의 theme.css·kit.js가 없으면 2단계 시안(부품·핵심 화면)만 들어간다.
- 결과가 5MB를 넘거나 외부 주소를 부르면 실패한다.
"""
import base64
import io
import json
import pathlib
import re
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent
MOCK = ROOT.parent / "mockups"
MIME = {".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}
LIMIT = 5 * 1024 * 1024
PLANS = ["a"]  # B·C안은 2026-12-03 대표 지시로 제외(기록 git f5e588bb)


def data_uri(path: pathlib.Path) -> str:
    return f"data:{MIME[path.suffix]};base64,{base64.b64encode(path.read_bytes()).decode()}"


def thumb(path: pathlib.Path, width=560) -> str:
    im = Image.open(path).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=78, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def page_ids() -> set:
    src = (ROOT / "pages.js").read_text(encoding="utf-8")
    return set(re.findall(r"\['([\w-]+)',\s*'[^']*',\s*(?:std|without|\[)", src))


def plan_bundle(k: str, ids: set):
    d = ROOT / k
    if not (d / "theme.css").exists() or not (d / "kit.js").exists():
        return None
    pages = {p.stem: p.read_text(encoding="utf-8") for p in sorted(d.glob("*.js")) if p.name != "kit.js"}
    stray = sorted(set(pages) - ids)
    if stray:
        sys.exit(f"{k}/: pages.js에 없는 파일이 있습니다 {stray} (안 폴더에는 kit.js와 <페이지id>.js만 둡니다)")
    return {"css": (d / "theme.css").read_text(encoding="utf-8"), "kit": (d / "kit.js").read_text(encoding="utf-8"), "pages": pages}


def main():
    bundle = {
        "core": (ROOT / "core.js").read_text(encoding="utf-8"),
        "assets": {p.name: data_uri(p) for p in sorted((ROOT / "assets").iterdir()) if p.suffix in MIME},
        "plans": {},
        "comps": {},
        "thumbs": {},
    }
    ids = page_ids()
    if len(ids) < 20:
        sys.exit(f"pages.js에서 페이지 id를 {len(ids)}개만 찾았습니다(읽기 규칙 확인)")
    for k in PLANS:
        b = plan_bundle(k, ids)
        if b:
            bundle["plans"][k] = b
        comp = MOCK / f"components-{k}.html"
        if comp.exists():
            bundle["comps"][k] = comp.read_text(encoding="utf-8")
        # 첫 장 그림: 전체 페이지 캡처(check.mjs --shots)가 있으면 그것, 없으면 2단계 시안 캡처
        shot = ROOT / "captures" / k / "today" / "waiting-1400.png"
        if not shot.exists():
            shot = MOCK / "captures" / k / "1440-1-today.png"
        if shot.exists():
            bundle["thumbs"][k] = thumb(shot)

    for k, b in bundle["plans"].items():
        for name, code in [("theme.css", b["css"]), ("kit.js", b["kit"]), *[(f"{p}.js", c) for p, c in b["pages"].items()]]:
            # 화면에 보이는 예시 주소 글자는 괜찮고, 실제로 불러오는 주소만 막는다
            if re.search(r"(?:src|href)\s*=\s*[\"'`]?https?://|url\(\s*[\"']?https?://|@import", code):
                sys.exit(f"{k}/{name}: 외부 파일을 불러옵니다")

    src = (ROOT / "index.src.html").read_text(encoding="utf-8")
    pages_js = (ROOT / "pages.js").read_text(encoding="utf-8")
    payload = json.dumps(bundle, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = re.sub(r"<!--PAGES-->.*?<!--/PAGES-->", lambda m: f"<script>{pages_js}</script>", src, flags=re.S)
    html = html.replace("<!--BUNDLE-->", f"<script>window.BUNDLE={payload};</script>")
    out = ROOT / "index.html"
    out.write_text(html, encoding="utf-8")

    size = out.stat().st_size
    counts = ", ".join(f"{k.upper()} 페이지 {len(b['pages'])}개" for k, b in bundle["plans"].items())
    print(f"index.html  {size / 1024 / 1024:.2f} MB  ({counts}; 2단계 시안 {len(bundle['comps'])}안)")
    if size > LIMIT:
        sys.exit("5MB를 넘었습니다")


if __name__ == "__main__":
    main()
