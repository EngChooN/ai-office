# 앱 아이콘 시안 — 책상에서 일하는 직원 1명 (정리드 2026-12-19)

기준: `docs/plans/app-icon-desk-staff.md`. 고른 뒤 `app/build/icon.*` 적용은 별도 계획.

| 파일 | 이름 | 한 줄 설명 | 배율 |
| --- | --- | --- | --- |
| `icon-1-myseat.png` | ① 내 자리 | 흰 책상에 앉은 직원 통째, 크림 바탕, 전구 말풍선 | 11배 |
| `icon-2-closeup.png` | ② 모니터 너머 | 얼굴·모니터·호두나무 상판 클로즈업, 청회색 + 하늘색 불빛 | 17배 |
| `icon-3-room.png` | ③ 사무실 한 칸 | 3×3 방(나무 바닥·크림 벽·창문·몬스테라)에 직원 1명 | 7배 |
| `icon-4-night.png` | ④ 야근 | 남색 밤, 게이밍 책상, 모니터·얼굴·스탠드만 밝게 | 9배 |
| `icon-5-legacy.png` | ⑤ 1.0 계승 | 1.0 주황 그라데이션 + 대나무 책상 클로즈업 + 체크 말풍선 | 15배 |

- `compare.png`: 5안 × 256·128·64·32, 밝은 바탕 `#f2f2f4` / 어두운 바탕 `#1c1c1e`
- `compare-with-current.png`: 지금 아이콘·1.0과 나란히 (180·64·32·16)
- 둥근 사각·그림자: 지금 아이콘과 같은 `../macos27-icon-alpha.png` 식(알파 차이 0)
- 그림: 앱 코드(`plCellFrom`·`officePixels`·`artRoom`·`artEmote`)로 1배 원본을 뽑아(`tool/out/`) 정수 배율 NEAREST로만 키움. 새로 그린 것은 바탕·불빛·그림자·④의 어둡게 덮기뿐
- 다시 만들기: `app/`에서 `node ../docs/design-refresh/app-icon-renewal/desk-staff/tool/export-seat.mts`(직원+책상), 방은 `tool/render.mts`, 그다음 이 폴더 `tool/`에서 `python3 compose.py`
- ⑤의 검은 머리·글자 변형은 만들지 않음(갈색 머리 그대로)

## ⑤안 바탕색 시안 (2026-12-19)
- `bg-variants/icon-5-bg-<색>.png` 8장: cream·mint·sky·lavender·yellow·navy·gray·brand(앱 포인트 `--primary #0A64D6`)
- 바탕 그라데이션과 모니터 뒤 불빛 색만 바뀜. 그림 부분은 ⑤안과 차이 0(자동 비교).
- 모음판 `bg-variants/bg-variants-sheet.png`(0번은 원래 주황), 작은 크기 비교판 `bg-variants/bg-variants-compare.png`
- 32px: navy는 의자·모니터가 바탕에 묻혀 약함, 나머지 7장은 직원·모니터 읽힘.
- 다시 만들기: `cd tool && python3 bg_variants.py`

## ⑤안 유리막 없음 + 사무실 배경 (2026-12-19)
- `bg-variants/office-bg/icon-5-office-{1-brand,1-mint,2-wall,3-floor}.png`: 안1 단색 그라데이션 2색(모니터 뒤 흐린 불빛도 뺌), 안2 벽+창 중심(4×4 방 8배), 안3 바닥+가구 중심(6×6 방 5배)
- 배경 방은 앱 그림 코드로 1배를 뽑아(`tool/render-bg-wall.mts`·`tool/render-bg-floor.mts` → `tool/out/officebg/`) 정수 배율 NEAREST로만 키움. 배경만 흰색 20% 단색 덮기(점 경계 그대로, 블록 검사 비균일 0)
- 그림(직원·책상·의자·모니터·말풍선) 354,705점이 원본 ⑤안과 차이 0, 모양(알파) 같음 → `check.json`
- 판: `office-bg-sheet.png`(나란히), `office-bg-compare.png`(256~32 밝은·어두운), `office-bg-32-zoom.png`(32px 8배)
- 다시 만들기: `cd tool && python3 office_bg.py` (배치는 `office_bg.json`)
