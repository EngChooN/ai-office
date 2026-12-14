# 시안 모음 index.html 만들기 (그림을 data 주소로 넣은 단일 파일): python3 build-index.py
# 그림은 가로 1600px JPEG로 줄여 넣는다(원본 PNG는 같은 폴더에 그대로 있음)
import base64, io, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
M = os.path.dirname(HERE)
CMP = os.path.join(M, 'compare')


def img(name, w=1600):
    p = os.path.join(CMP if name.startswith('cmp-') else M, name)
    im = Image.open(p).convert('RGB')
    if im.width > 5000:
        w = max(w, 3000)
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=82, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def fig(name, cap, w=1600):
    return f'<figure><img src="{img(name, w)}" alt="{cap}"><figcaption>{cap}</figcaption></figure>'


SECTIONS = [
    ('1. 처음 설정 1단계 — 환영', '진단 P14. 판을 진한 유리로 바꿔 뒤 글자가 비치지 않게 했습니다. 소개는 "연습 회사" 한 줄, 없는 설정 경로는 "설정 › 모두 보기 › 앱 정보"로 고쳤습니다.',
     [('cmp-1-welcome.png', '전(지금) · 후')], None),
    ('2. 연습 고르기 창', '시간 표기를 "약 N분 · AI 사용량 없음"으로 통일하고 경로 문구를 고쳤습니다. 연습을 몇 개 보여 줄지는 고르셔야 합니다.',
     [('cmp-2-pick.png', '전(지금) · 안 가(추천) · 나 · 다')], '§7-1 연습 개수'),
    ('3. 끝 화면', '진단 P13. 창이 화면 안에 들어오고 단추 줄이 늘 보입니다. "첫 직원 데려오고 일 맡기기"만 크게, 회의 연습·둘러보기는 작은 글자 줄 2개로 줄였습니다.',
     [('cmp-3-done.png', '전(지금) · 후')], None),
    ('3-1. 끝 화면 — 둘러보기를 언제 권할지', '', [('cmp-3-tour.png', '안 가(추천: 끝 화면 작은 글자) · 나(끝나면 한 번 묻기) · 다(첫 직원 뽑은 뒤 말풍선)')], '§7-3 둘러보기 자동 표시'),
    ('3-2. 끝 화면 — 보상 표기 · 힌트 안내 줄', '', [('cmp-3-reward.png', '보상 안 가(추천: 코인) · 나(회사 자금) · 다(없앰) · 맨 오른쪽: 힌트 안내 한 줄 넣은 안(§7-4 나)')], '§7-7 보상 표기 · §7-4 힌트 알림'),
    ('4. 업무 연습 1단계', '첫 할 일을 "왼쪽 \'대화\'를 눌러 단체방 열기"로 바꾸고, 상자를 메뉴 오른쪽 빈 곳에 두었습니다. 연습 상자는 모두 불투명 흰 판입니다.',
     [('cmp-4-task1.png', '전(지금) · 후')], None),
    ('5. 업무 연습 — 일하는 모습 구경', '진단 P3. 상자가 지도 아래 글자줄과 "다음 확장 보기"를 덮던 것을 오른쪽 위로 옮겼습니다(겹침 0). 업무 모드는 지도 대신 진행 중인 연습 카드를 가리킵니다.',
     [('cmp-5-watch.png', '지도 모드: 전 · 후'), ('cmp-5-watch-work.png', '업무 모드: 전(지도가 없어 엉뚱한 직원·조직 화면) · 후')], None),
    ('6. 회의 연습 1단계', '진단 P1(상). 상자가 눌러야 할 "회의실" 줄을 덮던 것을 옆으로 옮겼습니다. PC에는 "회의" 탭이 없어서, 기획서 문구 대신 "맨 위 \'회의실\'을 눌러요"로 썼습니다.',
     [('cmp-6-meeting1.png', '전(지금) · 후')], None),
    ('7. 화면 둘러보기 상자 (PC 1400 · 폰 390)', '상자를 가리키는 곳 반대쪽 빈 곳에 두고, 진한 판으로 바꿨습니다. 글은 2줄, 폰 글자는 16px입니다. 진행 표시는 "n/11 · 장 이름" 하나로 줄였습니다.',
     [('cmp-7a-office.png', '사무실(지금 "회사 레벨" → 새 "사무실 보기")'), ('cmp-7b-secretary.png', '비서'), ('cmp-7c-board.png', '업무 보드')], None),
    ('7-1. 둘러보기 길이', '', [('s8-tour-length.png', '18곳 · 11곳 · 5곳 목록 비교')], '§7-2 둘러보기 길이'),
    ('8. 안내 다시 보기 입구 (설정)', '튜토리얼을 다시 보는 곳을 어디에 둘지 고르는 안입니다. 가(추천)는 기본 설정 화면 \'앱 정보\'에 한 줄, 나는 지금처럼 \'모두 보기\' 안에만, 다는 왼쪽 메뉴(폰은 더보기 목록)에 단추를 둡니다.', [('cmp-9-settings-pc.png', 'PC: 전 · 안 가(추천) · 다 · 나 (설정 화면 아래쪽만 잘라 보임)'), ('cmp-9-settings-phone.png', '폰: 전 · 안 가(추천) · 나 · 다')], '§7-5 다시 보기 입구'),
]

