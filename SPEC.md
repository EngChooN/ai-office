# AI Office — SPEC

> 결정된 사항만 적는다. 미정은 "열린 질문"에 둔다.

## 1. 한 줄 정의
내 AI 세션들(Claude Code·Codex, 곧 Claude 직원·GPT 직원)을 **직원**으로 삼아, 하나의 사무실처럼 보고·부리고·관리하는 데스크톱 앱.

## 2. 결정 사항 (2026-10-20)
| 항목 | 결정 |
|---|---|
| 사용자 | 나 혼자 (내 맥의 내 세션) |
| 앱 형태 | Electron 데스크톱 |
| 화면 | 2D 사무실 맵 ↔ 대시보드 전환 (기본 맵) |
| UI 프레임워크 | React |
| 맵 렌더링 | Phaser (타일맵·캐릭터 이동) |
| Claude Code 연동 | 하이브리드 — 고용한 직원은 Agent SDK로 직접 구동, 밖에서 띄운 세션은 hooks + `~/.claude`로 관찰해 "외부 직원"으로 표시 |
| 저장소 | SQLite (로컬 파일 DB) |
| 0.1 범위 | 상태 보기 · 알림 · 지시하기 · 직원 고용 |
| 빌드 도구 | Electron Forge + Vite 플러그인 (패키징·서명도 Forge) |
| 상태관리 | Zustand (Phaser 씬에서도 store 직접 구독·수정) |
| 스타일링 | Tailwind + shadcn/ui |
| 맵 에셋 | AI 생성 스프라이트 + 리터칭 — 현재는 코드로 그린 밝은 탑다운 픽셀아트(외곽선 캐릭터 24종 × 앉기 5·서기 4 프레임, 가구 15종), 이미지 생성 에셋은 같은 텍스처 키로 교체 |
| 맵 레이아웃 | 왼쪽 업무 구역(팀별 칸막이 자리 4열) + 오른쪽 회의실·휴게실. 일하면 자리, 쉬면 휴게실, 회의면 회의실로 걸어간다 |
| 이력 관리 | git 없음 (폴더만) |

## 3. 기능 목록

### 3-1. 0.1 (1차)
- **상태 보기**: 직원별 작업 중/막힘/완료/대기, 맵에서는 캐릭터 애니메이션(타이핑·졸음·손 들기)
- **알림 받기**: 권한 요청·질문·완료 시 "직원이 손 든다" + OS 알림
- **지시하기**: 직원에게 메시지 전송, 권한 승인/거절
- **직원 고용**: 역할·이름·아바타·모델·프롬프트·작업 폴더를 정해 SDK 세션 생성 (`.claude/agents` 정의 불러오기)
- **기록 보기**: 직원별 업무 기록(날짜와 상관없이 최근부터, 위로 올리면 이전 기록)·오늘 토큰 사용량

### 3-2. 이후 로드맵 (선택된 아이디어, 순서 미정)
- 인사·조직: 부서/팀 배치(프로젝트별 방), 팀장 에이전트(일 쪼개서 분배·취합), 직원 프로필·성장(누적 실적·레벨)
- 업무 흐름: 결재함(승인 모아 처리), 업무 보드(칸반 → 직원에게 드래그 배정), 회의실(여러 직원 토론), 출퇴근·예약 업무(아침 브리핑·예약 실행·퇴근 보고)
- 분위기·관리: 급여 명세서(토큰·비용, 예산 경고), 통합 타임라인/보고서, 사무실 단체방(채팅체 보고 피드), 사무실 꾸미기(가구·테마·낮밤)

## 4. 0.1 구현 (2026-10-20 완료)
| 단계 | 결과 |
|---|---|
| 1. 연동 스파이크 | SDK·레지스트리·hooks 검증 → docs/spike-integration.md |
| 2. 앱 뼈대 | Forge+Vite+React+TS, Tailwind4/shadcn, Zustand, `node:sqlite`(네이티브 빌드 불필요), IPC |
| 3. 대시보드 | 고용/외부 직원 카드(긴급순), 상세 패널(결재·지시·중단·오늘 한 일·토큰/비용), OS 알림, 상단 "확인 필요" 버튼 0.10.1: 직원 카드 테두리·바탕이 상태색(`StaffCard.tsx`), 카드 미니 뷰는 칸 비율대로 넓게 그림(`officeStage.ts` 슬롯 최대 4:1·COLS 2, `LiveMiniView.tsx` ResizeObserver) |
| 4. 직원 고용 | 생김새·이름·작업 폴더·직무(프리셋/`.claude/agents` 불러오기)·모델·결재 방식·업무 지침, 퇴사 |
| 5. 사무실 맵 | 책상 그리드, 자세(타이핑/손 들기/졸음), 모니터 켜짐, 확인 필요 `!`, 말풍선, 클릭 선택, 새 직원 문에서 입장 |
| 6. 기록 | 고용 직원은 DB 로그·턴별 비용 차액, 외부 직원은 트랜스크립트에서 지시·보고·토큰 집계 |

### 동작 규칙
- 결재: SDK `canUseTool`이 앱 승인까지 대기. "모두 결재" = default 모드, "수정은 자율" = acceptEdits
- 비용: SDK `result.total_cost_usd`/`modelUsage`는 query 누적값 → 직전 값과의 차액만 저장. 재시작 후 같은 세션을 `resume`으로 이어받음
- 외부 직원 hooks: 기본 꺼짐. 상단 "외부 직원 알림"에서 사용자가 켜면 `~/.claude/settings.json`에 hooks 5개 추가(백업 `settings.json.claude-office.bak`), 이벤트는 127.0.0.1:47823으로만 전송

### 0.1의 한계
- 외부 직원에게는 지시·결재 불가(보기 전용)
- 패키징(dmg/zip) 미검증 — Agent SDK를 external로 두므로 패키지에 node_modules 포함 설정 필요
- 외부 직원 비용은 계산하지 않음(토큰만)

## 5. 0.2 구현 (2026-10-20 완료) — 그래픽 개편 + 로드맵 전체
| 기능 | 동작 |
|---|---|
| 그래픽 | (0.2.1) 방향별 스프라이트(정면·뒤·옆), 의자 3종(앉은·빈·뒤), 걷기 4프레임·깜빡임·숨쉬기·zzz·이모트. 참고 이미지(밝은 탑다운 오피스) 톤: 타일 바닥·벽(창문·시계·액자·TV·화이트보드), 칸막이·의자·책상, 원목 휴게실(소파·탁자·자판기·정수기·책장). 줌 최대 1.25 |
| 휴게실 | 대기 직원은 자리에서 일어나 휴게실로 걸어가 돌아다니고, 가까운 둘이 수다 말풍선. 일이 오면 자리로 복귀. 소파에선 꾸벅꾸벅 |
| 마우스오버 | 이름·상태·활동·폴더·레벨 정보창, 오른쪽 위 현황판(HUD) |
| 팀(부서) | 조직도에서 팀 생성·이동·팀장 임명. 맵은 팀별 구역, 외부 직원은 프로젝트 폴더별 가상 팀 |
| 팀장 위임 | 직원 세션에 사무실 MCP(`team`·`delegate`·`add_task`, 결재 없이 허용). 팀원이 끝내면 `[팀원 보고]`가 팀장에게 자동 전달. 팀원이 일하는 중이면 `delegate`의 `interrupt`로 끼어든다(`continue`: 멈추고 새 지시 먼저·카드는 이어 감, `replace`: 하던 일 버림·카드는 할 일로, 비우면 줄 섬, 결재 없이 양쪽 기록에 남김, 다른 PC 직원은 줄 세움) |
| 업무 보드 | 할 일→진행 중→검토→완료. 담당자 고르면 지시가 나가고, 보고 오면 검토로 이동. 드래그로 열 이동 |
| 결재함 | 모든 고용 직원의 권한 요청 + 외부 직원 확인 대기를 한곳에, 모두 승인/반려 |
| 단체방 | 입사 인사·위임·결재 요청·보고가 채팅으로. `@이름`·`@팀`·`@랩`·`@전체`로 지시(구성원 중복 없이, 이름이 겹치면 자동완성이 `@디자인(팀)`처럼 종류를 붙임, 멘션만 있고 내용이 없으면 보내지 않음). 멘션이 없으면 직무가 맞는 직원 한 명(없으면 팀장·랩 리드 → 한가한 직원, 예산 소진 직원 제외)이 받고 "OO 님이 받았어요" 안내 | **0.12.0: `/` 명령어 자동완성**(스킬·`.claude/commands`·기본 명령 8개(1.0.2에 `/goal` 추가 — 조건을 채울 때까지 이어서 일함, 인자 안내 `<condition>`이라 Enter는 채우기만), 직원별 목록 `staffCommands`, 방향키·Enter·Tab, 단체방은 `@이름 /명령`, 앱에서 막힌 명령(`/login`·`/config`·`/mcp`·`/update-config`·`/fewer-permission-prompts`·`/auto-mode-setup`·`/import` 등, 앱의 결재를 우회할 수 있거나 터미널 화면 전용)은 안내만(목록 수신 전·후 같은 판정). **Claude 직원**은 작업형 명령 19개(deep-research·dataviz·verify·debug·code-review(별칭 /review)·simplify·batch·schedule·claude-api·workflow-authoring·run·run-skill-generator·plugin-authoring·design-sync·insights·recap·team-onboarding·skill-doctor·list-agents)와 설정 명령 5개(/reload-skills·/reload-plugins·/autocompact·/doctor·/output-style)를 `APP_BUILTINS`로 열어 세션에 그대로 전달. `SlashAction`의 `{kind:'setting'}`(`SETTING_COMMANDS`=model·effort·fast·advisor)은 세션에 보내지 않고 앱이 처리: `/model <default|opus|sonnet|haiku>`(`parseModelArg`, 대소문자 무시, 모르는 값은 바꾸지 않고 현재 모델·선택지 안내)는 기존 `updateStaff({model})` 경로로 바꿔 다음 지시부터 새 세션에 적용, 앱에 대응 설정이 없는 `/effort`·`/fast`·`/advisor`는 안내만. Codex 직원은 setting 명령을 막고 안내. `/loop`(별칭 /proactive)은 실제 세션에서 5분 주기 작업을 만들어 돌렸고 동작은 하지만, 세션 안에 끝없이 되풀이되는 작업이 남아 앱이 모르는 사이 토큰을 쓰고 앱에서 끌 방법이 없어 `BLOCKED_COMMANDS`로 다시 막음(근거 `docs/review/slash-open-check.md`). `/clear`는 세션 초기화, `/compact`는 SDK로 전달. **Codex 직원**(1.0.2)은 기본 명령 `/compact`(thread/compact/start, 지시문은 app-server가 못 받아 무시)·`/review [대상]`(review/start, 인자 없으면 uncommittedChanges·있으면 custom 지시)·`/goal <조건>`(thread/goal/set)·`/goal clear`(thread/goal/clear)를 `codexAssets.codexSlash`로 연결하고 스킬 목록 앞에 보여 줌. 목표 설정·해제는 턴 없이 안내 글+result로 끝냄 휴대폰은 remote v2 `loadStaffCommands`로 같은 목록)
| 회의실 | 참석자 2명+ · 최대 인원은 레벨별 회의실(`shared/officeLevel.ts` `meetingRoomOf`: Lv.1~3 8 · 4~5 10 · 6~7 12 · 8~9 14 · 10 16명, 단계 folding→wood→oak→walnut→board로 테이블 길이·소품), 화면과 `startMeeting` 모두 이 값으로 자름 · 1~3바퀴 돌아가며 발언(도구 없는 단발 호출) → 회의록 + "할 일:" 글머리표를 보드 카드로 |
| 예약 업무 | 시각·요일·지시. 출근 브리핑/퇴근 보고/주간 정리 프리셋, 지금 실행. 만들거나 켜거나 시각·요일을 고치면 그다음 차례부터. 앱이 켜져 있을 때만 |
| 보고서 | 날짜별 전체 타임라인 + 일일 보고서(AI 호출 없음, 복사) |
| 급여 명세서 | 월별 직원 비용·토큰·완료 수, 월 예산 80%/100% 알림 |
| 프로필·성장 | XP(완료 30·위임 10·결재 5·도구 2·지시 1) → 레벨, 실적·소속·예약 업무 |
| 꾸미기 | 사무실 그림 테마 4종(기본·민트·파스텔·야근), 낮밤(시간 따라/고정), 화분 수, 수다 on/off. 바깥 UI는 별도: 화면 모드(기기 설정 따르기·라이트·다크)와 색 테마 6종(라벤더·스카이·노을·숲속·벚꽃·모노) — 0.15.0 |

검증(실제 실행, haiku): 팀 생성 → 팀장·팀원 고용 → 팀장 위임 → 팀원 파일 작성·보고 → 팀장 최종 보고, 보드 배정 → 검토 이동, 1바퀴 회의 → 회의록, 예약 업무 즉시 실행, 급여·일일 보고서.

