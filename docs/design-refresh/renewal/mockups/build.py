#!/usr/bin/env python3
"""src/components-*.src.html 의 assets/파일 참조를 data URI로 바꿔 단독 HTML을 만든다.

사용: python3 build.py [a b c]
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
MIME = {".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}


def inline(html: str) -> str:
    def sub(m):
        name = m.group(1)
        p = ROOT / "assets" / name
        data = base64.b64encode(p.read_bytes()).decode()
        return f"data:{MIME[p.suffix]};base64,{data}"

    return re.sub(r"assets/([\w.-]+\.(?:png|webp|jpg|svg))", sub, html)


def main():
    keys = sys.argv[1:] or ["a", "b", "c"]
    for k in keys:
        src = ROOT / "src" / f"components-{k}.src.html"
        out = ROOT / f"components-{k}.html"
        html = inline(src.read_text(encoding="utf-8"))
        if re.search(r"(src|href)=[\"']https?://", html) or "@import url(" in html:
            sys.exit(f"{src.name}: 외부 파일 참조가 있습니다")
        out.write_text(html, encoding="utf-8")
        print(f"{out.name}  {len(html) // 1024} KB")


if __name__ == "__main__":
    main()
