# 애플 HIG → AI Office 웹 시안 적용 규칙

> 대상: AI Office 웹 시안(HTML/CSS, iOS 26·macOS 26 리퀴드 글래스 흉내). 폰 390폭 · 태블릿 · PC 1400폭.
> 이 문서는 아래 46개 HIG 페이지에서 **원문에 있는 내용만** 뽑아 정리했다. 숫자도 원문에 있는 것만 적었다.
> 원문 단위는 pt. 웹에서는 1pt ≈ CSS 1px로 본다(이건 원문이 아니라 우리 해석).
> `부딪힘` = 대표가 이미 정한 것과 HIG가 다른 곳. 정한 것을 바꾸지 않고 표시만 한다.

## 0. 출처와 파일 목록

- 받은 날짜: **2026-12-04**
- 원문 출처: Apple Human Interface Guidelines, `https://developer.apple.com/design/human-interface-guidelines/<파일이름>` (각 파일 맨 위 제목 바로 아래 `원문:` 줄에 주소가 있음)
- 받은 원문의 바뀐 날짜(change log)는 2026-09-09(layout)까지 있음
- 받을 때 빠진 것: 표 안의 그림·색값 칸(시스템 색 RGB 값), iOS Dynamic Type 크기표·iOS 자간표는 **비어 있음**. 그래서 이 문서에 iOS 글자 크기 단계별 숫자는 없다.

| 묶음 | 파일 |
|---|---|
| 기본(foundations) | accessibility · color · dark-mode · icons · layout · materials · motion · sf-symbols · typography · writing |
| 패턴 | entering-data · feedback · loading · managing-notifications · modality · onboarding · searching · settings |
| 이동·막대 | sidebars · split-views · tab-bars · tab-views · toolbars · windows |
| 표시 | labels · lists-and-tables · page-controls · scroll-views · progress-indicators |
| 조작 | buttons · pickers · pop-up-buttons · pull-down-buttons · search-fields · segmented-controls · sliders · steppers · text-fields · toggles · disclosure-controls |
| 메뉴·띄움 | menus · context-menus · action-sheets · alerts · popovers · sheets |
| 기술 개요(12-07 추가) | adopting-liquid-glass — 어떤 판이 유리인지(막대·시트·팝오버·메뉴·사이드바·인스펙터), 반 시트는 유리·전체 높이면 불투명, 유리 위 유리 겹치기 금지 |

---

## 1. 대표가 이미 정한 것 (바꾸지 말 것)

1. 리퀴드 글래스는 내용 위에 뜬 조작·이동 층(탭바·사이드바·머리 막대·떠 있는 버튼·툴바)에만.
2. 주 버튼은 파란색 입힌 유리.
3. 스위치·슬라이더는 누르는 동안만 유리.
4. 카드 안 보조 버튼·입력칸은 일반 재질.
5. 바탕엔 은은한 색 번짐.
6. 폰 아래 탭바는 아이콘만(글자 없음).
7. 대상은 AI를 처음 쓰는 비개발자.

### 부딪힘 (HIG와 다른 곳)

- **부딪힘 A — 탭바 글자 없음**: HIG는 탭 라벨을 넣으라고 함. "Include tab labels to help with navigation. … Use single words whenever possible." (tab-bars). 대상이 AI 처음 쓰는 비개발자라 영향이 더 큼. → 정한 대로 아이콘만 두되, 아이콘은 SF Symbols처럼 익숙한 채움(fill) 모양, 화면 읽기용 이름(aria-label)은 꼭 넣기(icons: "Provide alternative text labels for custom interface icons").
- **부딪힘 B — 카드 안 주 버튼을 파란 유리로 할 때**: HIG는 내용 층에 유리를 쓰지 말라고 함. "Don't use Liquid Glass in the content layer." 예외는 슬라이더·토글처럼 누르는 동안만(materials). 주 버튼이 머리 막대·툴바·떠 있는 버튼에 있으면 문제없음(color: "the system applies the app accent color to the background in prominent buttons — such as the Done button"). 카드 안에 있으면 부딪힘.
- **부딪힘 C — 파란 유리 버튼 개수**: "Refrain from adding color to the background of multiple controls." (color), "Keep the number of prominent buttons to one or two per view." (buttons). 카드마다 파란 주 버튼이 있으면 부딪힘. 한 화면 1~2개로.
- **부딪힘 D(가능성) — 바탕 색 번짐과 막대 색**: "If your app features colorful backgrounds or visually rich content, prefer a monochromatic appearance for toolbars and tab bars" (color). 번짐 색이 파란 계열이면 탭바 선택색·주 버튼 파랑과 겹칠 수 있음. "make sure its default or resting state — like the top of a screen of scrollable content — maintains clear legibility."
- **참고(부딪힘 아님)**: 스위치 "누르는 동안만 유리"는 HIG와 같음. 카드 안 보조 버튼·입력칸 일반 재질도 HIG와 같음(standard materials for content layer).

---

## 2. 리퀴드 글래스 공통 규칙

### 2-1. 어디에 쓰고 어디에 안 쓰나
- 쓴다: 내용 위에 뜨는 조작·이동 층 — 탭바, 사이드바, 툴바(머리 막대), 떠 있는 버튼.
  > "Liquid Glass forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer"
- 안 쓴다: 내용 층(앱 바탕, 카드, 목록 등). 내용 층엔 일반 재질(standard materials).
  > "Don't use Liquid Glass in the content layer. … use standard materials for elements in the content layer, such as app backgrounds."
- 예외: 슬라이더·토글은 **누르는 동안만** 유리.
  > "controls in the content layer with a transient interactive element like sliders and toggles … takes on a Liquid Glass appearance … when a person activates it."
