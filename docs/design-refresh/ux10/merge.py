#!/usr/bin/env python3
"""part-a/b/c.html 세 조각을 index.html 하나로 합친다(srcdoc iframe, 외부 의존 없음)."""
import html, pathlib

D = pathlib.Path(__file__).parent
parts = [("part-a.html", "1 · 2 · 3 · 8번 — 대화 오가기 · 도움말 · 입력창"),
         ("part-b.html", "4 · 5 · 9 · 10번 — 직원 패널 · 단체방 오른쪽 칸 · 회의실"),
         ("part-c.html", "6 · 7번 — 결과 화면 스크롤 · 더보기 → 자동 로딩")]

ROWS = [
 ("1", "단체방 ↔ 빠른 대화 오가는 길이 다름", "양쪽 같은 자리에 같은 전환 탭(단체방 | 빠른 대화)을 둔다"),
 ("2", "도움말 버튼이 눈에 안 띔", "왼쪽 메뉴 맨 아래를 '? 도움말' 글자 항목으로, 창 위 줄에도 같은 버튼"),
 ("3", "도움말 닫기(X)가 안 눌림", "원인: 창 '끌기 줄'(위 44px)이 X를 덮음 → 서랍을 44px 아래서 시작 + 버튼을 끌기 제외"),
 ("4", "직원 패널 열면 화면 틀어짐", "원인 후보: 넓혀 둔 패널 폭을 창이 작아져도 안 줄임 → 창 크기 바뀔 때마다 폭 다시 제한, 본문 최소 560 보장, 못 지키면 겹침 모드"),
 ("5", "단체방 오른쪽 칸에 '이 방의 직원'", "'이 방의 업무' 아래 새 섹션: 얼굴·이름·상태, 클릭하면 직원 패널"),
 ("6", "결과 화면이 아래로 끝없이 늘어남", "화면 높이에 고정하고 목록·상세 칸 안에서만 스크롤"),
 ("7", "'더보기' 버튼 대신 무한 스크롤", "직원 패널 방식(위로 올리면 자동 로딩)을 단체방·빠른 대화·사진·결과물 창에 공용으로 적용. 비서 대화는 선택"),
 ("8", "단체방·직원 패널 입력창 불일치", "입력줄 한 벌로 공용화, 문구 '끝나면 전달'로 통일, 일하는 중일 때만 표시"),
 ("9", "단체방 ⋯ → 회의실에 멤버 미선택", "⋯ 메뉴 '이 방 멤버로 회의 열기' → 주제·참석자 미리 채움(조직도 '팀 회의'와 같은 길 재사용)"),
 ("10", "직원 패널이 상황마다 다른 모양", "탭을 대화 · 결재 · 정보 3개로 고정, 머리줄 항상 같게, 변형은 옆칸/겹침 둘만"),
]

rows = "\n".join(f"<tr><td class='n'>{n}</td><td>{html.escape(p)}</td><td>{html.escape(s)}</td></tr>" for n, p, s in ROWS)

frames = []
for fn, title in parts:
    src = (D / fn).read_text(encoding="utf-8")
    frames.append(f"<h2 id='{fn[:-5]}'>{html.escape(title)}</h2>\n<iframe srcdoc=\"{html.escape(src, quote=True)}\" onload=\"fit(this)\"></iframe>")

out = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<title>AI Office UX 10건 개선 시안 (2026-12-07)</title>
<style>
body{{margin:0;font-family:system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif;background:#f4f5f7;color:#1f2328}}
.wrap{{max-width:1240px;margin:0 auto;padding:24px 20px 60px}}
h1{{font-size:22px;margin:0 0 6px}} .sub{{color:#57606a;margin:0 0 18px;font-size:14px}}
table{{border-collapse:collapse;width:100%;background:#fff;border:1px solid #d0d7de;border-radius:8px;overflow:hidden;font-size:14px}}
th,td{{padding:8px 10px;border-bottom:1px solid #e6e8eb;text-align:left;vertical-align:top}} th{{background:#f6f8fa;font-weight:600}}
td.n{{width:28px;font-weight:700;color:#0969da}}
h2{{font-size:17px;margin:34px 0 10px;padding-left:10px;border-left:4px solid #0969da}}
iframe{{width:100%;border:1px solid #d0d7de;border-radius:8px;background:#fff;display:block}}
.note{{font-size:13px;color:#57606a;margin-top:8px}}
</style>
<script>
function fit(f){{try{{var d=f.contentDocument;f.style.height=(d.documentElement.scrollHeight+24)+'px';}}catch(e){{f.style.height='1600px';}}}}
window.addEventListener('resize',function(){{document.querySelectorAll('iframe').forEach(fit)}});
</script></head><body><div class="wrap">
<h1>AI Office UX 10건 개선 시안</h1>
<p class="sub">대표 피드백 10건 · 고치기 전 컨펌용 · 각 문제마다 "지금 / 바꾼 뒤"를 나란히 그렸습니다(실제 앱 비율만 흉내 낸 단순 목업).</p>
<table><tr><th>#</th><th>문제</th><th>추천안(대표 미확인)</th></tr>{rows}</table>
<p class="note">아래 세 묶음에 문제별 현재 모습·원인·바꾼 뒤 모습이 있습니다. 4번은 첨부 사진을 볼 수 없어 원인 후보 여러 개를 함께 그렸습니다.</p>
{chr(10).join(frames)}
</div></body></html>"""
(D / "index.html").write_text(out, encoding="utf-8")
print("ok", len(out))
