# 앱 아이콘 새 시안 기준 — 책상에서 일하는 직원 1명

2026-12-19 김기획. 상위 업무 "앱 아이콘 새 시안" 1/3단계(기획). 다음 단계 담당: 정리드(제작) → 이디자(검수).
이 문서는 시안을 **만드는 기준**이다. 코드·기존 아이콘(`app/build/icon.*`)은 건드리지 않는다.

## 1. 1.0 아이콘에서 가져올 것 (`docs/icon-drafts/icon-desk.png`, 1024×1024)

| 요소 | 1.0에서의 모습 | 잰 값 |
| --- | --- | --- |
| 바탕 | 주황 세로 그라데이션, 둥근 사각 | 위 `#f29a6c` → 가운데 `#de7e54` → 아래 `#b5532f`, 몸통 97~928px(약 832px) |
| 직원 | 1명, **얼굴만** 모니터 위로 보임(검은 머리·점 눈·분홍 볼) | 머리 `#1e1e26`, 피부 `#f6d2b0`, 볼 `#f0a8a0` |
| 모니터 | **뒷면이 보는 사람 쪽**(노트북 뒤판 + 주황 십자 로고), 양옆으로 화면 불빛이 샘 | 뒤판 `#d6d8e0`, 로고 `#e8835a`, 불빛 `#bfeaff` |
| 말풍선 | 오른쪽 위, 흰 네모에 점 3개(…) — "일하는 중/대화 중" | 흰색 + 외곽선 |
| 책상 | 아래 1/3을 가로로 꽉 채운 나무 상판, 위에 흰 컵 1개 | `#f4dcb8` / `#e2c29a` / `#c9a47a` |
| 외곽선 | 모든 요소에 굵은 짙은 보라 선 | `#2a2230`, 한 점 = 약 26px(32칸 그림) |

**핵심 인상 3가지**: ① 따뜻한 주황 ② "모니터 뒤에서 일하는 얼굴" ③ 말풍선. 작은 크기에서도 머리+모니터+책상 가로줄 세 덩어리로 읽힌다.
지금 앱의 자리 책상도 **모니터 뒷면이 보는 사람 쪽**이라(아래 2-2) 1.0 구도를 그대로 옮길 수 있다.

## 2. 쓸 그림 자산 (모두 실제 앱이 쓰는 파일, 경로 기준 `app/src/renderer/map/iso/`)

### 2-1. 직원 — `pixellab/` (PixelLab 스프라이트, 한 칸 72×72)

| 파일 | 크기 | 내용 |
| --- | --- | --- |
| `pixellab/male-base.png`, `female-base.png` | 648×1152 (9칸×16줄) | 맨몸. 줄: rot 0~3, idle 4~7, walk 8~11, **sit 12~15** (순서 SE·NE·SW·NW) |
| `pixellab/{male,female}-top-*.png` · `bottoms-*` · `shoes-*` · `hair-*` · `head-*` | 648×720 (9칸×10줄) | 옷·머리 레이어. 줄: rot 0~3, idle 4·5, walk 6·7, **sit 8(SE)·9(NE)** — SW·NW 줄 없음 |
| `pixellab/manifest.json` | — | 줄 번호·장 수·옷 이름. 남: top-7·9·11·13, hair-1~5 / 여: top-5·7·9·11·13, hair-1~4·20 |
| `pixellab/upper/male-top-9.png`·`male-top-13.png` (+`.skin`·`.pants`) | 288×864 | 몸동작 6종(손 들기·커피 등) 윗몸 합본. 남자 후드티(top-9)·하와이안(top-13)만 있음 |