- 아껴 쓴다: 직접 만든 컨트롤엔 꼭 필요한 곳만.
  > "Use Liquid Glass effects sparingly. … Limit these effects to the most important functional elements in your app."
- 조작층과 내용을 가르는 건 유리 + scroll edge effect. 막대 밑에 단색·반투명 바탕을 깔지 않는다.
  > "Instead of applying a solid or semi-opaque background color beneath controls, use a scroll edge effect to visually elevate controls above content." (layout)
- 전체 화면 바탕(색 번짐 포함)은 사이드바·툴바·탭바 **밑까지** 깔기.
  > "For full-screen background content, be sure to extend it underneath sidebars, toolbars, and tab bars to fit the entire screen or window." (layout)
- 사이드바 밑으로도 내용 이어지게(가로 스크롤 또는 배경 연장 효과).
  > "Extend visually rich content beneath the sidebar." (sidebars)

### 2-2. regular / clear
| | regular | clear |
|---|---|---|
| 모습 | 뒤를 흐리고 밝기 조정 → 글자 잘 읽힘 | 매우 투명 |
| 쓰는 곳 | 대부분. 글자 많은 것(알림창·사이드바·팝오버) | 사진·영상 같은 화려한 바탕 위에만 |
| 원문 | "Most system components use this variant." | "Only use clear Liquid Glass for components that appear over visually rich backgrounds." |

- clear 쓰면 밝은 바탕 위에 **35% 어두운 막** 고려. "If the underlying content is bright, consider adding a dark dimming layer of 35% opacity."
- 우리 시안: 바탕이 은은한 색 번짐이고 사진·영상 위가 아니므로 **기본은 regular**.

### 2-3. 색 입힌 유리
- 유리는 원래 색이 없고 뒤 색을 받음. 색을 입히면 stained glass 느낌 → 주 행동 강조용.
  > "This is useful for drawing emphasis to a specific control, like a primary call to action, and is the approach the system uses for prominent button styling."
- 강조는 글자·기호가 아니라 **바탕**에 색.
  > "To emphasize primary actions, apply color to the background rather than to symbols or text."
- 색은 상태 표시·주 행동에만, 여러 컨트롤에 색 바탕 금지.
  > "Apply color sparingly … Refrain from adding color to the background of multiple controls."
- 툴바 주 행동은 `.prominent` 하나, 오른쪽 끝(trailing).
  > "Only specify one primary action, and put it on the trailing side of the toolbar." (toolbars)

### 2-4. 막대 위 글자·기호는 단색
- 툴바·탭바 위 글자·기호는 기본 단색. 뒤가 밝으면 어둡게, 어두우면 밝게.
  > "By default, symbols and text on these elements follow a monochromatic color scheme, becoming darker when the underlying content is light, and lighter when it's dark."
- 툴바 배경·색 입힌 컨트롤 줄이기.
  > "Reduce the use of toolbar backgrounds and tinted controls." (toolbars)
- 탭 라벨·툴바·버튼 라벨에 바탕과 비슷한 색 쓰지 않기(tab-bars, toolbars, buttons 공통).
  > "Avoid applying a similar color to tab labels and content layer backgrounds."

### 2-5. scroll edge effect
- 뜬 요소 밑으로 스크롤 내용이 지나갈 때만. 장식 아님, 덮거나 어둡게 하는 막 아님.
  > "Only use a scroll edge effect when a scroll view is behind floating interface elements. Scroll edge effects aren't decorative."
- 기본(automatic) 우선. 컨트롤 많은 위 툴바·유리 밖 글자·고정 표 머리엔 더 불투명한 경계. soft 쓰면 꼭 시험.
  > "Prefer the automatic scroll edge effect style."
- 한 화면에 하나. 분할 화면은 칸마다 하나씩, 높이 맞추기.
  > "Apply one scroll edge effect per view. … keep them consistent in height to maintain alignment."
- 웹 흉내: 막대 아래쪽 경계에 흐림+투명도 줄어드는 그라데이션 마스크(우리 해석). regular 유리는 "Scroll edge effects further enhance legibility by blurring and reducing the opacity of background content."

### 2-6. 큰 판은 더 불투명
> "Liquid Glass appears more opaque in larger elements like sidebars to preserve legibility over complex backgrounds"
- 작은 것(탭바·툴바): 밝음/어둠 사이를 내용 따라 바꿈. 큰 것(사이드바): 더 불투명하게.
- 일반 재질도 같음: "Thicker materials, which are more opaque, can provide better contrast for text"; 얇은 재질은 뒤를 보여 맥락 유지.
- 얇은 재질(thin·ultraThin) 위에 quaternary(가장 연한) 글자색 금지: "avoid using quaternary on top of the thin and ultraThin materials, because the contrast is too low."

### 2-7. 동심원 모서리(concentric)와 레이아웃
- 막대 안 버튼·입력칸·머리·바닥 모서리는 막대 모서리와 **동심원**. 직접 만든 것도 맞추기.
  > "By default, standard buttons, text fields, headers, and footers have corner radii that are concentric with bar corners. If you need to create a custom component, ensure that its corner radius is also concentric with the bar's corners." (toolbars)
- 웹 계산: 안쪽 반지름 = 바깥 반지름 − 안쪽 여백(우리 해석, 원문 공식 없음).
- 막대 기호엔 테두리(동그라미 테두리) 빼기 — 막대가 이미 담는 그릇.
  > "Borders (like outlined circle symbols) aren't necessary because the section provides a visible container" (toolbars)

