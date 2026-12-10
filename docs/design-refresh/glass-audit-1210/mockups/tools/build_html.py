# mockups/index.html 만들기 — 항목·대비 값은 items.json·cmin.json에서
import json, html
M = '/Users/pc-2311001/flitto/poc/claude-office/docs/design-refresh/glass-audit-1210/mockups'
items = {i['id']: i for i in json.load(open('/tmp/glass1210/items.json'))}
cmin = json.load(open('/tmp/glass1210/cmin.json'))

ORDER = [('모달 판 · 모달 버튼', ['A1', 'A2', 'A3', 'A4', 'A5']),
         ('버튼 종류별', ['B1', 'B2', 'B2b', 'B3', 'B4']),
         ('입력칸 · 선택칸', ['C1', 'C2']),
         ('탭 · 칩 · 배지', ['D1', 'D2', 'D3']),
         ('카드 · 판', []),
         ('메뉴 · 시트 · 토스트 · 알림 띠', ['A7', 'F1', 'F2'])]

NOTE = {
 'A1': ('유리 판 + 회색 채움 알약(평면)', '디자이너 의견: 유리안. A3·A4를 유리 질감으로 정하면 확인 창만 평면으로 남기 때문. 유리안은 회색 알약에 빛 테두리만 더한 것이라 애플 알림창 느낌은 그대로.'),
 'A2': ('확인 창 크기인데 가로 평면 버튼 — 세로 알약 규칙을 못 받는 구멍', '확인 창 모양(세로 알약) + A1 재질. 시안은 창에 확인 창 표시(data-dlg-confirm)만 붙여 찍음 — 코드에선 isVertical 추가.'),
 'A3': ('판은 유리, 버튼 줄은 평면(회색 채움 + 파란 글자)', '디자이너 의견: 유리안(흐림 없는 유리 질감). 가장 크게 빠져 보이는 곳. 흐림이 없어 유리 위 유리·속도 문제 없음. A4와 한 규칙.'),
 'A4': ('판은 유리, 버튼 줄은 평면', 'A3과 같은 CSS 한 줄로 함께 정해짐.'),
 'A5': ('평면 회색 알약', '디자이너 의견: 평면 유지. 유리안은 빛 테두리만 생기고 칸 경계가 오히려 흐려짐(애플 텍스트 필드도 판 위 평면).'),
 'A7': ('판 .94 — 눈에는 거의 불투명', '디자이너 의견: 평면(지금) 유지. 줄 많은 메뉴는 뒤가 비치면 읽기 나빠짐. 유리안은 판 .78 + 흐림 24.'),
 'B1': ('줄은 유리, 그 위 버튼은 평면', '줄이 유리라 버튼은 흐림 없는 유리 질감, 주 버튼은 파란 유리. PC는 꾸미기 도구 막대, 폰은 업무 상세 하단 줄.'),
 'B2': ('평면', '내용 위에 바로 떠 있으므로 흐림 있는 유리(B안 그대로).'),
 'B2b': ('반투명 검은 띠 위 평면 버튼 — 밝은 화면 대비 2.52(지금 미달)', '무대가 늘 어두워 .lg-dark처럼 어두운 유리 + 흰 글자(11.54).'),
 'B3': ('평면(회색 채움 + 파란 글자) — 밝은 화면 \'보고 읽기\' 4.05(지금 미달)', '디자이너 의견: 평면 유지 + 글자색 보정(#0A4FA8, 5.71). 카드마다 유리 버튼이 생기면 화면이 어수선해짐.'),
 'B4': ('평면 글자 버튼', '같은 줄의 머리 버튼처럼 유리.'),
 'C1': ('평면 회색 알약 — 머리 검색칸은 유리라 섞임', 'B안 유리(선택칸·분류 알약과 같은 재질).'),
 'C2': ('평면 연한 채움 — 어두운 화면 4.41(지금 미달)', '디자이너 의견: 유리안(메뉴판 위라 흐림 없는 질감, 6.40). 평면 유지안은 글자색 보정(5.39).'),
 'D1': ('직접 만든 평면 탭 — 바로 위 탭은 유리', 'Segmented와 같은 유리 홈 + 고른 칸 밝은 유리.'),
 'D2': ('평면 회색 채움 — 옆 선택칸·정렬은 유리', '안 고른 칩만 유리. 고른 칩은 진한 채움 그대로.'),
 'D3': ('흰 채움 알약', '디자이너 의견: 평면 유지. 유리로 하면 아래 고르는 칸(세그먼트)과 헷갈림.'),
 'F1': ('검은 알약(다이나믹 아일랜드식)', '디자이너 의견: 지금 유지. 위쪽 검은 섬과 한 묶음으로 읽힘. 유리안은 흰 유리(13.33 이상).'),
 'F2': ('흰 판(토스트·유리 어느 쪽과도 다름)', '흐림 있는 유리. 시안 문구는 예시(같은 클래스로 띄움).'),
}
COUNTS = dict(glass=9, judge=9, flat=19, total=37)

