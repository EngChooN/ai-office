# 하보식 시트 적용 계획 (조사만, 2026-12-07 정리드 · 대표 결정 반영본)
**결정**: 3단계 시트(`sheet/habbo-sheet.md`) 확정 · 연출 자세 15종 + 머리모양 8종 + 얼굴 장식 4종 + 머리 장식 5종 + 윗옷 종류 5종 그림이 다 오면 한 번에 적용 · 색은 지정색→직원 팔레트 바꾸기 + 부위별 레이어 시트(윗옷·머리·얼굴·장식).
**바꿀 파일**: `renderer/map/IsoOfficeScene.ts`(personTexture·warmPeople·draw·actPose·sortDepth·클릭 영역) · `iso/personArt.ts`(FigurePose·ActPose·FIGURE_ANIMS) · `iso/isoArt.ts`(artPerson·drawPerson·personSitDrop·artPersonBust·isoLook) · 새 `iso/habboSheet.ts` + `iso/sheet/*.png` · `sprites.ts`(UI 아바타·흉상) · `iso/demoStageScene.ts`(HEAD_Z) · 미리보기(IsoPrototypeScene·IsoArtGallery·spacesDraft).
**단계**
1. `habboSheet.ts`: png 로드(`motionPlayer.ts`처럼 `new URL(..., import.meta.url)`) → 셀 **32×48** 자르기, 앵커 **(16,44)** → 레이어 겹치기·색 바꾸기 → SW·NW는 좌우 반전 후 **오른쪽 1칸 이동(반전 앵커 x15)** → 기존 `Cv`로 반환.
2. 자세 체계: 걷기 `walk1~4`, `carryWalk1~4`·`cupWalk1~4`로 늘리고 `FIGURE_ANIMS`·`actPose()`·`draw()`의 `walkFrame % 2`→`% 4`. 연출 자세 15종은 걷기 확장 후 19칸으로 시트 열 7번부터. `sit`은 열 5(타자1), `type`은 열 5↔6(타자2) 번갈아.
3. `personTexture()`/`warmPeople()`이 `drawFigure` 대신 `habboSheet` 사용(지금 SW·NW 원본+반전 구조를 SE·NE 원본으로 뒤집음).
4. 크기(PIXEL=2): 클릭 영역 `Rectangle(-16,-54,32,58)`→`(-24,-92,48,96)`(앵커 위 44칸·아래 4칸, 몸 폭 24칸), 깊이 상자 `h:30`→`44`, `HEAD_Z 34`→`44`. 앉기는 `SIT_HIP`·`personSitDrop` 대신 "(의자 앉는 면 h − 7)칸 위로"(시트 규격), 앉아도 머리 높이 같음. 이름표·말풍선·아이콘은 텍스처 높이를 따라가 확인만.
5. UI 아바타·흉상(`sprites.ts`) = SE 서기 셀. 시험·미리보기 갱신 후 맥·윈도우·안드로이드 화면 확인.
**색·머리·캐시**: 직원 `avatar`를 `decodeLook`으로 풀어 셀마다 `맨몸 → 윗옷(top) → 머리 뒤(긴머리·포니테일 등만) → 머리 앞 → 얼굴(face) → 장식(head)` 순으로 겹칩니다. 그다음 지정색 픽셀을 `look.ts` 팔레트로 바꿉니다: 머리 `HAIR_COLORS`[기본, 밝음], 피부 `SKINS`, 윗옷 `TOP_COLORS`[기본, 그늘], 바지 `PANTS`. 없는 톤은 `personArt.ts`의 lite/shade로 만들고, 얼굴·장식은 실제 색 그대로 둡니다. 텍스처 키는 `hb-{pose}-{dir}-{hairStyle}.{hairColor}.{skin}.{top}.{topColor}.{pants}.{face}.{head}`입니다. avatar 번호 대신 보이는 값만 넣어 같은 모습인 직원끼리 공유합니다. 조합 수(윗옷 5×머리 8×장식 6×얼굴 5×색들)가 많으므로 미리 다 만들지 않고 **직원이 쓰는 조합만 그때그때 만들어 캐시**합니다(`warmPeople()` 방식 유지).
**자산 넣기**: Vite가 png를 묶음 → 맥·윈도우(Electron Forge)·안드로이드(`dist-mobile`→APK `assets/web`) 자동 포함. `pixelArt:true`·smoothing 끔이라 선명.
**위험**: ① 화면 키 64→88px, 좁은 책상·폰에서 겹침. ② 반전 1칸 보정 누락 시 방향 바꿀 때 흔들림. ③ 지정색이 그림의 다른 색과 겹치면 엉뚱한 곳이 물듦. ④ 레이어가 최대 6겹이라 새 조합을 처음 그릴 때 잠깐 느려질 수 있음(조합당 26칸×4방향). ⑤ 의자·책상 겹침 순서는 시트 규격에도 미정이라 화면에서 정해야 함.
**예상 작업량**: 그림 도착 후 구현 2.5일(레이어 6겹·윗옷 포함) + 화면 점검 0.5일 = 약 3일.

## 이디자에게
1. 지정색(이 색만 바뀜, 다른 곳엔 쓰지 말 것): 머리 밝음 `#FFFF80`·기본 `#FFFF00`·그림자 `#C0C000` / 피부 밝음 `#FF8080`·기본 `#FF0000`·그림자 `#C00000` / 윗옷 밝음 `#80FF80`·기본 `#00FF00`·그림자 `#00C000` / 바지 밝음 `#8080FF`·기본 `#0000FF`·그림자 `#0000C0`. 외곽선·눈·신발·컵·서류는 실제 색 그대로.
2. 파일: 몸 `habbo-sheet.png`, 머리 `habbo-hair-{0~7}.png`, 뒤 머리 `habbo-hair-{n}-back.png`(필요한 모양만), 얼굴 `habbo-face-{1~4}.png`, 장식 `habbo-head-{1~5}.png`. 번호는 `look.ts` 순서(HAIR_STYLES 0~7, FACE_ITEMS·HEAD_ITEMS는 0=없음이라 1부터). 몸 시트는 맨몸(머리카락·윗옷 없음, 피부·바지·신발만). 뒤 머리는 몸 위에 겹쳐지므로 몸에 가려져야 할 부분은 빼고 그림.
3. 모든 파일은 같은 칸 32×48, 앵커 (16,44), 행 0 SE·1 NE, 투명 배경, 1배.
4. 열 순서: 0 서기 · 1~4 걷기 · 5~6 타자 · 7 carry · 8~11 carryWalk · 12 handOver · 13 peek · 14~15 highFive · 16~17 clap · 18 cup · 19~22 cupWalk · 23 cupPut · 24~25 wave (총 26칸, 832×96). 머리 시트도 같은 열 수(자세에 따라 머리 위치가 움직이면 그 칸에 맞춰).
5. 윗옷 `habbo-top-{0~4}.png`(TOPS 순서 0 티셔츠·1 후드티·2 셔츠·넥타이·3 카디건·4 정장), 26칸, 윗옷 지정색으로 칠하고 넥타이·단추 등은 실제 색. 팔이 움직이는 칸은 소매도 맞춰 그림.
6. 숙이기(peek·cupPut)처럼 머리가 내려가는 칸은 몸·윗옷·머리 칸의 위치를 정확히 맞출 것.