### 2-8. 접근성 설정 대응
- 유리 모습은 사용자 설정(투명도 줄이기·대비 높이기)에 따라 바뀜.
  > "…or turn on accessibility settings that reduce transparency or increase contrast in the interface." (materials)
- 한 가지 모드만 내도 밝은/어두운 색 둘 다 준비(유리 적응용).
  > "Even if your app ships in a single appearance mode, provide both light and dark colors to support Liquid Glass adaptivity" (color)
- 대비 높이기 켜면 색 차이가 "far more apparent" 해야 함 → 사용자 지정 색마다 고대비 변형.
- 다크 모드 + 대비 높이기 + 투명도 줄이기 각각·함께 시험(dark-mode).
- 웹 흉내: `prefers-reduced-transparency: reduce` → 유리를 불투명 재질로, `prefers-contrast: more` → 테두리·글자 대비 올리기, `prefers-reduced-motion` → 유리 출렁임 끄기(CSS 매핑은 우리 해석).
- 움직임: 유리 반응은 손가락 터치에서 강하고 트랙패드에선 약함. "produces a more subdued effect when a person interacts using a trackpad." (motion) → PC(마우스)에선 누름 효과를 약하게.

---

## 3. 컴포넌트별 규칙

### 3-1. 탭바 (폰 아래)
- 해야: 이동용으로만. 모든 구역에서 보이게. 익숙한 SF Symbols, **채움(fill) 기호** 선호. 빈 구역은 왜 비었는지 설명.
- 하지 말 것: 행동 버튼 넣기, 탭 숨기기(모달이 덮을 때만 예외), 탭 끄기·숨기기, 넘침(More) 탭, 바탕과 비슷한 라벨색.
- 배지: 빨간 타원+흰 글자(숫자나 !), 중요한 것만.
- 숫자: 사용자가 탭 고를 수 있으면 기본 **5개 이하**(iPadOS).
- iOS: 화면 아래에 떠 있고 유리 바탕. 맨 끝에 검색 탭 둘 수 있음.
- 원문: "Use a tab bar to support navigation, not to provide actions." / "Avoid overflow tabs." / "Don't disable or hide tab bar buttons, even when their content is unavailable."
- `부딪힘 A` 탭 라벨(1장 참고).

### 3-2. 사이드바 (태블릿·PC 왼쪽)
- 해야: 유리 층에 뜨게, 내용은 밑으로 이어지게. 익숙한 기호. 그룹 많으면 펼치기 컨트롤. 숨기기 허용.
- 하지 말 것: 기본으로 숨기기. 2단계 넘는 계층. 아이콘 색 남발(고정색은 의미 있을 때 조금만). 아래쪽 끝에 중요한 정보·행동(macOS).
- 숫자: 계층 **최대 2단계**.
- 폰처럼 좁으면 탭바가 먼저: "Consider using a tab bar first."
- 원문: "In general, show no more than two levels of hierarchy in a sidebar." / "Avoid hiding the sidebar by default to ensure that it remains discoverable."

### 3-3. 툴바 / 머리 막대
- 해야: 화면마다 쓸모 있는 제목. 표준 뒤로·닫기 **기호**. 글자 대신 기호(편집처럼 기호가 애매한 것만 글자). 주 행동 하나는 오른쪽 끝 `.prominent`. 그룹은 기능·빈도로 묶기. iOS는 큰 제목 → 스크롤 시 작은 제목.
- 하지 말 것: 너무 많이 넣기. 앱 이름을 제목으로. "뒤로"·"닫기" 글자 버튼. 기호 버튼 옆에 글자 버튼 바짝(고정 간격 넣기). 막대 배경·색 입힌 컨트롤 남발. 넘침 메뉴를 직접 만들기·처음부터 넘치는 배치.
- 숫자: 제목 **15자 미만**, 그룹 **최대 3개**, 주 행동 **1개**.
- 배치: 왼쪽 = 뒤로·사이드바 열기·제목 / 가운데 = 자주 쓰는 컨트롤 / 오른쪽 = 늘 보여야 할 것·검색·More·주 행동(Done).
- 원문: "keep the title under 15 characters long" / "In general, aim for a maximum of three." / "don't use a text label that says Back or Close."

### 3-4. 버튼
- 해야: 누름 상태 꼭. 가장 가능성 높은 행동 하나에 강조 스타일. 선택지 사이 구분은 크기가 아니라 **스타일**로. 익숙한 행동엔 익숙한 아이콘. 글자는 동사로 시작("Add to Cart"). 오래 걸리면 버튼 안에 진행 표시+바뀐 라벨("Checkout"→"Checking out…").
- 역할: 보통·주(primary, 강조색)·취소·파괴(빨강). 파괴 행동은 주 역할 금지.
- 하지 말 것: 강조 버튼 많이. 크기 다른 버튼 나란히. 파괴 버튼에 primary. 바탕과 같은 색 라벨.
- 숫자: 누르는 영역 **최소 44×44pt**. 강조 버튼 화면당 **1~2개**. (macOS 이미지 버튼 가장자리 여백 약 10px)
- 원문: "a button needs a hit region of at least 44x44 pt" / "Always include a press state for a custom button." / "Don't assign the primary role to a button that performs a destructive action"

### 3-5. 검색칸
- 해야: 무엇을 찾는지 알려 주는 안내 글. 입력하는 대로 바로 검색. 최근 검색·추천어. 관련도 높은 결과 먼저, 묶어 보여주기. 넓은 범위 기본 → 좁히기(scope bar·token).
- 위치(iOS): 탭바의 검색 탭 / 아래·위 툴바 / 내용 안. 자리 있으면 **아래**. 내용 안이면 목록 위, 스크롤 시 위 툴바에 고정 고려.
- 태블릿·PC: 툴바 오른쪽 끝이 흔한 자리. 사이드바 거르기는 사이드바 맨 위.
- 하지 말 것: 아이패드 화면 키보드만 있을 때 자동 포커스.
- 원문: "If possible, start search immediately when a person types." / "Place search at the bottom if there's room."

