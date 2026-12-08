# 사무실 리뉴얼 그림 적용 — 설계 요청 자료

> 작성 정리드 · 2026-12-08 · 받는 사람 최가독·박패턴(각자 설계안, 서로 맞추지 않음). 구현은 정리드.

## 요구 (대표 확정, 이디자 인계 — `handoff.md`)
- 지금 코드 그림(`isoArt.ts`·`exteriorArt.ts`)을 `assets/` PNG(manifest.json: id→file·size·bbox·anchor, 240개)로 바꾼다.
- 대표 결정: ① 그림체 기준 = 새 PixelLab 직원 ② 바깥 = 땅 한 덩이 블록(128×128) ③ 가구 2방향(그린 방향 = 화면 왼쪽 아래, 좌우 반전 = 오른쪽 아래, 뒤쪽 두 방향 없음)
- 완료 기준: 상점 물건 전부 새 그림, 벽지·바닥·바깥 레벨 단계 반영, 저장된 배치(rot 0~3)가 깨지지 않게 옮김.

## 지금 구조 (`app/src` 기준)
- 그림: `renderer/map/iso/isoArt.ts` — `Cv`(RGBA 배열)에 상자 조각으로 그려 `PIXEL=2`배로 키워 Phaser 텍스처로 쓴다. `defOf(itemId)`(:2662)가 표(`ITEMS` ~159, `PROP_ITEMS`, `ZONE_ITEMS`)를 찾고 `artDef`(:2733)·`drawItem(itemId, r, role)`(:2784)이 `{canvas, anchor, box}`를 돌려준다. 의자는 role `seat`/`back` 두 장으로 나눠 직원을 사이에 끼운다. 머리말(:4-7)에 "같은 키로 PNG 교체" 계획이 있다.
- 사용처: `IsoOfficeScene.ts` `itemTexture`(:918, 키 `iso-item-{id}-r{r}[-seat|-back]`), `bakeFloor`(:563, 방 전체 한 장), 상점 썸네일(`features/shop/items.tsx`), 미리보기 갤러리, `scripts/iso-art.mts`.
- 겹침: `shared/iso/depth.ts` — `box{x,y,w,d,z,h}` 위상 정렬. 가구 box = artDef 조각 합.
- 칸: 32×16 아트 px, `WALL_H` 48. 칸→화면 x=(gx−gy)·16, y=(gx+gy)·8 (그림과 같음).
- 가구 정보: `shared/iso/furniture.ts` — `Rot 0|1|2|3` (r0 ↙+gy, r1 ↖, r2 ↗, r3 ↘+gx), `FurnitureSpec{size[w,d](r0), layer, kind, spots(at·face·use), isTallWall}`. 홀수 회전은 w↔d. 벽걸이 개념 없음.
- 저장: `ShopState.grid[] {uid,itemId,floor,gx,gy,rot}` — SQLite `setting` 'shop' JSON. 돌리기: `map/iso/decor.ts` `rotate`(:172), 우클릭·R키·도구 단추.
- 벽지·바닥: `economy.ts` wall-* 15·floor-* 14 → `SHOP_WALLS`/`SHOP_FLOORS`(픽셀 함수), `withSurfaces`, `LEVEL_FINISH`(`finishOf`). 방은 `artRoom`/`artPlanRoom` 한 장, 바깥벽 `artPlanEdges`.
- 테마(기본·민트·파스텔·야근)는 이미 은퇴. 밤은 장면 위 남색 반투명 덮개.
- 바깥: `exteriorArt.ts` `artExteriorBoard(level, phase, litFloors)` — 우리 건물을 층 평면으로 쌓아 코드로, 주변 도시도 코드(`neighborsOf`, NB=4칸). 단계 E1~E7 = `shared/officeLevel.ts` `LEVEL_TABLE`, 저녁·밤 색 필터. 배치 `exteriorLayout.ts`, 그리기 `exteriorDiorama.ts`.
- PNG 로더 선례: `renderer/map/iso/pixelLabSprite.ts` (`import.meta.glob ?url` → Image → Cv, preload 전·실패 시 코드 그림).

## 그림 목록 대조
- 상점 189개 중 186개 그림 있음. 없는 3개 `cork-board`·`hanging-frame`·`hanging-clock` — 벽걸이 `-L/-R`로만 있음.
- 상점 밖 그림: 벽걸이 16, 기본 바닥 2·기본 벽 1, 앱 소품 `x-*`, 바깥 `hq-E*` 12·`city-*` 12.
- 코드의 `prop-*`(18)·`zone-*`(4)는 그림 없음.
- 벽지는 96×96 모서리 그림 → 잘라 써야 함. 벽·바닥 조각 `pilot1/kit/tile_0~57`(이름표 없음, `kit-sheet-x2.png` 참고).

## 설계안에 담을 것 (1~2쪽)
1. PNG를 지금 그리기 경로에 끼우는 방법(갈아끼울 지점, anchor·box·의자 둘로 나누기·썸네일, 그림 없는 것)
2. 4방향→2방향: 돌리기 UI, 저장 배치 rot 1·2 옮기는 규칙, 칸 차지·spots가 깨지지 않게
3. 벽지·바닥(모서리 자르기, 바닥 반복, 레벨 기본값)
4. 바깥 블록 바둑판 배치, 레벨 단계, 밤 표현
5. 그림 없는 3개·벽걸이·prop/zone 처리
6. 작업 순서(나눠 올릴 단계), 검증(테스트·화면), 위험한 곳