## 6. 0.4.0 (2026-10-21 설치본 빌드)
| # | 기능 | 내용 |
|---|---|---|
| 1 | 외부 직원 해고 | 확인 후 그 Claude Code 프로세스를 종료(SIGTERM). 원래 창의 작업도 멈춘다 |
| 2 | 외부 직원 정식 채용 | 외부 세션을 사무실 직원으로 데려와 `resume`으로 대화를 이어받고 지시·결재까지. 원래 창이 열려 있으면 먼저 닫도록 안내 |
| 3 | 회사 레벨·사무실 확장 | 직원 레벨과 별개로 회사 레벨(직원 수·완료 업무·누적 실적). 레벨업하면 사무실이 넓어지고 방·소품이 늘어난다 (예: 작은 사무실 → 층 확장 → 라운지·옥상) |
| 4 | 작업 결과 검토 | 직원이 바꾼 파일 diff 보기, 커밋·PR까지 결재로 처리 |
| 5 | 장비 지급 | 직원별 MCP 서버·스킬·허용 도구를 지급/회수, 직원별 비용 상한. **0.12.0: 앱 기본 장비 '브라우저'**(Playwright, 항상 목록에 표시, 직원별 프로필 `userData/browser/<staffId>`로 로그인 유지). 조회(스냅샷·스크린샷·탭 목록·콘솔·네트워크)는 결재 없이 허용, 이동·클릭·입력·업로드·폼 제출·스크립트 실행은 결재함(자동결재도 같은 판정, `shared/browserTools.ts`). 실행 환경(npx·node)이 없으면 칩을 끄고 안내. 스크린샷은 `report_image`로 보고에 붙임 |
| 6 | 메뉴바 상주 + 알림 | 창을 닫아도 메뉴바 아이콘에 확인 필요 배지, 메뉴에서 바로 승인 |
| 7 | 사무실 꾸미기 확장 | 가구를 드래그로 배치, 직원 레벨에 따라 책상 업그레이드, 근무시간 외 퇴근 연출 |
| 8 | 랩(프로젝트 팀) | 팀(직무 소속, 1개)과 별개인 교차 조직. 여러 팀에서 뽑은 멤버·리드·목표·폴더, 한 사람이 여러 랩 |
| 10 | 외부 직원 지시 | 세션 포크(SDK forkSession)로 분신을 고용해 지시. 원래 세션은 건드리지 않음 |
| 11 | 첫 실행 안내 | 소개 → 로그인 점검(claude auth status, 로그인은 터미널 창) → 코치마크 둘러보기 |
| 9 | 맵 확대·이동 | ⌘+스크롤·핀치·버튼으로 확대, 빈 곳 드래그·두 손가락 스크롤로 이동, 전체 보기 |
| 12 | 업무 매뉴얼 | 스킬을 매뉴얼로 부름. 개인(직원 교육·지시창에서 고르기) / 프로세스(랩·팀 교육, 앱이 단계 진행·확인·revise 루프). 결정 상세는 `docs/specs/manuals.md` |
| 13 | 작업 폴더 | 직원 폴더는 선택. 지정 없음 = 홈 폴더에서 범용(지시·랩 안내의 프로젝트 폴더로 가서 일함, 모호하면 질문). 랩 폴더는 지침·프로세스 단계에 안내로만. 폴더별로 대화 기록이 따로라 바뀌면 새 대화. 지정 없는 직원은 변경 탭(diff·커밋)을 못 씀 |
| 14 | 마크다운 | 직원이 쓴 글은 GFM 마크다운으로 표시(react-markdown + remark-gfm), 내가 쓴 글은 그대로 |
| 15 | 리드 업무 흐름 | 보드 업무를 받은 리드는 기획 → propose_plan(카드 제목+기획서+하위 업무·담당, 순서대로) → 대표 확인 → 앱이 하위 카드를 만들어 적힌 순서대로 하나씩 배정(앞 결과 전달, 한 직원엔 카드 하나씩·나머진 대기열) → 하위 모두 검토/완료 시 리드에게 결과 전달 → 취합 보고 후 상위 카드 검토. 작은 일은 기획안 없이 직접 처리 가능 |
| 16 | 질문 답하기 | 고용 직원: canUseTool에서 AskUserQuestion을 잡아 answers를 채워 허용. 외부 직원: 옵트인 PreToolUse hook(matcher AskUserQuestion, 600초)이 /ask로 답을 기다림 — 빈 응답이면 원래 창 UI |
| 17 | 업데이트 소식 | 루트 CHANGELOG.md를 렌더러 빌드에 `?raw`로 넣어 버전별 새 기능·개선·버그 수정을 보여 줌(사이드바 하단). 마지막으로 본 버전(localStorage)과 다르면 "새로워진 점" 창 1회. 1.x에서 2.x로 올라온 사람에게는 소식 글 대신 2.0 창(`WhatsNew20` — 여덟 줄 목록 ↔ 자세히, 소식 글이 없어도 뜸)을 보여 주고, 업데이트 소식의 2.0.0 글 아래 [새로워진 점 다시 보기]로 다시 연다(본 버전 기록은 안 바꿈). **2.1.0부터는** 2.1보다 앞선 버전에서 올라온 사람에게 새 사무실 안내(`WhatsNew21`)를 보여 준다: 사무실 모드는 밖에서 새 건물의 천이 걷히는 첫 장면 카드 → 달라진 점 다섯·소소한 재미 열둘, 업무 모드는 창부터. 단추가 여는 곳은 `whatsNew21Go.ts`, 2.0 창은 다시 보기로만 연다. CHANGELOG는 버전마다 `### 새 기능 / 개선 / 버그 수정`으로 쓴다 |
| 18 | 토큰 한도 | Claude 구독 한도는 토큰 수로 제공되지 않음(5시간·7일 사용률 %와 리셋 시각만, SDK rate_limit_event). 그래서 일·주·월 토큰 한도는 직접 입력. 사용률은 rate_limit_event의 (타입에 없는) unifiedWindows{five_hour,seven_day…: utilization 0~1, resetsAt 초}로 받아 급여 명세서에 참고 표시, "지금 확인"은 haiku 1회 호출 |
| 19 | 회사 레벨·자금·상점 | 레벨 20단계(`shared/officeLevel.ts` `LEVEL_TABLE`: 칸 크기 N×N·층 수·회의실 정원·외관 단계). 자금 = 토큰×₩10 + 보너스·보상 − 구매. 상점: 벽지·바닥(업무 구역·회의실), 가구(서랍·꾸미기), 레벨 전용 가구, 책상·의자(직원별). 레벨 기본 지급은 `levelgrant:{n}`, 구역 가구 지급은 `zonegrant:{구역}` 키로 한 번씩(`main/isoMigrate.ts`). 상세 docs/specs/economy-levels.md · office-iso-levels.md |
| 20 | 상점 2차 | 101종(등급 일반·희귀·전설, 시즌 한정), 가구별 직원 행동(fun 자리·이모트·대사), 세트 10개 완성 보너스, 일일 미션 3개·업적 14개(장부 key로 1회 지급), 오늘의 특가(날짜 시드, Math.imul LCG). 상세 docs/specs/economy-levels.md 2차 |
| 21 | 참고 문서 | 직원·팀·랩에 문서 절대 경로를 등록(파일 선택·직접 입력, `~` 허용, 설정마다 5개·중복 차단). 세션을 열 때 개인 → 팀 → 랩 순으로 합쳐(중복 하나로, 출처 표기, 없는 파일 제외, 합계 15개 넘으면 "외 n개 생략") "작업 전에 먼저 읽으라"는 안내와 경로만 맥락에 넣고, 같은 목록(전달된 것만)의 Read는 "모두 결재" 직원도 결재 없이 허용(경로 정규화 후 비교). 저장은 `setRefDocs` 하나로만(staff·team은 `ref_docs` 열, 랩은 data JSON), 바뀌면 영향받는 직원 세션을 다시 연다(일하는 중이면 끝난 뒤). 규칙은 `shared/refDocs.ts` |
| 22 | 사무실 칸 장면·외관·층 | **장면은 `map/IsoOfficeScene.ts` 하나**(비스듬한 칸 사무실 — 예전 평면 장면과 전환 스위치는 지웠다). 저장된 예전 데이터(settings.layout·shop.placed)는 `main/isoMigrate.ts`가 칸 배치(shop.grid)로 옮긴다. **평면** `shared/iso/plan.ts` `planOf(level, floor)`: 층마다 모양이 다르다(1층 현관·로비 돌출 + 오른쪽 테라스, 2층 ㄱ, 3층 ㄷ 안뜰, 4층 T — Lv.17부터 깎인 자리가 옥상 정원, 5층 탑). 바닥은 레벨이 올라도 줄지 않고, 칸 종류(없음·실내·야외)·경계(안쪽 벽·유리벽·문턱·난간)는 `edgesOf`로 그린다. **회의실** `shared/iso/meeting.ts` 6단계(접이식 8·원목 10·오크 12·월넛 14·보드룸 16·강당 20): 의자 수 = 정원, 참석자는 참석 순서대로 앉고 모자라면 빈 칸에 선다. **휴게 구역** `shared/iso/zoneLayouts.ts` `ZONE_LAYOUTS`(휴게 코너 Lv.3 ~ 대표실 Lv.20, 구역 id = 바닥 종류 이름[:번호]): 열린 레벨에 기본 가구를 정해 둔 칸에 놓고, `planOf`가 `room.zones`를 채워 구역 바닥·쉬는 자리 가중치·말풍선에 쓴다. **자리 부족**: 층별 자리 상한(`seatCapOf` = 업무 칸 ÷ 8), 자리 없는 직원은 쉬는 자리(쉬러 올 몫 1~2자리만 남기고)에서 일하고 그래도 모자라면 출입구 근처 실내 바닥 칸(`waitCellFor`)에 서며, 현황판에 레벨업 안내를 띄운다. **외관** `exteriorBlocks.ts`(새 그림 블록 바둑판 동네)·`exteriorTraffic.ts`(사람·차)·`exteriorLayout.ts`(카메라·누르기 판정): 건물 클릭 → 1층, "밖으로"로 복귀. 새 그림(png)을 다 읽기 전에는 지도 칸이 빈 바탕 + '불러오는 중'(예전 코드 그림 외관은 12-08 삭제). 층 데이터 `buildFloors` = 층마다 `{ floor, teams, staff, meetingRoom }`. 팀 층은 team `floor` 열(없으면 1층, 저장은 1~최대 층수만), 외부 프로젝트 팀·무소속은 1층. 회의는 참석자가 가장 많은 층(같으면 낮은 층)에서 열리고, 다른 층 참석자는 자리에서 "N층 회의 중". 보정은 그릴 때만(`clampFloor`·`teamFloor`) — DB 값은 그대로라 레벨이 오르면 제자리. 2층 이상이면 오른쪽 층 버튼·왼쪽 위 미니맵·조직도 팀 "층" 선택. 레벨은 `viewLevelOf` = 개발용 미리보기(설정 맨 아래, 개발 빌드에서만) ?? 회사 레벨. 상세 docs/specs/office-iso-spaces.md · office-iso-tech.md |
| 23 | 윈도우 1차 | OS 차이는 main `platform.ts`(`IS_WINDOWS`·`exeName`·`WHICH`·`toolEnv`: Path/PATH 하나로 합치고 Git for Windows·GitHub CLI 경로 추가)와 renderer `lib/platform.ts`(`osText`·`MOD_KEY`·`TRAY_PLACE`) + `<html data-platform>`·Tailwind `win:` 변형에 모은다. claude 실행 파일은 win32에서 `claude.exe`(SDK와 같은 규칙). 로그인: 맥 osascript→터미널, 윈도우는 claude.exe를 detached로 띄워 자기 콘솔 창. 터미널용 claude 찾기: 윈도우 `~\.local\bin\claude.exe`·`%APPDATA%\npm\claude.cmd`·`where`. 창: 윈도우는 `titleBarStyle: 'hidden'` + `titleBarOverlay`(높이 44), 상단 바 `win:pr-[144px]`. 트레이: 윈도우는 16·20·24·32px(+40·48은 2배) 크기별 컬러 그림(직원과 모니터)을 묶은 `trayWin.ico`를 경로로 넘긴다(PNG는 1배만 늘려 써서 125·150%에서 흐림, `scripts/icon-tray.mjs`가 만듦)·왼쪽 클릭=사무실 열기·확인 필요 수는 툴팁, 트레이가 켜져 있으면 창을 닫아도 앱 유지. 알림용 AppUserModelId = appBundleId. 빌드: maker-zip(win32, 설치 없이 실행), `runtimeModules(platform, arch)`로 대상 OS의 SDK 실행 파일 패키지를 넣고, 아이콘은 `node scripts/icon.mjs final`이 `scripts/icon-art/art-grid.png`(칸당 1px 도트 사무실, `icon-extract.mjs`로 한 번 추출)와 `icon-art/small.mjs`(팔레트·16·32px 전용 그림)로 맥 icns·윈도우 ico(16~256 7종)·trayWin·사이트·안드로이드 adaptive(전경·그라데이션 배경·진하기 3단계 monochrome)를 한 번에 만든다. 임시 폴더에 쓰고 다시 읽어 검사(크기·모서리 투명·그림 비율·안전 영역)를 통과해야 교체. 화면 캡처·외부 직원 hooks는 2차(화면에 "윈도우 준비 중"). 참고 문서 경로 규칙은 `shared/refDocs.ts` 한 곳: 입력 모양으로 판단해 `C:\`·`C:/`를 절대 경로로 받고 `C:\a\b`(드라이브 대문자·`\`)로 통일, 윈도우 홈이면 `~\`도 펼침, 네트워크 폴더(`\\서버`)는 `network`로 거부. 비교는 `refDocKey`(윈도우 경로만 소문자 — 등록 중복·합치기·결재 없는 Read), 맥 경로는 `\`를 파일 이름 글자로 두고 대소문자도 그대로 | **0.14.4: 윈도우 설치형** — forge `MakerSquirrel`로 `AI-Office-win-x64-Setup.exe`(사용자 폴더 설치, `main/squirrelEvents.ts`가 --squirrel-* 실행에서 바로가기 처리 후 종료). 맥에는 wine이 없어 GitHub Actions `win-installer`가 빌드·스모크 테스트. 앱 안 업데이트(`appInstall.ts`)는 Setup.exe를 받아 sha256 검사 후 실행하고 앱을 끈다(zip 덮어쓰기 제거, zip 사용자는 `isWinZip` 안내). **화면 캡처·컴퓨터 조작 윈도우 지원(1.4.4, 1/3단계, 윈도우 실기기 확인 전)**: 캡처는 `main/screenCapture.ts`(Electron `desktopCapturer`, 주 화면 × 배율(`scaleFactor`) 실제 픽셀, 순수부 `screenCaptureCore.ts`). 컴퓨터 조작은 `shared/computerTools.ts` `isComputerSupported`(맥·윈도우)로 장비를 열고 `computer-use-mcp`(nut-js)를 그대로 쓴다. 결재 규칙(`computerVerdict`)·좌표 방식은 맥과 같고, 맥 손쉬운 사용·화면 기록 안내는 맥에서만 낸다. 시험 `scripts/computerPlatform.test.mts`.
| 24 | 원격 API (휴대폰, 프로토콜 v1) | 규격은 `docs/specs/remote-protocol-v1.md`(계약). 연결 방식은 3가지 — `tailscale`(추천, 신규 설치 기본: Tailscale 주소(100.64/10)에만 바인딩하고 그 밖 주소는 TLS 전에 끊음, UPnP 안 씀, QR에 `ts:true`·host=Tailscale 주소·`lan` 없음, 설치·로그인 상태를 `tailscale status --json`/NIC로 읽어 단계 안내) / `lan`(같은 네트워크 전용) / `router`(고급: UPnP·수동 포트포워딩). 예전 사용자는 쓰던 방식(`lanOnly` → `lan`·`router`)을 그대로 두고 Tailscale 안내 배너를 한 번 본다. 상세는 `docs/specs/tailscale-mode.md`(초안). **기본 꺼짐** — 켤 때만 HTTPS 포트(기본 47900, D4 확정 전 임시)를 열고 UPnP로 공유기 포트 매핑(1시간 임대·30분 갱신, 실패해도 서버는 켜 두고 수동 포트포워딩 안내), 끄면 포트·열린 연결·매핑을 닫는다. 경로는 `GET /v1/status`·`GET /v1/decisions`·`POST /v1/decisions/{id}`·`POST /v1/instructions` 4개뿐, 나머지는 404·405. 판단 순서: 버전(426) → 잠금 → 인증 → 속도(429) → 경로 → 본문(415·413·400). 401은 `unauthorized`(실패 횟수에 셈)·`token_revoked`(폐기 목록 20개)·`auth_locked`+`retryAt`(잠금 중엔 맞는 토큰도)로 나눈다. 실패 제한: `Bearer` 형식이 맞는 틀린 토큰만 세고 IP 5회/10분 → 그 IP 15분 잠금 + PC 알림, 전체 20회/10분은 PC 알림만(잠그지 않음), 기억하는 IP 5000개 상한. 요약이 잘린 결재(`isTruncated`)는 원격 승인 불가(`400 review_on_pc`, 반려는 가능). `activity`는 도구 이름 수준만. 본문 16KB(`Content-Length`로 먼저 거절, 길이 없이 넘기면 소켓 끊기)·동시 연결 주소당 8(v2 앱의 SSE + 동시 호출, 0.9.0에서 4→8)·전체 64·핸드셰이크 5초. PC 알림은 종류마다 10분에 한 번(횟수 합침), 잠근 IP 5000개 상한. `activity`의 자유 문장은 "작업 중". UPnP는 같은 사설 IPv4 호스트의 설명·제어 주소만, 응답 256KB 상한. 토큰은 1개 공유(D3 확정 전), QR(`v`·`host`·`port`·`token`·`spki`)에만 원문이 있고 서버는 SHA-256 해시만 저장·상수 시간 비교, URL·로그에 넣지 않는다. QR은 시간 제한 없이 보이다가(1.0.3, 예전 5분) 휴대폰이 그 토큰으로 처음 붙으면 가리고 토큰 원문도 메모리에서 지움 → 다시 보려면 재발급(이전 토큰 즉시 폐기·연결 끊기·잠금 초기화). 인증서는 자체 서명 ECDSA P-256(Node 기본 기능), 휴대폰은 SPKI 지문으로 고정. 키는 `userData/remote/`(0700·0600, 개인 키 safeStorage 암호화), 설정은 DB `'remote'`. 응답은 고용 직원만, 작업 폴더·지침·참고 문서·비용·세션·장비 등은 넣지 않는다. 숫자 자료형은 규격 3-4절(`avatar`는 `canonicalAvatar`로 32비트 안, 시각은 64비트). 원격 결정·지시는 기록에 `📱 원격`. 푸시(FCM)는 2단계 — `Notifier` 인터페이스만. 코드 `main/remote/`, 테스트 `scripts/remote.test.mts` |
| 25 | 원격 API v2 (휴대폰 전체 조작, 0.9.0 예정) | 규격 `docs/specs/remote-protocol-v2.md`. v1은 그대로, `/v2/*` 4종 추가: `POST /v2/call`(OfficeApi 84개 전체를 PC 화면과 같은 처리 함수 표 `main/officeHandlers.ts`로), `GET /v2/events`(SSE — snapshot·log·chat·focus·remoteStatus 그대로, Last-Event-ID 따라잡기), `POST /v2/attachments`(20MB), `GET /v2/files/{id}`(첨부 저장소에서 UUID로만). 메서드 목록은 `shared/officeApiShape.ts` 한 곳(OfficeApi와 어긋나면 tsc 실패), 분류표 `remote/v2.ts` `V2_METHODS`(R 58·S 17·P 6·C 2·U 1 — P는 `422 pc_only`+대신할 길, C는 `confirm` 필요·응답 뒤 적용, U는 올리기 경로로). 첨부는 `id`만 믿고 응답·이벤트의 첨부 `path`는 뺀다, 매뉴얼 지우기·덮어쓰기는 지금 있는 매뉴얼 경로만. **전체 조작 스위치 없음**(대표 결정 — 원격이 켜져 있으면 v2를 바로 쓴다, 꺼져 있으면 포트가 닫혀 v1·v2 모두 안 됨. 저장된 옛 `isFullAccess`는 무시, `v2_disabled` 폐지, `/v1/status`의 `fullAccess`는 호환용으로 항상 true. 보안 안내는 연결 가이드 첫 단계 문구. `setRemoteFullAccess`는 지웠고, `RemoteStatus.isFullAccess`는 `true` 고정 호환 필드). 앞단(버전·잠금·인증·속도)은 `/v2/*` 본문을 읽기 **전에** — 막히면 본문을 읽지 않고 `Connection: close`, `/v2/call` 1MB는 인증된 요청만(`RemoteServerOptions.precheck`). 객체 인자는 메서드별 허용 필드만(`V2_FIELDS`, 타입으로 OfficeApi 시그니처와 맞춤). `snapshot`·`remoteStatus`는 500ms로 묶어 마지막 값만. 파일 받기는 폴더·사라진 파일·읽기 실패를 404로, 첨부 저장 실패는 500(경로 없는 문장). `/v2/*` 오류의 `protocolVersion`은 2. 포트를 바꾸면 설정에 저장되어 다음 실행 때도 그 포트, 휴대폰에서 바꿀 때 `confirm_required` 문구에 안내(`PORT_CHANGE_NOTICE`). 원격에서 한 지시·결재는 기록에 `📱 원격`(`main/remoteContext.ts` AsyncLocalStorage). v1 상태에 `supportedProtocols`·`fullAccess`, QR에 `pv: 2`. 테스트 `scripts/remote-v2.test.mts` |
| 27 | 자동결재 + 메뉴바 (대표 부재 중) | 기간: 지금부터 N시간(1·4·8·12, 끝나는 시각으로 저장) 또는 매일 시간대(자정 넘김 가능, 예 23:00–08:00). 끝나면 저절로 꺼지고(N시간은 설정도 off) 단체방·알림으로 요약. 판정은 `shared/autoApprove.ts` `autoApprove(tool, input)` 하나 — 명령을 낱말로 나눠(`shared/commandScan.ts`, 따옴표·이스케이프·git 전역 옵션·괄호·중괄호·치환·제어문 안쪽까지, `bashPolicy` 위험 명령 훅과 같은 분해) 위험 명령·푸시·배포·외부 전송·스크립트 실행·실행 위험 경로 쓰기(셸 rc·git 훅·.claude·.ssh·CI)·화면 캡처는 wait, 나머지(수정·일반 명령·커밋·빌드·테스트)는 allow. WebSearch 허용·WebFetch는 URL에 `?`·`#`이면 wait, MCP는 이름의 모든 낱말을 봐 쓰기 동사가 섞이면 wait·읽기 동사만 allow(`query` 제외). `npx`·`pnpm dlx`·`npm exec`(임의 패키지)·`timeout`·`xargs`·`watch` 감싸기·`find -exec`·원격 `rsync`도 wait. `package.json`·`Makefile`은 쓰기는 allow하되 그 기간에 쓴 뒤 `npm run`·`make` 실행은 wait. `hired.ts` `canUseTool`의 결재 요청 직전에 `HiredHooks.autoDecide`. 질문은 `Office.answerWhileAway`(비서 연결 자리, 지금은 "대표 부재 중, 알아서 판단하고 진행"). 기록 `🤖 자동결재`, 처리 목록 `autoApproveLog()`(300건), 스냅샷 `autoApprove`. OfficeApi `autoApproveStatus`·`setAutoApprove`·`autoApproveLog`(v2 R — 휴대폰에서도 켜고 끔). 메뉴바 `main/trayMenu.ts`: 요약(작업 중·확인 필요·오늘 완료·오늘 비용), 자동결재, 결재 대기, 직원 전체(팀·랩 하위 메뉴), 전체 멈추기(자동결재도 함께 끔)·할 일 추가(클립보드, 확인 창·detail 4000자)·비서에게 말하기(자리)·휴대폰 연결(켤 때 확인 창), 사무실 열기·종료. 직원 활동·잘린 결재는 가려서 보임(`remoteActivity`). 윈도우 트레이는 툴팁·왼쪽 클릭 열기. 잘못된 `setAutoApprove`는 v2에서 400 invalid_args. 테스트 `scripts/autoApprove.test.mts` |
| 26 | 휴대폰 앱 화면 (모바일 빌드, 안드로이드 1.1 → 0.10.1부터 앱 번호는 PC와 같음) | 같은 renderer를 `pnpm build:mobile`(`vite.mobile.config.mts`·`mobile.html`)로 묶어 `app/dist-mobile/` → APK `assets/web/`. `renderer/mobile/`: 셸 통로(`bridge.ts`, docs/specs/android-bridge.md)·OfficeApi 원격 어댑터(`remoteOffice.ts` — `OFFICE_METHODS` 자동 연결, `pc_only`는 경로 입력 시트·휴대폰에 저장·"PC에서 열어 주세요" 안내로 대신, `confirm_required`는 `window.confirm` 뒤 재호출)·`install.ts`(연결 배너·뒤로 가기·resync·키보드). 배치는 폭 840 기준: 이상은 PC 배치 그대로, 미만은 `layout/PhoneShell.tsx`(상단 바·아래 탭 5칸·더보기·직원 패널 전체 화면 시트·대화상자 아래 시트). 폰 분기는 틀·UI 부품·CSS `phone:` 변형(`[data-shell=mobile]`에서만)으로만 — feature는 `useLayout` 금지(테스트). 지도 두 손가락 확대, 입력 Enter = 줄바꿈. 미리보기 `pnpm preview:mobile`(가짜 셸). 0.9.0 업데이트 안내 `RemoteUpgradeNotice`(한 번, `Settings.isFullAccessNoticeSeen`). 테스트 `scripts/mobile.test.mts` |
| 28 | 비서 (말로 앱 쓰기) | 기획 `docs/specs/secretary.md`·화면 `secretary-ui.md`. **세션** `main/secretary.ts`: 직원과 같은 Agent SDK 세션(직원 목록 밖), 작업 폴더 `userData/secretary`, 기본 도구 전부 끔(`tools: []` — 파일 쓰기·Bash·파일 읽기 없음), `settingSources: []`, 쓰는 도구는 비서 MCP(`overview`·`staff_detail`·`period_summary`·`read` 조회 · `read_guide` SPEC·CHANGELOG 근거(설치본은 extraResource) · `read_manual` · `office_layout`·`arrange_office`·`undo_stow` 꾸미기 · `find_files` 파일 찾기 · `show_approvals` 답 안 결재 카드 · `propose` 확인 카드 · `propose_edit` 첨삭 카드, 설정에서 켜면 웹 검색). 지침의 화면 이름은 `renderer/features/navGroups.ts` 정의(`navOutline`·`viewLinkList`·`STAFF_PANEL_TAB_LABEL`)에서 만든다. **분류표** `shared/secretaryTools.ts` `SECRETARY_TOOLS: Record<OfficeMethod,…>`(조회 25·변경 61·제외 32+비서 자신, 위험도·단계 이름, 인자 모양 `SECRETARY_SIGNATURES`). **확인 카드** `main/secretaryCore.ts`(electron 없음): 제안은 실행하지 않고 카드만, [실행]을 눌러야 `officeHandlers`로 위에서 아래로(앞 단계 결과 `$1.id` 참조, 실패하면 뒤는 건너뜀·[이어서 하기], 한 번만, 10분 만료, [고치기] 값), 첨삭은 적용 직전 원문이 그대로일 때만·[일부 적용]은 줄 덩어리(`shared/textDiff.ts`). OfficeApi `secretaryAsk`·`secretaryRun`·`secretaryCancel`·`secretaryClear`(v2 R), 대화·카드는 스냅샷 `secretary`로(휴대폰도 그대로). **대기 줄** `shared/secretaryQueue.ts` `AskQueue`(칸 = `{msgId,text,remote}`, 3개까지 — 꽉 차거나 잦으면 `secretaryAsk`가 `{ok:false,reason}`을 돌려주고 입력창에 남김), 스냅샷 `secretary.queued`로 '차례 기다림 · n번째'(`QueuedBadge`), `secretaryCancelQueued(msgId)`·`secretaryMergeQueued()`(첫 질문 자리 하나로, 휴대폰 질문이 섞이면 합친 것도 원격; 합친 글이 `ASK_TEXT_MAX`를 넘으면 합치지 않음; 휴대폰에서도 PC 쪽 대기 질문을 빼거나 합칠 수 있다 — 둘 다 대표 본인 기기라 의도한 동작, 2026-11-13 대표 결정). 대화 DB `secretary_message` 30일. 질문마다 새 세션 — 최근 대화 8개는 그대로, 밀려난 대화는 값싼 모델로 600자 요약해 이어 붙인다(`main/secretaryMemory.ts`). 6시간 넘게 비웠다 처음 열면 아침 요약 한 번(`secretaryBrief.ts`, 설정 `isSecretaryBriefOn`). **비용** usage 표 `SECRETARY_ID`(급여 명세서 "비서" 줄·한도 합계 포함, 대시보드 "그중 비서 n", 화면 "오늘 비서 n 토큰"·"이번 답 n 토큰"), 토큰 한도 100%면 제안 도구 쉼. **자동결재 연결** `office.answerWhileAway` = 비서 판정(답함/둠, 빠른 모델·60초 상한, 실패하면 예전 고정 답) + 비서 대화에 기록. **화면** 사이드바 맨 위 "비서"(`features/secretary/*`), 상단 바 "비서 ⌘K"·⌘K/Ctrl+K 빠른 창(바꾸는 일은 비서 화면으로 넘김), 폰 상단 바 비서 버튼, 메뉴바 "비서에게 말하기"(`SECRETARY_FOCUS`)·바탕화면 비서(맥·윈도우, 메뉴바에 켜기·끄기 체크; 결재 카드는 본 창과 같은 `ApprovalSummary`·요청자 줄·⋯ 메뉴 — 자동 승인 판단 `shared/approvalRules.ts` `alwaysApproveOffer` 공유, 좁은 통로 `pet:approveAlways`·`pet:stopWork`(`shared/deskPet.ts` `petApproveAlways`·`petStopWork`, 확인은 main `dialog`); 레트로는 `theme-retro.css` 펼침 창 블록 + `paintWindowChrome`이 `pet.repaint()`로 펼침 창 바탕을 다시 칠함; ⌘K 결재 요약은 효과 문장(`approvalHeadline`)을 씀). **대화방**: 비서 `sendChat`은 실제 인자 순서 `(text, [], room, mode, replyTo)`(기본 'wait'), 확인 카드에 받는 방·방식·답장 대상(없어진 방은 전체 방), `chatHistory` 요약은 `[방] #번호`(`compactChatHistory`); 바탕화면 비서는 방에 `mode 'wait'`로 보내고 줄에 원본 `chat`을 실어 `ReplyQuote`·`DeliveryLine`을 `isStatic`(누르지 않는 표시)으로 재사용, 답의 `#view=…` 링크는 앱 안 화면 이동. 테스트 `scripts/secretary.test.mts` |
| 29 | 0.12.1: 파티션·가벽 4종 · 소품 연출 · 휴대폰 재연결 · 리드 멈춤 방지 | **파티션·가벽** 기획 `docs/specs/partition-items.md`. 상품 `shared/economy.ts`(낮은 패브릭·낮은 유리·화이트 가벽·원목 가벽), 길막음·가려짐 규칙은 `shared/iso/furniture.ts`(낮은 것도 지나가지 못하고 돌아감, 높은 가벽 뒤 직원은 반투명). **소품 연출** 공통 규칙 `shared/iso/propMotion.ts` 표 `PROP_MOTION`(A 늘 · B 켜기·끄기 · C 쓸 때 · D 업무 상태 · E 지나가면 · F 행사 · G 시간대, 동시 동작 상한, 켜짐 저장 `shop.grid`), 시트 생성기 `scripts/motion-pilot.mts`. **리드 멈춤 방지** `shared/leadNudge.ts`: 리드가 "맡길게요" 류 약속만 하고 위임·승인 대기 기획안이 없으면 한 번 다시 지시(자동 점검으로 시작된 턴 뒤에는 다시 점검 안 함, 4개 언어 감지). **휴대폰 재연결** `android/.../web/EventStream.kt`: 앱 복귀·네트워크 전환 시 즉시 재연결(`reconnectNow`), 끊김은 유예 뒤에도 안 붙을 때만 화면에 표시, 재시도 간격 점진 증가·지터, 서버가 준 `retryAfter` 존중. 테스트 `scripts/partition.test.mts`·`propMotion.test.mts`·`leadNudge.test.mts`·안드로이드 `GraceReporterTest.kt` |
| 30 | 0.12.2: 단체방 결재·질문 바로 답하기 · 직원 카드/목록 보기 · 결재함으로 질문 · 업데이트 1시간 확인 · 백그라운드 작업 멈춤 · 업데이트 소식 표시 | **단체방 결재·질문 카드** `shared/chatApproval.ts`(요청·질문에 바로 승인·반려·답, 처리 결과 표시, 테스트 `scripts/chatApproval.test.mts`). **직원 보기 전환** `renderer/features/StaffRow.tsx`·`staffView.ts`(카드/목록, 고른 보기 유지). **업데이트 확인** `main/updates.ts`(1시간 주기 + 창 포커스·잠자기 깨움 때 확인), `shared/updateCheck.ts`(테스트 `updateCheck.test.mts`). **백그라운드 작업 멈춤** `shared/leadNudge.ts`·`main/hired.ts`(테스트 `leadNudge.test.mts`). **직원 질문 지침** `i18n/dict/staff.ts`(결재함 질문으로 묻기). **업데이트 소식 줄** `renderer/features/Sidebar.tsx`. |
| 31 | 0.15.0: 바깥 UI 색 테마·화면 모드 | `Settings.uiMode`(system·light·dark)·`uiTheme`(6종)를 `shared/uiTheme.ts`(값·`resolveMode`·`sanitizeUi`·`WINDOW_BG`)에 두고, renderer `lib/uiTheme.ts`가 `<html data-theme data-mode>`에 반영(색은 `index.css` 토큰). 첫 페인트 전 `index.html` 인라인 스크립트가 localStorage 캐시(`office.uiTheme`)로 먼저 칠하고, main은 `nativeTheme.themeSource`·창 배경·윈도우 제목 표시줄 색을 같은 모드에 맞춘다. 사무실 그림 테마(`theme`·`dayNight`)와는 별개. 폰 원격(`v2.ts`)은 `uiMode`·`uiTheme` 변경을 PC에서만 허용. ui 컴포넌트(버튼·카드·입력·선택·대화상자·배지)를 색 토큰으로 바꾸고 선택 상자 꺾쇠·Page 하단 여백·카드 hover 클리핑을 손봄. 설정 화면은 왼쪽 분류(일반·AI·업무·사무실·연결)로 개편(폰은 위쪽 가로 탭, 모양 설정은 PC 전용 안내). 스태프 팩 직무는 직접 입력한 이름(1~40자)도 허용. 검증: tsc·테스트 통과(`uiTheme.test.mts` 추가). |
| 32 | 0.16.1: 팀·랩 대화방, 자율 진행, 결재 정리, 사이드바 묶음·탭 | chat 표 `room` 칸(비면 전체, 팀 id, `lab:<랩 id>`), 방별 최근 300개, 방 범위 멘션·받는 사람 로직. 자율 진행 `shared/autonomy.ts`(업무별 스위치+전체 '완전 자율', 켜기는 PC만). 결재 정리: 직접 지시 시 대기 결재 철회·글 질문 대체, 답한 질문을 지식 창고 '결정'으로 저장하고 `shared/askDecision.ts`로 같은 질문 자동 답. 직원 카드 안 읽은 보고 배지(`shared/unreadReports.ts`, `markReportsRead`). 사이드바 16→10묶음+위쪽 탭, 직원 마켓 디자이너·CS·마케터, 사무실 밖 실수 배율·확대·이동, 업데이트 진행률 버튼 표시. 검증: tsc·테스트 통과. |
| 33 | 0.16.3: 지시 처리 상태 줄 · 실행 오류 시 대기 지시 정리 · @ 후보 키보드 선택 (#9, #8) | **상태 데이터** `shared/staffProgress.ts`(직원별 대기·작업 중·확인 필요·오류와 대기 수 계산)·`shared/progressView.ts`(표시 문구·색 결정), main `office.ts`·`hired.ts`가 상태를 노출하고 `ai/pendingSends.ts` 대기 수를 `claude.ts`·`codex.ts` 공급자 공통 기준으로 센다(`ai/types.ts`). 실행 중 예외가 나면 대화방에 알리고 남은 입력을 버리며, 쉬는 중 세션 끊김은 알리지 않는다. **화면** `renderer/features/ProgressLine.tsx`를 `ChatPage.tsx`(지시한 방)와 `StaffPanel.tsx` 업무 탭에 붙이고, 긴 이름·상태는 말줄임·좁은 화면 줄바꿈 처리. **@ 후보** `ChatPage.tsx`·`components/slash-menu.tsx`: ↑↓ 이동, Enter·Tab 선택, Esc 닫기(입력이 바뀌면 다시 열림), 고른 뒤 입력창 포커스·커서 끝, 화면 읽기(aria) 연결. 문구 `i18n/dict/featuresB.ts`·`main.ts`. 테스트 `staffProgress`·`progressView`·`pendingSends`. |
| 35 | 0.18.0: 바탕화면 비서 윈도우 지원 · 펼침 창 대화 흐름 · 아티팩트(결과물 보기) | **바탕화면 비서** `main/petPlatform.ts`(맥·윈도우 지원 판단, 리눅스 제외), 항상 위 맥 `floating`·윈도우 `screen-saver`, 윈도우 트레이·설정에서 다시 불러오기. 펼침 창은 `mergeFeed`로 메시지·결재·질문·완료 카드를 시간순으로 섞고, 머리줄에서 비서·직원·대화방 상대 고르기(`petTargets`), `작업 중 N명`, 완료 카드는 보고 글만(`chat.is_report`). 캐릭터 완료 알림(✓ 배지·말풍선). **아티팩트** main `artifactStore.ts`·`artifacts.ts`(저장·버전·심볼릭 링크 거부·크기 제한), 보기 주소 `office-artifact`(CSP·외부 링크 확인), 도구 `report_artifact`, 화면 `artifact-card.tsx`·`artifact-viewer.tsx`(sandbox iframe), 업무 카드 `task.artifacts`. 테스트 `deskPetFeed`·`petPlatform`·`artifact`. |
| 36 | 0.18.1: 화면 최적화 · Codex 사용률 안내 · 명령 자동결재 fail-closed · 비밀값 가리기 | **화면** `layout/pages.ts` 화면별 늦게 불러오기(첫 화면 사무실 지도는 함께), Phaser 첫 청크 분리(첫 JS 약 3.5MB→1.7MB), `LoadErrorBoundary` 다시 시도 안내. **Codex 사용률** 이유 코드(`planUsage.codexNote.*`), 새로고침이 Codex 조회 대기·`shareInFlight` 공유. **자동결재** `autoApprove.ts`·`commandScan.ts` 허용 목록 밖·우회 구문·패키지 설치/갱신은 대표 확인. **비밀값 가리기** `redact.ts` 보강. `loadTasks` 깨진 `artifacts` JSON은 빈 목록, `manuals.ts` 덮어쓰기·원본 삭제 방지. 테스트 `reviewFixes`·`dbReopenChild`. |
| 37 | 0.19.0: 여러 PC 한 랩 · 파일 동기화 결재 · 안드로이드 짝짓기 v2 | **짝짓기 v2** 12자 코드·PBKDF2·양방향 증명·창 시간 제한 없음(1.0.3: 성공·닫기·앱 종료·3번 틀림에만 닫힘)(serverProof 뒤 토큰 저장), 피어 토큰 슬롯·허용 목록. **원격 직원** A컴 PeerManager(큐·결재 중계·재연결·연결 대기)·B컴 PeerHost, `/v2/pair/*`·`/v2/peer/*`, 피어 SSE, 멈추기·첨부(20MB·5개·2일 정리). **파일 동기화** manifest+sha256 복사본, `collectChanges`, 충돌 판정, 링크·금지 경로 묶음 거절, `ChangesetCard`. 화면 PeerSection·원격 배지·연결 대기 칩. 설계 `docs/specs/multi-pc-lab.md`·`multi-pc-protocol.md`. 테스트 peerSync·peerSyncE2E. |
| 38 | 0.19.1: 직원끼리 도움 요청 · 메뉴바 메뉴 개편 · 첫 안내 흐름 정리 · 결과물 갤러리 수정 | **도움 요청** `shared/helpRequest.ts`·`request_help` 도구(Origin help, 1단계·대상당 1건·업무당 3건·800자, 요청 장부로 왕복·재개에도 제한 유지, 오류·중지 시 요청자에게 보고, 팀장 알림). **메뉴바** 버전·업데이트 줄·결재함/보드/설정 열기·전체 멈추기 확인. **첫 안내** `features/coachTip.ts` 설명 상자 화면 안 고정·Esc, 새 버전 알림을 첫 안내 뒤로, 로그인 나중에 연결, 김신입 남기기 선택. **갤러리** 카드 없는 report_artifact도 결과물 id 기반 카드. **그림** 비서 표정 v3·직원 턱 U자·데모데이 가림/거리 차 겹침 수정. **컴퓨터 조작** 손쉬운 사용 권한 사전 확인. 안드로이드 코드 변경 없음(versionCode 38, 화면 묶음 갱신). |
| 39 | 0.19.2: 직원별 대화 기억 길이 | **대화 기억** 직원마다 짧게·보통·길게·최대로 새 대화로 넘기는 기준을 고름(최대는 넘기지 않음), 직원 패널 선택 칸·앱 안 말풍선 설명. 안드로이드 코드 변경 없음(versionCode 39, 화면 묶음 갱신). |
| 40 | 0.19.3: 첫 실행 안내 개편 · 화면 문구 쉬운 말 · GPT 정식 · 휴대폰 자율 진행·N시간 자동결재 | **첫 실행** 소개 3장, 준비 점검 로그인→폴더→첫 업무, Claude 브라우저 로그인(주소 조각 모아 열기·10초 뒤 터미널), Claude·Codex 함께 확인, 첫 업무 실패 이유별 버튼, 둘러보기 5단계. **문구** 용어 통일·도구 이름 우리말·장비 프리셋 설명. **원격** 휴대폰 자율 진행·자동결재 1·4·8·12시간(최대 12시간), PC 전용 칸 `PcOnlyState`, 랩 작업 폴더 PC 전용, hello `remote-autonomy` 모르는 PC면 업데이트 안내. 안드로이드 코드 변경 없음(versionCode 40). |
| 41 | 1.0.0: 정식 출시 · 결재 이어 가기 · 피드백 오류 기록 · GPT 셸 네트워크 | **결재 이어 가기** `main/pendingApprovals.ts`(setting `pendingApprovals`, 7일 안 복원, 승인·반려·답은 새 지시, 승인분 한 번 자동 허용) · **피드백 오류 기록** `main/errorLog.ts`(가림 `***`·6000자 자름·휴대폰 제외) · **GPT 셸 네트워크** 장비 `shellNetwork`(기본 꺼짐, 원격 변경 불가) · Codex 미설치 [설치 안내] 버튼 · 전 화면 문구 정리(4개 언어) · 베타·시험판 표기 제거 | 안드로이드 `versionCode` 41 |
| 42 | 1.0.1: 대기 메시지 · 오류 기록 가리기 보강 | **대기 메시지** `main/waitingMessages.ts`(일하는 중 패널 지시를 보관 → 끝나면 순서대로 전달, 업무 보드보다 먼저, 결재 대기·/명령은 바로, 앱 종료 시 사라짐) · `progress.waiting`·`waitingAction`(원격 v2 R, 비서 제외) · 입력칸 위 카드(지금 보내기·취소) · `errorLog.ts` 가리기 보강 | 안드로이드 `versionCode` 42 |
| 45 | 1.1.0: 대화방 메신저 | 대화방 구성원 상태 줄·대기 메시지·끼어들기·매뉴얼/명령 버튼(b87baff), 처리 상태(받음→작업 중→완료)·답장 인용·보고 빠른 버튼(👍🔁🔍)·안 읽은 수·대화 카드 자동 기록(`💬 방` 표시)·예약/반복 메시지(PC 앱이 켜져 있을 때만 발송, 놓친 예약은 시작 시 확인)·대화 찾기(⌘F)·기획안 확인 카드(c264c79), 배포 전 버그 수정 6건(5b35194·984f472). 휴대폰은 처리 상태 줄이 실시간 갱신되지 않고 방을 다시 열면 최신. |
| 46 | 1.1.1: 방 판정·응답 없는 엔진 복구 | 보고 게시·상태 줄이 같은 방 판정(지시 방→카드 방→소속 방→명시적 전체 방, 3c4654f·3dd1676·9483ab3), 첫 응답 5분 감시와 끼어들기 강제 재시작·줄 선 지시 재전달(478a895·517221b·3f8bec3·ccecfdc), 방 멤버 상태 줄 가로 스크롤·휠 이동(292e675). 강제 재시작 직전 일부 처리된 줄 선 지시는 작업이 일부 겹칠 수 있음(보고 중복 없음). |
| 47 | 1.1.2: Codex 번들 필수·예약 편집·자동결재 정밀화 | 맥 패키징 때 Codex 번들이 없으면 중단(AI_OFFICE_ALLOW_NO_CODEX=1만 예외)·Codex 구성 요소 없음 안내와 '다시 확인' 버튼(b8dff5a·ee46cb2, #13·#14), 예약 편집·다음 실행·key 없는 키 이벤트 보호(4773d4f, #12), 자동결재 고친 파일 추적(경로 전체·작업 폴더별 실경로 기록·Bash 쓰기 우회 차단·윈도우 경로)·기다리는 이유 한 줄·자동결재 상태 칩·사용량 갱신 시각·새 직원 기본 수정은 자율(휴대폰은 모두 묻기)(931a07d~a5062de, #14, 조사 app/docs/issue-14-approval-usage.md). |
| 48 | 1.1.3: MCP 준비 대기·토큰 절약·공용 브라우저 로그인·후원 | 시작 직후 지시·비서 질문이 로컬 MCP 준비를 최대 10초 기다림(613a3b4·9b7cbc5, #10)·`shared/tokenSaving.ts` 급여 '아끼기 Top 3'와 `tokenSaverMode`(새 직원만, d3a1526, #12·#14)·`sharedBrowserLogin` 공용 프로필 `_shared`(한 번에 한 직원, 턴이 끝나면 락 해제, 9b7cbc5·4d897e0, #11)·사이드바 후원 버튼(019c88a) |
| 49 | 1.1.4: 업무 패널 이전 기록·결재함 정리 | `getRecord`의 오늘 0시 조건을 없애고 최근 300개(`db.logsPage`, 색인 `log_staff_id(staff_id, id)`), 사용량은 오늘 0시부터 그대로. `getRecordBefore(staffId, beforeId, limit?)`(기본 200·최대 500, 원격 `R('s n n?')`, 비서 제외)로 id 커서 이어 불러오기 — 다른 PC 직원은 같은 DB, 외부 직원은 세션 파일을 처음부터 읽어(`logSince=0`, id=줄 순서) `shared/recordLogs.ts` `pageLogs`로 자른다. 화면 `renderer/features/useStaffRecord.ts`: 다시 읽어도 불러온 이전 기록은 `mergeLogs`로 유지, 앞에 붙일 때 늘어난 높이만큼 scrollTop 보정, 맨 위 400px 안이면 자동으로 더 부름('지시·보고만'으로 다 가려져도 이어 부름). 날짜 구분선 `dayStarts`(오늘·어제 표시, 다른 해면 연도). 최적화는 가상 스크롤 대신 기록 줄 `content-visibility: auto`(+`contain-intrinsic-size: auto 2.5em`) — 바닥 고정·스크롤 보정·찾기를 그대로 두고 화면 밖 줄의 배치·그리기만 건너뜀. 비서 `compactLogs`는 오늘이 아닌 줄에 날짜를 붙임. 데스크펫 패널 코드는 그대로(같은 getRecord라 최근 기록이 보임). 시험 `scripts/recordHistory.test.mts`(9건). 결재함(리뷰 2026-11-04 권장 A~C): `OneShotAllow.revoke`를 `onFinished`(기다리는 지시 없을 때)에서 불러 1회 허용을 그 일 안으로, 복원 안 함 로그 `log.notRestoredExpired`, `PendingApproval.isText` 제거. 화면: 대화방 대기 메시지 최대 높이 160px, 답장 말풍선 `max-w-full`로 인용 줄 넘침 방지. 후원 링크 @ai-office |
| 50 | 1.1.5: 브라우저 자동 허용 | 대표 결정(2026-11-09): 게시·전송 포함·로그인·결제 칸은 계속 대기·끌 때까지 유지·장비 탭+결재 카드+말. 장비 `Equipment.browserAuto`(직원별, 규칙 `matchRule`과 따로 — 브라우저 조작은 여전히 규칙 불가). `shared/browserTools.ts` `browserAutoVerdict`: 조회는 원래 허용, 이동·클릭·입력·제출·파일 올리기·대화상자·탭·마우스 좌표(`AUTO_TOOLS`)는 허용하되 `isSecretBrowserInput`(칸 이름 4개 언어·카드번호 모양 값)이면 대기, 그 밖(evaluate·run_code_unsafe·쿠키·저장소·route·pdf·녹화·webmcp·모르는 새 도구)은 대기. `autoWaitReason`/`autoApprove`/`autonomyVerdict`에 `{ browserAuto }` 선택 인자 — office `autoDecide`가 자동결재·자율 진행 때만 넘김(평소 결재·다른 PC가 맡긴 일은 그대로). 켜는 길: 장비 탭 체크(세션 재시작 없이 저장), 브라우저 결재 카드 `Approval.browserAutoOffer` → 기존 `approveAlways`가 규칙 대신 켬(휴대폰은 1회 승인만), 사무실 도구 `browser_auto {on}` — on=true는 장비·규칙·자동결재·자율과 상관없이 늘 결재함(`hired.ts` canUseTool·`autoDecide`·`NEVER_RULE`), on=false는 바로 끔, 다른 PC 일에서는 켜지 않음. 원격 `setEquipment`는 `browserAuto`를 버리고 PC도 값을 지킴. 시험: autoApprove 3건·approvalRules·remote-hardening 보강 |
| 52 | 1.3.0: 워크스페이스·매뉴얼실 개편·결재 효과 줄 2차 | 대표 결정(2026-11-12): ③ 워크스페이스 — 다른 PC 최대 3대(`WORKSPACE_MAX`)를 창 하나씩(`main/workspace`, 파티션 분리) 연결해 그 PC 사무실을 `remote.html`로 그대로 본다. 열쇠는 기기별 슬롯+`view` 권한(저쪽 PC 결재로 허락), 끊김은 마지막 화면 회색+보내기·결재만 막고 자동 재연결. 기본 작업 폴더(`defaultCwd`)는 원격 변경 차단. ④ 매뉴얼실 — frontmatter `title`(표시 이름)+자동 내부 이름(`shared/manualName`), 새 매뉴얼 3갈래·예시 7개(`shared/manualTemplates`), 기존 매뉴얼 내부 이름 서버 잠금(`saveManual`), 쓸 수 있게 하기. ⑤ 결재 효과 줄 2차 — `approvalEffect`·`approvalEffectUi`·`approvalGuess` 규칙 줄+`effectGuess`(AI 분류만, 위험은 못 낮춤, `main/approvalEffectAi.ts` 8초·LRU 200). 세부는 아래 「1.3.0 개발 상세」 |
| 53 | 1.4.0: 다른 기기 연결 개편·화면 쉬운 개선 2차·레트로 테마·대화방 메신저 | 대표 결정(2026-11-13): 빌려주기·데려오기 삭제+연결 카드 하나, 직원 목록 알림 줄·결재 탭·기록 하루 보기·팀 만들기 3단계·랩→프로젝트·팀장→리더, 특별 테마 `retro`, 대화방 상태 줄·대기·끼어들기·답장·반응·예약·찾기·방 목록 띠. 안드로이드는 처음 연결 안내 3단계(`Onboarding.kt`)라 `versionCode` 53. 상세는 아래 각 절. |
| 54 | 1.4.1: 연결 코드 끌 때까지 유지·비서 새 기능·휴대폰 반응 개선 | 대표 확인(2026-11-16): 연결 코드는 성공 뒤에도 유지되고 '코드 끄기'·앱 재시작 유지(safeStorage)·3번 틀리면 새 코드로 교체+알림, 새 휴대폰이 붙으면 기존 휴대폰은 끊김. 비서 결재 카드 답·아침 요약·긴 대화 요약·파일 찾아 열기·대기/합치기·방 메신저. 휴대폰 연결 재사용·gzip·상태 알림·결재 처리 중 표시. 안드로이드 `versionCode` 54 | 상세는 `docs/changelog-dev.md` 1.4.1 |
| 55 | 1.4.2: 비서 이어서 하기(한도 12→24번·0.5→1달러)·첫 실행 안내 1~2분·? 도움말·업무 모드 사이드바 | 대표 승인(2026-11-16) |
| 57 | 1.5.0: 리더끼리 협업 요청·프로젝트 쌍 승인·여러 팀·프로젝트 단체방 | 대표 결정(2026-11-19): 리더→리더 요청(거절·1회 재위임·결과 취합), 쌍별 첫 1회 결재·같은 폴더 경고, 단체방(`group:<id>`, 6명 제한·예산 적용), `add_task` 담당자 제한. 상세 `docs/changelog-dev.md` |
| 58 | 1.5.2: 비서 대화 ⌘F·Ctrl+F 찾기, 단체방 찾기 ↑↓ 이동 | `shared/chatFind.ts`·`ChatExtras.tsx`(`SearchField`·`useFindShortcut`)·`SecretaryChat/Page` — 휴대폰·분할 화면·일/영/중 화면은 미확인 | 구현 |
| 59 | 1.6.0: 휴대폰 결과물 미리보기·내려받기(셸 read·view 전용 주소·최근 4개 보관), 코드 블록 복사 버튼·붙여넣은 코드 자동 코드 블록·지시 줄 구분(#19), 로그인 안 됨 4개 언어 안내(#20) | `artifactViews.ts`·`WebShell.kt`·`markdown.tsx`·`codePaste.ts`·`loginError.ts` — 휴대폰 실기기·윈도우 실기는 미확인 | 구현 |
| 60 | 1.7.0: 도우미 나눠 쓰기, 회의실 전용 화면·결과 고르기, 작성 중인 글 유지, 안드로이드 PC 최대 3대 | `helper-badge.tsx`·`MeetingLive.tsx`·`drafts.ts`·`PcBook.kt` — 휴대폰 실기기·윈도우 실기는 미확인 | 구현 |
| 61 | 1.8.0: 업무 상태 보드(상태 칩·대표 응답 대기 띠·'재검토 필요'·사무실 '!' 말풍선), 안드로이드 업무 탭·이전 완료 더 보기 | `workStatus.ts`·`WorkStatusChips.tsx`·`BoardScreens.kt` — 휴대폰 실기기·윈도우 실기는 미확인 | 구현 |
| 62 | 1.9.0: 빠른 대화(`Staff.isQuick`·`quick:<id>` 방·`countsAsStaff` 제외·닫기/삭제·관리 창 사용량, 휴대폰 시작/닫기/삭제는 승인 항상 묻기), 팀원 못 끝냄 알림, 보고·질문 지시 방 라우팅과 예전 카드 방 채움, 실패한 일 '할 일' 칸 '실패' 표시 | `quickChat.ts`·`quickSession.ts`·`QuickChat.tsx`·`delegateFail.ts`·`taskRoomBackfill.ts`·`docs/specs/quick-chat-design.md` — 휴대폰 실기기·윈도우 실기·실행 횟수 초과는 미확인 | 구현 |
| 63 | 1.10.0: 크리스마스 테마(`theme-christmas.css`·`ChristmasThemePreview.tsx`·`uiTheme.ts`)·직원별 생각 깊이/빠른 모드(`Staff.effort`·`fast`, `RuntimeTuning`, `/effort`·`/fast`, `TuningControls.tsx`)·중간 글 단체방 게시(`shared/midReply.ts`)와 1:1 글자 흐름(`textDelta`)·지시 글 머리말 접기(`shared/instructionHead.ts`)·언어 규칙 강화(`ai/languageRule.ts`)·휴대폰 PC 칩 세로·가로(`WebShell.kt`, `docs/specs/android-bridge.md`)·물결표 취소선 수정 |
| 64 | 1.10.1: 폰 화면 모드·테마 변경(`remoteGuard.ts`)·폰 설정 PC 전용 항목 숨김·업데이트 소식 기기 단위 한 번(`webOwner.ts` `DEVICE_KEYS`)·가로 비서 창 위쪽(`QuickSecretary.tsx`)·PC 선택 시트 전체 폭(`PcPicker.kt`)·칩 위치(`WebShell.kt`)·이니셜 원 줄바꿈(`initialText.ts`)·리더·팀원 중복 질문 방지(`pendingAsk.ts`, `office.ts pendingDuplicateOf`). |
| 56 | 1.4.3: 다른 PC 연결(워크스페이스) 근본 수정 | 대표 승인(2026-11-17) |
| 51 | 1.2.0: 색 테마 4종·결재 카드 결과 한 줄·폴드 좌우 분할·듀오톤 아이콘·Fable | 대표 결정(2026-11-11): 색 테마 `aurora`·`twilight`·`candy`·`meadow`(`UiThemeId`, `--sidebar-bg` 두 색 그라데이션, 라이트·다크 각 8세트, 설정은 '기본 색'/'두 색 그라데이션' 묶음). `Approval.effectI18n`(`shared/approvalEffect.ts effectOf`, 확실할 때만 — 규칙·일회 허용 매칭은 `summary` 그대로). 폴드 `decideLayout`/`isSplit`(폭 600 이상). `DuoIcon` 20종·`IconText`. 모델 `fable`(실제 호출 claude-fable-5-1)·`modelOptions.ts`. 도움 요청 `isLabLead`/`isTeamLead` 분리 | 구현 |
| 44 | 1.0.3: 팀장 끼어들기 | **delegate `interrupt`** `continue`(끊고 먼저 전한 뒤 이어 감)·`replace`(`dropWork`로 카드 할 일로, `[지시 변경]`), delegate 출처 유지해 리더 보고, 결재 없이 양쪽 기록, 다른 PC 직원은 줄 세움 | 안드로이드 `versionCode` 44 |
| 43 | 1.0.2: 직원 채팅 / 명령 확대 · 인터넷 끊김 자동 이어 하기 | **/ 명령** Claude 작업형 19·설정 5 열기(`/loop` 막음), `/model` → 직원 모델, Codex `/compact`·`/review`·`/goal`(pause·resume·clear, `autoTurn`, 20턴 한도) · **연결 대기** `netWait`(받은 일·카드 보관, 15초마다 연결 확인 후 같은 세션 이어 하기, 3번·6시간) | 안드로이드 `versionCode` 43 |
| 34 | 0.17.0: 바탕화면 비서 캐릭터(맥 전용) | **창** `main/petWindow.ts`(투명·항상 위 캐릭터 창 + 펼침 창, 맥에서만 띄움, 화면·전원 이벤트 위치 보정, 끌 때 창·`pet:*` IPC 정리), `petPreload.ts`. **화면** `renderer/deskPet/*`(캐릭터·배지·펼침 창, 표정 6종 `sprites/face-*.png`). **규칙** `shared/deskPet.ts`(가장자리 붙기·크기 80~160·투명도 40~100%·움직임·표정 우선순위), `shared/questionAnswer.ts`(답 묶기 규칙, `QuestionBox`와 공유). 펼침 창 결재·답하기는 앱과 같은 `handlers.decide`·`handlers.answerQuestion`을 쓰고 main에서 다시 확인. 설정 > 연결에서 켜고 끄기, 메뉴 막대에서 다시 불러오기. 테스트 `deskPet`. |

