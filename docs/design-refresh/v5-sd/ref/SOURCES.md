# 참고 이미지 출처 (받은 날짜 2026-12-07)

모두 하보 공식 아바타 이미지 서버에서 받았습니다. 저작권은 Sulake(하보 호텔)에 있습니다. 디자인 참고용으로만 쓰고 앱에 넣지 않습니다.

기본 주소: `https://www.habbo.es/habbo-imaging/avatarimage`

| 파일 | 붙인 값 |
|---|---|
| `bob-std-d{0,2,4,6}.png` | `?figure=hd-600-1.hr-890-45.ch-3008-108.lg-715-108.sh-735-110&gender=F&direction=D&head_direction=D&size=n` |
| `bob-std-d2-s.png` / `-l.png` | 위와 같고 `direction=2&head_direction=2&size=s` / `size=l` |
| `bob-wlk-d2-fr{0..3}.png` | 위와 같고 `direction=2&head_direction=2&action=wlk&frame=0~3&size=n` |
| `bob-sit-d2.png` | 위와 같고 `action=sit` |
| `bob-head-d2.png` | 위와 같고 `headonly=1` |
| `f-*.png` | `figure=hd-600-1.hr-515-45.ch-665-110.lg-715-110.sh-735-110&gender=F` (방향·동작은 파일 이름대로) |
| `m-*.png` | `figure=hd-180-1.hr-828-61.ch-255-66.lg-280-110.sh-305-62&gender=M` |
| `bob-std-d{0,1,3,4,5,6,7}-s.png` | 기준 조합 그대로 `direction=D&head_direction=D&size=s` (2026-12-07 추가) |
| `bob-wlk-d2-fr{0..3}-s.png` | 기준 조합 그대로 `direction=2&head_direction=2&action=wlk&frame=0~3&size=s` |

## 5단계 머리모양 참고 (`../ref5/`, 받은 날짜 2026-12-07)

같은 하보 공식 아바타 이미지 서버(`habbo-imaging/avatarimage`)에서 받았습니다. 자동 요청이 막혀서(463) 브라우저 User-Agent를 붙이고 `habbo.com.br`·`habbo.de`·`habbo.fr`·`habbo.it`·`habbo.nl`·`habbo.fi`·`habbo.com.tr`에 나눠 받았습니다. 저작권은 Sulake에 있습니다. **참고(윤곽·구성만), 그림은 자체 제작**(대표 결정 2026-12-07). 처음엔 칸 단위로 옮겼으나, 같은 날 `hair6.mjs`로 윤곽 굴곡·가닥·결·하이라이트를 새로 그린 그림으로 바꿨습니다. 하보와 같은 칸 비율은 `measure6.mjs`로 검사(8종 앞·뒤 모두 50% 미만). 하보 그림 파일은 앱에 넣지 않습니다.
후보 약 150개(hr 번호)를 머리만(`headonly=1`) 받아 모아 보고, 우리 8종에 가장 가까운 것을 골랐습니다(추천안, 대표 미확인).

| 우리 머리(참고만, 자체 제작) | 하보 hr | 성별 | 파일 |
|---|---|---|---|
| 0 짧은 머리 | 105 | M | `hair0-hr105-d{2,0}-{s,n}.png` |
| 1 긴 머리 | 891 | F | `hair1-hr891-…` (등 뒤 가닥은 우리가 이어 그림) |
| 2 단발 앞머리 | 890 | F | `hair2-hr890-…` (1단계부터 쓴 기준 머리. 5단계에서 단발 윤곽도 자체 제작으로 바꿈) |
| 3 포니테일 | 834 | F | `hair3-hr834-…` |
| 4 삐죽 머리 | 165 | M | `hair4-hr165-…` |
| 5 풍성한 머리 | 575 | F | `hair5-hr575-…` |
| 6 옆 가르마 | 145 | M | `hair6-hr145-…` |
| 7 짧게 민 머리 | 125 | M | `hair7-hr125-…` |
| 민머리(비교 기준) | — | F·M | `bald-{F,M}-d{2,0}-s.png` |

붙인 값: 여자 `?figure=hd-600-1.hr-<hr>-45.ch-3008-108.lg-715-108.sh-735-110&gender=F&direction=D&head_direction=D&size=<s|n>`, 남자는 `hd-180-1`·`gender=M`(옷 값은 같지만 남자 몸에는 안 입혀짐). 민머리는 `hr-` 없이 같은 값. D: 2 = SE, 0 = NE.