### 3-6. 입력칸
- 해야: 짧은 정보만(긴 글은 text view). 안내 글(placeholder) + **별도 라벨**(입력하면 안내 글이 사라지므로). 예상 길이에 맞는 폭. 여러 칸은 세로로, 일정 간격·폭. 알맞은 때 검사(이메일은 다음 칸 갈 때, 비밀번호·아이디는 넘어가기 전). 오른쪽 끝에 지우기 버튼(iOS). 왼쪽 끝은 용도, 오른쪽 끝은 추가 기능.
- 하지 말 것: 안내 글만 두고 라벨 없음. 비밀번호를 일반 칸에.
- 원문: "Because placeholder text disappears when people start typing, it can also be useful to include a separate label describing the field"

### 3-7. 세그먼트
- 해야: 밀접한 선택지(같은 화면 안 하위 보기 전환). 칸 폭 같게. 글자 **또는** 이미지 하나만. 라벨은 명사.
- 하지 말 것: 선택용과 행동용 섞기. 글자·이미지 섞기. 완전히 다른 구역 전환(그건 탭바).
- 숫자: 폰 **약 5개 이하**, 넓은 화면 **약 5~7개 이하**.
- 원문: "Aim for no more than about five to seven segments in a wide interface and no more than about five segments on iPhone."

### 3-8. 스위치(토글)
- 해야: 서로 반대되는 두 값. 켜짐/꺼짐 차이를 색만이 아니라 모양으로도. 기본 초록, 필요할 때만 강조색(꺼진 모습과 대비 충분히). 누르는 동안만 유리(materials 예외).
- 하지 말 것: 목록 행 **밖에서** 스위치(iOS) — 밖에선 토글처럼 동작하는 버튼. 목록 고르기에 스위치. 툴바에 스위치(macOS).
- 원문: "Use the switch toggle style only in a list row." / "Avoid relying solely on different colors to communicate state"

### 3-9. 슬라이더
- 해야: 왼쪽 최소·오른쪽 최대. 넓은 범위면 입력칸+스테퍼 함께. 값 바뀔 때 바로 결과 보여주기(macOS). 누르는 동안만 유리.
- 하지 말 것: 소리 크기 조절에 쓰기(iOS).
- 원문: "Use familiar slider directions."

### 3-10. 목록·표
- 해야: 글자는 목록으로. 항목 글 짧게. 선택 피드백 — 길 찾기 목록은 선택 행 계속 강조, 옵션 목록은 잠깐 강조 후 체크. 하위로 들어가면 disclosure indicator(›). 여러 열 표는 명사 머리, 끝 문장부호 없음. 잘림은 가운데 말줄임 고려.
- 하지 말 것: info 버튼으로 하위 이동. 오른쪽 끝 컨트롤이 있는 표에 색인(index).
- 원문: "Use an info button only to reveal more information about a row's content."

### 3-11. 메뉴 · 풀다운 · 팝업 · 컨텍스트 메뉴
- 공통(메뉴): 동사 라벨, 중요한 것 먼저, 관련 묶음은 구분선, 아이콘은 그룹 전체에 주거나 아예 없거나, 추가 입력 필요하면 말줄임(…), 쓸 수 없는 항목은 흐리게(메뉴 자체는 열리게). 하위 메뉴는 1단계.
- 풀다운(행동 목록): 버튼 행동과 직접 관련된 것만. 화면의 모든 행동을 하나에 숨기지 말 것. 파괴 항목은 빨강+확인.
- 팝업(서로 배타적 선택): 쓸모 있는 기본값, 열기 전에 내용 짐작 가능하게.
- 컨텍스트 메뉴(길게 누르기·오른쪽 클릭): 자주 쓰는 것만, 짧게, 쓸 수 없는 항목은 **숨김**(흐리게 아님), 파괴 항목은 맨 끝·빨강, 같은 항목은 본 화면에도 꼭 있기, 단축키 표시 안 함.
- iOS 메뉴 배치: small(위 줄 4개 기호만) / medium(위 줄 3개 기호+짧은 라벨) / large(기본, 전부 목록).
- 숫자: 풀다운 **최소 3개**. 컨텍스트 메뉴 그룹 **약 3개 이하**. 하위 메뉴 **1단계**, 하위 항목 **약 5개** 넘으면 새 메뉴 고려.
- 원문: "Always make context menu items available in the main interface, too." / "Hide unavailable menu items, don't dim them." / "listing a minimum of three items can help the interaction feel worthwhile."

### 3-12. 시트
- 해야: 짧은 작업. 한 번에 시트 하나. 취소는 위 툴바 **왼쪽**, 완료는 **오른쪽**. 완료가 있으면 취소(또는 뒤로)도. 크기 조절 시트엔 grabber. 아래로 쓸어 닫기 지원(저장 안 된 변경 있으면 액션 시트로 확인).
- 하지 말 것: 시트 위에 시트. 취소·완료·뒤로 셋 다 함께. 길고 복잡한 흐름(전체 화면 모달 고려).
- 숫자: detent — large(완전히 펼침), medium(약 절반).
- 원문: "Display only one sheet at a time from the main interface." / "Avoid showing all three buttons — Cancel, Done, and Back — together."

