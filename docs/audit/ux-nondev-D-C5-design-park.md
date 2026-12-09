# D2·D3·D5·D7·C5 + D6(빠른 대화) 설계안 — 박패턴 (유지보수성 관점)

코드는 고치지 않음. 구현은 정리드(E·B 메뉴 작업 뒤). 최가독 안은 받지 않아 비교하지 않음.
이미 있는 것(작업 목록 74~81줄)은 뺐다: D3 승인 단계 한글 이름, D5 파일 이름 '자세히' 안, D6 빠른 대화 '폴더 없이' 기본, D7 '완전 자율' 확인 창.

## 0. 먼저 알아 둘 점
- **D3는 설정 화면이 아니라 직원 패널(정보›도구)의 `EquipmentTab.tsx`에 있다.** 직원 패널은 최가독 몫이라 겹침. `EquipmentTab`은 StaffPanel 파일 자체는 아니지만 StaffPanel이 호출하는 탭 → 정리드가 최가독과 "EquipmentTab 상단에 새 컴포넌트 한 개 꽂기"만 하도록 약속하면 충돌이 작다.
- **D2 '추천 서비스 카드'의 서비스 목록은 앱에 없다.** `McpAddDialog.tsx` 머리 주석에 "앱에 서비스 목록·로그인 연결 통로가 없어 뺐다"고 적혀 있음. 카드를 넣으려면 서비스별 공식 연결 주소를 새로 정해야 하는데 **나는 확인하지 못함**. 아래에 "주소 미확인 항목은 빈 값으로 두고 카드는 '주소 채우기'로만 동작"하는 안을 냈다 (6번 참고).

## 1. D3 권한 3단 (안전/균형/자유) — 맨 위
- **변경 위치**: `renderer/features/EquipmentTab.tsx` 권한 카드(`CARD_ROWS`) 바로 위. 상태·저장은 기존 `eq`/`setEq`/`handleSave`를 그대로 씀(새 상태 없음).
- **순수 로직 새 파일 `shared/toolPreset.ts`** (UI·store 없이 시험 가능, 기존 `toolPolicyRows.ts`의 `levelOf/withLevel/policyRow` 위에 얹음):
  - `PRESETS: Record<'safe'|'balanced'|'free', Partial<Record<PolicyRowId, PolicyLevel>>>`
  - `presetOf(eq): 'safe'|'balanced'|'free'|'custom'` — 현재 값이 정확히 일치할 때만 단계 이름, 아니면 `custom`
  - `applyPreset(eq, preset): Equipment` — 해당 행만 `withLevel`로 덮어쓰고 나머지 필드는 그대로
  - 단계 값(제안, **대표 미확인**): 안전 = 파일 고치기 ask·검색 ask·실행 block·화면찍기 block·위험 block / 균형 = 시안 문구대로 검색 auto·파일 ask·실행 ask·화면 ask·위험 block / 자유 = 검색 auto·파일 auto·실행 auto·화면 ask·위험 block(위험은 항상 막음)
- **UI**: 기존 `Segmented` 재사용. `custom`이면 3칸 모두 선택 해제 + "직접 조정함" 한 줄. 아래 기존 항목 카드는 "세부 조정"으로 제목만 붙이고 로직 변경 없음.
- **라벨**: `ask/auto/block` → "매번 물어봄/알아서 함/막음". `LEVEL_LABEL`이 이미 키(`v3tools.level.*`)를 쓰므로 **사전 값만 교체**, 코드 변경 없음. 단 4개 언어 확인 필요.
- **이득/비용**: 한 번에 정하기(이득) vs `presetOf`의 정확 일치 규칙 때문에 세부를 하나만 바꿔도 `custom`으로 보임(의도된 동작).
- **자유 단계 주의**: '자유'가 `shell auto`를 켜면 기존 경고(`policy.shell.autoHint`)와 겹침 → 자유 선택 시 같은 경고 문구를 3단 아래 한 줄로 재사용.

## 2. D2 연결 도구 추가 — 카드 → 주소 → 고급
- **변경 위치**: `renderer/features/McpAddDialog.tsx`(247줄), 열고 닫는 `McpSection.tsx`·`knowhow/ToolDialogs.tsx`는 그대로.
- **구조**: 화면 순서만 재배치. 새로 필요한 것은
  1. `shared/mcpPresets.ts` — `{ id, nameKey, url, keyHint }[]` 데이터 한 개 (카드 데이터. UI·store 없음)
  2. `McpAddDialog` 안에서 `tab` 기본값을 `'url'`로 하고, 카드를 누르면 `setUrl(preset.url)`·`setName(slugFromUrl)`만 호출.
  3. `이름`은 자동: `deriveMcpName(url | preset)` 순수 함수 (`shared/customMcp.ts`에 추가). 이름 칸은 `고급` 안으로.
  4. '명령'·'설정 글 붙여넣기' 탭(`command`/`json`)은 `고급` 접이식 안으로. `Adv` 같은 기존 접이식(ManualEditor에 있음)을 재사용할지 확인 필요 — 공용이면 import, 파일 안 전용이면 복사하지 말고 `knowhow/parts`로 올리는 것은 이번 범위 밖으로 두고 `Banner`/details 한 줄로 구현.
