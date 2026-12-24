#!/usr/bin/env python3
"""기획서 HTML 만들기: 시안 캡처를 JPEG base64로 넣은 단일 파일 → room-history/plan.html"""
import base64, io, pathlib
from PIL import Image

HERE = pathlib.Path(__file__).parent
SHOTS = HERE / 'shots'


def img(name, width=1000):
    p = SHOTS / name if (SHOTS / name).exists() else HERE / name
    im = Image.open(p).convert('RGB')
    if im.width > width * 2:
        im = im.resize((width * 2, int(im.height * width * 2 / im.width)))
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=72)
    return f'<img src="data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode()}" alt="{name}">'


CSS = """
*{box-sizing:border-box}body{margin:0;background:#F2F2F7;color:#1C1C1E;font:15px/1.6 -apple-system,'Apple SD Gothic Neo',sans-serif;word-break:keep-all}
main{max-width:1200px;margin:auto;padding:36px 28px 60px}h1{font-size:28px;margin:0 0 6px}h2{font-size:21px;margin:36px 0 10px}h3{font-size:16px;margin:18px 0 6px}
.tag{display:inline-block;font-size:12px;font-weight:700;color:#0A55B5;background:#E5EEFB;border-radius:99px;padding:3px 10px;margin-bottom:10px}
.muted{color:#545458}.card{background:#fff;border-radius:28px;padding:22px 26px;margin:14px 0}
.card img{width:100%;border-radius:16px;border:1px solid #E3E3E8;display:block;margin-top:10px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-top:1px solid #E3E3E8;padding:9px 8px;text-align:left;vertical-align:top}th{color:#545458;font-weight:600;width:22%}
.rec{color:#1B7A34;font-weight:700}.q{background:#FFEFD9;border-radius:20px;padding:16px 20px;margin:12px 0}.q b{color:#7A4300}
ul{padding-left:20px;margin:6px 0}li{margin:3px 0}
.opts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.opt{background:#F2F2F7;border-radius:20px;padding:14px 16px;font-size:14px}.opt h3{margin-top:0}
"""


def page(body):
    return f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>이 방의 업무 기록 · 기획서</title><style>{CSS}</style></head><body><main>{body}</main></body></html>'