검증: 타입 체크 통과, 개발 앱에서 화면·장비 목록·git 변경 읽기 확인. 랩 위임·외부 직원 해고/채용·커밋/PR·회사 Lv.3 이상 화면은 실제로 실행해 보지 않음(직원 없음·되돌릴 수 없는 동작이라 보류).

## 7. 열린 질문
- 이미지 생성 에셋으로 교체할 시점·스타일
- 패키징(배포용 빌드) 방식
- ~~Agent SDK 인증·과금~~ → 로컬 Claude Code 로그인으로 동작 확인 (docs/spike-integration.md)

## 워크스페이스 0단계: 기기별 열쇠·화면 보기 권한 (원격 v2)
- 다른 PC 열쇠(피어 슬롯, 최대 8개)는 기기마다 따로이며 `revokePeerSlot`으로 그 열쇠의 연결(SSE)만 즉시 `bye(token_revoked)`로 끊는다. 휴대폰·다른 열쇠는 그대로.
- 슬롯의 `view` 권한(‘화면 보기’): 있으면 휴대폰과 같은 길(/v2/call 분류표·인자 제한·원격 표시, /v2/events 휴대폰 모양, 첨부·파일)로 쓰고 연결은 열쇠당 2줄. 없으면 예전처럼 일 주고받기·결재만 하고 첨부·파일은 403 `scope_denied`.
- 권한은 저쪽 PC 앞에서만 준다: 짝짓기 종류 `view`로 만들거나, 기존 짝이 hello에 `requestView:true`를 보내 `onViewRequest`(결재 카드) → `setPeerView`. 자동 부여 없음. 바뀌면 그 열쇠의 연결을 `bye(permission_changed)`로 닫아 새 모양으로 다시 붙게 한다.
- hello 결과: `protocol`(2), `permissions: { key: 'phone'|'peer', view: 'granted'|'pending'|'none' }`.
- 동시 결재는 먼저 처리한 쪽만 성공, 늦은 쪽 409 `already_decided`. 같은 `Idempotency-Key` 재전송은 처음 응답을 돌려주고 다시 처리하지 않는다(열쇠별).