QUESTIONS = '''
<table><tr><th>#</th><th>정할 것</th><th>추천안(대표 미확인)</th><th>그림</th></tr>
<tr><td>1</td><td>연습 개수</td><td>업무 연습만 크게, 회의는 작은 "더 해 보기" 줄</td><td>2번</td></tr>
<tr><td>2</td><td>둘러보기 길이</td><td>11곳(폰 10곳)·4장</td><td>7-1번</td></tr>
<tr><td>3</td><td>둘러보기 자동 표시</td><td>자동으로 띄우지 않고 끝 화면 작은 글자로 권유</td><td>3-1번</td></tr>
<tr><td>4</td><td>힌트가 안 뜰 때 알림</td><td>따로 알리지 않음(나 안: 끝 화면 한 줄)</td><td>3-2번 맨 오른쪽</td></tr>
<tr><td>5</td><td>다시 보기 입구</td><td>도움말(?) 유지 + 기본 설정 화면에 "안내 다시 보기" 한 줄</td><td>8번</td></tr>
<tr><td>6</td><td>연습 회사 정리</td><td>첫 직원을 데려올 때 자동 정리(끝 화면 마지막 줄 문구가 이 안 기준)</td><td>그림 없음</td></tr>
<tr><td>7</td><td>보상 표기</td><td>"코인 +5,000,000", 업무 모드는 숨김</td><td>3-2번</td></tr>
<tr><td>8</td><td>"기획안" → "계획서"</td><td>연습 안에서만 "계획서"</td><td>그림 없음</td></tr>
</table>'''

CSS = '''body{margin:0;background:#f2f2f7;color:#1c1c1e;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
main{max-width:1240px;margin:0 auto;padding:32px 20px 80px}h1{font-size:26px;margin:0 0 12px}h2{font-size:20px;margin:0 0 6px}
.lead,section{background:#fff;border-radius:22px;padding:18px 22px;margin:16px 0}section>p{margin:0 0 12px;color:#3a3a3c}
figure{margin:0 0 14px}figure img{display:block;width:100%;border-radius:12px;border:1px solid #e3e3e8}figcaption{font-size:13px;color:#6e6e73;margin-top:4px}
.q{display:inline-block;font-size:12px;font-weight:700;padding:1px 9px;border-radius:99px;background:#fff1dc;color:#7a4300;margin-left:6px;vertical-align:2px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-top:1px solid #e3e3e8;padding:7px 8px;text-align:left;vertical-align:top}th{color:#6e6e73;font-weight:600}
ul{margin:6px 0;padding-left:20px}'''

LEAD = '''<p style="margin:0"><b>무엇인지:</b> 처음 깔 때 나오는 튜토리얼을 2.0 화면에 맞게 고친 <b>전·후 시안</b>입니다. 앱 미리보기를 실제로 띄우고, 같은 화면에 새 문구·상자 자리만 덧입혀 찍었습니다(앱 코드는 안 바꿈). PC 1400폭·폰 390폭, 밝은 화면입니다. 어두운 화면은 고르신 뒤 찍습니다.</p>
<ul><li>파란 테두리 = 후(새 안) 또는 추천안. 추천안은 모두 <b>대표 미확인</b>입니다.</li>
<li>모든 '후' 그림은 글자가 줄 안에서 잘리지 않는지, 상자가 다음에 누를 곳을 가리지 않는지 직접 재서 확인했습니다(겹침 0). 1024폭에서도 확인했습니다.</li>
<li>화면 속 직원·업무는 미리보기 예시 자료입니다.</li></ul>'''

TAIL = '''<section><h2>시안을 만들며 새로 찾은 것</h2><ul>
<li><b>PC에는 "회의" 탭이 없습니다.</b> 회의는 대화 화면 방 목록 맨 위 "회의실" 줄로 들어갑니다. 그래서 회의 연습 1단계 문구를 "맨 위 '회의실'을 눌러요"로 바꿨습니다(폰은 탭이 있어 기획서 문구가 맞음).</li>
<li><b>업무 모드에서 "구경" 단계가 엉뚱한 화면으로 갑니다.</b> 지도가 없어 직원·조직 화면이 뜹니다. 시안은 업무 보드의 연습 카드를 가리키게 했습니다.</li>
<li><b>연습 중에도 업무 보드에 진짜 업무가 섞여 보입니다</b>(진단 P12와 같은 줄기).</li>
<li><b>폰에 안 맞는 새 문구 2곳:</b> 사무실 보기의 "오른쪽에 자세히 나와요"(폰은 오른쪽 판이 없음), 비서의 "⌘+K"(폰은 단축키 없음). 폰용 문구를 따로 둡니다(개발 때 반영).</li>
<li>폰 화면 위쪽에 도움말(?) 단추가 있습니다(진단에서 못 찾은 입구).</li></ul></section>'''


def main():
    out = [f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>튜토리얼 개편 전·후 시안</title><style>{CSS}</style></head><body><main>',
           '<h1>튜토리얼 개편 — 전·후 시안</h1>', f'<div class="lead">{LEAD}</div>',
           f'<section><h2>정해 주실 것 (기획서 §7)</h2>{QUESTIONS}</section>']
    for title, desc, figs, q in SECTIONS:
        tag = f'<span class="q">정할 것 {q}</span>' if q else ''
        out.append(f'<section><h2>{title}{tag}</h2>' + (f'<p>{desc}</p>' if desc else '') + ''.join(fig(n, c) for n, c in figs) + '</section>')
    out.append(TAIL + '</main></body></html>')
    p = os.path.join(M, 'index.html')
    open(p, 'w').write(''.join(out))
    print(p, os.path.getsize(p) // 1024, 'KB')


main()
