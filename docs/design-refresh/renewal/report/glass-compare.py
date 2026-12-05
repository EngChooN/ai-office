#!/usr/bin/env python3
"""유리 시험판 전/후 비교 시안 → glass-compare.html (한 파일, 그림·코드 모두 안에).
같은 화면을 지금(전)과 glass-trial.css 덧씌운 것(후)으로, 폰 390·PC 1400 나란히. 대표 확인 전엔 30개 페이지에 넣지 않는다.
사용: python3 glass-compare.py"""
import base64, json, pathlib

ROOT = pathlib.Path(__file__).parent
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml"}
SCREENS = [("board", "many", "업무 보드 · 항목 많음"), ("staff-tools", "many", "직원 도구 · 바뀐 파일 탭")]

bundle = {
    "core": (ROOT / "core.js").read_text(encoding="utf-8"),
    "css": (ROOT / "a/theme.css").read_text(encoding="utf-8"),
    "trial": (ROOT / "glass-trial.css").read_text(encoding="utf-8"),
    "kit": (ROOT / "a/kit.js").read_text(encoding="utf-8"),
    "pages": {p: (ROOT / f"a/{p}.js").read_text(encoding="utf-8") for p, _, _ in SCREENS},
    "assets": {p.name: f"data:{MIME[p.suffix]};base64,{base64.b64encode(p.read_bytes()).decode()}"
               for p in sorted((ROOT / "assets").iterdir()) if p.suffix in MIME},
}
data = json.dumps(bundle, ensure_ascii=False).replace("</", "<\\/")

html = """<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>유리 시험판 전/후 비교</title>
<style>
body{margin:0;font:15px/1.6 -apple-system,'Apple SD Gothic Neo',sans-serif;color:#1C1C1E;background:#fff;word-break:keep-all}
header{padding:24px 32px 8px}h1{font-size:24px;margin:0 0 4px}header p{margin:0;color:#545458}
section{padding:16px 32px 32px}h2{font-size:19px;margin:16px 0 12px}
.row{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
figure{margin:0}figcaption{font-weight:700;margin-bottom:6px}figcaption span{font-weight:400;color:#545458}
.ph{width:390px;height:844px;border:1px solid #D1D1D6;border-radius:28px;overflow:hidden}
.pcw{width:700px;height:450px;border:1px solid #D1D1D6;border-radius:12px;overflow:hidden}
.pcw iframe{width:1400px;height:900px;transform:scale(.5);transform-origin:0 0}
iframe{border:0;display:block;width:390px;height:844px}
</style></head><body>
<header><h1>유리 시험판 — 고치기 전 / 후</h1>
<p>후: 버튼·입력칸·탭·칩까지 유리, 바탕에 은은한 색 번짐(대표 12-04 결정). 아직 30개 페이지엔 넣지 않았어요.</p></header>
<div id="out"></div>
<script>const B=__DATA__;window.ASSETS=B.assets;
const SCREENS=__SCREENS__;
const doc=(p,s,trial)=>`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${B.css}</style>${trial?`<style>${B.trial}</style>`:''}<script>window.ASSETS=parent.ASSETS;window.FRAME_PAGE=${JSON.stringify(p)};window.FRAME_STATE=${JSON.stringify(s)};<\\/script><script>${B.core}<\\/script><script>${B.kit}<\\/script><script>${B.pages[p]}<\\/script></head><body><script>R.boot()<\\/script></body></html>`;
const out=document.getElementById('out');
for(const [p,s,t] of SCREENS){
  const sec=document.createElement('section');sec.innerHTML=`<h2>${t}</h2><div class="row ph-row"></div><div class="row pc-row" style="margin-top:24px"></div>`;
  for(const [trial,lab] of [[false,'전'],[true,'후']]){
    const f=document.createElement('figure');f.innerHTML=`<figcaption>${lab} <span>폰 390</span></figcaption><div class="ph"><iframe title="${t} ${lab} 폰"></iframe></div>`;
    f.querySelector('iframe').srcdoc=doc(p,s,trial);sec.querySelector('.ph-row').append(f);
    const g=document.createElement('figure');g.innerHTML=`<figcaption>${lab} <span>PC 1400(반 크기)</span></figcaption><div class="pcw"><iframe title="${t} ${lab} PC"></iframe></div>`;
    g.querySelector('iframe').srcdoc=doc(p,s,trial);sec.querySelector('.pc-row').append(g);
  }
  out.append(sec);
}
</script></body></html>"""
html = html.replace("__DATA__", data).replace("__SCREENS__", json.dumps(SCREENS, ensure_ascii=False))
out = ROOT / "glass-compare.html"
out.write_text(html, encoding="utf-8")
print(out, f"{out.stat().st_size/1e6:.2f}MB")