## 1.3.0 개발 상세 (2026-11-12)

### ③ 워크스페이스 (연결한 PC 오가기)
- 저장·창·총괄: `main/workspace/`(`workspaceStore`·`workspaceWindows`·`workspaceService`·`index`). PC당 창 1개(필요할 때 만들고 숨김, 전환 시 위치·크기 이어받음), 창↔워크스페이스 짝은 main만 안다(webContents id). `main/peer`·`remote`·`office.ts`는 이 폴더를 import하지 않는다(`scripts/workspace.test.mts`가 확인).
- 원격 창: `app/remote.html`+`vite.remote.config.mts`+`remotePreload.ts`, 같은 React 앱이 휴대폰 방식(`/v2/call`·`/v2/events`)으로 다른 PC를 그린다. 위쪽 색 띠·창 테두리·이름 칸이 그 PC 색(`WORKSPACE_COLOR_HEX`), 이 PC는 기존 모양.
- 규칙: 연결 최대 3대(`canAddWorkspace`), 이름 30자, 해제하면 목록에서만 빠짐, 꺼진 PC는 회색, 끊기면 8초 유예 뒤 마지막 화면 회색·보내기 막기·1→2→4…30초 간격 재연결. UI: `features/workspace/`(`WorkspaceSwitcher`·`WorkspaceWizard` 4장·`ConnectedPcSection`), 문구 `dict/workspace.ts`.
- 보안: 원격 `updateSettings`에서 `defaultCwd` 제외(`remote/v2.ts` `fieldsExcept`)로 "원격은 작업 폴더를 못 정한다" 원칙 우회를 막음.
- 곁가지: 결재 띠(`shared/approvalBand.ts`, 세로 폰 직원 패널, 대기 1건·원문 120자 이하·`BAND_NEVER` 제외만 바로 승인), 도구 정책 줄(`shared/toolPolicyRows.ts`, 장비 탭 일마다 막기·결재 받기·결재 없이, 저장 형식은 기존 `allowedTools`·`disallowedTools`), 설정 단순화(기본/고급 접기, `settingsSections.ts`), 직원 장비 탭 개편(`EquipmentTab.tsx`).
- 시험: `workspace`(474줄)·`remote-v2`·`approvalBand`·`toolPolicyRows`·`mobile`·`remote-hardening`.

