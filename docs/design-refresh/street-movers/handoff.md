# 바깥 동네 차·행인 새 그림 — 개발 전달 (2026-12-08, 디자인 이디자)

## 왜
바깥 동네 블록은 PixelLab 새 그림인데, 길을 다니는 차·사람은 예전 코드 그림(`artCar`·`artWalker`)이라 외곽선·명암이 어긋남(대표 지시 2026-12-08).
새 차·행인은 PixelLab으로 길 블록 그림에 맞춰 새로 그렸다.

## 미리보기
- `preview/compare-before-after.png` — 왼쪽 예전, 오른쪽 새 그림 (같은 자리)
- `preview/street-after.gif` / `street-before.gif` — 움직이는 모습 (시안용 합성이라 신호 대기는 없음)
- `preview/sheet.png` — 전체 그림 모음

## 에셋
### 차 `cars/` — 5색 × 2장 (64×40, 배경 투명)
`car-{red|blue|yellow|white|mint}-{front|rear}.png`
- 그림 원래 방향은 **세로 길(↙/↗, `city-road-straight` 그대로)** 기준
  - `front` = ↙로 달림(앞·전조등이 보임) · `rear` = ↗로 달림(뒤·후미등이 보임)
- 큰길(↘/↖)은 좌우로 뒤집어 쓴다: `front` 뒤집기 = ↘, `rear` 뒤집기 = ↖ (길 그림 `~city-road-straight`와 같은 방식)
- 크기: 차 길이 약 25~34px — 예전 차(`CAR_K` 0.7)와 비슷. 이 크기 그대로 쓰고 배율을 곱하지 말 것(도트가 뭉개짐)
- 기준점(땅에 닿는 차 바닥 가운데): `manifest.json`의 `anchor` (그림 안 좌표). 뒤집을 때는 x → 63 − x

### 행인 `walkers/` — 6명 (32×32, 배경 투명)
`walker-{번호}-{이름}-{se|ne}-{stand|0|1|2|3}.png`
- `se` = ↘로 걷기(앞모습) · `ne` = ↗로 걷기(뒷모습). 걷기 4장 순서대로 반복, 정지·신호 대기는 `stand`
- ↙ = `se` 좌우 뒤집기, ↖ = `ne` 좌우 뒤집기 (예전 `front/frontRight` + 뒤집기와 같은 짜임)
- 키 약 17px(예전 15px). 기준점(발밑 가운데) = (16, 24)
- 걷기 한 장 시간은 예전 `WALK_FRAME_S`(0.18초) 그대로 권장

## 지금 코드와의 대응
| 예전 | 새 그림 |
|---|---|
| `artCar(color, phase, dir, CAR_K)` / `CAR_COLORS` 7색 | `cars/` 5색. 색 목록을 5개로 |
| `artWalker(pose, face, n, phase)` 사람 40가지 | `walkers/` 6명 |
| pose `stand/walk1/walk2` | `stand` / 걷기 `0~3` |

## 정해지지 않은 것
- **밤·저녁**: 지금처럼 `tintFor(phase)`로 어둡게 하면 됨(추천). 예전 차는 밤에 전조등만 밝게 남겼는데, 새 그림에는 전조등 빛을 따로 만들지 않았다. 필요하면 디자인에서 전조등 덧그림을 따로 만든다.
- 앞·뒷모습 색이 살짝 다른 차가 있음(파랑 앞은 보라 기운, 민트 뒤는 초록 기운). 거슬리면 디자인에서 다시 그림.
- 4번 행인(분홍 후드) 뒷모습은 옷이 보라 쪽으로 어둡게 나옴.

## 만든 방법 (다시 만들 때)
- 차: `create_map_object` 스타일 맞춤 — 배경 = `city-road-straight.png`의 (56,26)~(120,66) 부분, 차선 방향으로 기운 마스크(길이 ±12, 폭 ±5, 위로 10px)
- 행인: `create_character` standard 16px로 생김새 → 정면 그림을 32px 칸에 옮겨 v3 기준 그림으로 다시 생성(뒷모습 때문) → `walking-4-frames` 템플릿(se, ne)
- PixelLab 사용: 약 71회
