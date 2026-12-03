# QA 결과 (채운 화면 눌러 보기)

작성: 오큐에이 · 2026-12-04 · 대상 커밋 `bde45ec1` · Playwright(헤드리스 크롬)

## 판정: 일부 통과 (자동 검사 0건 / 폰 글자·누르는 칸 기준은 미달 / 가림 있음)

## 통과
| 항목 | 근거 |
|---|---|
| `node check.mjs a` | 807칸 문제 0건 |
| 큰 묶음 8개가 화면에 있음 | 퇴사(staff-panel/menu, dlg-hire/retire), 새 업무 '할 일에 넣기·맡기고 시작'(dlg-work/new), 꾸미기 옮기기·돌리기·치우기와 확대·축소 버튼(office/decor-edit), 칭호(shop/titles), 도감·코인 내역(shop), 색 테마·업무 모드(settings/cat-general), 기기 추가 1~3단계(dlg-system/device-step1~3), 데모데이(shell/demoday-live), 참고 문서 편집(dlg-knowhow/knowledge-edit) |
| 어긋난 6곳 | '빠른 비서'·'찾기·비서에게 묻기', 빠른 대화 '임시 직원', 단체방 '여러 직원이 함께', '이 PC의 다른 프로그램', '다음 레벨까지 끝낸 업무' 모두 화면에서 확인 |
| desktop 페이지 | 메뉴바·모든 일 멈추기·중복 실행·바탕화면 비서·알림 칸 있음. 건물 'Lv.4 작은 사무실' 확인 |
| '고급'·'자세히' 열기 | 폰에서 눌러서 열린 것 55/78, 가림 때문에 못 누른 것 포함 스크립트로 열면 토스트 칸 10/10 열림. 열어도 가로 넘침 0 |
| 일하는 방식 카드 | staff-tools/work-style에서 '이어 하기' 확인 |

## 안 맞는 것 (이디자·정리드에게 넘김)
1. **폰 글자 16px 미달**: 폰(390) 538칸 중 266칸에 16px 미만 글자(12~15px). 29개 화면 거의 전부(오늘 '4'·보조 설명 12px, 탭 숫자 15px 등). 기준 '폰 16px'은 아직 안 지켜짐.
2. **누르는 칸 48px 미달(폰)**: report 6칸 40px, onboarding/account-banner 40px, dlg-hire/step3 20px('팀 고르기'·'지침 쓰기'), dlg-work/new·new-detail 24px, dlg-knowhow/tool-list 24px.
3. **알림창이 조작칸을 가림(폰)**: 13칸 — today/error, office/error, inbox/done, board/done, secretary/error, results/done·error, report/done, payroll/done, knowledge/error, updates/done, dlg-hire/market·market-fail. 실제 클릭으로는 접기 16곳이 안 눌림(알림창 때문).
4. **화면에서 못 찾은 문구**: '자동 실행'(설정), '/ 명령'은 chat/'AI 명령 · 기본 명령'으로만 있음, '터미널에서 이어 하기'는 문구 '이어 하기'로만 있음. 문구가 바뀐 것인지 빠진 것인지 확인 필요(명세와 대조 안 함).
5. **대조표 개수**: 요약 '사라짐(b)' 182인데 표에서 센 줄은 186(머리글·합계 줄이 섞였을 수 있음, 추정). '아직 안 그림'은 7줄(안내 8건과 1건 차이).

## 확인 못 함
- 대조표 줄별 일대일 대조(전체 303건 중 바뀐 줄)는 문구 샘플로만 봄. '확대·축소'는 버튼 존재만 확인, 동작 안 눌러 봄.
- 폰 키보드·실제 터치·실제 앱. '자동 실행'은 못 찾음(위 4).
- 이디자 눈 확인 대상: 새 화면 36칸과 desktop 11칸의 모양·균형.

## 이디자에게 넘길 목록
폰 글자 16px 미달(위 1), 48px 미달 칸(위 2), 알림창 가림(위 3), 퇴사 확인 창, 새 업무 창, 꾸미기 도구, 칭호·도감, 기기 추가 1~3단계, desktop 메뉴바·알림·바탕화면 비서.

증거 사진: `qa-fill-screens.png` (desktop 메뉴바 칸, PC 1400폭)
