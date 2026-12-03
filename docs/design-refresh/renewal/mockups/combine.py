#!/usr/bin/env python3
"""components-a/b/c.html 세 시안을 대표 확인용 HTML 한 장(../renewal-sian.html)으로 묶는다.

첫 장: 3안 비교표 + 첫 화면(1440·390) 나란히. 안 탭: 각 시안을 iframe(srcdoc)으로 그대로 보여 준다.
먼저 build.py와 capture.mjs를 돌려 두어야 한다.
사용: python3 combine.py
"""
import base64
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT.parent / "renewal-sian.html"

PLANS = [
    ("a", "A. 오늘의 데스크", "빠른 확인·일괄 검토", "#3156C8"),
    ("b", "B. 함께 일하는 라운지", "읽기 쉬운 대화와 맥락", "#6544A6"),
    ("c", "C. 픽셀 컨트롤룸", "사무실 개성과 현황 조망", "#2E7D5B"),
]

COMPARE = [
    ("우선 가치", "빠른 확인·일괄 검토", "읽기 쉬운 대화와 맥락", "사무실 개성과 현황 조망"),
    ("PC 메뉴", "왼쪽 글자 메뉴", "위쪽 가로 메뉴", "왼쪽 아이콘+이름 메뉴"),
    ("PC 구성", "업무 목록 + 상세 + 작은 현황", "대화방 목록 + 대화 + 업무/결과", "업무 목록 + 사무실 지도 + 선택 업무"),
    ("한 화면 정보량", "많음 (줄 목록)", "적음 (넉넉한 카드·말풍선)", "중간 (각진 계기판 카드)"),
    ("꾸밈", "적음, 캐릭터는 이름 옆", "중간, 따뜻한 색·둥근 모서리", "많음, 어두운 바탕·픽셀 테두리"),
    ("사무실 그림", "접을 수 있는 작은 미리보기", "위쪽 가로 미리보기", "PC 가운데 큰 지도"),
    ("좋은 점", "여러 건을 빨리 훑어봄", "처음 쓰는 사람도 흐름을 이해", "AI Office다운 사무실 느낌"),
    ("주의할 점", "업무 도구처럼 딱딱할 수 있음", "항목이 많으면 스크롤이 길어짐", "지도에 눈이 먼저 갈 수 있음"),
]


def jpg_b64(png: pathlib.Path, width: int) -> str:
    with tempfile.TemporaryDirectory() as d:
        out = pathlib.Path(d) / "x.jpg"
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "78",
                        "--resampleWidth", str(width), str(png), "--out", str(out)],
                       check=True, capture_output=True)
        return base64.b64encode(out.read_bytes()).decode()


def main():
    tabs, panes, shots = [], [], []
    for k, name, value, color in PLANS:
        html = (ROOT / f"components-{k}.html").read_bytes()
        data = base64.b64encode(html).decode()
        tabs.append(f'<button class="tab" data-k="{k}" style="--c:{color}">{name}</button>')
        panes.append(f'<script type="text/plain" id="src-{k}">{data}</script>')
        pc = jpg_b64(ROOT / "captures" / k / "1440-1-today.png", 960)
        ph = jpg_b64(ROOT / "captures" / k / "390-1-today.png", 300)
        shots.append(
            f'<figure class="shot" style="--c:{color}"><figcaption><b>{name}</b><span>{value}</span></figcaption>'
            f'<div class="pair"><img class="pc" alt="{name} PC 첫 화면" src="data:image/jpeg;base64,{pc}">'
            f'<img class="ph" alt="{name} 폰 첫 화면" src="data:image/jpeg;base64,{ph}"></div>'
            f'<button class="go" data-k="{k}">이 안 자세히 보기 ›</button></figure>')

    head = "".join(f"<th style='--c:{c}'>{n}</th>" for _, n, _, c in PLANS)
    rows = "".join(f"<tr><th>{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>" for r in COMPARE)

    page = TEMPLATE.replace("{{TABS}}", "".join(tabs)).replace("{{SHOTS}}", "".join(shots)) \
        .replace("{{HEAD}}", head).replace("{{ROWS}}", rows).replace("{{PANES}}", "".join(panes))
    OUT.write_text(page, encoding="utf-8")
    print(f"{OUT.name}  {len(page.encode()) // 1024} KB")


