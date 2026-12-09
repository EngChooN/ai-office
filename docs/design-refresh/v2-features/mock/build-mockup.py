# 시안 모음 단일 HTML 만들기 — manifest.json(기능·안·그림)을 읽어 그림을 data 주소로 넣는다.
# 사용: python3 -I build-mockup.py  (이 폴더에서 manifest.json → ../mockup.html)
import base64, html, io, json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SHOTS = os.path.join(ROOT, 'shots')
mf = json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))


def img(name):
    p = os.path.join(SHOTS, name)
    if not os.path.exists(p):
        sys.exit('그림 없음: ' + name)
    im = Image.open(p).convert('RGB')
    w = 1000 if im.width > 1000 else 560  # PC는 1배, 폰은 2배 유지
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=74, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def esc(s):
    return html.escape(s or '')


parts = []
nav = []
for f in mf['features']:
    nav.append(f'<a href="#{f["id"]}">{esc(f["title"])}</a>')
    parts.append(f'<section class="feat" id="{f["id"]}"><h2>{esc(f["title"])}</h2><p class="lead">{esc(f["lead"])}</p>')
    for o in f['options']:
        parts.append(f'<div class="opt"><h3>{esc(o["name"])}</h3><p class="sum">{esc(o["summary"])}</p>')
        parts.append(f'<dl><dt>좋은 점</dt><dd>{esc(o["pros"])}</dd><dt>아쉬운 점</dt><dd>{esc(o["cons"])}</dd></dl>')
        for sc in o['scenes']:
            parts.append(f'<h4>{esc(sc["label"])}</h4><div class="row">')
            for mode in ('light', 'dark'):
                if sc.get('pc_' + mode):
                    parts.append(f'<figure class="pc"><img loading="lazy" src="{img(sc["pc_" + mode])}"><figcaption>PC 1400 · {"밝은" if mode == "light" else "어두운"} 화면</figcaption></figure>')
            parts.append('</div><div class="row">')
            for mode in ('light', 'dark'):
                if sc.get('ph_' + mode):
                    parts.append(f'<figure class="ph"><img loading="lazy" src="{img(sc["ph_" + mode])}"><figcaption>폰 390 · {"밝은" if mode == "light" else "어두운"} 화면</figcaption></figure>')
            parts.append('</div>')
        parts.append('</div>')
    if f.get('pick'):
        parts.append(f'<p class="pick">추천(대표 미확인): {esc(f["pick"])}</p>')
    parts.append('</section>')

out = f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(mf["title"])}</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f2f2f7;color:#1c1c1e;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;word-break:keep-all;line-height:1.55}}
header{{position:sticky;top:0;z-index:2;background:rgba(242,242,247,.92);backdrop-filter:blur(20px);padding:14px 28px;border-bottom:1px solid #d8d8de}}
header h1{{margin:0;font-size:20px}}header nav{{margin-top:6px;display:flex;gap:8px;flex-wrap:wrap}}
header a{{font-size:14px;padding:4px 12px;border-radius:999px;background:#fff;color:#0a64d6;text-decoration:none}}
main{{padding:20px 28px 80px;max-width:1500px;margin:0 auto}}.intro{{background:#fff;border-radius:20px;padding:16px 22px;font-size:15px}}
.feat{{margin-top:36px}}h2{{font-size:24px;margin:0 0 4px}}.lead{{margin:0 0 16px;color:#555}}
.opt{{background:#fff;border-radius:24px;padding:20px 22px;margin:0 0 22px}}h3{{margin:0;font-size:19px}}.sum{{margin:4px 0 8px}}
dl{{display:grid;grid-template-columns:84px 1fr;gap:2px 10px;margin:0 0 10px;font-size:14px}}dt{{font-weight:700;color:#555}}dd{{margin:0}}
h4{{margin:16px 0 8px;font-size:15px;color:#333}}.row{{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start;margin-bottom:10px}}
figure{{margin:0}}figure img{{display:block;border-radius:12px;border:1px solid #d8d8de;max-width:100%}}
figure.pc{{flex:1 1 640px;max-width:720px}}figure.pc img{{width:100%}}figure.ph{{width:300px}}figure.ph img{{width:300px}}
figcaption{{font-size:12px;color:#777;margin-top:4px;text-align:center}}.pick{{background:#eaf2ff;border-radius:14px;padding:10px 16px;font-weight:600}}
</style></head><body><header><h1>{esc(mf["title"])}</h1><nav>{"".join(nav)}</nav></header><main>
<div class="intro">{mf["intro"]}</div>{"".join(parts)}</main></body></html>'''
dst = os.path.join(ROOT, 'mockup.html')
open(dst, 'w', encoding='utf-8').write(out)
print(dst, round(len(out) / 1e6, 1), 'MB')