직원 규칙 (코드: `pixelLabSprite.ts`)
- 겹치는 순서: 몸 → 신발 → 하의 → 상의 → 머리 → 모자. 발끝 줄 y=57, 가운데 x=36, 키 44px(머리 꼭대기 y=14).
- **앉은 자세**: sit 9장 중 0~2는 앉는 중, 7~8은 일어나는 중 → **완전히 앉은 4~6번만** 쓴다. 가만히 앉음 = 6번(`SIT_STILL`), 타이핑 = 4·5·6·5 되풀이(`SIT_LOOP`). 아이콘은 **6번 또는 5번** 한 장.
- 엉덩이 줄: 남 앞 46·뒤 48, 여 앞 47·뒤 50. 의자에 앉힐 때 4px 올린다(`officeSprite.ts`의 `DESK_SIT_LIFT`).
- **방향**: 그림은 비스듬한 4방향(↘SE ↙SW ↗NE ↖NW)뿐이다. **똑바른 정면·정후면 그림은 없다.** 옷은 SE·NE만 있어 ↙는 ↘를, ↖는 ↗를 **몸까지 통째로** 좌우 반전한다.
- **뒷모습**: 앞모습을 뒤집어 뒤로 쓰지 않는다(얼굴만 가린 반전 금지). 뒤는 NE 줄(또는 그 반전)만.
- 남자 기본 조합(검수 그림과 같음): base + shoes-6 + bottoms-10 + **top-9(회색 후드티)** + hair-1(갈색). 이 조합을 기본 주인공으로 쓴다.

### 2-2. 책상·모니터·의자 — `office/` (가구는 한 장에 한 물건)

| 파일 | 크기 | 내용 |
| --- | --- | --- |
| `office/x-desk-white-2.png` / `x-desk-white-2-ne.png` | 52×64 | **직원 자리 흰 책상(모니터 뒷면이 앞)** — 앱 기본 자리 책상. `-ne`는 180° 돌린 모습(모니터 화면이 보임) |
| `office/desk-walnut-back.png` 등 `desk-*-back.png` 9종 (+`-ne`) | 52×64 | 자리 책상 다른 재질: bamboo·executive·gaming·glass·gold·hologram·pastel·standing·walnut |
| `office/lv-cubicle-desk-back.png`, `lv-folding-desk-back.png` (+`-ne`) | 52×64 | 칸막이 책상·접이식 책상(뒷면) |
| `office/desk-white.png`, `desk-walnut.png` 등 `desk-*.png` | 64×64 | 같은 책상의 **상점용 앞모습**(모니터 화면·키보드 보임, 직원 없이 놓는 그림) |
| `office/chair-mesh.png` / `-ne.png`, `chair-ergo`, `chair-wood`, `chair-gaming` … | 36×64 | 의자. 앞모습 + 뒷모습(`-ne`) |
| `office/mini-desk-plant.png`, `monstera.png`, `floor-lamp.png`, `coffee-machine.png` | 36×64 | 소품 |
| `office/floor/floor-*.png` (18종: base-wood·carpet·parquet …) | 32×32 | 바닥 무늬 |
| `office/wallpaper-corner/wall-*.png` (18종: cream·navy·brick …) | 96×96 | 벽지 모서리 |
| `office/wall-mounted/window-L.png`·`window-R.png`·`hanging-clock-*`·`cork-board-*` | 64×64 | 벽 소품 |
| `office/manifest.json` | — | 가구마다 그림판 크기·실제 그림 범위(bbox)·바닥 기준점(anchor) |

가구 규칙 (코드: `officeSprite.ts`)
- 앞모습 파일 = 화면 왼쪽 아래(↙)를 봄. 좌우 반전 = ↘. `-ne` = 뒷모습, 그 반전이 나머지 한 방향.
- **직원 자리 책상은 `-back` 그림을 쓴다**: 직원이 보는 사람 쪽을 보고 앉고, 그 앞에 모니터 뒷면이 온다. 그리는 순서 = 의자 → 직원 → 책상.
- 말풍선: 그림 파일이 아니라 코드 그림 — `emoteArt.ts`의 `artEmote(kind)`(흰 풍선 + 9×8 도트 아이콘, 'note'·'idea'·'done' 등 13종).