def img(iid, plat, mode, v):
    src = f'crops/{iid}-{plat}-{mode}-{v}.jpg'
    full = f'shots/{iid}-{plat}-{mode}-{v}.png'
    return f'<a href="{full}" target="_blank"><img loading="lazy" src="{src}" alt="{iid} {plat} {mode} {v}"></a>'

COLS = {'before': '지금', 'after': '유리안', 'flat': '평면 유지안'}
def section(iid):
    it = items[iid]
    judge = it['rec'] == 'judge'
    vs = ['before', 'after'] + (['flat'] if judge else [])
    now, rec = NOTE[iid]
    c = cmin.get(iid, {})
    def cv(v):
        d = c.get(v, {})
        f = lambda x: f'<b class="bad">{x}</b>' if x < 4.5 else str(x)
        return f"{f(d['light'])} / {f(d['dark'])}" if d else '—'
    ctab = ''.join(f'<td>{cv(v)}</td>' for v in vs)
    out = [f'<section id="{iid}"><h3><span class="id">{iid}</span> {html.escape(it["name"])} <span class="tag {it["rec"]}">{"유리로" if not judge else "판단 필요"}</span></h3>',
           f'<p class="meta"><b>지금</b> {html.escape(now)}<br><b>{"추천" if not judge else "두 안"}</b> {html.escape(rec)}</p>',
           f'<table class="ct"><tr><th>글자 대비(밝음 / 어두움, 최저)</th>' + ''.join(f'<th>{COLS[v]}</th>' for v in vs) + f'</tr><tr><td></td>{ctab}</tr></table>']
    if 'pc' in it:
        out.append('<div class="plat">PC 1400</div>')
        for mode in ('light', 'dark'):
            out.append(f'<div class="row pc n{len(vs)}">' + ''.join(f'<figure><figcaption>{COLS[v]} · {"밝은" if mode=="light" else "어두운"} 화면</figcaption>{img(iid,"pc",mode,v)}</figure>' for v in vs) + '</div>')
    else:
        out.append('<div class="plat na">PC 해당 없음 (폰에만 있는 부품)</div>')
    if 'ph' in it:
        out.append('<div class="plat">폰 390</div><div class="row ph">')
        for mode in ('light', 'dark'):
            out.append(''.join(f'<figure><figcaption>{COLS[v]} · {"밝음" if mode=="light" else "어두움"}</figcaption>{img(iid,"ph",mode,v)}</figure>' for v in vs))
        out.append('</div>')
    else:
        out.append('<div class="plat na">폰 해당 없음 (PC에만 있는 부품)</div>')
    out.append('</section>')
    return '\n'.join(out)

body = []
toc = []
for cat, ids in ORDER:
    body.append(f'<h2>{cat}</h2>')
    toc.append(f'<li><b>{cat}</b> ' + (' '.join(f'<a href="#{i}">{i}</a>' for i in ids) if ids else '— 바꿀 항목 없음') + '</li>')
    if not ids:
        body.append('<p class="meta">카드·목록 행·메시지 거품·숫자 카드·업데이트 카드·위쪽 검은 섬은 모두 <b>평면 유지</b>(내용층·의도된 검정)라 시안이 없습니다. master-list E1~E4.</p>')
    for i in ids: body.append(section(i))