- **API_KEY → "접속 키"**: 현재 `PairRows keyPlaceholder="API_KEY"`(명령 탭 env)와 `"Authorization"`(주소 탭 헤더). 카드 흐름에서는 키 입력 한 칸 `접속 키`를 두고 헤더로 변환: `buildAuthHeaders(key)` → `{ Authorization: 'Bearer ' + key }` (서비스별로 다를 수 있어 preset에 `authStyle` 필드 필요 — **서비스별 헤더 형식은 확인 못 함**). 고급의 PairRows 자리표시는 그대로 두어 개발자용 보존.
- **검사·저장은 건드리지 않음**: 이미 `parseCustomMcp`(main)가 검사하고 `mcp.err.*`를 보여 줌 → 입력 → `CustomMcpInput` 변환만 새로 짠다.
- **이득/비용**: 개발자 화면 보존 + 카드 흐름 추가. 비용은 preset 데이터의 주소 정확성 유지 부담 (6번).

## 3. D5 매뉴얼 편집 — `ManualEditor.tsx`(462줄)
- (가) **파일 이름**: 이미 '자세히' 안. 할 일은 ① 한글 입력 시 지금은 `replace(/[^a-z0-9-]/g,'-')`로 `-----`만 남음(327행) → 이름 칸 변환 대신, 한글이 섞이면 칸 아래 한 줄 "한글 이름은 저장할 때 영문으로 바꿔요" 표시하고 입력값은 그대로 둔다. 실제 변환은 이미 있는 `shared/manualName.ts`가 하는지 **확인 필요**(비워 두면 저장할 때 자동 — `autoName`). 접이식 제목에 "고급 · 안 건드려도 돼요" 문구만 사전 변경.
- (나) **예시로 채우기**: `shared/manualTemplates.ts`가 이미 있음 → 거기에 `exampleBody(kind)` 있는지 확인 후 재사용. 없으면 같은 파일에 추가. 번호 목록 칸의 빈 상태(`lines`)에 버튼 `예시로 채우기` → `setLines(example)`. 이미 입력이 있으면 덮어쓰기 전에 `askConfirm`(기존) 한 번. "AI에게 초안 맡기기"는 시안에 있으나 이번 범위 밖(백엔드 필요)으로 판단 — **대표·리더 확인 필요**.
- (다) **되돌아가기 횟수**: 숫자 입력(`type=number min1 max5`, 453행) → `NativeSelect` 1~5 "1번…5번". `maxLoops` 값 범위·검증은 `manualForm.ts`가 그대로 쓰므로 변경 없음. `Number(e.target.value)`만 유지.
- **겹침**: 임안드가 '매뉴얼 저장 실패' 문구에 '자세히' 접기를 같은 파일(`ManualEditor.tsx` 220행 `FailBox`)에서 함 → **내 변경은 323~337행·448~456행·본문 빈 상태 한정**, 220행 근처는 안 건드림. 구현 직전에 파일을 다시 읽을 것.

## 4. D7 자동 결재 시간 버튼 확인 창 — `AutoApprove.tsx`
- **변경 위치**: `AutoApproveSection`의 시간 버튼 `onClick={() => void setPlan({mode:'hours', hours:h})}`(129행)와 '오늘 18:00까지'(135행), 매일 시간대 적용(150행 부근) → 모두 `setPlan` 앞에 `confirmAuto(plan)`을 끼움.
- **재사용**: `settingsKit.askConfirm`이 이미 완전 자율에 쓰이고 있음(93행) → **새 다이얼로그를 만들지 않고** `askConfirm`을 재사용. 본문에 예시 3줄이 들어가므로 `desc`가 줄바꿈 목록을 받는지 확인 필요(문자열 한 개면 `\n` 처리, 아니면 `askConfirm`에 `body` 노드 인자 추가는 최소한으로).
- **순수 로직**: `planConfirmText(plan)` → `{ title, confirmLabel }` (제목 "4시간 동안…", 버튼 "4시간만 맡기기"). 기간 문구 만드는 부분만 순수 함수로 빼서 시험(daily/오늘까지/hours/완전 자율 4종).
- **완전 자율 확인 창**도 같은 틀(예시 3개)로 통일: `dialog.autoFullAsk/Warn` 문구만 사전 교체, 호출부는 그대로.
- 문구의 "알아서 하는 일/안 하는 일"은 기존 `autoApprove.scope`·`scopeDetail` 풀이 → **그 사전은 '원문 유지'로 되돌린 키(시험이 원문을 요구)** 이므로 새 키(`autoApprove.confirm.*`)를 만들어 쓰고 기존 키는 건드리지 않는다.
- **겹침**: 정리드가 고치는 사이드바 `AutoApproveBadge`(같은 파일 196행~)는 이 작업과 다른 구간 → 같은 파일이라 구현 순서만 맞추면 됨. 임안드 '자세히' 접기가 `autoApprove.error.*`를 같은 파일에서 건드릴 수 있어 사전·파일 둘 다 다시 읽고 수정.