TEMPLATE = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Office 개편 시안 3안 — 한 번에 보기</title>
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{font:15px/1.6 Pretendard,-apple-system,'Apple SD Gothic Neo',sans-serif;color:#1d2230;background:#f3f4f7;word-break:keep-all}
.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 16px;background:#161b27;color:#fff}
.bar h1{font-size:16px;margin:0 12px 0 0}
.tab{border:0;border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;background:#2a3142;color:#cfd5e2}
.tab:hover{background:#353d52}.tab.on{background:var(--c,#fff);color:#fff}
.tab[data-k="home"].on{background:#fff;color:#161b27}
.hint{margin-left:auto;font-size:12px;color:#97a0b5}
.home{max-width:1320px;margin:0 auto;padding:24px 16px 48px}
.lead{background:#fff;border:1px solid #e3e6ee;border-radius:14px;padding:18px 20px;margin-bottom:20px}
.lead h2{margin:0 0 6px;font-size:20px}.lead p{margin:4px 0;color:#4b5468}
.lead .warn{color:#8a5a00;background:#fff5dc;border-radius:8px;padding:8px 12px;margin-top:10px;font-size:14px}
.shots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:24px}
.shot{margin:0;background:#fff;border:1px solid #e3e6ee;border-top:4px solid var(--c);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}
.shot figcaption b{display:block;font-size:17px}.shot figcaption span{color:#5b6478;font-size:13px}
.pair{display:flex;gap:8px;align-items:flex-start}
.pair img{display:block;border:1px solid #dde1ea;border-radius:6px;cursor:zoom-in}
.pair .pc{flex:1 1 auto;min-width:0;width:72%}.pair .ph{width:26%;aspect-ratio:390/844;object-fit:cover;object-position:top}
.go{align-self:flex-start;border:1px solid var(--c);color:var(--c);background:#fff;border-radius:8px;padding:6px 12px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e3e6ee}
th,td{padding:10px 12px;border-bottom:1px solid #eceef3;text-align:left;vertical-align:top;font-size:14px}
thead th{border-bottom:3px solid var(--c,#ccc);font-size:15px}
tbody th{background:#fafbfc;width:14%;color:#4b5468;font-weight:600}
.how{margin-top:20px;color:#4b5468;font-size:14px}
.view{display:none;height:calc(100dvh - var(--barh,56px))}.view.on{display:block}
.view iframe{width:100%;height:100%;border:0;background:#fff}
.zoom{position:fixed;inset:0;z-index:9;background:rgba(10,12,18,.85);display:none;align-items:center;justify-content:center;padding:24px;cursor:zoom-out}
.zoom.on{display:flex}.zoom img{max-width:100%;max-height:100%;border-radius:8px}
@media (max-width:960px){.shots{grid-template-columns:1fr}.hint{display:none}tbody th{width:22%}}
@media (max-width:600px){table{display:block;overflow-x:auto}}
</style></head><body>
<div class="bar"><h1>AI Office 개편 시안</h1>
<button class="tab on" data-k="home">한눈에 비교</button>{{TABS}}
<span class="hint">안 탭: 색·글꼴 → 부품 10종 → 핵심 화면 4단계 × 4폭 순서</span></div>

<main class="view on home" id="v-home">
<section class="lead"><h2>세 가지 방향 중 마음에 드는 안을 골라 주세요</h2>
<p>세 안 모두 같은 흐름을 보여 줍니다. 첫 화면에서 <b>오늘의 업무</b>를 고르고, 결과를 보고, 검토를 끝내고, <b>보고·결과물</b>에서 다시 찾는 흐름입니다.</p>
<p>폭은 폰 390, 태블릿 768·1024, PC 1440입니다. 섞어서 고르셔도 됩니다. 예: A의 메뉴 + C의 사무실 지도.</p>
<p class="warn">이번 시안은 <b>방향을 고르기 위한 1차분</b>입니다. 범위는 부품과 핵심 화면 4단계입니다. 고르신 안으로 나머지 모든 페이지와 상황(비어 있음·오류·항목 많음 등)을 이어서 그려 드립니다. 이름·건수는 시연용 예시입니다.</p></section>
<div class="shots">{{SHOTS}}</div>
<table><thead><tr><th></th>{{HEAD}}</tr></thead><tbody>{{ROWS}}</tbody></table>
<p class="how">사진을 누르면 크게 보입니다. 위쪽 A·B·C 탭을 누르면 그 안의 전체 시안(실제 크기)이 열립니다.</p>
</main>
<div class="view" id="v-a"></div><div class="view" id="v-b"></div><div class="view" id="v-c"></div>
<div class="zoom" id="zoom"><img alt=""></div>
{{PANES}}
<script>
const fitBar = () => document.body.style.setProperty('--barh', document.querySelector('.bar').offsetHeight + 'px');
fitBar(); addEventListener('resize', fitBar);
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function show(k){
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.k === k));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + k));
  const v = document.getElementById('v-' + k);
  if (k !== 'home' && !v.firstChild) {
    const f = document.createElement('iframe');
    f.title = k.toUpperCase() + '안 시안';
    f.srcdoc = dec(document.getElementById('src-' + k).textContent);
    v.appendChild(f);
  }
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tab,.go').forEach(b => b.onclick = () => show(b.dataset.k));
const z = document.getElementById('zoom');
document.querySelectorAll('.pair img').forEach(i => i.onclick = () => { z.firstChild.src = i.src; z.classList.add('on'); });
z.onclick = () => z.classList.remove('on');
</script></body></html>"""

if __name__ == "__main__":
    main()