### ④ 매뉴얼실 개편 (1차 + 마무리)
- 이름: 표시 이름 = frontmatter `title:`(`TITLE_KEY`), 내부 이름은 자동(영문 4자 이상이면 그대로, 아니면 `manual-`+무작위 6자, 겹치면 `-2`) — `shared/manualName.ts`. 화면·채팅 `/` 메뉴·랩·업무 보드·직원 팩(`PackManual.title?`)·원격 허용 필드(`V2_FIELDS.saveManual`)에 표시 이름.
- 새 매뉴얼 3갈래(`NewManualDialog`: 말로 설명→`draftManual`·예시 7개 `shared/manualTemplates`·직접 쓰기), 편집 창 분리(`ManualEditor`), 고급 설정 접기(`MoreToggle`), 빈 화면(`EmptyGuide`), 저장할 수 없는 이유(`shared/manualForm.ts`), 저장 후 "쓸 수 있게 하기"(기본 비어 있음+모두 선택).
- 마무리(1.3.0): 기존 매뉴얼 `saveManual`은 내부 이름을 서버에서 고정(`name: prev.name`, 직원·랩·팀 연결이 이름 기준이라 끊김 방지, 화면 잠금과 이중). `draftManual` 응답은 칸이 빠져도 문자열로 정리. `NewManualDialog`의 `isClosed` ref를 마운트 때 false로 되돌려 StrictMode 재마운트에서 편집 창이 안 열리던 문제 해결. 용어 "교육"→"쓸 수 있게 하기"(`dict` ko·en·ja·zh, 직원 채팅 알림 문구 포함).
- 시험: `scripts/manuals.test.mts` 외 `manualTitle`.

