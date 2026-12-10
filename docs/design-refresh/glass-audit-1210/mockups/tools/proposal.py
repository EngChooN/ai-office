# 시안 CSS — 블록별로 나눠, 판단 필요 항목은 그 블록만 빼서 '평면 유지안'을 만든다
# 기준: index.css B안 토큰(--lg-bg·--lg-edge·--lg-blur), glass-primary(--glass-primary-bg + --lg-primary-edge), 80절 모달 A안
G = ":root:not([data-skin='game'])"

TOKENS = f"""
{G} {{
  /* plate = 유리 판 위 유리 질감(흐림 없음, 유리 위 유리 금지). 밝은 화면: 흰 빛 + 옅은 회색 바탕, 글자는 진한 파랑 */
  --mk-plate-bg: linear-gradient(160deg, rgba(255,255,255,.7), rgba(255,255,255,.12) 55%, rgba(255,255,255,.4)), rgba(118,118,128,.13);
  --mk-plate-edge: inset 0 0 0 1px rgba(255,255,255,.75), inset 0 1px 2px rgba(255,255,255,.95), inset 0 -2px 4px rgba(70,80,101,.10), 0 0 0 .5px rgba(0,0,0,.07), 0 1px 2px rgba(40,50,66,.06), 0 3px 8px rgba(40,50,66,.06);
  --mk-plate-text: #0A4FA8;
}}
{G}[data-mode='dark'] {{
  --mk-plate-bg: linear-gradient(160deg, rgba(255,255,255,.2), rgba(255,255,255,.05) 55%, rgba(255,255,255,.12)), rgba(120,120,128,.26);
  --mk-plate-edge: inset 0 0 0 1px rgba(255,255,255,.22), inset 0 1px 2px rgba(255,255,255,.35), inset 0 -2px 4px rgba(0,0,0,.45), 0 3px 8px rgba(0,0,0,.35);
  --mk-plate-text: #A9CCFF;
}}
"""

def plate(sel, text='var(--mk-plate-text)'):
    return f"{sel} {{ background: var(--mk-plate-bg) !important; box-shadow: var(--mk-plate-edge) !important; color: {text} !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }}\n"

def glass(sel, text=None):
    t = f" color: {text} !important;" if text else ''
    return f"{sel} {{ background: var(--lg-bg) !important; box-shadow: var(--lg-edge) !important; -webkit-backdrop-filter: var(--lg-blur) !important; backdrop-filter: var(--lg-blur) !important;{t} }}\n"

def primary(sel, blur=False):
    b = 'blur(10px) saturate(1.8)' if blur else 'none'
    return f"{sel} {{ background: var(--glass-primary-bg) !important; box-shadow: var(--lg-primary-edge) !important; color: #fff !important; -webkit-backdrop-filter: {b} !important; backdrop-filter: {b} !important; }}\n"

DLG = f"{G} .glass-panel[data-slot='dialog']:not([data-dlg-confirm]) [data-dlg-actions] > button[data-slot='button']:not(:disabled)"
FLOAT = f"{G} :is(.glass.glass-strong, [data-decor-sheet]) [data-slot='button']:not(:disabled)"
CONTENT = f"{G} [data-page-scroll] [data-slot='button']:not(:disabled):not(.page-actions *, .glass *, [data-slot='dialog'] *, .pc-header *)"