### 3-13. 알림창(alert)
- 해야: 꼭 필요할 때만. 제목은 무슨 일·왜를 구체적으로. 버튼은 1~2단어 동사("Delete", "Reply"). 기본 버튼은 줄 오른쪽·세로면 맨 위, 취소는 왼쪽·아래. 파괴 행동이면 "Cancel" 버튼 꼭.
- 하지 말 것: 정보만 주려고 띄우기. 앱 시작 때 띄우기. 흔하고 되돌릴 수 있는 삭제에 띄우기. "Error" 같은 쓸모없는 제목. OK(정보 알림만 예외), Yes/No. 버튼 설명하기. 스크롤되는 알림창. 동시에 두 개.
- 숫자: 버튼 **최대 3개**, 제목 **2줄 이하**.
- 원문: "Avoid using an alert merely to provide information." / "Avoid showing an alert when your app starts." / "Always use 'Cancel' to title a button that cancels the alert's action."

### 3-14. 팝오버
- 해야: 적은 정보·기능. 화살표는 연 요소를 가리키게, 연 요소를 가리지 않게. 자동으로 닫혀도 작업 저장. 크기 바뀌면 애니메이션.
- 하지 말 것: **폰(compact)에서 팝오버**(시트로). 여러 개·연쇄. 팝오버 위에 다른 화면(알림창만 예외). 너무 크게. 경고를 팝오버로.
- 원문: "Avoid displaying popovers in compact views." / "Show one popover at a time." / "Avoid using a popover to show a warning."

### 3-15. 액션 시트
- 해야: 사용자가 스스로 한 행동에 따른 선택지(알림창 아님, 메뉴 아님). 제목 한 줄. 메시지는 필요할 때만. 취소는 맨 아래. 파괴 버튼은 파괴 스타일로 **맨 위**.
- 하지 말 것: 남발. 스크롤되게.
- 원문: "Use an action sheet — not an alert — to offer choices related to an intentional action." / "Avoid letting an action sheet scroll."

### 3-16. 스크롤
- 해야: 스크롤 가능함이 보이게(가장자리에 일부 내용 걸치기). 탄성 동작. 필요할 때만 자동 스크롤(최소한으로).
- 하지 말 것: 같은 방향 스크롤 안에 같은 방향 스크롤(가로 안 세로는 괜찮음). 페이지 컨트롤과 같은 축 스크롤 표시 함께.
- 원문: "Avoid putting a scroll view inside another scroll view with the same orientation."

### 3-17. 진행 표시
- 해야: 가능하면 확정형(determinate, 막대·원 채움). 정확하게, 고른 속도. 계속 움직이게. 알 수 있게 되면 불확정 → 확정 막대로. 항상 같은 자리. 중단 가능하면 취소(손실 있으면 일시정지도). 당겨서 새로고침이 있어도 자동 갱신.
- 하지 말 것: 원형(스피너) → 막대로 바꾸기. "loading" 같은 막연한 설명. 멈춘 표시. 새로고침 제목에 방법 설명.
- 숫자 예: 5초에 90%, 나머지 10%에 5분 → 속이는 느낌.
- 원문: "When possible, use a determinate progress indicator." / "Don't switch from the circular style to the bar style."

### 3-18. 라벨
- 해야: 편집 안 하는 짧은 글. 시스템 글꼴. 중요도는 라벨색 4단계로: label(주) / secondary(부제·보충) / tertiary(쓸 수 없는 항목) / quaternary(워터마크). 오류 메시지 등 쓸모 있는 글은 선택·복사 가능하게.
- 원문: "Use system-provided label colors to communicate relative importance."

### 3-19. 펼치기 컨트롤
- 해야: 자세한 건 필요할 때까지 숨김, 자주 쓰는 건 위에 늘 보이게. 삼각형엔 무엇이 펼쳐지는지 라벨("Advanced Options"). 삼각형: 닫힘=안쪽(오른쪽)을 가리킴, 열림=아래. 펼치기 버튼: 닫힘=아래, 열림=위. 버튼은 펼쳐질 내용 가까이.
- 숫자: 펼치기 버튼 한 화면 **1개 이하**.
- 원문: "Use no more than one disclosure button in a single view."

### 3-20. 스플릿 뷰 (태블릿·PC)
- 해야: 상세로 이어지는 칸마다 현재 선택 계속 강조. 좁은 폭·중간 폭에서도 칸 사이 이동이 말이 되게. 칸 숨기기와 다시 여는 방법 여러 개(macOS).
- 하지 말 것: 폰 세로(compact)에서 여러 칸.
- 숫자: 칸 2개 또는 3개(iPadOS). 얇은 구분선 **1pt**(macOS).
- 원문: "persistently highlight the current selection in each pane that leads to the detail view."

### 3-21. 페이지 컨트롤 (점)
- 해야: 순서 있는 페이지에만. 가로 가운데·아래쪽. 기본 점 사용, 시스템이 색칠.
- 하지 말 것: 점 너무 많이. 점에 색. 특별 이미지 2종 넘게. 넘길 때마다 애니메이션(scrub 중).
- 배경: automatic(만질 때만) / prominent(주 이동 수단일 때만) / minimal(없음, scrub 지원 안 함).
- 숫자: 약 **10개** 넘으면 다른 배치(격자 등).
- 원문: "More than about 10 dots are hard to count at a glance."

### 3-22. 피커
- 해야: 중간~긴 목록. 예측 가능한 순서(가나다 등). 편집 중인 칸 가까이(화면 아래나 팝오버). 좁으면 compact 날짜 피커(강조색 버튼 → 모달).
- 하지 말 것: 피커 보여주려고 화면 바꾸기. 짧은 목록에 피커(풀다운으로). 아주 긴 목록에 피커(목록으로).
- 숫자: 분 목록 기본 60개(0~59), 간격은 60의 약수(예: 0·15·30·45). 카운트다운 최대 23시간 59분.
- 원문: "Avoid switching views to show a picker."