### ⑤ 결재 카드 효과 줄 2차
- 규칙 줄 확대: `approvalEffect.ts`(파일·Bash 행) + `approvalEffectUi.ts`(브라우저·컴퓨터) — Read·Glob·Grep·WebSearch, mv·cp·mkdir·rmdir·touch, git commit·add·pull, git reset --hard·git clean(위험 행), 스크립트 실행(솔직 문장).
- 규칙이 못 푸는 Bash: `approvalGuess.ts` `hintVerbs`가 위험 낱말을 찾아 동기 줄을 만들고, AI가 오면 `Approval.effectGuess { verbs, target?, unsure?, fromAi? }`로 보강(`main/approvalEffectAi.ts`, light, 8초 시간 초과, 동시 2·대기 5, 입력 800자, 숨은 글자는 안 보냄, 메모리 LRU 200·실패 60초, 한도 보류 중 호출 안 함). 최종 낱말 = 글자에서 찾은 낱말 ∪ AI 낱말 → AI는 위험을 더할 수만 있다.
- 화면: `approvalSummaryView(a)`(순수 함수)가 `{ headline, guessLine, rawOpen }`을 정하고, AI 줄은 `ApprovalSummary`(결재함·직원 패널·원격 웹)에만, 문장에 "AI 추정" 포함. 결과 불명·추정 줄은 원문을 펼쳐 둔다. 복원된 결재는 AI를 다시 부르지 않는다. 스위치 없이 늘 켬(대표 결정), 사용량은 결재를 올린 직원 몫.
- 안드로이드 옛 결재 화면(Kotlin)은 이번 범위 밖(후속 후보). 시험: `approvalEffectV2.test.mts`(275줄)·`approvalEffect.test.mts`.

### 버그 수정
- 링크 열기: `shared/externalLink.ts`·`main/externalLinks.ts`·`petWindow.ts`, 안드로이드 `WebShell.kt`(http·https만 기본 브라우저로, `V2ShellTest`). 매뉴얼·명령 버튼: `shared/mention.ts`·`chatRooms.ts`가 받는 사람을 늘 채워 SlashMenu를 바로 연다.

### ⑥ 업데이트 소식 개편 (최종 설계 `docs/design-refresh/updates-news/final.md`)
- 작성 형식: 버전마다 `### 한눈에 보기`(en At a glance · ja ひと目で · zh 一览) 3~5줄, 줄 앞 굵은 종류 말(`**새 기능**`·`**개선**`·`**수정**` 등, `KIND_BY_BADGE`). 기기 안내는 `###` 앞 한 줄. 1.3.0부터 필수(`changelog.test` `SUMMARY_FROM`, 한국어 줄 35자), 그 전 버전은 요약 없이 상세 그대로.
- 파서: `changelogParse.ts` 종류 `summary`, `parseSections`(Release 설명과 공용)·`summaryItems`. 화면: `UpdatesPage` — 설치 전 새 버전 카드(여러 버전은 하나로 묶고 이전 것은 한 줄, 건너뛴 버전은 점선·회색 칩, [지금 업데이트]는 `InstallButton`·`InstallConfirm` 재사용) → 지금 버전 카드 → 지난 버전 한 줄 접기. `ReleaseNotes`는 요약만 펼치고 상세는 "바뀐 점 n가지 모두 보기"(`MoreToggle` `moreLabel`)로 접음(`WhatsNew` 공용). 개선 아이콘 `improve` 추가(듀오톤 21종).
- 다음 버전 소식: `releases/latest` 확인은 그대로, `available`이 되면 그 버전 때 한 번 `releases?per_page=10`을 읽어(`loadNews`, 실패는 조용히·다음 확인 때 다시, 읽는 중 최신이 바뀌면 버리고 새 최신으로 다시 읽음) `UpdateStatus.news`로 보낸다. `parseNewsList`가 지금 초과~최신 이하 정식 버전만 높은 순, 앱 언어 섹션·이미지·주석 제거·버전당 6000자, 10개를 꽉 채우면 `isCut`(GitHub 링크). 언어별로 한 번만 푼다. 원격 글은 `Markdown isUntrusted`(링크·이미지·화면 이동은 글자만). 휴대폰 앱은 업데이트 통로가 없어 카드 없음(후속), 안내 창 요약화도 후속.

### ⑦ 보고 말투 — 쉬운 말 기본 (규칙 `docs/design-refresh/plain-report/rules.md`, 구현 기록 `final.md`)
- 설정 `reportStyle?: 'easy' | 'expert'`(없으면 쉬운 말, 휴대폰에서도 변경). `shared/reportStyle.ts` `reportStyleRule`이 `staff.reportStyle.easy/expert` 문안(4개 언어, 형식·결재·질문·위임 도구는 그대로, 문장 스타일만)을 고른다.
- 직원: `hired.ts` 세션 시스템 프롬프트에 언어 규칙 바로 뒤 한 번(새 세션부터). 비서: `secretary.ts` 질문마다 만드는 시스템 프롬프트(앱 비서·바탕화면 비서 공용, 바로 적용). 회의·데모데이 발언 프롬프트에는 넣지 않음. 설정 화면 '보고 말투' 라디오 2개.

## 다른 PC 직원 빌려주기·데려오기 삭제 + 연결 카드 합치기 (2026-11-13, 1.4.0)
- 대표 결정: 1.3.0에서 "다음 버전 삭제"로 정한 빌려주기·데려오기를 화면·코드에서 완전히 삭제. 설계 `docs/design-refresh/peer-removal/design-final.md`(박패턴 뼈대 + 최가독 단순화).
- 남김: 짝짓기(`main/peer/pairing`)·연결 유지(`peerClient`·`peerTransport`)·`PeerManager`(연결·목록·해제·다시 연결만)·`PeerRegistry`/`peerStore`(`peer` 표만)·`redact`(오류 기록)·B컴 슬롯·`view` 권한·`/v2/pair/*`·`/v2/peer/unpair`. `PairKind 'peer'`·`PEER_CAPABILITY`는 옛 앱 호환으로 값 유지.
- 지움: `peerHost`·`jobQueue`·`approvalRelay`·`remoteStaffView`·`peerIsolation`·`main/peer/sync/`·`remote/syncRoutes`·`shared/peerSync`, `office.ts`의 `Origin kind 'peer'`·`peerJobId`·격리·결재 중계·원격 직원 분기, IPC 7개(`peerRemoteStaff`·`peerAddStaff`·`peerRemoveStaff`·`peerCancelJob`·`peerChangeset*`·`peerApplyChanges`), `Staff.remote`·`Approval.peerChanges`, `delegation.peerJobStates`, 화면 `ChangesetCard`·`RemoteBadge`·`RemoteStaffPicker`·`ConnectedPcSection`·대화방 '다른 PC' 줄·보드 '연결 대기', 사전 `peerGuard`·`peerSync`.
- 옛 상대: 일 경로는 410 `peer_feature_removed`(본문을 읽지 않고 연결 닫기), 화면 보기 권한 없는 열쇠의 `/v2/call`은 hello만(예전 `decide` 허용 없음), 그 열쇠의 SSE는 hello·keep-alive만.
- 저장 데이터: `main/peer/legacyPeerCleanup.ts`가 `openDb()` 직후(사무실이 직원·랩을 읽기 전, 연결 시작 전) 1회 정리 — 진행 중 일·반영 안 한 변경 수를 센 뒤 옛 표 7개 `DROP IF EXISTS`, 폴더 `peer-workspaces`·`peer-blobs`·`peer-staging` 삭제, 랩 멤버·카드 담당·기록의 `p:` id 제거. 플래그 없이 멱등, 단계마다 실패해도 계속(오류 기록). 닫힌 일이 있으면 사무실 대화에 `peer.retired.*` 한 줄(리더 세션은 깨우지 않음). `peer` 표·토큰 폴더·워크스페이스 목록은 그대로.
- 화면(대표 정정·시안 v3 확정 2026-11-13, `docs/design-refresh/peer-removal/connect-card-mock.html`): 설정 › 연결은 **'다른 기기 연결' 카드 하나**(`connect/ConnectSection.tsx`) — 문제 알림 띠 → 연결 켜짐/꺼짐 + 켜기·끄기 → 기기 목록 하나(`connectModel.devicesOf`: 휴대폰 · 이 PC에서 보는 PC(짝+목록 항목을 `peerId`로 한 줄, 열기·이름·색·목록에 추가·다시 연결·끊기) · 이 PC를 보는 PC) → [＋ 기기 추가] → 고급 설정(연결 방식 바꾸기 포함) → 휴대폰 모두 끊기. 끊기는 한 가지 뜻(짝 해제 + 목록에서 빼기). '연결한 PC' 카드·1.3.1 단계 화면(①②③)은 없앰. **기기 추가 창**(`WorkspaceWizard`+`wizard.ts`, 조각은 `connect/ConnectParts.tsx`): 휴대폰 · 다른 PC 보기 · 이 PC 보여 주기 세 갈래가 같은 4장(무엇을 → 어디서(연결 방식 / 그 PC 위치) → 준비물(Tailscale이 뭔지·이 PC 상태·PC/iPhone/Android 공식 다운로드 링크 tailscale.com/download, 같은 와이파이면 짧은 안내) → 연결(켜기+QR / 코드 입력+이름·색 / 켜기+연결 코드)). 이미 켜져 준비된 PC는 휴대폰·이 PC 보여 주기에서 바로 4장. 위쪽 PC 바꾸기 메뉴의 'PC 추가'는 이 창의 PC 갈래로, '관리'는 이 카드로.
- 시험: `legacyPeerCleanup`(새), `connectModel`(합친 줄), `peerE2E`(연결·410·hello만·SSE), `redact`(peerGuard에서 옮김), `peerRegistry`·`delegation`·`approvalBand`·`tokenSaving`·`secretary`·`remote-v2` 수정. 삭제: `peerHost`·`peerQueue`·`peerGuard`·`peerSync*` 시험.


## 도우미(서브에이전트) 쓰기 + 사용 중 표시 (2026-11-25, 버전 미정)
- 대표 결정: 직원 장비에 '도우미 나눠 쓰기' 스위치(처음엔 Claude 직원만 → 2026-12-09 GPT 직원도, 기본 꺼짐, 휴대폰도 PC와 같이 켜고 끔). 화면 이름은 '도우미'('서브에이전트'·'분신' 안 씀). 사무실은 머리 위 '×N' 말풍선(감정 말풍선이 뜨면 감정 먼저, 끝나면 ×N), 업무 모드에선 사무실 말풍선만 숨김. 시안·규격 `docs/design/subagent-indicator/`(`handoff.md`).
- 세기: SDK system `task_started`(task_type `local_agent`, ambient·skip_transcript 제외)·`task_notification`으로 `ClaudeRuntime`이 목록을 고쳐 `helpers` 이벤트 → `hired.ts`가 `Staff.helpers`(저장 안 함). 턴 결과 때 끝난 도우미를 지우고(도는 백그라운드 도우미는 남김), 세션을 열고 닫을 때 비움. 규칙은 `shared/helpers.ts`(2명 이상·스위치 켬·Claude만 표시, 머리말은 도는 중 N명 / 이번 턴 2명 이상 쓰고 모두 끝남).
- 켜면: 지시문 `staff.helpers.guide`(2명 이상 동시에 나눠 맡기고 직접 취합). PreToolUse 훅의 `agent_id`로 도우미 안에서 부른 사무실 도구(`mcp__office__*`)·`Agent`/`Task`를 막음(`staff.deny.helperTool`). 끄면 지금과 같음(막지 않음). 건당 비용 상한은 넣지 않음 — 직원 세션은 계속 이어지는 query라 SDK `maxBudgetUsd`가 턴 단위가 아님(대표 결정 필요).
- 화면: `components/helper-badge.tsx` — 카드 '도우미 N' 칩(상태 글자 옆)·직원 목록 줄과 업무 카드 '×N'·`ProgressLine`(대화방·직원 패널) 뒤 '· 도우미 N명과 함께 ▾'(@container 320 미만이면 ×N, 펼치면 번호·제목 원문·경과 시간/끝남)·세로 폰 직원 패널과 업무 상세는 `HelpersBar`·장비 탭 `HelpersCard`(카드 전체가 스위치, 노란 비용 경고 상시). 사무실은 `emoteArt.artHelperBubble`(감정 말풍선 틀, 폭만 숫자에 맞춤)·`IsoOfficeScene.drawHelper`. 원격 `setEquipment`에 `helpers` 허용.
- 시험: `helpers.test.mts`(이벤트 고르기·시작/끝/정리·표시 기준·막는 도구·시간 표기).
- GPT(Codex) 직원도 (2026-12-09, v2): Codex 0.164는 하위 에이전트(`features.multi_agent`)가 기본으로 켜져 있어 스위치를 두 엔진 모두에 보이고, 켜면 지시문 도구 이름만 `spawn_agent`로(`helperToolName`). 끄면 Claude와 같이 막지 않음. 시작·끝은 직원 대화의 `subAgentActivity` 항목(kind started/completed/interrupted, id=`agentThreadId`, 이름=`agentPath` 끝)으로 `codexHelperActivity`. Codex는 도우미 대화의 알림(답 글·턴 시작/끝·토큰)도 같은 연결로 보내므로 `threadId`가 직원 대화가 아니면(`isHelperThread`) 직원 이벤트로 넘기지 않음 — 전에는 도우미 답이 직원 답으로, 도우미 턴 끝이 직원 턴 끝으로 잡혔음(엔진 기본값이라 스위치와 상관없이 생기던 문제). 도우미 토큰은 대화별 누적값을 직원 것과 합쳐 결과에(`totalUsage`), 도우미가 부른 도구는 `onToolUse(fromHelper=true)`로 사무실 도구를 막고, 승인 없이 도는 도구를 막을 땐 그 도우미 턴만 끊음. `/review`는 직원 대화 번호로 돌아 영향 없음(실측). 시험 `codexHelpers.test.mts`(실제 알림 녹화 `fixtures/codex-subagents-0.164.json` 재생).
- 빠르게 하기는 1.10.0부터 두 엔진 모두(Codex는 turn/start `serviceTier: 'priority'`, 0.164 모델 목록 전부 지원).

## GPT 직원 엔진 차이 줄이기 (2026-12-09, v2)
- 가벼운 AI 자동 전환: 쉬운 일(`isLightTask`)이면 Claude는 Haiku, GPT는 마지막 연결 확인의 모델 목록(`codexModels` 훅 = `lastProviderStatus().codex`) 중 단가표(`codexPricing` PRICES)로 가장 싼 모델(`lightCodexModel`) — 지금 모델(기본이면 `defaultModel`)보다 쌀 때만, 단가 모르는 모델은 안 고름(이름으로 추측 안 함). 장비 '쉬운 일은 가벼운 AI로' 끄기 칸을 두 엔진 모두에. Codex 런타임은 요청 모델이 바뀌면(`modelAsked`) 다시 골라 가벼운 모델 → 기본으로도 돌아옴.
- 토큰 절약: GPT 직원은 모델 대신 생각 깊이 한 단계(`EFFORT_STEP_DOWN` 가장 깊게·매우 높게 → 깊게 → 보통, 보통 이하는 안 건드림, 기억보다 먼저) — Top 3 `{ kind: 'effort' }`, 절약 모드 새 직원은 생각 깊이 낮게 + 기억 짧게(`HireInput.effort`, 원격 hire 칸 허용·값 검사). 대표 결정.
- 엔진 차이로 둠(대표 결정): 앱 밖 Codex 대화 데려오기·분신 만들기(보기 전용 유지). 그 밖의 차이 — Claude 설정 명령 vs Codex `/compact`·`/review`·`/goal`, GPT만 셸 인터넷 허용 — 는 엔진 고유 기능.