page = f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>리퀴드 글래스 빠진 곳 — 고친 모습 시안 (12-10)</title>
<style>
:root{{--bg:#F2F3F7;--card:#fff;--text:#1C1C1E;--mut:#545458;--line:#E3E4EA;--blue:#0A64D6}}
*{{box-sizing:border-box}} body{{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}}
main{{max-width:1480px;margin:0 auto;padding:32px 28px 80px}}
h1{{font-size:28px;margin:0 0 6px}} h2{{font-size:22px;margin:48px 0 12px;padding-top:12px;border-top:2px solid var(--line)}}
h3{{font-size:18px;margin:0 0 8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}}
.sum{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}}
.sum div{{background:var(--card);border-radius:18px;padding:16px 18px}} .sum b{{display:block;font-size:30px}}
.box{{background:var(--card);border-radius:18px;padding:16px 20px;margin:12px 0}}
section{{background:var(--card);border-radius:22px;padding:20px 22px;margin:16px 0}}
.id{{background:#1C1C1E;color:#fff;border-radius:8px;padding:1px 8px;font-size:14px}}
.tag{{font-size:13px;border-radius:99px;padding:2px 10px;font-weight:600}} .tag.glass{{background:#DCEBFF;color:#0A4FA8}} .tag.judge{{background:#FFF1D6;color:#8A5300}}
.meta{{color:var(--mut);margin:4px 0 10px}} .meta b{{color:var(--text)}}
.ct{{border-collapse:collapse;font-size:13px;margin:6px 0 10px}} .ct th,.ct td{{border:1px solid var(--line);padding:4px 10px;text-align:center}} .bad{{color:#C21B1B}}
.plat{{font-weight:700;margin:14px 0 6px}} .plat.na{{color:var(--mut);font-weight:400}}
.row{{display:grid;gap:12px;margin-bottom:12px}} .row.pc.n2{{grid-template-columns:1fr 1fr}} .row.pc.n3{{grid-template-columns:1fr 1fr 1fr}}
.row.ph{{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}}
figure{{margin:0}} figcaption{{font-size:12px;color:var(--mut);margin-bottom:4px}} img{{width:100%;border-radius:12px;border:1px solid var(--line);display:block}}
.toc li{{margin:2px 0}} .toc a{{margin-right:6px}} code{{background:#EEF0F4;border-radius:6px;padding:0 5px;font-size:13px}}
</style></head><body><main>
<h1>리퀴드 글래스 빠진 곳 — 고친 모습 시안</h1>
<p class="meta">2026-12-10 · 이디자 · 3/4단계. 실제 앱 미리보기(최신 <code>cc410338</code> 소스, localhost)에 CSS만 덮어써서 찍었습니다(80절 v4 방식). 앱 코드는 고치지 않았습니다. 그림을 누르면 원본 화면이 열립니다.</p>
<div class="sum"><div>전체<b>{COUNTS["total"]}</b>줄</div><div>유리로<b>{COUNTS["glass"]}</b>줄</div><div>판단 필요<b>{COUNTS["judge"]}</b>줄</div><div>평면 유지<b>{COUNTS["flat"]}</b>줄</div></div>
<div class="box"><b>읽는 법</b> — 항목마다 <b>지금</b>과 <b>유리안</b>을 나란히, '판단 필요'는 <b>평면 유지안</b>도 함께 둡니다. PC(1400)·폰(390), 밝은·어두운 화면을 모두 넣었습니다. 유리안 그림은 '전체 적용안'(모든 항목을 함께 켠 상태)이라 화면의 다른 부분도 같이 바뀌어 있습니다. 평면 유지안 = 그 항목만 끈 상태입니다.<br>
<b>유리 규칙</b> — <code>index.css</code> B안 토큰(<code>--lg-bg</code>·<code>--lg-edge</code>·<code>--lg-blur</code>), 떠 있는 주 버튼은 <code>glass-primary</code>, 모달은 80절 A안. 유리 판 위(모달·시트·떠 있는 줄)는 '유리 위 유리'를 피해 <b>흐림 없는 유리 질감(plate)</b>: 옅은 회색 + 위쪽 흰 빛 + 아래 안그림자 + 진한 파란 글자 #0A4FA8(어두운 화면 #A9CCFF). 시안 CSS 전체: <a href="proposal.css">proposal.css</a>.<br>
<b>글자 대비</b> — 유리안·평면 유지안 모두 4.5 이상(유리안 최저 4.88). 찍은 화면의 실제 픽셀로 잼(<a href="contrast.json">contrast.json</a>). 빨간 숫자는 <b>지금 앱이 이미 4.5 미만</b>인 곳 3개(B2b 2.52, B3 4.05, C2 4.41).<br>
<b>전체 목록</b> — <a href="../master-list.md">master-list.md</a> (평면 유지 19줄의 근거 포함)</div>
<div class="box toc"><b>차례</b><ul>{"".join(toc)}</ul></div>
{"".join(body)}
<div class="box"><b>못 찍은 것</b> — 바탕화면 비서 펼침 창(미리보기에 없음, 추천 칩은 D2와 같은 규칙), 발표장 '한마디' 입력칸(눌러야 열림, B2b와 같은 규칙), 폰 안내 한 줄의 실제 문구(F2는 같은 클래스로 띄운 예시).<br>
<b>다시 찍는 법</b> — <code>tools/</code>: <code>proposal.py</code>(블록별 CSS) → <code>gen.py</code>(장면) → <code>drv.cjs</code>(헤드리스 크롬, 미리보기 localhost:5320) → <code>measure.py</code>(자르기·대비).</div>
</main></body></html>'''
open(f'{M}/index.html', 'w').write(page)
print('ok', len(page))
