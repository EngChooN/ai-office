"""공용 사무실 개념 그림: 실제 앱 캡처(2배 픽셀)를 1:1로 깔고 HTML 요소만 얹는다."""
from PIL import Image
import statistics, os

D = os.path.dirname(os.path.abspath(__file__))
BASES = {'today': (1400, 900), 'board': (1400, 900), 'office': (1360, 860)}
IMS = {k: Image.open(f'{D}/base/pc-1400-{k}.png').convert('RGB') for k in BASES}


def bg(base, l, t, w, h):
    """덮을 칸 테두리 바로 안쪽 점들의 중앙값 색"""
    im = IMS[base]
    pts = []
    for x in range(l * 2 + 2, (l + w) * 2 - 2, 4):
        pts += [im.getpixel((x, t * 2 + 1)), im.getpixel((x, (t + h) * 2 - 2))]
    for y in range(t * 2 + 2, (t + h) * 2 - 2, 4):
        pts += [im.getpixel((l * 2 + 1, y)), im.getpixel(((l + w) * 2 - 2, y))]
    c = [int(statistics.median(p[i] for p in pts)) for i in range(3)]
    return 'rgb(%d,%d,%d)' % tuple(c)


def cover(base, l, t, w, h, inner='', style=''):
    return f'<div class="abs" style="left:{l}px;top:{t}px;width:{w}px;height:{h}px;background:{bg(base,l,t,w,h)};{style}">{inner}</div>'


CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,'SF Pro',BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;color:#1d1d1f;-webkit-font-smoothing:antialiased}
.stage{position:relative;overflow:hidden;background-repeat:no-repeat;image-rendering:pixelated}
.abs{position:absolute}
.chip{display:inline-flex;align-items:center;font-size:11px;font-weight:700;line-height:1;padding:3px 6px;border-radius:5px;white-space:nowrap}
.shared{background:#0A64D6;color:#fff}
.personal{background:#E4E6EC;color:#3a3d45}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%}
.g{background:#30B15A}.gray{background:#A0A4AD}.blue{background:#0A64D6}.red{background:#E5484D}
.cap{position:absolute;background:#1b1c21;color:#fff;font-size:12px;font-weight:600;padding:6px 11px;border-radius:999px;white-space:nowrap}
.cap b{color:#8EC5FF}
.pop{position:absolute;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(20,30,60,.22),0 0 0 1px rgba(20,30,60,.06);padding:12px}
.pop h4{font-size:15px;font-weight:700;margin:2px 6px 10px}
.row{display:flex;gap:10px;align-items:center;padding:10px;border-radius:11px}
.row.sel{background:#EAF1FC}
.ico{width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px;flex:none}
.ico.p{background:#EEF0F4}.ico.s{background:#DCE9FB}
.nm{font-size:14px;font-weight:700;display:flex;gap:6px;align-items:center}
.sub{font-size:12px;color:#6b6f78;margin-top:3px;display:flex;gap:5px;align-items:center}
.chk{margin-left:auto;color:#0A64D6;font-weight:800;font-size:16px}
.sep{height:1px;background:#ECEDF1;margin:8px 4px}
.act{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:#0A64D6;padding:9px 10px;border-radius:10px}
.act.btn{border:1.5px solid #0A64D6;justify-content:center;margin-top:4px}
.tog{margin-left:auto;width:38px;height:22px;border-radius:11px;background:#30B15A;position:relative;flex:none}
.tog:after{content:'';position:absolute;right:2px;top:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25)}
.note{font-size:11.5px;color:#8a5a00;background:#FFF5DB;border-radius:8px;padding:6px 8px;margin:6px 4px 0;line-height:1.4}
.sw{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;height:100%;padding-left:8px}
.lt{width:26px;height:26px;border-radius:50%;color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;border:2px solid #fff;flex:none}
.c1{background:#E8833A}.c2{background:#3A8FE8}.c3{background:#9B5DE5}
.pres{position:relative}
.pres i{position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border-radius:50%;border:2px solid #fff;background:#30B15A}
"""


def page(base, body, name):
    w, h = BASES[base]
    html = f"""<!doctype html><html lang="ko"><meta charset="utf-8"><style>{CSS}</style>
<body style="background:transparent"><div class="stage" style="width:{w}px;height:{h}px">{body}</div></body></html>"""
    open(f'{D}/{name}.html', 'w').write(html)


def switcher_shared(base, l, t, w, h, who=''):
    return cover(base, l, t, w, h, f'<div class="sw"><span class="dot blue"></span>마케팅팀 <span class="chip shared">공용</span><span style="color:#8a8f99;font-size:11px">⌄</span></div>')


# ── 그림 1-가: 사무실 목록 (만든 사람 민지)
pop_owner = """<div class="pop" style="left:22px;top:96px;width:300px">
<h4>사무실 바꾸기</h4>
<div class="row"><div class="ico p">👤</div><div><div class="nm">내 사무실 <span class="chip personal">개인</span></div><div class="sub">나만 보는 사무실 · 지금 보는 중</div></div><div class="chk">✓</div></div>
<div class="row sel" style="flex-wrap:wrap"><div class="ico s">👥</div><div><div class="nm">마케팅팀 <span class="chip shared">공용</span> <span class="dot red"></span></div><div class="sub">멤버 3명 · <b style="color:#0A64D6">내 PC가 맡고 있어요</b></div></div>
<div style="display:flex;align-items:center;width:100%;margin-top:9px;padding:8px 10px;background:#fff;border-radius:9px;font-size:12.5px;font-weight:600"><span class="dot g" style="margin-right:7px"></span>공용 사무실 켜 두는 중<div class="tog"></div></div>
<div class="note" style="margin:6px 0 0;width:100%">끄거나 PC를 끄면 멤버 모두의 일이 멈춰요. 내 사무실을 보는 동안에도 뒤에서 계속 돌아가요.</div></div>
<div class="sep"></div>
<div class="act btn">＋ 공용 사무실 만들기</div>
<div class="act" style="justify-content:center;color:#55595f;font-weight:500">초대 코드로 들어가기</div>
</div>"""
page('today', cover('today', 28, 60, 160, 32, '<div class="sw"><span class="dot" style="background:#1d1d1f"></span>내 사무실 <span class="chip personal">개인</span><span style="color:#8a8f99;font-size:11px">⌃</span></div>') + pop_owner +
     '<div class="cap" style="left:252px;top:12px">그림 1-가 · 사무실 바꾸기 — <b>만든 사람(민지)</b> 화면</div>', 'fig1a-owner')

# ── 그림 1-나: 사무실 목록 (멤버 철수)
pop_member = """<div class="pop" style="left:22px;top:96px;width:300px">
<h4>사무실 바꾸기</h4>
<div class="row"><div class="ico p">👤</div><div><div class="nm">내 사무실 <span class="chip personal">개인</span></div><div class="sub">나만 보는 사무실 · 지금 보는 중</div></div><div class="chk">✓</div></div>
<div class="row sel"><div class="ico s">👥</div><div><div class="nm">마케팅팀 <span class="chip shared">공용</span> <span class="dot red"></span></div><div class="sub"><span class="dot g"></span>민지 PC에 접속 · 연결됨</div></div></div>
<div class="row"><div class="ico s" style="opacity:.55">👥</div><div style="opacity:.6"><div class="nm">디자인팀 <span class="chip shared">공용</span></div><div class="sub"><span class="dot gray"></span>쉬는 중 · 영희 PC가 꺼져 있어요</div></div></div>
<div class="sep"></div>
<div class="act btn">＋ 초대 코드로 들어가기</div>
<div class="act" style="justify-content:center;color:#55595f;font-weight:500">공용 사무실 만들기</div>
<div class="note" style="color:#3a4a66;background:#EEF3FB">공용 사무실은 만든 사람 PC에 있어요. 고르면 그 PC에 접속해서 함께 써요. 내 사무실은 그대로예요.</div>
</div>"""
page('today', cover('today', 28, 60, 160, 32, '<div class="sw"><span class="dot" style="background:#1d1d1f"></span>내 사무실 <span class="chip personal">개인</span><span style="color:#8a8f99;font-size:11px">⌃</span></div>') + pop_member +
     '<div class="cap" style="left:252px;top:12px">그림 1-나 · 사무실 바꾸기 — <b>멤버(철수)</b> 화면</div>', 'fig1b-member')

# ── 그림 2: 공용 사무실 만들기
modal = """<div class="abs" style="inset:0;background:rgba(18,22,32,.42)"></div>
<div class="abs" style="left:230px;top:150px;width:940px;height:600px;background:#fff;border-radius:22px;box-shadow:0 20px 60px rgba(0,0,0,.3);padding:26px 30px;display:flex;flex-direction:column">
<div style="display:flex;align-items:center;gap:10px"><div style="font-size:21px;font-weight:800">공용 사무실 만들기</div><span class="chip shared">공용</span><div style="margin-left:auto;font-size:20px;color:#9a9ea7">✕</div></div>
<div style="font-size:13px;color:#6b6f78;margin-top:6px">여러 사람이 함께 쓰는 사무실이에요. 내 사무실(개인)은 그대로 남아요.</div>
<div style="display:flex;gap:26px;margin-top:20px;flex:1">
 <div style="flex:1;display:flex;flex-direction:column;gap:14px">
  <div style="font-size:12px;font-weight:700;color:#0A64D6">1단계 · 만들기</div>
  <div><div style="font-size:13px;font-weight:700;margin-bottom:6px">사무실 이름</div><div style="border:1.5px solid #0A64D6;border-radius:11px;padding:11px 13px;font-size:14px">마케팅팀</div></div>
  <div><div style="font-size:13px;font-weight:700;margin-bottom:6px">작업 폴더 <span style="color:#E5484D">*꼭 골라야 해요</span></div>
   <div style="display:flex;gap:8px"><div style="flex:1;background:#F4F5F8;border-radius:11px;padding:11px 13px;font-size:13.5px">📁 문서 › 마케팅팀 공용</div><div style="border:1px solid #D6D9E0;border-radius:11px;padding:11px 14px;font-size:13px;font-weight:600">바꾸기</div></div>
   <div style="font-size:12px;color:#6b6f78;margin-top:6px;line-height:1.45">공용 직원은 이 폴더 안에서만 일해요. 폴더가 없으면 만들 수 없어요.</div></div>
  <div style="background:#FFF5DB;border-radius:12px;padding:11px 13px;font-size:12.5px;color:#7a5200;line-height:1.5">💻 이 사무실은 <b>내 PC(민지)</b>에서 돌아가요.<br>PC를 끄면 멤버들의 일도 쉬어요. AI 사용료도 내 계정에서 나가요.</div>
  <div style="margin-top:auto;background:#0A64D6;color:#fff;border-radius:12px;padding:13px;text-align:center;font-weight:700;font-size:14.5px">만들기</div>
 </div>
 <div style="width:1px;background:#ECEDF1"></div>
 <div style="flex:1;display:flex;flex-direction:column;gap:14px">
  <div style="font-size:12px;font-weight:700;color:#0A64D6">2단계 · 사람 모으기 <span style="color:#8a8f99;font-weight:500">(만든 뒤)</span></div>
  <div style="background:#F4F7FD;border-radius:14px;padding:16px">
   <div style="font-size:12.5px;color:#55595f">초대 코드 · 7일 동안 쓸 수 있어요</div>
   <div style="font-size:30px;font-weight:800;letter-spacing:3px;margin:6px 0 12px">MKT-4829</div>
   <div style="display:flex;gap:8px"><div style="flex:1;background:#0A64D6;color:#fff;border-radius:10px;padding:10px;text-align:center;font-weight:700;font-size:13px">코드 복사</div><div style="flex:1;border:1px solid #C9D6EE;color:#0A64D6;border-radius:10px;padding:10px;text-align:center;font-weight:700;font-size:13px">링크 복사</div></div>
   <div style="font-size:12px;color:#6b6f78;margin-top:9px">메신저로 보내 주세요. 받은 사람이 앱에서 코드를 넣으면 들어오기 요청이 와요.</div>
  </div>
  <div style="font-size:13px;font-weight:700">들어오려는 사람 <span style="color:#0A64D6">1</span></div>
  <div style="display:flex;align-items:center;gap:10px;border:1px solid #E4E7ED;border-radius:13px;padding:12px">
   <span class="lt c2" style="width:34px;height:34px;font-size:14px">철</span>
   <div><div style="font-size:14px;font-weight:700">철수 님이 들어오려 해요</div><div style="font-size:12px;color:#6b6f78;margin-top:2px">방금 · 코드 MKT-4829</div></div>
   <div style="margin-left:auto;display:flex;gap:6px"><div style="background:#0A64D6;color:#fff;border-radius:9px;padding:8px 13px;font-size:13px;font-weight:700">허락</div><div style="background:#F1F2F5;border-radius:9px;padding:8px 13px;font-size:13px;font-weight:600">거절</div></div>
  </div>
  <div style="font-size:12px;color:#6b6f78;line-height:1.45">허락해야만 들어와요. 들어온 사람은 '멤버'가 되고, 직원 고용과 설정은 만든 사람만 바꿀 수 있어요.</div>
 </div>
</div></div>"""
page('today', cover('today', 28, 60, 160, 32, '<div class="sw"><span class="dot" style="background:#1d1d1f"></span>내 사무실 <span class="chip personal">개인</span><span style="color:#8a8f99;font-size:11px">⌄</span></div>') + modal + '<div class="cap" style="left:252px;top:12px">그림 2 · 공용 사무실 만들기 — <b>만든 사람(민지)</b> 화면</div>', 'fig2-create')


# ── 그림 3: 함께 있는 공용 사무실 (멤버 철수 화면)
def av(n, size=32):
    return f'<img src="av-{n}.png" style="width:{size}px;height:{size}px;image-rendering:pixelated;flex:none">'


people = [('c1', '민', '민지', '만든 사람 · 관리자', '이 사무실을 맡은 PC'), ('c2', '철', '철수 (나)', '멤버', '지금 보는 중'), ('c3', '영', '영희', '멤버', '지금 보는 중')]
staff = [('parkpt', '카피', '글쓰기', '철수가 시킴', 1), ('choigd', '리서치', '자료 조사', '민지가 시킴', 1), ('hanrv', '기획봇', '일정·정리', '영희가 시킴', 0), ('idija', '디자인봇', '그림·배너', '영희가 시킴', 1), ('okqa', '검수봇', '맞춤법 검사', '', 0)]
right = '<div style="padding:14px 14px 0">'
right += '<div style="font-size:15px;font-weight:700;margin-bottom:10px">함께 있는 사람 <span style="color:#0A64D6">3</span></div>'
for c, l, n, r, s in people:
    right += f'<div style="display:flex;align-items:center;gap:10px;padding:7px 2px"><span class="pres"><span class="lt {c}" style="width:32px;height:32px;font-size:13px">{l}</span><i></i></span><div><div style="font-size:13.5px;font-weight:700">{n} <span style="font-weight:500;color:#6b6f78;font-size:12px">· {r}</span></div><div style="font-size:11.5px;color:#30B15A;margin-top:1px">● {s}</div></div></div>'
right += '<div class="sep" style="margin:10px 0"></div><div style="font-size:15px;font-weight:700;margin-bottom:6px">공용 직원 <span style="color:#0A64D6">5</span></div>'
for a, n, j, who, working in staff:
    st = '<span style="margin-left:auto;font-size:11.5px;font-weight:600;color:#0A64D6;background:#E8F0FC;border-radius:7px;padding:4px 7px">▶ 일하는 중</span>' if working else '<span style="margin-left:auto;font-size:11.5px;color:#6b6f78;background:#F0F1F4;border-radius:7px;padding:4px 7px">– 쉬는 중</span>'
    wl = f'<div style="font-size:11px;color:#0A64D6;margin-top:1px">{who}</div>' if who else '<div style="font-size:11px;color:#9a9ea7;margin-top:1px">대기</div>'
    right += f'<div style="display:flex;align-items:center;gap:9px;padding:6px 2px;border-bottom:1px solid #F0F1F4">{av(a)}<div><div style="font-size:13px;font-weight:700">{n} <span style="font-weight:500;color:#6b6f78;font-size:12px">· {j}</span></div>{wl}</div>{st}</div>'
right += '</div>'

off_inset = """<div class="abs" style="left:236px;top:560px;width:292px;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:10px;overflow:hidden">
<div style="font-size:11.5px;font-weight:700;color:#6b6f78;margin-bottom:6px">작은 그림 · 민지 PC가 꺼졌을 때</div>
<div style="position:relative;width:272px;height:110px;border-radius:9px;overflow:hidden;background-image:url(base/pc-1400-office.png);background-size:1360px 860px;background-position:-560px -470px;filter:grayscale(1) brightness(.55)"></div>
<div style="position:absolute;left:10px;top:30px;width:272px;height:110px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center">
<div style="font-size:15px;font-weight:800">😴 공용 사무실이 쉬는 중이에요</div><div style="font-size:11.5px;margin-top:4px;line-height:1.45;opacity:.95">민지 PC가 꺼져 있어요. 켜지면 이어서 일해요.<br>기다리던 결재는 그대로 남아요.</div></div>
</div>"""

body3 = (
    switcher_shared('office', 28, 58, 152, 34) +
    cover('office', 615, 2, 130, 40) +
    f'<div class="abs" style="left:520px;top:9px;width:320px;height:30px;border-radius:15px;background:#0A64D6;color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:7px;box-shadow:0 4px 14px rgba(10,100,214,.35)"><span class="chip" style="background:#fff;color:#0A64D6">공용</span>마케팅팀 · 민지 PC에 접속 중<span class="dot g"></span></div>' +
    cover('office', 214, 95, 106, 19, '<div style="font-size:13px;color:#6b6f78;line-height:19px;white-space:nowrap">건물 밖 · 공용 직원 5명 · 멤버 3명</div>') +
    cover('office', 232, 150, 770, 50, '<div style="font-size:16px;font-weight:700;line-height:24px">마케팅팀 사무실 <span class="chip shared" style="vertical-align:2px">공용</span></div><div style="font-size:12.5px;color:#6b6f78">개인 사무실과 따로 레벨·꾸미기를 가져요 · 건물을 누르면 들어가요</div>') +
    cover('office', 1047, 129, 290, 708, right, 'background:#fff;border-radius:18px') +
    cover('office', 445, 806, 13, 18) +  # 아래 '쉬는 중 25' → '쉬는 중 2' (공용 직원 5명 중 일하는 3명)
    off_inset +
    '<div class="cap" style="left:216px;top:10px">그림 3 · 함께 쓰는 공용 사무실 — <b>멤버(철수)</b> 화면</div>'
)
page('office', body3, 'fig3-together')

# ── 그림 4: 누가 시킨 일인지 보이는 업무 보드 (철수 화면)
avs = ['okqa', 'idija', 'hanrv']
cards = [
    ('보도자료 맞춤법 검사', 'c1', '민지', '검수봇', '검사 끝: 고칠 곳 12군데', '틀린 글자와 띄어쓰기를 표시해 두었어요.', None),
    ('SNS 배너 3종 만들기', 'c2', '철수', '디자인봇', '결재 대기 · <b style="color:#0A64D6">철수가 시킨 일</b>', '배너 폴더에 그림 3장을 저장해도 될까요? 결재는 시킨 철수와 관리자 민지가 할 수 있어요.', 'approve'),
    ('신제품 소개서 정리', 'c3', '영희', '기획봇', '⏳ 대기 중 · 파일 사용 중', '"소개서.docx"를 카피가 고치는 중이에요. 끝나면 이어서 해요. (한 파일은 한 번에 한 직원만)', 'wait'),
]
body4 = switcher_shared('board', 28, 60, 160, 32)
body4 += cover('board', 245, 190, 1132, 63, '', 'background:transparent')
body4 += """<div class="abs" style="left:245px;top:190px;width:1132px;height:63px;border-radius:18px;background:#EAF1FC;display:flex;align-items:center;padding:0 22px;gap:14px">
<span class="chip shared" style="font-size:12.5px;padding:5px 9px">공용</span><div><div style="font-size:15px;font-weight:700">마케팅팀 업무 보드</div><div style="font-size:12.5px;color:#55595f;margin-top:2px">민지 PC에 접속 중 · 카드마다 누가 시켰고 어느 직원이 맡았는지 보여요</div></div>
<div style="margin-left:auto;display:flex;align-items:center"><span class="pres"><span class="lt c1">민</span><i></i></span><span class="pres" style="margin-left:-6px"><span class="lt c2">철</span><i></i></span><span class="pres" style="margin-left:-6px"><span class="lt c3">영</span><i></i></span><span style="font-size:12.5px;color:#55595f;margin-left:8px">3명 함께 보는 중</span></div></div>"""
body4 += cover('board', 708, 273, 108, 40, '<div style="height:100%;border-radius:20px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.08);display:flex;align-items:center;justify-content:center;font-size:13.5px;font-weight:600;gap:6px">시킨 사람: 전체 <span style="font-size:10px">⌄</span></div>', 'background:transparent;width:132px')
for i, (title, c, who, worker, rtitle, rtext, kind) in enumerate(cards):
    x = [245, 625, 1005][i]
    body4 += cover('board', x + 14, 435, 340, 28, f'<div style="font-size:15.5px;font-weight:700;line-height:28px">{title}</div>')
    body4 += cover('board', x + 42, 469, 320, 22, f'<div style="display:flex;align-items:center;gap:6px;font-size:12.5px;line-height:22px;height:22px"><b>{worker}</b><span style="color:#6b6f78">맡음 ·</span><span class="lt {c}" style="width:18px;height:18px;font-size:9.5px;border:none">{who[0]}</span><span style="font-weight:600">{who}가 시킴</span></div>')
    extra = ''
    if kind == 'approve':
        extra = 'border:2px solid #0A64D6;'
    if kind == 'wait':
        extra = 'border:2px dashed #E3A008;'
    body4 += cover('board', x + 18, 603, 336, 94, f'<div style="height:100%;border-radius:10px;{extra}padding:8px 10px"><div style="font-size:14px;font-weight:700">{rtitle}</div><div style="font-size:12.5px;color:#55595f;margin-top:5px;line-height:1.5">{rtext}</div></div>')
# 두 번째 줄 카드 제목도 공용 업무로
body4 += cover('board', 259, 814, 345, 44, '<div style="font-size:15.5px;font-weight:700;line-height:44px">보도자료 영어 번역 확인</div>')
body4 += cover('board', 287, 869, 310, 22, '<div style="display:flex;align-items:center;gap:6px;font-size:12.5px;line-height:22px;height:22px"><b>검수봇</b><span style="color:#6b6f78">맡음 ·</span><span class="lt c1" style="width:18px;height:18px;font-size:9.5px;border:none">민</span><span style="font-weight:600">민지가 시킴</span></div>')
body4 += cover('board', 639, 796, 345, 104, '<div style="font-size:15.5px;font-weight:700;line-height:24px;padding-top:12px">고객 설문 결과 정리</div><div style="display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:4px"><b>리서치</b><span style="color:#6b6f78">맡음 ·</span><span class="lt c3" style="width:18px;height:18px;font-size:9.5px;border:none">영</span><span style="font-weight:600">영희가 시킴</span></div>')
body4 += '<div class="cap" style="left:252px;top:12px">그림 4 · 누가 시킨 일인지 보이는 업무 보드 — <b>멤버(철수)</b> 화면</div>'
page('board', body4, 'fig4-board')
print('ok')