## 5. C5 설정 간단히 보기 — '빠진 설정' 이름만 남기기
- **변경 위치**: `SettingsPage.tsx`의 `SimpleList`(647줄), `settingsSections.ts`.
- **구조**: 새 컴포넌트 `HiddenSettingsRows`(같은 파일 안, 15줄 이내) — 3줄(승인 규칙·빠른 대화 승인·화면 캡처)을 `SetRow` 모양으로, 이름 + 한 줄 설명(기존 사전 키 재사용: `rule.title`+`v3set.e.rules.desc` / `v3set.e.capture.label`+`.desc` / `QuickApprovalRow`의 라벨) + 오른쪽 화살표. 누르면 `requestSettingsSection('settings-approval-rules'|…)`(이미 있음, 99행) → 이 함수가 `SIMPLE_SECTIONS`에 없는 칸이면 자동으로 '모두 보기'로 바꾸고 스크롤해 줌. **새 이동 장치를 만들 필요 없음.**
- **id 정리**: `CaptureRow`·`QuickApprovalRow`에 `id`가 있는지 확인 필요(ApprovalRulesFold만 `settings-approval-rules` 확인됨). 없으면 `SECTION_ID`에 `capture`·`quickApproval` 두 개 추가하고 줄에 `id=` 부여. 이 id들은 `SIMPLE_SECTIONS`에 넣지 않음(간단히에는 이름 줄만 있고 실제 칸은 '모두 보기').
- 위치: '자리 비울 때 자동 승인' 바로 아래, 점선 박스(`모두 보기` 안내) 위. 업무 모드·원격 화면에서 의미 없는 줄(캡처는 PC 전용인지) 확인 필요.
- **이득/비용**: 기존 바로가기 장치 100% 재사용, 추가 복잡도는 3줄 컴포넌트. 시안 '안 1(이름만 남기기) 추천(대표 미확인)'을 따름; 대표 결정 문구("이름·한 줄 설명을 남기고 누르면 해당 칸으로")와 일치.

## 6. D6 빠른 대화(폴더·승인 방식) — `QuickChat.tsx`(332줄) (`QuickChatPage.tsx`는 같은 문구 사전을 공유하는지 확인)
- **사전 교체 중심, 코드 변경 최소**: 현재 `quick.start.folder`("작업 폴더 (선택)")·`talk.quick.noFolder`("폴더 없이 대화만")·`quick.approval.*`("파일 고칠 때/매번 묻기/자동 승인")를 시안대로 "같이 볼 파일이 있나요?/파일 없이 대화/폴더 고르기…/파일을 고칠 때는요?/하나씩 물어보기(권장)/알아서 하기"로.
- 코드는 라벨 두 개를 질문 문장 소제목으로 바꾸고, 폴더 설명 한 줄("폴더를 고르면 AI가 그 안의 파일을 읽을 수 있어요. 안 골라도 괜찮아요.") 추가 정도. 알아서 하기 선택 시 보조 설명은 기존 `quick.approval.acceptEditsHint` 키를 쉬운 말로 교체.
- `talk.quick.autoApprove`·`talk.quick.askEach/autoEach`(요약 한 줄 `note`)도 같은 말로 통일 — 이 키들은 `v2talk.ts`에 있어 **다른 화면(대화 목록)에서도 쓰이는지 grep 후** 범위를 정리드가 판단.
- 업무 카드 '자율' 체크(StaffPanel 쪽)는 제외(최가독).