BODY = f"""
<span class="tag">대표 컨펌용 · 개발 전 기획</span>
<h1>이 방에서 했던 업무를 옆 칸에서 모두 보기</h1>
<p class="muted">2026-12-07 · 대표 요청: 큰 일이든 작은 일이든 이 방의 업무를 옆 칸에서 보고, 중간에 덧붙인 추가·수정 요청도 그 업무 기록에 붙이기.</p>

<h2>1. 지금은 이래요</h2>
<div class="card">
<ul>
<li>옆 칸 '이 방의 업무'에는 <b>기획서가 있는 큰 일 하나</b>만 보여요. 끝나고 3일이 지나면 사라져요.</li>
<li>기획서 없이 대화로 시킨 작은 일은 <b>업무 보드에만</b> 있어요. 옆 칸에는 안 보여요.</li>
<li>일하는 중에 보낸 추가 지시는 직원에게 전달은 되지만, <b>업무 기록에는 남지 않아요</b>. 끝난 뒤에 덧붙이면 별개의 새 업무가 돼요.</li>
</ul>
{img('now/pc-1400.png')}
</div>

<h2>2. 이렇게 바꿔요 (모든 안 공통)</h2>
<div class="card"><table>
<tr><th>보이는 업무</th><td>이 방에서 시킨 업무 <b>전부</b>. 큰 일(기획서·하위 업무 있음)과 작은 일(대화로 시킨 일)을 아이콘으로 구별해요. 진행 중인 일이 위, 끝난 일은 아래에 최근 순서로 쌓여요. 인사나 짧은 질문 답처럼 일을 시작하지 않은 대화는 업무가 아니에요(지금과 같음).</td></tr>
<tr><th>추가·수정 요청</th><td>일하는 중에 그 업무 담당에게 보낸 말은 <b>자동으로 그 업무의 '요청 목록'에 붙어요</b>. 추가인지 수정인지는 리더가 받아서 정해요. 관련 없는 새 지시면 새 업무가 돼요. 업무 보드의 [다시 요청]도 수정 요청으로 기록해요.</td></tr>
<tr><th>대화 속 표시</th><td>붙은 말풍선 아래에 작은 글 "＋ '업무 이름'에 추가 요청으로 기록했어요 · 바꾸기"가 떠요. 잘못 붙었으면 [바꾸기]로 다른 업무·새 업무·기록 안 함을 고를 수 있어요.</td></tr>
<tr><th>체크</th><td>완료 보고 때 리더가 요청 하나하나를 <b>반영함 / 아직</b>으로 체크해요. 하나라도 빠졌으면 완료 보고에 노란 표시가 붙어요.</td></tr>
<tr><th>같은 기록을 여기서도</th><td>업무 보드의 카드 상세와 [업무 개요] 창에도 같은 요청 목록이 보여요.</td></tr>
<tr><th>폰</th><td>옆 칸이 없으니 방 머리 밑 요약 줄을 누르면 같은 목록이 열려요.</td></tr>
</table></div>

<h2>3. 화면 배치 3가지 (그림 비교)</h2>
<div class="opts">
<div class="opt"><h3>A안 · 한 목록 + 칸 안 상세 <span class="rec">추천</span></h3>지금 칸 모양 그대로 '지금 하는 일'과 '지난 업무'를 한 목록에. 누르면 칸 안에서 상세로 넘어가요. 익숙하고 대화를 가리지 않아요. 칸이 좁아 긴 기록은 스크롤해요.</div>
<div class="opt"><h3>B안 · 두 칸 고르기 + 큰 창</h3>위에서 '진행 중 / 지난 업무'를 골라요. 누르면 큰 창이 떠서 기록을 넓게 봐요. 대신 창이 대화를 가리고, 한 번 더 눌러야 해요.</div>
<div class="opt"><h3>C안 · 업무 일지 + 제자리 펼침</h3>업무 카드가 시간순으로 쌓이고, 추가 요청이 열지 않아도 카드 밑에 보여요. 업무가 많으면 목록이 길어지고 진행 중인 일이 밀릴 수 있어요.</div>
</div>
<div class="card"><h3>A안</h3>{img('a-full.png')}{img('a-detail.png')}</div>
<div class="card"><h3>B안</h3>{img('b-full.png')}{img('b-detail.png')}</div>
<div class="card"><h3>C안</h3>{img('c-full.png')}{img('c-detail.png')}</div>
<p class="muted">누를 수 있는 시안은 따로 올린 A·B·C안 HTML에서 시연할 수 있어요. 직원 이름·숫자는 예시예요.</p>

<h2>4. 정해 주실 것</h2>
<div class="q"><b>① 화면 배치</b> — A안 / B안 / C안. <span class="rec">추천 A안</span>: 처음 쓰는 분에게 지금 모양 그대로가 가장 덜 헷갈리고, 대화를 가리지 않아요.</div>
<div class="q"><b>② 추가 요청을 업무에 붙이는 방법</b> — 자동으로 붙이고 말풍선 아래 [바꾸기]로 고치기 <span class="rec">(추천)</span> / 보낼 때마다 대표가 업무를 고르기 / 리더 판단에만 맡기기.</div>
<div class="q"><b>③ 끝난 업무에 이어서 말하면</b> — 3일 안이면 리더가 이어진 말인지 보고 그 업무를 다시 열기 <span class="rec">(추천)</span> / 항상 새 업무로 / 매번 대표에게 묻기.</div>
<div class="q"><b>④ 지난 업무를 얼마나 보여 줄지</b> — 최근 30일을 보여 주고 '더 보기'로 전부 <span class="rec">(추천)</span> / 최근 7일만 / 전부.</div>

<h2>5. 개발 순서 (컨펌 뒤)</h2>
<div class="card"><ol>
<li>업무 기록에 '요청 목록'을 저장하는 자리 만들기, 일하는 중 보낸 말을 그 업무에 붙이기, [다시 요청]도 기록하기.</li>
<li>리더가 추가/수정/새 일을 정하는 방법과 완료 보고 체크 넣기.</li>
<li>옆 칸 목록·상세 화면(고르신 안), 폰 요약 줄, 말풍선 아래 표시와 [바꾸기].</li>
<li>업무 보드 카드 상세·[업무 개요] 창에 같은 요청 목록.</li>
<li>시험 추가, 밝음·어둠·PC·폰 사진으로 확인 뒤 보고.</li>
</ol><p class="muted">옛 업무에는 추가 요청 기록이 없어요. 지난 업무 목록에는 보이지만 요청 목록은 처음 요청만 나와요.</p></div>
"""

if __name__ == '__main__':
    (HERE / 'plan.html').write_text(page(BODY), encoding='utf-8')
    print('ok', (HERE / 'plan.html').stat().st_size)