### 3-23. 스테퍼
- 해야: 값이 보이는 칸 옆에. 무엇을 바꾸는지 분명하게. 큰 변화 예상되면 입력칸과 함께.
- 원문: "Make the value that a stepper affects obvious."

---

## 4. 기본(foundations)

### 4-1. 레이아웃
- 중요한 것은 위·왼쪽(읽는 순서). 정렬로 훑기 쉽게, 들여쓰기로 계층. 관련 항목 묶기(여백·그릇 모양·구분선). 점진 공개(펼치기·메뉴·하위 화면).
- 조작과 내용 구분: 유리 + scroll edge effect(2장).
- 안전 영역·여백·가이드 지키기. 안전 영역 = 하드웨어·툴바·탭바·상태 막대가 덮지 않는 곳.
  > "Respecting the safe area is essential to make sure system UI and hardware features like the Dynamic Island don't obstruct content and controls."
- 크기 기준은 기기 종류가 아니라 **크기 등급**(compact/regular). 폭 바뀌어도 기능은 같게, 보이는 양만 바꾸기. 넓으면 탭바 → 사이드바 전환 고려.
  > "Don't change your app's functionality based on the space it occupies."
- 글자 크기 키우면 가로 배치 → 세로 쌓기, 행 높이 늘리기.
- macOS: 창 아래쪽 끝에 컨트롤·중요 정보 두지 않기.
- 동심원 모서리: 2-7.
- 원문에 iOS 여백 수치는 없음(tvOS 60/80pt, visionOS 버튼 중심 60pt 간격만 있음 — 우리와 무관).

### 4-2. 글자
- 숫자: iOS·iPadOS 기본 **17pt**, 최소 **11pt** / macOS 기본 **13pt**, 최소 **10pt**.
- 굵기: Regular·Medium·Semibold·Bold 선호, Ultralight·Thin·Light 피하기. 얇은 글꼴이면 권장보다 크게.
- 글꼴 종류 최소화. 크기 바뀌어도 계층 유지. 3줄 이상은 좁은 행간 금지.
- Dynamic Type: 모든 크기에서 배치가 버티게, 잘림 최소화, 큰 크기에서 쌓는 배치·열 줄이기, 의미 있는 아이콘도 함께 키우기. 글자 **최소 200%** 확대 가능하게(accessibility).
- iOS Dynamic Type 단계별 숫자: 받은 파일에서 빠짐(표 비어 있음).
- macOS 기본 글자 스타일(크기/줄높이 pt, PC 1400폭 참고용):

| 스타일 | 굵기 | 크기 | 줄높이 | 강조 굵기 |
|---|---|---|---|---|
| Large Title | Regular | 26 | 32 | Bold |
| Title 1 | Regular | 22 | 26 | Bold |
| Title 2 | Regular | 17 | 22 | Bold |
| Title 3 | Regular | 15 | 20 | Semibold |
| Headline | Bold | 13 | 16 | Heavy |
| Body | Regular | 13 | 16 | Semibold |
| Callout | Regular | 12 | 15 | Semibold |
| Subheadline | Regular | 11 | 14 | Semibold |
| Footnote | Regular | 10 | 13 | Semibold |
| Caption 1 | Regular | 10 | 13 | Medium |
| Caption 2 | Medium | 10 | 13 | Semibold |

- macOS 자간 예(크기 → pt): 11 → +0.06, 12 → 0, 13 → −0.08, 15 → −0.23, 17 → −0.43, 20 → −0.45, 22 → −0.26, 26 → +0.22, 28 → +0.38.

### 4-3. 아이콘 · SF Symbols
- 단순하고 알아보기 쉽게. 앱 전체 아이콘 크기·디테일·선 굵기·시점 통일. 아이콘 굵기 = 옆 글자 굵기. 비대칭은 광학 중앙 맞춤. 벡터(SVG). 대체 텍스트 필수.
- 표준 시스템 컴포넌트(툴바·탭바·버튼) 아이콘은 선택 상태 따로 안 만들어도 됨.
- 변형: 외곽선(outline) = 툴바·목록·글자 옆 / 채움(fill) = **iOS 탭바**, 스와이프 행동, 강조색 선택 표시.
  > "an iOS tab bar prefers the fill variant, whereas a toolbar takes the outline variant."
- 렌더링: monochrome / hierarchical / palette / multicolor. 시스템 색 쓰면 다크·대비 자동.
- 기호 애니메이션은 목적 있을 때만, 남발 금지.
- 표준 행동 기호(웹에서 같은 모양 아이콘 쓰기): 검색 `magnifyingglass`, 필터 `line.3.horizontal.decrease`, 추가 `plus`, 더보기 `ellipsis`, 공유 `square.and.arrow.up`, 삭제 `trash`, 완료 `checkmark`, 취소 `xmark`, 작성 `square.and.pencil`, 이름 바꾸기 `pencil`, 복사 `document.on.document`, 계정 `person.crop.circle`, 달력 `calendar`, 보관 `archivebox`, 첨부 `paperclip`, 되돌리기 `arrow.uturn.backward`.
- 원문: "Maintain visual consistency across all interface icons in your app."