### 2-3. 제작 도구 (정리드 참고)
- 직원 한 칸 합성은 손으로 자르지 말고 **앱 합성 함수**로: `pixelLabSprite.ts`의 `plCellFrom(look, {anim:'sit', frame:6}, dir, sheetOf)`. 브라우저 없이 쓰는 예: `app/scripts/pixellab-upper-sheet.mts`.
- 가구 놓는 위치는 `office/manifest.json`의 anchor로 맞춘다. 앱 화면 그대로가 필요하면 `npm run preview:iso`(5301, `?gallery=1`).
- PNG 읽기·쓰기·둥근 사각 마스크 예: `app/scripts/icon-png.mjs`, `app/scripts/icon-glass.mjs`(읽기만, **실행 금지** — 실제 아이콘을 덮어쓴다).

## 3. 공통 제작 규칙

1. 캔버스 1024×1024, 몸통 824×824(여백 100, 지금 `app/build/icon.png`와 같음), 둥근 사각 반지름 약 185px(추정: macOS 표준 템플릿 값, 지금 아이콘과 겹쳐 맞출 것).
2. **한 아이콘 안의 모든 도트 자산은 같은 정수 배율**, 최근접(nearest) 확대만. 원본 1배 그림은 고치지 않는다.
3. 직원·가구를 몸통 가장자리에서 자를 때는 마스크로만 자르고, 얼굴·손이 반쯤 잘리지 않게 한다. 마스크 밖으로 튀어나오는 안은 없다.
4. 바탕(그라데이션·불빛·그림자)만 새로 그려도 된다. 직원·책상·모니터·소품은 2절 파일에서만.
5. 직원 1명, 글자 없음(⑤만 아래 표시대로 선택 사항).
6. 작은 크기(128·64·32)는 1024를 줄여서 만들고, 32px에서 **머리 덩어리 + 모니터 + 책상** 세 가지가 구분돼야 통과.

## 4. 시안 5안

| 안 | 이름 | 한 줄 설명 | 구도 | 배율 | 바탕·색 | 자산 |
| --- | --- | --- | --- | --- | --- | --- |
| ① | **내 자리** | 책상에 앉아 일하는 직원을 앞에서 본 기본형 | 직원 ↙(SW, sit 6번)이 가운데 약간 위, 그 앞에 책상(모니터 뒷면). 의자 등받이가 어깨 뒤로 보임. 책상+직원 묶음이 몸통 폭의 75~80%. 오른쪽 위에 말풍선 | 12배 (책상 52→624px) | 크림 `#f6ecdc` → 연한 살구 `#f1d9c0` 세로 그라데이션, 바닥에 타원 그림자 | 남 기본 조합, `office/x-desk-white-2.png`, `office/chair-mesh.png`, `artEmote('note')` |
| ② | **모니터 너머** | 모니터 위로 얼굴이 보이는 클로즈업 — 1.0 구도 그대로 | ①과 같은 묶음을 크게 키워 **가슴 위 + 모니터 + 책상 상판 윗부분**만. 책상 다리·의자 다리는 몸통 아래로 잘림. 머리 꼭대기가 몸통 위에서 18% 지점. 말풍선 없음 | 20배 (직원 머리 약 280px 폭) | 차분한 청회색 `#dfe6ee` 단색 + 모니터 양옆 하늘색 불빛 `#bfeaff` 번짐 | 남 기본 조합, `office/desk-walnut-back.png`(짙은 책상으로 얼굴 대비) |
| ③ | **사무실 한 칸** | 바닥·벽까지 있는 작은 방 한 칸에 직원 1명 | 아이소 바닥 3×3칸 + 뒤쪽 벽 두 면. 가운데 책상+직원, 뒤 벽에 창문 1, 구석에 화분 1. 방 전체가 몸통의 85%, 직원 키 약 260px | 6배 | 바깥 바탕 연한 하늘 `#e6f0f7`, 방 안은 나무 바닥 + 크림 벽 | 남 기본 조합, `x-desk-white-2.png`, `chair-mesh.png`, `office/floor/floor-base-wood.png`, `office/wallpaper-corner/wall-cream.png`, `office/wall-mounted/window-R.png`, `office/monstera.png` |
| ④ | **야근** | 어두운 방에서 모니터 불빛만 켜진 밤 | ①과 같은 구도. 직원·책상 위에 어두운 남색을 곱하기로 얹고, **모니터 주변과 얼굴만** 밝게 남김. 말풍선 대신 스탠드 1개 | 12배 | 남색 `#1b2233` → `#0f1420`, 모니터 불빛 `#8fd8ff`, 스탠드 노란 불 `#ffd98a` | 남 기본 조합, `office/desk-gaming-back.png` 또는 `x-desk-white-2.png`, `chair-gaming.png`, `office/floor-lamp.png` |
| ⑤ | **1.0 계승** | 1.0의 주황 바탕·말풍선·가로 책상을 지금 그림으로 | ②의 클로즈업 구도 + **1.0 주황 그라데이션** + 오른쪽 위 흰 말풍선(점 3개). 책상 상판이 아래 1/3을 가로로 채우도록 책상을 아래로 내려 배치, 상판 위 소품 1개 | 18~20배 | 1절의 주황 3색 그대로(`#f29a6c`→`#de7e54`→`#b5532f`) | 남 기본 조합(검은 머리로 바꾸려면 `hair-1` 색만 `#1e1e26`로 — 앱의 머리색 입히기와 같은 방식), `office/desk-bamboo-back.png`(밝은 나무), `artEmote('note')`, `office/mini-desk-plant.png` |

