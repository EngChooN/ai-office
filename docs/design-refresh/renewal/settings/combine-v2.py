#!/usr/bin/env python3
"""mockup-a~e.html → settings-5-v2.html (위쪽 버튼으로 안 바꿔 보기, 혼자 열림)"""
import html, pathlib
D = pathlib.Path(__file__).parent
SUF = {"a": "-v2", "b": "-v2"}
NAMES = {
  'a': 'A · 맥 시스템 설정형',
  'b': 'B · 한 페이지 + 검색',
  'c': 'C · 자주 쓰는 것 먼저',
  'd': 'D · 질문형 쉬운 말',
  'e': 'E · 간단히/모두 보기',
}
btns, frames = [], []
for i, (k, name) in enumerate(NAMES.items()):
    src = (D / f'mockup-{k}{SUF.get(k,"")}.html').read_text(encoding='utf-8')
    btns.append(f'<button data-k="{k}"{" class=on" if i == 0 else ""}>{name}</button>')
    frames.append(f'<iframe id="f-{k}"{"" if i == 0 else " hidden"} srcdoc="{html.escape(src, quote=True)}"></iframe>')
out = f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>설정 페이지 시안 5가지</title>
<style>
body{{margin:0;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;background:#eef1f6;word-break:keep-all}}
header{{position:sticky;top:0;z-index:2;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 20px;background:rgba(238,241,246,.92);backdrop-filter:blur(12px);border-bottom:1px solid #dde2ea}}
h1{{font-size:17px;margin:0 12px 0 0}}
button{{border:1px solid #d3d9e3;background:#fff;border-radius:999px;padding:8px 16px;font-size:14px;cursor:pointer;color:#1d2433}}
button.on{{background:#1f6feb;border-color:#1f6feb;color:#fff;font-weight:600}}
iframe[hidden]{{display:none}}
iframe{{display:block;width:100%;height:calc(100vh - 62px);border:0}}
</style></head><body>
<header><h1>설정 페이지 시안 5가지</h1>{"".join(btns)}</header>
{"".join(frames)}
<script>
document.querySelectorAll('header button').forEach(b=>b.onclick=()=>{{
  document.querySelectorAll('header button').forEach(x=>x.classList.toggle('on',x===b));
  document.querySelectorAll('iframe').forEach(f=>f.hidden=f.id!=='f-'+b.dataset.k);
}});
</script></body></html>'''
(D / 'settings-5-v2.html').write_text(out, encoding='utf-8')
print('settings-5-v2.html', len(out.encode()) // 1024, 'KB')