### 4-4. 색
- 같은 색으로 다른 의미 금지. 색만으로 정보 전달 금지(글자·모양도). 밝음·어둠·고대비 모두에서 동작.
- 색값 하드코딩보다 의미 색(label, separator 등) 용도대로.
- iOS 바탕 색 계층: primary(전체) / secondary(묶음) / tertiary(묶음 안 묶음). 묶음 표는 grouped 세트.
- 색 번짐 바탕 쪽은 2-4·부딪힘 D 참고.
- 원문: "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information."

### 4-5. 다크 모드
- 앱 안 별도 밝기 설정 두지 않기(시스템 따르기). 두 모드 모두 보기 좋게, Auto 전환 중에도.
- 다크 색은 단순 반전 아님. 바탕은 어둡게, 앞 글자는 밝게.
- iOS: base(뒤, 어두움) / elevated(앞 — 팝오버·시트, 더 밝음).
- 흰 바탕 이미지는 살짝 어둡게.
- 숫자: 대비 **최소 4.5:1**, 사용자 지정 색은 특히 작은 글자에서 **7:1** 목표.
- 원문: "Avoid offering an app-specific appearance setting."

### 4-6. 접근성
- 대비(WCAG AA, Accessibility Inspector 기준):

| 글자 크기 | 굵기 | 최소 대비 |
|---|---|---|
| 17pt 이하 | 전부 | 4.5:1 |
| 18pt | 전부 | 3:1 |
| 전부 | Bold | 3:1 |

- 컨트롤 크기:

| 플랫폼 | 기본 | 최소 |
|---|---|---|
| iOS·iPadOS | 44×44pt | 28×28pt |
| macOS | 28×28pt | 20×20pt |

- 간격: 테두리 있는 요소 둘레 **약 12pt**, 테두리 없는 요소는 보이는 가장자리 둘레 **약 24pt**.
- 쓸기 등 제스처엔 화면 버튼 대안. 시간 지나면 사라지는 UI 최소화(명시적 닫기). 빠른·깜빡이는 애니메이션 조심. 키보드만으로 조작(Full Keyboard Access). VoiceOver 설명.
- 움직임 줄이기 켜면: 스프링 튕김 줄이기, 제스처 따라가기, z축 깊이 애니메이션 피하기, x·y·z 이동 → 페이드, 흐림 속·밖 애니메이션 피하기.
- 원문: "Consider spacing between controls as important as size."

### 4-7. 움직임
- 목적 있을 때만, 짧고 정확하게. 자주 하는 조작엔 움직임 넣지 않기. 애니메이션 끝날 때까지 기다리게 하지 않기(취소 가능). 움직임만으로 중요한 정보 전달 금지.
- 원문: "Add motion purposefully, supporting the experience without overshadowing it." / "Let people cancel motion."

### 4-8. 글쓰기 (버튼 이름·말투)
- 앱 말투 정하고 용어 목록 만들어 통일. 상황 따라 어조 바꾸기. 쉽고 짧은 말, 전문 용어 피하기 → **AI 처음 쓰는 비개발자**에 그대로 해당.
- 버튼·링크는 동사. 귀엽거나 재치 있는 라벨 금지("Send" > "Let's do it!"). "여기를 클릭" 금지.
- 여러 단계: 시작 "Get Started", 중간 "Continue"/"Next" 하나로 통일, 끝 "Done".
- "우리(we)" 쓰지 않기("Unable to load content"), 소유 대명사(내·당신의) 아끼기.
- 터치 기기에서 "클릭" 대신 "탭".
- 빈 화면엔 다음 할 일 + 버튼.
- 오류: 문제 바로 옆에, 탓하지 않고, 고치는 법("Choose a password with at least 8 characters"). "oops!" 금지. "Invalid name" 같은 기계적 문구 금지.
- 설정 라벨: 켜면 무엇이 되는지 설명. 설정 위치 설명 대신 바로 가는 버튼.
- 대문자 규칙(영어)은 요소별로 하나 정해 통일 — 한국어 시안에선 해당 적음.
- 원문: "Be action oriented." / "Avoid using we altogether"

---

## 5. 패턴

### 5-1. 로딩
- 되도록 빨리 뭔가 보여주기(자리표시 글·그림). 기다리는 동안 다른 일 가능하게. 길면 팁 보여주기. 오래 걸리면 진행 표시(시간 알면 확정형).
- 원문: "Show something as soon as possible."

### 5-2. 피드백
- 여러 방법(색·글·소리·진동)으로. 상태는 해당 항목 옆에 조용히. 알림창은 중요하고 행동할 수 있는 것만. 예상 못한 되돌릴 수 없는 손실만 경고(예상된 삭제는 경고 안 함). 중요한 완료만 확인. 안 되는 명령은 이유 알려주기.
- 원문: "Warn people when they initiate a task that can cause data loss that's unexpected and irreversible."

### 5-3. 온보딩
- 직접 해보며 배우게. 한 번에 몰아 가르치기보다 그 자리 팁. 꼭 필요하면 짧고 즐겁게, 외울 것 적게. 튜토리얼은 건너뛰기 가능, 다시 띄우지 않되 나중에 찾을 수 있게. 기기 사용법은 가르치지 않기. 설정·꾸미기는 나중으로, 좋은 기본값. 권한은 필요한 기능 처음 쓸 때(또는 온보딩에서 이유와 함께). 평가·결제 요청은 써 본 뒤.
- 원문: "Teach through interactivity." / "Postpone nonessential setup flows or customization steps."

### 5-4. 검색
- 검색이 중요하면 눈에 띄는 자리(아래 툴바 또는 검색 탭). 앱 전체를 한 곳에서. 현재 범위 보이게(안내 글·scope bar·제목). 최근 검색·추천. 검색 기록 보이면 지우는 방법.
- 원문: "Aim to make your app's content searchable through a single location."