## 보고·결과물 화면: 결과물·보고 탭 나누기와 따로 보관 (2026-12-17, 2.0.0)
- 탭: 결과물(처음 열림) / 보고 / 하루 기록. 결과물 탭은 업무가 아니라 결과물 한 개가 카드 한 장, 보고 탭은 업무별 보고 목록.
- 보관: `shared/gallery.ts` `GALLERY_LIMITS { outputs: 1000, reports: 300 }`(`GALLERY_OUTPUT_MAX`·`GALLERY_MAX`) — 전에는 합쳐서 300건. 기준은 `hasGalleryOutputs`(images·artifacts·docs 중 하나라도 있으면 결과물, 바뀐 파일만 있으면 보고 쪽). 세는 단위는 결과물 개수가 아니라 업무(갤러리 항목). `mergeGalleryEntry`가 최신순으로 두 몫을 따로 세고 넘친 옛 항목만 `dropped`로 보낸다(한도를 숫자로 주면 예전처럼 합쳐 셈). 나중에 결과물이 붙은 항목은 결과물 몫으로 옮겨 센다. 적용은 `office.ts` `galleryIo()`.
- 순수 계산 `shared/resultsView.ts`: `ResultItem`·`expandItems`(업무 1건의 images→artifacts→docs를 하나씩, 바뀐 파일 제외)·`filterItems`·`dedupeItems`(같은 결과물이 여러 업무에 있으면 최근 것 하나)·`groupByDay(..., 'span')`(오늘·어제 / 지난 7일 / 그 전). 종류 거르기는 결과물 탭에서 화면·문서만 쓰고 보고 탭의 '파일·보고' 조건은 무시(`itemsFilterOf`).
- 이어 보기: '더 보기' 단추 없이 바닥 600px 안에서 50개씩 이어진다(`components/load-more.tsx` — 결과물·보고·하루 기록 시간순). 하루 기록 직원별 묶음의 'n건 더 보기'는 접고 펴는 단추라 그대로.
- 카드: `ResultCards.tsx`. 제목은 늘 두 줄 자리(넘치면 …), 직원·시각·종류는 한 줄이라 제목 길이와 상관없이 높이가 같다. `ResultPreview.tsx`는 화면에 보이는 카드만 미리보기를 만들고(IntersectionObserver) 벗어나면 비운다. 못 만들면 종류 아이콘과 제목이 있는 문서 모양 카드.
- 문서 미리보기 대기열: 동시에 3개까지만 불러오고, 틀이 다 뜬 뒤 다음 것을 부른다 — 원격 창·휴대폰은 맡긴 문서를 최근 4개만 들고 있어서. 원본 글은 화면 상태에 두지 않고 주소만 쓴다. 크게 보기가 열려 있으면 대기열을 멈춘다.
- 휴대폰·원격 창의 요청 아끼기: 카드 미리보기는 `artifactOpen`이 아니라 `lib/artifactPreview.ts` → `remoteOffice.ts` `previewArtifact(ref)`로 만든다. 카드가 아는 id·version·kind·title을 써서 PC에는 `read` 한 번만 보낸다(`artifactList`·`artifactVersions` 없음). 받은 원문은 `lib/loadCache.ts`에 id@version으로 두고(32MB까지, 오래 안 쓴 것부터 버림, 같은 것은 동시에 한 번만 받음) 다시 보일 때는 셸에 새로 맡겨 주소만 새로 받는다 — 주소를 보관하면 최근 4개 밖으로 밀려나 빈 화면이 된다. 크게 보기도 이 원문을 쓴다(목록·버전은 열 때마다 받음). 워드·엑셀·PPT 카드의 `docPreview` 결과도 같은 방식으로 둔다(16MB).
- 미리보기 실패는 알리지 않고 문서 모양 카드로 남는다. 파일 없음·5MB 초과는 다시 묻지 않고, 결과물 받기를 모르는 예전 PC(`not_found`)는 한 번 알면 다시 연결될 때까지 미리보기를 묻지 않는다. 다시 연결하기 전에 보낸 요청의 늦은 답은 성공·실패 모두 새 연결의 상태를 바꾸지 않고, 늦은 `not_found`는 새 연결에서 다시 읽는다. 직접 크게 열거나 내려받을 때의 "PC를 업데이트해 주세요" 안내는 그대로.
- 크게 보기 `ResultViewer.tsx`: 기존 Dialog로 만들어 휴대폰 뒤로 가기가 Esc 길로 닫는다(history API 안 씀). 문서는 ArtifactViewer 본문(`ArtifactViewerBody`)과 DocViewer 본문(`DocPreviewBody`)을 그대로 넣는다. 이전·다음은 거른 목록, 거기에 없으면 같은 업무의 결과물. 고른 카드(`PickedItem`)는 찾는 열쇠로만 쓰고 값은 `currentItem`이 최신 목록에서 찾는다: 같은 key → 목록에서 골랐으면 같은 sourceId(다른 업무로 다시 올라온 것) → 어디에도 없으면 고른 그대로. 보고에서 연 예전 결과물은 그 업무에 머문다. 새 버전이 올라오면 새 버전으로 다시 연다. '보고 읽기'는 보고를 옆(휴대폰은 아래)에 함께 연다. 닫으면 연 카드로 초점이 돌아온다.
- 기간 표시: 결과물 탭은 거르지 않을 때 찾기 단추 왼쪽에 '최근 30일'(폰은 ⋯ 줄)을 적는다.
- 이동: `openResult`는 보고 탭에서 그 업무를 연다. 검토가 끝나면 탭은 바꾸지 않고 알림만 띄운다(보고 탭이면 그 결과를 고른다). 휴대폰 뒤로 가기는 보고 상세 → 목록을 먼저 닫는다(`mobile/backStack.ts`). 목록 다시 받기 신호는 짧은 시간에 겹치면 한 번만(`useResultsSync`).
- 대화방 '사진·결과물' 모음(`RoomMedia.tsx`): 사진과 결과물을 `chatPage(room, { media })` → `db.roomMediaPage`로 종류별로 따로 60글씩 불러온다. 대화 목록(`store.chat`)에는 합치지 않고, 연 뒤에 새로 온 글만 더한다(`shared/roomMedia.ts`). 탭 숫자는 방 전체 개수, 스크롤 상자도 탭마다 따로. `media`를 모르는 예전 PC면 받은 대화에서 골라 쓰고 숫자는 불러온 만큼.
- 시험: `resultsView.test.mts`(펼치기·거르기·중복·묶기), `roomMedia.test.mts`(종류별 찾기·이어 붙이기·예전 PC), `gallery.test.mts`(결과물 판정·따로 세는 한도), `loadCache.test.mts`(보관함), `mobile.test.mts`(미리보기 요청 수·예전 PC).

## 업무 대화방: 업무마다 대화를 따로 보기 (2026-12-17, 2.0.0)
- 규칙·통로·정한 동작은 `docs/specs/task-thread.md`(4절 규칙, 11절 통로·뒤쪽, 11-2 화면). 무엇이 어디에 보이는지는 `shared/taskThread.ts`(`isShownInRoom`·`isShownInThread`)만 쓴다 — 화면에서 새 규칙을 만들지 않는다.
- 방별 글: 각 방에는 그 방 글만(`messagesInRoom`, 전체 방에 다른 방 글을 접어 보여 주지 않는다). 사용량·한도 보류/재개·완전 자율 마침은 대화방에 올리지 않고 앱 알림으로 보내며, 최근 10건을 스냅샷 `notices`에 담아 휴대폰·원격 화면은 위 한 줄로 알리고 사용량 화면 '최근 안내'에서 다시 본다(`shared/officeNotice.ts`). 예전에 쌓인 안내는 앱이 만든 문구 전체와 같을 때만 읽을 때 거른다(`shared/chatNotice.ts`). 턴의 보고는 첫 지시와 대표의 말·업무 카드의 방에만(`reportOrigins`), 받은 일이 비면 하던 방(`lastRoom`).
- 상태 `features/roomWork/thread.ts`: 열린 업무·그 글·읽은 자리(`aiOffice.threadSeen`, 단체방 `chatSeen`과 따로)·안 읽은 수(업무 줄에만 표시한다. 방·메뉴 '대화' 배지는 방을 열면 보이는 글만 센다 — `chatUnread.ts`). 처음·이전 글은 `taskThread`, 새 글·바뀐 글은 `store.onChatMessage`로 이어 붙인다. 여는 길은 `openTaskThread(업무, 글?)`, 글로 가기는 `goToMessage`가 단체방인지 업무 대화방인지 정한다.
- 화면 `ChatPage.tsx`: `MessageList`·`Composer`를 `thread` 값으로 함께 쓴다. 업무 대화방이 열리면 단체방 목록은 `isHidden`으로 가려 보던 자리를 지킨다. 머리 `ThreadHead.tsx`, 옆 칸·'업무 정보' 시트는 `RoomWorkDetail.tsx`.
- 받는 업무 `TargetBar.tsx`: `useChatTarget`이 `previewChatTarget`을 글이 350ms 멈추면 묻고 늦은 답은 버린다. 예약 메뉴(`ReserveMenu`)도 같은 값·같은 목록을 쓴다. 빠른 대화 방에서는 묻지 않는다.
- 시험: `taskThread.test.mts`(이어 붙이기·읽은 자리), `taskThread.office.test.mts`(뒤쪽). 미리보기는 `mobile-preview.html?thread=one|many|hidden`(`mobile/preview/threadFake.ts`).

## 사무실 모드 기준 안내와 소개, 작은 일은 바로 (2026-12-30, feature/office-3d)
- 안내 두 벌: 둘러보기·연습·도움말·처음 안내는 `useIsOfficeOnly()`이면 사무실용(`dict/officeGuide.ts`), 아니면 예전 업무 모드용을 쓴다. 한쪽을 고치면 다른 쪽도 맞는지 본다.
- 계획 규칙: 한 사람이 한 번에 끝내고 되돌리기 쉬운 일은 계획·결재 없이 바로 한다. 큰 일·되돌리기 어려운 일은 계획부터(2026-12-09 결정을 작은 일에 한해 바꿈). 측정은 `docs/plans/answer-quality/speed-2026-12-30.md`.
- 큰 일 마무리(`staff.bigWorkGuide`): 빠뜨리기 쉬운 일(새 앱·화면과 서버가 함께 있는 기능, 여럿이 쓰는 것, 원인을 찾아 모두 고치는 일, 조건 여덟 이상·코드 파일 다섯 이상, 되돌리기 어려운 일)은 보고 전에 도우미 한 명이 요청 원문만 보고 확인한다. Claude 직원의 확인자는 Opus다(이미 Opus·Fable이면 같은 모델, `checkerModelNote`). '도우미 쓰기' 스위치와 무관하며, 도우미는 늘 사무실 도구를 못 쓴다. 대표의 요청 원문은 단계 담당·검토·취합 지시에 함께 간다(`ownerWords`).
- 확인 없이 끝내기 막기(`shared/bigWork.ts`): 한 턴에 코드 파일 다섯 이상 또는 새 코드 400줄 이상을 쓰고 도우미를 안 불렀으면 Stop 훅이 한 번만 돌려보낸다(`staff.bigWorkNudge`). 시험·문서는 세지 않고, 셸로 만든 파일은 못 센다. GPT 직원은 지침만 받는다.
- 안 돌려 본 코드 막기(`shared/runWatch.ts`, 2026-12-31): 고친 코드가 10줄 이상이거나 세 파일 이상인데 그 뒤로 시험·실행·화면 보기가 한 번도 없으면 끝낼 때 한 번 돌려보낸다(`staff.runNudge`). 꼼꼼하게면 작은 수정도 본다. 문서·꾸밈(css)·임시 폴더는 뺀다. 돌렸는지만 보고 결과가 맞는지는 판단하지 않는다. Claude는 Stop 훅, GPT는 턴이 끝날 때 같은 대화에서 이어 하게 한다(`codex.ts` `keepGoing`).
- 확인하는 방법 붙이기(`withCheckerBrief`): Claude 직원이 부탁 글에 `[CHECK_RESULT]`를 적으면 앱이 `staff.checkerBrief`를 도우미에게 붙여 보낸다. GPT 직원은 지침에서 읽고 직접 전한다.
- 지난 지적 기억: '다시 요청'에 적은 고칠 점을 지식 창고에 `feedback`으로 남긴다. 업무로 맡기면 관련 기록 셋까지, 대화로 시키면 많이 겹치는 지적만(`pastFeedback`) 함께 보낸다.
- 개발창의 GPT: 앱에 든 Codex(`app/vendor/codex`, git에 없음)를 쓴다. 새 작업 폴더에서도 빠지지 않게 `pnpm start` 전에 `fetch-codex.mts`가 돈다.
- 일 나누기(`staff.leadGuide`): 큰 결과물도 기본은 한 명이 만든다. 팀은 대표가 팀·여러 직원을 짚었거나 한 명에게 너무 클 때 — 약속 문서 → 겹치지 않는 단계는 동시에(중간 검토 생략) → 만들지 않은 직원의 마지막 확인. "빠르게"면 확인을 빼고 "꼼꼼하게"면 작은 일에도 넣는다. 측정은 `docs/plans/answer-quality/build-app-2026-12-31.md`.
- 싼 모델 자동 전환(`isLightTask`): 분류·요약·번역만. 정리·취합·집계는 직원 모델 그대로.
- 답변 판(`officeAskPlace`): 3D 사무실은 그림이 화면 맨 위까지 차므로 `minTop`으로 맨 위 알림 줄(44px)을 비켜 놓는다.
- 소개 페이지·리드미: 사무실 모드가 기본, 업무 모드는 카드 한 장과 FAQ로만 알린다. 사진 찍는 법은 `site/assets/screens/README.md`.

## 확인 과정 보이기 · 빠르게/꼼꼼하게 · 진열대 · 자리 비운 동안 · 실제 기록 · 간단히 보기 (2026-12-31, feature/office-3d)
- 원칙: 화면은 **실제로 일어난 일만** 보여 준다. 기록이 없으면 장면도 숫자도 없다. 게임 요소(별·코인)와 AI가 하는 일은 서로 영향을 주지 않는다.
- 확인 기록(`shared/checks.ts` `CheckWatch`): 도우미에게 준 부탁에 `CHECK_RESULT` 표시가 있으면 확인으로 보고, 도우미의 마지막 말(`SubagentStop` 훅)에서 찾은 문제 수를 읽는다. 다음 확인이나 고친 흔적이 있어야 '고침'이다. 직원 `checks`와 업무 `checks`에 남는다. **GPT 직원은 도우미 부탁 글을 볼 수 없어 확인 장면·기록이 없다.**
- 3D 장면(`people3d.ts`): 확인 담당이 가까이에서 걸어와 결과물을 받아 써 보고, 문제 수나 통과를 말하고 돌아간다. 팀 업무는 앞 단계가 끝나고 다음 단계가 실제로 시작될 때 결과물을 건넨다(`handOver`). 완료 알림에도 결과를 한마디 붙인다.
- 방식 고르기: `Task.pace`(`fast`·`careful`, 없으면 알아서). 나눠 맡은 일은 맨 위 업무를 따른다. 직원에게는 `staff.msg.pace.*`로 전하고, `BigWorkWatch.takeNudge(pace)`가 빠르게면 돌려보내지 않고 꼼꼼하게면 작은 일도 돌려보낸다. 걸린 시간은 그 직원의 지난 기록이 있을 때만 적는다.
- 진열대: 로비의 `results` 물건에 최근 결과물 12개를 놓고, 누르면 그 결과물이 바로 열린다(`useShelf`, `SHELF_MAX`).
- 자리 비운 동안(`shared/awayReport.ts`): 2시간 넘게 비웠다가 돌아왔고 새 일이 있을 때만 아일랜드 한 줄로 알리고, 누르면 끝난 일·막힌 일·정할 일 세 줄이 열린다. AI를 쓰지 않는다.
- 실제 기록(`SkillCard.tsx`): 확인 한 번에 통과·다시 요청 없이 끝남·보통 걸린 시간. 기록이 없으면 칸을 숨긴다.
- 간단히 보기(`shared/simpleView.ts`): 새 회사(레벨 1, 끝낸 일 3건 미만)는 저절로 켜져 별·선물·행사·소원·회사 단추를 숨긴다. 사무실 설정에서 바꾸면 그 뒤로는 고른 대로 한다.
- 휴대폰: 15초 넘게 만지지 않으면 초당 20장으로 그린다(`IDLE_GAP_MS`). 기능 화면을 열면 사무실은 그리지 않는다. 컴퓨터에서 느린 기기를 흉내 내 잰 것이고 실제 휴대폰으로는 재지 못했다.
- 시험: `checks.test.mts`, `awayReport.test.mts`, `bigWork.test.mts`, `runWatch.test.mts`.