BLOCKS = {
    # A1 확인 창 버튼 — 보조는 plate(검은/흰 글자 유지), 주는 파란 유리(흐림 없음)
    'A1': plate(f"{G} [data-dlg-confirm] [data-dlg-actions] > button[data-slot='button']:is([data-variant='secondary'],[data-variant='outline'],[data-variant='ghost']):not(:disabled)", 'var(--dlg-btn2-text)')
          + primary(f"{G} [data-dlg-confirm] [data-dlg-actions] > button[data-slot='button'][data-variant='default']:not(:disabled)"),
    # A3 폼 모달·큰 작업 창 버튼 줄 — 보조 plate + 진한 파란 글자, 주 파란 유리
    'A3': plate(f"{DLG}:is([data-variant='secondary'],[data-variant='outline'],[data-variant='ghost'])")
          + primary(f"{DLG}[data-variant='default']"),
    # A5 모달 안 입력칸·글 상자·칩 — plate(흐림 없음)
    'A5': plate(f"{G} .glass-panel[data-slot='dialog'] :is([data-slot='input'],[data-slot='textarea'])", 'var(--text)'),
    # A7 폰 시트(더보기·도움말 등) 판을 메뉴 유리로 + 시트 안 버튼 plate
    'A7': f"html[data-layout='phone']:not([data-skin='game']) .glass-panel.mo-dialog:not([data-tall]):not([data-dlg-confirm]) {{ --panel-bg: rgba(255,255,255,.78) !important; background: rgba(255,255,255,.78) !important; -webkit-backdrop-filter: blur(24px) saturate(1.8) !important; backdrop-filter: blur(24px) saturate(1.8) !important; box-shadow: var(--dlg-rim) !important; }}\n"
          f"{G}[data-mode='dark'] .glass-panel.mo-dialog:not([data-tall]):not([data-dlg-confirm]) {{ --panel-bg: rgba(30,33,41,.78) !important; background: rgba(30,33,41,.78) !important; }}\n",
    # B1 떠 있는 줄(폰 하단 고정 줄·꾸미기 도구 막대) 위 버튼 — 줄이 유리라 plate, 주는 파란 유리
    'B1': plate(f"{FLOAT}:is([data-variant='secondary'],[data-variant='outline'],[data-variant='ghost'])")
          + primary(f"{FLOAT}[data-variant='default']"),
    # B2 내용 위에 바로 떠 있는 버튼(대화 맨 아래로·발표장 버튼) — 흐림 있는 유리
    'B2': glass(f"{G} :is([data-stick-btn], .stage-float) [data-slot='button']:not(:disabled), {G} [data-mk-float]", 'var(--text)'),
    # B2b 발표장(늘 어두운 무대) 위 버튼 — 앱의 .lg-dark 규칙처럼 밝은 화면에서도 어두운 유리 + 흰 글자
    'B2b': f"{G} [data-mk-stage] {{ background: linear-gradient(160deg, rgba(255,255,255,.2), rgba(255,255,255,.07) 52%, rgba(255,255,255,.13)) !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,.26), inset 0 1px 2px rgba(255,255,255,.4), inset 0 -2px 4px rgba(0,0,0,.5), 0 4px 10px rgba(0,0,0,.45) !important; -webkit-backdrop-filter: var(--lg-blur) !important; backdrop-filter: var(--lg-blur) !important; color: #fff !important; }}\n",
    # B3 카드 위 보조 버튼 — 유리 질감(카드가 불투명이라 흐림은 의미 없어 plate)
    'B3': plate(f"{CONTENT}:is([data-variant='secondary'],[data-variant='outline'])"),
    # B4 PC 맨 위 '도움말' — 머리 버튼과 같은 유리
    'B4': glass(f"{G} .app-top button[data-tour='help']", 'var(--text)'),
    # C1 머리·필터 줄 검색칸 — 유리(선택칸·분류 알약과 같은 재질)
    'C1': glass(f"{G} [data-slot='input']:is([type='search'],[placeholder*='찾기']):not([data-slot='dialog'] *, .page-actions *)"),
    # C2 왼쪽 메뉴판 위 '찾기·비서에게 묻기' — 판 위라 plate
    'C2': plate(f"{G} nav.sidebar > button[aria-label^='찾기']", 'var(--text)'),
    # D1 평면 탭(빠른 대화 열린/닫힌) — Segmented와 같은 유리 홈 + 고른 칸 lg-on
    'D1': glass(f"{G} [role='tablist'].bg-fill") + f"{G} [role='tablist'].bg-fill > [aria-selected='true'] {{ background: var(--lg-on) !important; box-shadow: var(--lg-on-edge) !important; }}\n",
    # D2 칩(거르기·선택 칩) — 안 고른 칩은 분류 알약(FilterPill)과 같은 유리
    'D2': glass(f"{G} [data-slot='chip']:not([aria-pressed='true']):not([data-slot='dialog'] *)", 'var(--text)'),
    # D3 정보 칩(설정 '지금 상태' 줄) — 유리 질감
    'D3': plate(f"{G} button[class*='rounded-full bg-(--surface)']", 'var(--text)'),
    # F1 토스트 검은 알약 → 유리
    'F1': f"{G} [data-toast-host] .island:is(.isl-card,.isl-line) {{ background: var(--lg-menu-bg) !important; color: var(--text) !important; -webkit-backdrop-filter: var(--lg-menu-blur) !important; backdrop-filter: var(--lg-menu-blur) !important; box-shadow: var(--lg-edge), 0 8px 24px rgba(0,0,0,.12) !important; }}\n"
          f"{G} [data-toast-host] .island:is(.isl-card,.isl-line) * {{ color: inherit !important; }}\n"
          "",
    # F2 폰 안내 한 줄(흰 판) → 유리
    'F2': glass(f"{G} [data-mk-notice]", 'var(--text)'),
}
