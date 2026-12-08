# 위가 잘린 그림 6장 — 개발 전달 (2026-12-08, 이디자)

대표 지적: 사무실 밖 건물·자판기·접이식 의자 위가 잘려 보임.
대표 결정: 정리드 비서 작업이 끝난 뒤 이어서 맡긴다.

## 원인
- 건물·자판기: PixelLab 그림판(128×128, 36×64)보다 그림이 커서 옥상·윗면 뒤쪽 꼭짓점이 그림판 밖으로 잘렸다.
- 접이식 의자: 예전에 등받이를 줄이면서 왼쪽 위가 평평하게 깎였다.
- 위쪽 끝에 닿은 다른 그림(문·창·칸막이·엘리베이터·정류장·본사 6·7단계 등)은 검은 외곽선만 닿아 있고 잘리지 않았다.

## 고친 것 (`docs/design-refresh/office-renewal/assets/`, manifest.json size·bbox·anchor 갱신)
| 그림 | 크기 | 고친 내용 |
|---|---|---|
| furniture/lv-vending | 36×64 → 36×72 (+8줄) | 윗면 뒤쪽 꼭짓점·빨간 앞면 위 띠 |
| exterior-city/city-office-tower | 128×128 → 128×133 (+5) | 옥상 뒤쪽 꼭짓점 |
| exterior-city/city-apartment | 128×128 → 128×131 (+3) | 옥상 뒤쪽 꼭짓점 |
| exterior-hq/hq-E4-1 | 128×128 → 128×129 (+1) | 옥상 꼭짓점 |
| exterior-hq/hq-E5-1 | 128×128 → 128×132 (+4) | 옥상 뒤쪽 꼭짓점 |
| furniture/lv-folding-chair | 36×64 그대로 | 원래 등받이로 되돌림(redo-all/lv-folding-chair-tall-backup.png) |

- 원래 그림: `topfix/backup/`, 전후 비교: `topfix/before-after.png`, 이어 그린 방법: `topfix/vending.py`, `topfix/roof.py`

## 개발 할 일
1. `npm run sync:office-art`
2. 놓는 기준이 아래쪽(가구 `floorApexY`, 동네 블록 `grassEdgeY`)이라 위치는 그대로일 것으로 봄(추정). 가구 높이 64 고정을 가정한 곳(상점 썸네일·테스트)이 있으면 맞춘다.
3. 접이식 의자 등받이를 예전에 일부러 줄인 이유가 있었다면 디자이너에게 알린다.

## 완료 기준
오피스 타워·아파트·본사(4·5단계) 옥상, 자판기 윗면, 접이식 의자 등받이가 앱에서 잘리지 않고 위치가 바뀌지 않음. 테스트 통과. 앱 화면 캡처 1~2장.