## 7. 사전 키 (4개 언어 모두, 자기 키만)
새 키 접두사는 충돌을 피하려고 `uxd.*`로 모아 한 파일(`shared/i18n/dict/uxD.ts` 새 파일, 기존 dict index에 한 줄 등록)에 둠. 기존 문구 교체는 해당 키를 소유한 파일에서 값만 변경.
- 신규: `uxd.preset.title/safe/balanced/free/custom/desc.*/tuning`, `uxd.mcp.cards.title/useKey/keyLabel/keyHelp/advanced/advancedNote/nameAuto`, `uxd.manual.example.fill/example.note/nameKoreanNote/loops.n`, `uxd.auto.confirm.title/confirmLabel/does/doesnt/summary`, `uxd.settings.hidden.*`(없으면 기존 키 재사용)
- 값 교체: `v3tools.level.ask/auto/block`, `quick.start.folder`·`quick.approval.*`·`talk.quick.noFolder` 등(위 6번), `v3know.editor.*`·`manuals.editor.moreDesc`(파일 이름 접이식 제목), `dialog.autoFullAsk/Warn`.
- **건드리지 않음**: `autoApprove.scope/scopeDetail`(시험이 원문을 요구).
- 용어 기준(A1) 준수: 토큰→사용량, MCP→연결 도구, 에이전트→직원 등. "접속 키"는 대표 결정.

## 8. 핵심 로직 시험 (vitest, `shared` 순수 함수 중심)
1. `toolPreset`: 각 단계 `applyPreset`→`presetOf` 왕복이 같은 단계, 한 행만 바꾸면 `custom`, `applyPreset`가 쓰기 대상이 아닌 필드(`skills`, `mcpServers`)를 보존, 위험 행은 세 단계 모두 `block`.
2. `customMcp`: `deriveMcpName`(주소→이름: 하위 도메인·경로 제거, 겹침 시 접미사, 한글/긴 주소 64자 제한), `buildAuthHeaders` 헤더 변환.
3. `mcpPresets`: 모든 항목에 url(https)·키 힌트가 있고 `parseCustomMcp`를 통과(주소 형식 검사만).
4. `planConfirmText`: hours 1·4·8·12, today-until, daily, full 5종 제목/버튼 문구.
5. 설정: `requestSettingsSection('settings-approval-rules')`가 simple→all 전환 목록에 포함되는지(기존 `SIMPLE_SECTIONS` 시험이 있으면 케이스 추가).
6. 사전 시험(기존 4개 언어 동시 시험)이 새 키를 막아 줌. 한글 이름 안내 표시 조건(한글 포함 시) 순수 함수 `hasNonLatin(name)`.
화면 확인: PC·폰(390px)·라이트·다크로 연결 도구 추가 창, 직원 도구 탭 3단, 매뉴얼 편집, 설정 간단히, 자동 결재 확인 창 캡처.

## 9. 겹치는 곳 요약
| 파일 | 겹치는 사람 | 대처 |
|---|---|---|
| `EquipmentTab.tsx` (D3) | 최가독(직원 패널) | 상단에 컴포넌트 1개 꽂기만, 먼저 최가독 변경 여부 확인 |
| `ManualEditor.tsx` (D5) | 임안드('자세히' 접기, 220행 부근) | 323~337·448~456행·본문 빈 상태만, 수정 직전 재읽기 |
| `SettingsPage.tsx` (C5) | 임안드(오류 문구) | `SimpleList` 한 구간만 |
| `AutoApprove.tsx` (D7) | 임안드, 정리드(사이드바 `AutoApproveBadge`) | 시간 버튼 구간만, 사전 `autoApprove.*` 값 교체는 새 키로 |
| 사전 파일 | 모두 | 새 키는 `uxD.ts` 한 파일, 교체는 소유 파일에서 한 줄씩 |

## 10. 확인 못 한 것
- 연결 도구 추천 서비스의 공식 연결 주소·접속 키 형식(헤더 방식). 목록 자체도 정해진 바 없음 → 대표/리더가 서비스 목록 확정 필요. 확정 전에는 카드 없이 순서 재배치+이름 자동+접속 키 라벨만 먼저 적용하는 안도 가능.
- 권한 3단의 행별 값(1번 값은 제안, 대표 미확인). '자유'가 실행 자동 허용을 포함해도 되는지.
- `askConfirm`이 줄바꿈 목록(예시 3개)을 받는지, `CaptureRow`·`QuickApprovalRow`에 id가 있는지, `manualTemplates.ts`에 예시 본문이 있는지(코드 읽기만 하고 일부 줄까지는 못 봄).
- `talk.quick.*` 키가 다른 화면에서도 쓰이는지, 4개 언어 번역 품질.
- 화면에서 직접 본 것은 없음(실행·캡처 안 함).