- ⑤에만 선택으로 **글자 넣은 변형 1장**(아래 띠 "AI OFFICE")을 따로 만들 수 있다. 파일 이름에 `-text` 표시.
- 여직원 변형은 만들지 않는다(안 수가 늘어남). 대표가 안을 고른 뒤 필요하면 추가.
- "①책상 앞 정면"은 **↙ 비스듬한 앞모습**으로 한다. 똑바른 정면 그림이 앱에 없고, 새로 그리지 않는 것이 요구사항이기 때문.

## 5. 결과물 (정리드)

폴더 `docs/design-refresh/app-icon-renewal/desk-staff/` (새로 만듦. 옆의 기존 파일은 덮어쓰지 않음)
- `icon-1-myseat.png` … `icon-5-legacy.png` (각 1024×1024, 둥근 사각 적용), 선택 `icon-5-legacy-text.png`
- `compare-light.png`, `compare-dark.png` — 5안 × (256·128·64·32) 한 장씩, 밝은 바탕 `#f2f2f4` / 어두운 바탕 `#1c1c1e`
- `compare-with-current.png` — 지금 아이콘(`app/build/icon.png`)·1.0(`docs/icon-drafts/icon-desk.png`)과 나란히
- 제작 스크립트는 `docs/design-refresh/app-icon-renewal/desk-staff/tool/`에 (앱 `scripts/`에 넣지 않음)

## 6. 검수 기준 (이디자)

- 직원·가구가 앱 화면과 **눈으로 같다**(원래 배율로 확대해 점 뭉개짐·반쪽 점 없음).
- 앉은 자세가 앱과 같다(다리 모양·의자와의 높이). 뒷모습을 쓴 안이 있다면 반전으로 만든 뒤가 아니다.
- 32px에서 "직원이 책상에서 일한다"로 읽힌다. 5안이 서로 헷갈리지 않는다.
- `git status`에 `app/build/`·`app/src/` 변경이 없다.

## 7. 확인 필요

- 둥근 사각 반지름 185px은 추정값. 지금 아이콘과 겹쳐 보고 맞출 것.
- ⑤의 검은 머리: 앱의 머리색 입히기(`recolor`)로 자연스러운지 제작 때 확인. 어색하면 갈색 그대로.
- ④의 어둡게 덮기는 도트 위에 색을 얹는 것이라 "다시 그리기"는 아니라고 보았다. 이디자가 퀄리티로 판단.
