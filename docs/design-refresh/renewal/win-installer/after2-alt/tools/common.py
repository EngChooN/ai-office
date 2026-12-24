# 설치 그림 시안(after2) 공통 규칙 — 크기·시간·가상 막대 값. 장면 파일(scene_*.py)과 render.py가 함께 쓴다.
# 막대는 실제 설치 진행률이 아니다. 약 6초 동안 빨리 차서 90% 근처에 머문다. 100%는 절대 그리지 않는다.
import math
from pathlib import Path

W, H = 320, 200          # 설치 창 = 그림 크기 (불투명)
PANEL_H = 32             # 아래 '설치하는 중' + 막대 칸
SCENE_H = H - PANEL_H    # 장면이 그리는 칸 320×168
FPS = 10
END = 20.0               # 0~20초를 프레임으로 뽑고, 마지막 장면은 길게 머문다
HOLD_FROM = 12.0         # 이 뒤로는 작은 움직임만 되풀이 (대기 장면)

ROOT = Path(__file__).resolve().parents[6]           # worktree 최상위
ISO = ROOT / 'app/src/renderer/map/iso'
OUT = Path(__file__).resolve().parents[1]            # after2/


def progress(t: float) -> float:
    """가상 막대 값 0~0.9. 0~6초 빠르게(ease-out) 0.85, 6~12초 천천히 0.90, 그 뒤 0.90 고정."""
    if t <= 0:
        return 0.0
    if t < 6:
        x = t / 6
        return 0.85 * (1 - (1 - x) ** 3)
    if t < HOLD_FROM:
        x = (t - 6) / (HOLD_FROM - 6)
        return 0.85 + 0.05 * math.sin(x * math.pi / 2)
    return 0.90