### 더 생생한 사무실 (2026-12-31)

- 책상·의자: 책상 6종(트리플 모니터·드로잉·정원·레트로·음악 작업·워킹)과 의자 6종(회전 스툴·빈백·흔들의자·그네·고양이·안마)을 더해 모두 32종이다. 종류마다 모양뿐 아니라 직원이 쓰는 몸짓이 다르다(`map/office3d/gear3d.ts` 모형, `acts3d.ts` `GEAR_ACTS` 몸짓).
- 스탠딩 책상: 22~44초마다 상판이 오르내리고 직원이 앉았다 선다. 워킹 책상은 의자 없이 걸으면서 일한다.
- 몸짓: 일할 때·쉴 때·서 있을 때 고르는 몸짓을 `acts3d.ts` 한 곳에 모았고, 같은 몸짓을 이어서 고르지 않는다. 의자는 직원과 함께 돌고 기운다.
- 말: 두 사람 대화 44가지, 네 마디 대화 8가지, 혼자 하는 말, 장비마다 두 마디(`shared/office3dTalk.ts`, 문구는 `i18n/dict/office3dTalk.ts`). 모두 꾸민 말이라 실제 업무가 끝났거나 막혔다는 뜻으로 들리는 문장은 넣지 않는다.
- 말풍선은 이름표보다 먼저 놓고, 막히면 조금씩 올린다(`Office3dView.tsx` `placeTags`).
- AI를 쓰지 않는다. 실제 일의 진행에도 영향이 없다.
- 시험: `office3dLife.test.mts`.

### 직원이 쓰는 놀이 기구 (2026-12-31)

- 쉬는 직원만 기구로 걸어가 10~40초 쓰고 자리로 돌아온다. 둘 이상이 쓰는 기구는 친한 동료부터 데려간다. 일하는 직원은 가지 않고, 놀다가 일을 받으면 바로 내려온다. AI를 쓰지 않고 실제 일에도 영향이 없다.
- 걷는 사람은 서로 겹치지 않고 벽을 뚫지 않는다(12-31, `steer3d.ts`·`nav3d.ts`). 직원·손님·견학단·비서가 서로를 보고 비켜 가고, 비킬 곳이 없으면 멈춰 기다린다. 길은 벽에서 어깨만큼 떨어지고 문은 가운데로 지난다. 7초 넘게 막혔을 때만 갇히지 않게 좁혀 지난다. 테스트: `office3dWalk.test.mts`.
- 전부터 팔던 15종: 당구대, 피아노, 다트판, 샌드백, 테이블 축구, 요가 매트, 클라이밍 벽, VR 부스, 안마 의자, 드럼, 실내 자전거, 인형뽑기, 이젤, 퍼팅, 탁구대.
- 새 가구 10종: 노래방 부스, 포토 부스, 농구 게임기, 족욕탕, 보드게임 테이블, 에어하키, 댄스 게임기, 미니 트램펄린, 라면 바, 붕어빵 수레. 붕어빵 수레는 간식처럼 들러서 본다.
- 자리·자세·공의 움직임은 `toys3d.ts` 한 곳에 있고, 누가 언제 가는지는 `people3d.ts`의 `playToy`가 정한다. 같은 때 노는 사람은 쉬는 직원의 절반까지(적어도 2명).
- 회의실과 대표실에 놓은 기구, 움직임 줄이기를 켠 때는 장식으로만 둔다.
- 혼잣말은 기구마다 두 마디(`d3.talk.toy.<모형>.<n>`, 4개 언어). 시험: `office3dToys.test.mts`.

### 바깥 풍경·층별 방·방 이름과 크기 (2026-12-31)

- 바깥(`town3d.ts`): 뒷골목과 산책길이 큰길 위로 겹치지 않고 큰길에서 끊긴다. 회사 땅의 옆과 뒤는 산책길로 이어진다. 빈터는 집·가게·농구장·텃밭·주차장·학교·농장으로 채웠다. 행인도 새 길을 걷는다(`StreetLife` `lanes`).
- 층별 방(`plan3d.ts` `FLOOR_THEMES`): 2층 실험실·촬영·음악실, 3층 운동실·수면실, 4층 강당·카페, 5층 스카이 라운지·트로피 홀. 위층마다 남쪽 줄에 두 방을 두고(번호 `theme`·`theme2`), 북쪽에 남는 자리도 층마다 다른 방으로 채운다. 넘친 팀이 남쪽 줄을 먼저 쓴다.
- 위층 회의실은 폭 8칸, 레벨 14부터 2·3층은 더 넓다. 가구는 `furniture.ts` `themed`가 놓고, 쉬는 직원이 그 기구를 쓴다.
- 대표가 먼저 지은 방이 층별 방 자리와 겹치면 지은 방을 남기고 층별 방을 뺀다(`applyDoc`). 층별 방의 처음 별은 평판에 넣지 않는다(`fameOf`).
- 직접 지을 수 있는 방: 운동실·실내 정원·실험실·촬영·음악실·수면실을 더해 10종.
- 방 이름: 모든 방에 20자까지 지을 수 있고 비우면 처음 이름으로 돌아간다. `Office3dDoc.names`(열쇠 `roomKey`), 옛 화면이 이 칸을 빼고 보내면 그대로 둔다.
- 방 크기: 대표가 지은 방만 바꾼다(팀 방은 직원 수에 맞춰 저절로 커진다). 변·모서리를 끌면 칸 수와 차액이 보이고, 놓으면 공사 없이 바로 바뀐다. 줄이면 차액을 돌려받는다. 새 벽에 걸린 물건은 가진 것으로 돌아간다. 겹침·복도에서 떨어짐·위층 받침은 `checkResize`가 막는다.
- 그릴 삼각형은 28~43% 늘었고, 컴퓨터에서 잰 초당 장수와 한 장 그리는 시간은 거의 같다. 실제 휴대폰으로는 재지 못했다.
- 시험: `office3dDecor.test.mts`. 다음에 넣을 만한 게임 요소: `docs/plans/office-growth-game/ideas-2026-12-31.md`.

## 목표 고르기 · 프로젝트 건물 · 회사 건물 일곱 가지 · 이달의 직원 화면 (2026-12-31, feature/office-3d)
- 기획은 `docs/plans/office-growth-game/plan.html`(1차). 2차(조언·신문)와 3차(취향·본뜨기)는 아래 절에 있다.
- 목표(`shared/office3dStarts.ts`, `main/officeStart.ts`): 여섯 가지 중 하나를 고르고 두 가지를 적으면 담당 직원·프로젝트·할 일 카드가 준비된다. AI를 부르지 않고 일도 시작하지 않는다. 맞는 직무의 직원이 있으면 새로 뽑지 않는다. 할 일은 보통 업무 카드라 보드·결재가 그대로 쓰인다.
- 보상은 메인만 준다: 할 일마다 500만(목표 하나에 다섯 번까지), 셋 이상 하고 모두 끝내면 3,000만 한 번. 세 가지를 끝내면 정해진 방 하나를 8×6칸까지 무료로 짓고(`isFree`), 허물면 다시 쓴다. `starts`는 화면이 보내도 무시한다.
- 건물 단계(`shared/office3dSites.ts`): 목표로 시작한 프로젝트는 끝낸 할 일의 비율로, 나머지는 벽돌(간단 1·보통 3·큰 일 10)로 센다. 손으로 옮긴 카드·연습·나눠 맡긴 하위 업무는 세지 않는다. 저장하는 것은 모습(`look`)·세우기(`pins`·`off`)·보여 준 단계(`seen`)뿐이고, 한 번 자라면 줄지 않는다.
- 장면(`projects3d.ts`, 모형 `sites3d.ts`): 회사 옆 가게 자리에 정문에서 가까운 순으로 여섯 채까지. 자랄 때는 가장 많이 일한 직원이 망치질한 뒤 새 모습이 나오고, 누르면 넘어간다. 위층을 보고 있으면 맨 위 알림 줄로 먼저 알린다. 처음 켠 날은 그때까지의 기록을 이미 본 것으로 친다. `seen`은 PC 앱 창만 저장한다.
- 회사 겉모습(`company3d.ts`): 차고 → 벽돌 작업실 → 2층 상가 → 오피스 빌딩 → 유리 사옥 → 전망 타워 → 캠퍼스(Lv 1·3·6·10·14·18·20). 밖에서 볼 때만 그리고, 안쪽 배치·가구 자리는 그대로다.
- 이달의 직원(`Star3d.tsx`): 로비 액자의 이름표나 경영 현황에서 연다. 순위는 이달에 낸 결과 수(`office3dBest`, 3등까지)이고 박수는 몸짓일 뿐 기록을 바꾸지 않는다.
- 스크롤 막대: 앱 전체가 얇고 홈이 투명한 막대를 쓴다(`index.css`). 유리 메뉴는 둥근 모서리에 닿지 않게 위아래를 비운다.
- 시험: `office3dSites.test.mts`(단계·보상·이용권 규칙), `office3dStart.test.mts`(실제 Office로 준비·보상·무료 방·순위).

## 조언 한 줄 · 주간 신문 (2026-12-31, feature/office-3d)
- 조언(`shared/office3dAdvice.ts`, `features/adviceBand.tsx`): 사무실 모드 PC에서 모두 쉬고 다른 알림이 없을 때 맨 위 알림 줄에 한 가지만. 순서는 하루 넘게 멈춘 일 → 확인 안 한 결과 3개 → 한 직원에게 몰린 일 → 대표가 정한 예산의 80% → 목표의 다음 할 일. 같은 말은 하루에 한 번이고 닫으면 그날 다시 안 나온다. 예산이 처음 값(50달러)이면 대표가 정한 것으로 보지 않는다. 기록은 기기에 둔다(`ai-office:advice`).
- 조언을 누르면 그 할 일이 열리고, 관련 직원이 있는 층으로 옮겨 방을 9초쯤 색으로 표시한다. 예산이면 비용 색 지도를 켠다.
- 신문(`shared/office3dPaper.ts`, 화면 `Paper3d.tsx`·`papers3d.ts`): 월요일에 지난주 것을 한 부 만든다. 특집은 일·사람·사무실 화보·기록 네 가지이고 지면 모양이 다르다. 창업일·레벨 문턱·계절 첫날에는 호외, 소식이 적은 주에는 엽서다. 같은 특집을 두 주 이어서 내지 않고 제목과 코너도 돌려 쓴다.
- 숫자는 모두 메인이 업무·회의·장부 기록에서 센다. 나눠 맡긴 하위 업무·연습·그만둔 일은 세지 않는다. 지어낸 말에는 '재미로 읽는 칸'을 붙인다. AI를 부르지 않고 벌도 없다.
- 새 신문은 로비 데스크에 놓이고 알림 줄로 한 번 알린다. 지난 신문은 경영 현황 › 회사에 1년 치(호외 포함 64부)를 둔다. 네 특집과 호외를 다 펴 보면 신문 가판대(`d3-newsStand`)를 받는다.
- 이미지로 저장(`lib/saveNode.ts`)하면 업무 제목·대표의 말·회의 내용이 '비밀'로 가려진다. 스위치로 보이게 할 수 있다. 휴대폰 화면에는 저장이 없다.
- '가장 붐빈 곳'은 화면이 놀이 기구를 쓴 수를 5분마다 메인에 더한 값이다. 화보 사진은 처음 볼 때 그 자리에서 찍어 붙인다.
- 새 회사(업무 세 건을 끝내기 전)에는 조언도 신문도 없다.
- 시험: `office3dPaper.test.mts`(숫자·20주 이어 만들기·조언), `office3dPaperOffice.test.mts`(실제 Office로 저장·읽음·가판대).

## 직원 취향 · 방 본뜨기 (2026-12-31, feature/office-3d)
- 취향(`shared/office3dTastes.ts`): 열두 가지 중 직원마다 두 가지. 정하지 않으면 직원 번호로 저절로 정해지고, 대표가 바꾼 것만 문서의 `tastes`에 저장한다. 직원 설정 › 기본의 '취향' 카드에서 언제든 무료로 바꾼다. 아침형과 올빼미, 수다쟁이와 조용한 편은 함께 고를 수 없다.
- 취향이 바꾸는 것은 쉴 때 가는 곳·쓰는 기구·몸짓·혼잣말·먼저 비는 소원·신문 인터뷰뿐이다. 답변의 품질·속도·말투와는 상관없고, AI에게 보내는 글에는 절대 넣지 않는다(시험으로 막아 둔다).
- 꾸미기를 마치면 새로 놓은 가구를 좋아하는 직원이 먼저 가서 써 보고 고맙다고 한다. 한 번에 세 개까지만 반기고, 움직임 줄이기에서는 하지 않는다.
- 본뜨기(`shared/office3dPrints.ts`, 화면 `Prints3d.tsx`): 꾸미기에서 방을 눌러 '본뜨기'를 고르면 보관함(`prints`, 12개)에 담긴다. 담는 것은 크기·벽지·바닥·가구 자리이고, 이름과 방 단계는 담지 않는다. 업무 방·회의실처럼 지을 수 없는 방은 빈 방에 산 가구만 담는다. 처음부터 쓸 수 있는 본이 세 가지 있다.
- '방 짓기 › 본뜬 방'에서 고르고 자리를 누르면 값과 모자란 가구를 보여 준다. 값은 하나씩 지어 살 때와 같다. 모자란 가구는 상점과 같은 길로 하나씩 사고, 도중에 못 사면 그때까지 산 것은 가진 것으로 남는다.
- 팔지 않는 선물, 평판이나 레벨이 모자란 물건, 지금 철이 아닌 물건은 가진 만큼만 놓인다. 새 자리의 문 앞에 걸리는 가구는 빼고 놓으며 값도 받지 않는다.
- 취향과 보관함은 되돌리기에 넣지 않는다. 옛 화면이 두 칸을 빼고 저장해도 지워지지 않는다.
- 간단히 보기에서는 취향·본뜨기·조언·신문과 그 안내를 숨긴다.
- 시험: `office3dTastes.test.mts`(정하기·저장·소원, 실제 Office로 AI 지시문이 같은지), `office3dPrints.test.mts`(담고 놓기·값·보관함).

## 이사하는 날 (2026-12-31, feature/office-3d)
- 레벨이 올라 건물 단계(`eraOf`)가 바뀌는 공사가 끝나면, 밖을 볼 때 새 건물을 덮은 천이 흘러내리고 직원 일곱 명까지 앞마당에서 손뼉을 친다(`move3d.ts`, 6초쯤). 화면을 누르면 넘어간다. 움직임 줄이기에서는 장면 없이 사진만 남긴다.
- 안을 보고 있었거나 앱을 꺼 둔 사이에 끝났으면 다음에 밖을 볼 때 보여 준다. 그래서 끝난 레벨 공사 기록(`works.level`)은 다음 레벨까지 지우지 않는다. 사진이 앨범에 있으면 이미 본 것이다.
- 다 보면 이사 전후 건물을 같은 배율로 나란히 담은 사진을 앨범에 `move:단계`(2~7)로 한 번만 저장한다. 예전 건물은 레벨로 다시 그린다.
- 단계가 그대로인 레벨업은 지금처럼 건물이 솟아오르고 색종이만 날린다.
- 둘러보기 마지막 장 '예전 사무실로 돌아가기'(`og.old`)는 사무실 설정 단추를 가리킨다. 예전 사무실을 없앨 때 이 단계와 소개 페이지 질문(`q23`), 리드미 첫 줄의 안내도 함께 뺀다.