### 5-5. 입력
- 시스템에서 얻을 수 있는 건 묻지 않기. 예시 안내 글("username@company.com")·라벨·합리적 기본값. 비밀번호 칸 미리 채우지 않기. 타이핑보다 고르기(피커·메뉴). 붙여넣기·끌어놓기. 입력 즉시 검사. 필수 값 입력 전엔 다음/계속 버튼 비활성.
- 원문: "When possible, offer choices instead of requiring text entry."

### 5-6. 모달
- 분명한 이득 있을 때만. 짧고 단순하게. 모달 안에 앱 같은 계층 만들지 않기. 닫는 방법 분명하게(iOS: 위 툴바 버튼 또는 아래로 쓸기). 사용자 내용 잃을 수 있으면 확인(저장 선택 있는 액션 시트). 제목으로 작업 이름. 모달 위에 모달 금지, 알림창 동시 2개 금지.
- 원문: "Always give people an obvious way to dismiss a modal view."

### 5-7. 설정
- 좋은 기본값, 설정 수 최소. 작업별 옵션은 그 화면에서(거르기·정렬·보이기). 시스템 설정(다크 모드·접근성 등)을 앱 안에 중복 금지. 단축키 Command-Comma(,)로 설정 열기. macOS는 설정 버튼을 툴바에 두지 않기.
- 원문: "Minimize the number of settings you offer."

### 5-8. 알림(notification)
- 보내기 전 권한. 중요도 4단계: Passive / Active(기본) / Time Sensitive / Critical. 긴급도를 정확히. Time Sensitive는 지금 또는 **1시간 안** 일만, 마케팅에 절대 금지. 마케팅 알림은 명시적 동의. 앱 안 알림 설정 화면 필수.
- 원문: "Build trust by accurately representing the urgency of each notification."

---

## 6. 우리 시안에서 지금 어길 가능성이 큰 것 (체크리스트)

- [ ] 1. **내용 층 유리**: 카드·목록·바탕·카드 안 버튼에 blur 유리를 썼는가 → 일반 재질로. (예외: 스위치·슬라이더 누르는 동안만) — `부딪힘 B`
- [ ] 2. **강조 남발**: 한 화면에 파란 유리(강조) 버튼이 3개 이상인가 → 1~2개. — `부딪힘 C`
- [ ] 3. **누르는 영역 44 미만**: 탭바 아이콘·머리 막대 기호·닫기 X·목록 오른쪽 아이콘·스테퍼가 44×44pt보다 작은가(최소 28). 요소 둘레 간격 12/24pt.
- [ ] 4. **탭바 라벨 없음 보완**: 아이콘이 fill 표준 모양인가, aria-label 있는가, 선택 상태가 색만이 아닌 모양으로도 구분되는가. — `부딪힘 A`
- [ ] 5. **넘침·숨김 탭**: 폰 390폭에서 탭이 다 안 들어가 More(넘침) 탭이 생기는가(원문 숫자는 iPadOS 사용자 지정 기본 5개 이하뿐), 상세 화면에서 탭바를 숨기는가, 쓸 수 없는 탭을 흐리게/숨기는가.
- [ ] 6. **탭바에 행동 버튼**: "새 업무 +" 같은 행동을 탭으로 넣었는가 → 툴바·떠 있는 버튼으로.
- [ ] 7. **막대 위 색 글자**: 탭바·머리 막대 기호/글자를 파랑 등 색으로 칠했거나 번짐 바탕과 비슷한 색인가 → 단색. 선택 탭 색이 번짐 색과 충분히 다른가. — `부딪힘 D`
- [ ] 8. **막대 밑 반투명 띠**: 머리 막대 밑에 단색/반투명 바탕을 깔았는가 → 유리 + scroll edge effect(한 화면 1개). 바탕 번짐이 막대·사이드바 밑까지 깔려 있는가.
- [ ] 9. **동심원 모서리**: 막대 안 버튼·검색칸 반지름이 막대 반지름과 동심원인가(바깥 − 여백).
- [ ] 10. **폰에서 팝오버**: 390폭에서 팝오버를 띄우는가 → 시트로.
- [ ] 11. **시트 버튼**: 취소 왼쪽·완료 오른쪽인가, 완료만 있고 취소 없음 / 셋 다 있음은 아닌가, 시트 위 시트는 없는가, grabber·아래로 쓸어 닫기 있는가.
- [ ] 12. **스위치 위치**: 목록 행 밖(카드 머리·툴바)에 스위치를 두었는가 → 행 안으로, 밖이면 토글 버튼.
- [ ] 13. **알림창 남용**: 앱 시작 알림창, 정보만 주는 알림창, 흔한 삭제마다 확인창, "확인/OK"·"예/아니오" 버튼, "오류" 제목이 있는가.
- [ ] 14. **글자 크기·대비**: 본문 17pt(PC 13pt) 기준, 11pt(PC 10pt) 미만 글자, Light/Thin 굵기, 유리 위 연한 회색 글자가 4.5:1 미만인가.
- [ ] 15. **접근성 설정**: `prefers-reduced-transparency`·`prefers-contrast`·`prefers-reduced-motion`·다크 모드에서 유리가 불투명/고대비/정지로 바뀌는가, 앱 안에 따로 밝기 설정 토글을 두지 않았는가.
- [ ] (덤) 세그먼트 폰 5개 초과·글자/아이콘 섞음, 머리 막대 제목 15자 이상·앱 이름 제목, "뒤로"·"닫기" 글자 버튼, 원형 스피너가 막대로 바뀜, "로딩 중…" 같은 막연한 문구, 빈 화면에 다음 할 일 버튼 없음.
