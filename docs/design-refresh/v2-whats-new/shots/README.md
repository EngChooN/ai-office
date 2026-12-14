# 1.0 → 2.0 첫 실행·전후 사진 (2단계, 오큐에이, 2026-12-13)

**전후 사진(`before-1.0-*`·`after-2.0-*` 중 `pc`·`phone`)**: 1.10.1(`main` 7bc12f94)과 2.0(`origin/v2` c9edd9a4)의 "가상 회사 미리보기"(`demo=ko`)를 각각 빌드해 같은 화면을 찍었습니다. 가상 데이터라 개인 정보 없음. PC는 1400×885, 폰은 390×844(2배). 라이트 모드.
**`real` 사진과 `first-run-*`**: 임시 데이터 폴더로 띄운 **실제 데스크톱 앱 창**(Electron, 직원 외부 연결 막음, 창 크기 약 1360폭 2배)입니다. 직원이 없는 새 데이터라 화면이 비어 있습니다.

## 첫 실행에 뜬 것 (1.10.1 데이터 폴더 → 같은 폴더로 2.0)
순서대로:
1. **1.10.1 새 설치 첫 실행**: "AI Office에 오신 걸 환영해요" 시작 마법사(`first-run-1.0-welcome-wizard-pc.png`). 건너뛰면 안내 띠("안내는 설정 › 안내에서…")만 뜨고 `office:lastSeenVersion=1.10.1`이 적힘.
2. **2.0(v2 그대로, 버전 1.10.1)으로 같은 폴더를 켬**: **아무 창도 안 뜸.** 첫 화면이 곧바로 '오늘의 업무'(`first-run-2.0-no-window-when-same-version-pc.png`). 본 버전과 같아서 정상입니다. 테마 저장값은 `lavender` → `classic` 스킨으로 저절로 바뀜.
3. **2.0이지만 버전 2.0.0 + 변경 기록에 임시 2.0.0 항목(커밋 안 함)**: 켜자마자 **'업데이트 소식' 창 하나**("2.0.0에서 새로워진 점", 위에 PC·폰 '첫 화면' 작은 그림, 임시 항목 1개, [바뀐 점 모두 보기] [전체 업데이트 이력] [시작하기])(`first-run-2.0-whatsnew-pc.png`). [시작하기]를 누르면 `lastSeenVersion=2.0.0`이 적히고 다시 켜도 안 뜸. 다른 창은 같이 안 뜸(힌트·둘러보기·레벨 개편 안내 없음).

## 문제점 (확인한 것)
- **변경 기록(CHANGELOG)에 2.0 항목이 없으면 창이 안 뜸**: 버전만 올리면 위 2번처럼 조용히 넘어감(기획서 위험 확인됨).
- **바뀐 점 5가지 중 ⑤는 실제 화면과 다름**: 2.0 설정에도 **'자리 비울 때 자동 승인'(시간 지정)이 그대로 있고 '완전 자율' 체크박스가 그 안에 있음**(`after-2.0-real-autoapprove-pc.png`). 1.0도 같은 메뉴가 있음(`before-1.0-real-settings-ai-pc.png`). 문구 "자동 승인이 없어지고 완전 자율만 남았어요"는 사실이 아님. 바뀐 건 결재 카드 문구·위치 정도.
- **③ 색 테마**: 2.0 설정은 라이트·다크(화면 모드) + **'화면 테마: 기존 / 도트 게임'** 두 가지로 돼 있음("라이트·다크 둘만"은 부정확). 1.0의 색 10종 선택은 없음.
- 실제 앱 2.0 첫 화면 위쪽 알약이 "2명 일하는 중"인데 직원이 없고 '일하는 중 0'으로 안 맞음(1.0도 직원 수 10이 사무실에 보였음). 새 데이터에서 본 것이라 원인은 확인 못 함.
- 폰 앱은 PC와 같은 화면 코드(`mobile/main.tsx` → `main` → `App`)를 써서 소식 창이 뜰 것으로 **추정**(화면은 못 봄: 미리보기는 본 버전을 미리 적어 둠).
- 한국어만 확인. 소식 창은 임시 항목이라 실제 문구가 아님.

## 파일 (전·후 나란히)
### ① 첫 화면
- `before-1.0-pc-1-home.png` / `after-2.0-pc-1-home.png` — PC: 사무실 지도 → 오늘의 업무
- `before-1.0-phone-1-home.png` / `after-2.0-phone-1-home.png` — 폰: 사무실 탭 → 오늘 탭
- `before-1.0-real-home-office-pc.png` — 실제 앱 1.0 첫 화면(사무실)
### ② 사무실 위치
- `after-2.0-pc-2-more-menu.png` — PC 더보기 펼친 모습(사무실 보기·직원·조직·일정…) (1.0은 위 ①의 왼쪽 메뉴 '사무실')
- `after-2.0-pc-2-office-via-more.png` — 더보기 › 사무실 보기로 들어간 사무실 화면
- `before-1.0-phone-2-more.png` / `after-2.0-phone-2-more.png` — 폰 더보기 시트(1.0은 사무실이 아래 탭, 2.0은 시트 안)
- `after-2.0-real-more-menu-pc.png` — 실제 앱 2.0 더보기
### ③ 색 테마
- `before-1.0-pc-3-settings-theme.png` / `after-2.0-pc-3-settings.png` — PC 설정
- `before-1.0-phone-3-settings.png` / `after-2.0-phone-3-settings.png` — 폰 설정
- `before-1.0-real-settings-theme-pc.png` / `after-2.0-real-settings-pc.png` — 실제 앱 설정
### ④ 메뉴·비서
- `before-1.0-pc-4-secretary.png` / `after-2.0-pc-4-secretary.png` — PC 비서 화면(메뉴 구성은 왼쪽 막대 비교)
- `before-1.0-phone-4-secretary.png` / `after-2.0-phone-4-secretary.png` — 폰 비서(1.0·2.0 모두 위쪽 ✨로 진입)
### ⑤ 결재·자동 승인
- `before-1.0-pc-5-approvals.png` / `after-2.0-pc-5-approvals.png` — PC 결재함
- `before-1.0-phone-5-approvals.png` / `after-2.0-phone-5-approvals.png` — 폰 결재함(1.0 사진에 '처음 한 번만 보여요' 힌트가 남아 있음)
- `before-1.0-pc-5-settings-ai-approval.png` — 1.0 설정 AI·업무(미리보기)
- `before-1.0-real-settings-ai-pc.png` / `after-2.0-real-autoapprove-pc.png` — 실제 앱의 자동 승인·완전 자율 설정
### 첫 실행
- `first-run-1.0-welcome-wizard-pc.png`, `first-run-2.0-no-window-when-same-version-pc.png`, `first-run-2.0-whatsnew-pc.png`

## 확인 못 한 것
- 1.0 사용 중 데이터가 쌓인 실제 계정의 업그레이드(새 폴더에서만 봄), 폰 실제 소식 창, 다크 모드 전후, 영어·일본어·중국어.
- 1.0 폰 결재함·2.0 폰 비서 사진에 앱 힌트 말풍선·알림 띠가 일부 남음.
