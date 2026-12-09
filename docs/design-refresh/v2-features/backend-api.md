# 2.0 새 기능 4가지 — 백엔드 통로 (강백엔, 2026-12-10)

화면은 `window.office.<이름>(…)`으로 부른다 (폰은 같은 이름이 /v2/call). 타입은 `shared/types.ts`의 `OfficeApi`. 글자는 i18n 키(ko·en·ja·zh).
"폰" 칸: ○ = 폰에서도 됨, PC = PC에서만(폰은 422 pc_only).

## 1. 고장 도우미
직원 데이터 `Staff.fault?: StaffFault` — 멈추면(status 'error') 붙고, 다시 일하거나 닫으면 사라진다.
`StaffFault = { kind:'A'..'J', code:'login-expired'|'usage-limit'|'network'|'killed'|'crash-loop'|'not-installed'|'browser-busy'|'window-gone'|'service-disconnected'|'unknown', actions:FaultAction[], params:{exitCode?,signal?,serviceId?}, lastLines:string(이미 가려짐), at:number, count:number(같은 분류가 30분 안 연속) }`
`FaultAction = 'relogin'|'restart'|'check'|'report'|'install'|'releaseBrowserLock'|'reloadWindow'|'disconnect'|'switchProvider'|'autoRetryAt'|'later'`

| 함수 | 폰 | 돌려줌 | 버튼 |
|---|---|---|---|
| `faultCheck(staffId)` | ○ | `CheckStep[]` = `{id:'internet'\|'binary'\|'login'\|'trial'\|'browserLock', ok:boolean, detail:string}` 항상 5개(앞이 실패면 trial은 detail 'skipped'). 끝나야 돌아옴(최대 수 초, 단계별 시간 제한 20초) | [연결 점검] |
| `faultRestart(staffId)` | ○ | void (고장 표시 지우고 멈춘 일 이어서 시작 = retryFailed) | [다시 시작] |
| `faultReleaseBrowserLock(staffId)` | ○ | boolean (쉬는 직원 잠금만 풀림, 일하는 중이면 false) | [{이름}에게서 풀기] |
| `faultDismiss(staffId)` | ○ | void | [나중에] |
| `faultReportDraft(staffId)` | ○ | `{title, body}` (오류 줄은 가려짐) — 기존 문제 알리기 양식에 넣기 | [문제 알리기] |
| 기존 `openClaudeLogin()` / `openCodexLogin()` | PC | — | [다시 로그인] (직원 provider로 고름) |
| 기존 `changeEngine(staffId, provider)` | ○ | — | [다른 직원 종류로 바꾸기] |

문구 키: `fault.<A~J>.title|body`(G는 `bodyIdle`), `fault.btn.*`, `fault.check.*`, `fault.none`, `fault.repeat`, `fault.detail`, `fault.recovered`. 자리표시자 `{provider} {time} {name} {service}`.
참고: `count >= 3`이면 [문제 알리기]를 앞으로. 점검 단계별 실시간 표시용 이벤트는 아직 없다(끝난 뒤 한 번에).
H(화면 꺼짐)는 메인 쪽 연결을 아직 안 했다(오류 이벤트가 없음) — 화면이 `window-gone`을 직접 띄우려면 render-process-gone 때 보내 줄 필요, 요청하면 추가.

## 2. 능력 추가 — 업무 방법 가져오기
흐름 **[백엔드 리뷰 수정 R3] 준비 → 승인 → 설치**: 고르기 → `skillPrepare`(임시 폴더에만 받아 열어 봄, 검사 결과·미리보기만 돌려줌 — **승인 표 없음**) → 승인 화면(위험이 있으면 "읽었어요" 체크) → 대표가 [설치] 버튼을 누르면 `skillGrant`(PC 창에서만, 체크 값도 여기서 받음 → 1회용 `approvalTicket`) → 곧바로 `skillApprove`에 그 표를 넣어 설치 / `skillCancel`. 준비만 호출해서는 설치까지 갈 수 없다.

| 함수 | 폰 | 입력 → 돌려줌 |
|---|---|---|
| `skillPickZip()` | PC | `string\|null` (zip 고르기 창) |
| 기존 `pickFolder()` | PC | 폴더 고르기 |
| `skillPrepare(source)` | PC | `{kind:'link',url}\|{kind:'zip',path}\|{kind:'folder',path}` → `PrepareResult = {importId, sourceTrust:'official'\|'unknown', skills:[{name, description, fileCount, totalBytes, risks:[{code, level:'yellow'\|'red'\|'blocked', fileHint?}], level:'green'\|'yellow'\|'red'\|'blocked', providers:('claude'\|'codex')[]}]}`. 실패는 오류(InvalidArgs) 문구가 `skillImport.error.<code>` |
| `skillGrant(req)` | PC (폰·직원 도구 불가 — 원격 차단표 P·비서 제외표 등록) | `{importId, names:string[], acknowledgedRisks:boolean}` → `{approvalTicket}`. 위험(red)이 있는 이름이 있는데 `acknowledgedRisks`가 true가 아니면 `needs-acknowledge`, blocked면 `blocked`. **대표가 PC 창에서 직접 누른 [설치] 한 번에만 부른다**(화면이 자동으로 부르지 말 것) |
| `skillApprove(req)` | PC | `{importId, approvalTicket, names:string[], scope:'user'\|'project', projectDir?, rename?:{원래:새}, onExists:'rename'\|'skip'}` → `{installed:[{name,originalName,scope,dir}], skipped:[{name,reason:'exists'}]}`. `approvalTicket`은 `skillGrant`가 준 표여야 하고(1회용·10분·승인한 이름만), 없거나 틀리거나 검사 결과·파일이 준비 때와 달라지면 `ticket-invalid`, 원격(폰)·직원 도구 호출이면 `pc-only`. 위험 체크 값은 승인(grant) 때 받은 것만 쓴다 — 요청의 `acknowledgedRisks`는 있어도 무시(화면은 안 보내도 됨). blocked는 항상 거부, 같은 이름은 덮어쓰지 않음. 설치 기록에 `acknowledged`가 남는다 |
| `skillCancel(importId)` | PC | void |
| `skillImported()` | ○ | `ImportedSkill[] = {name, scope, projectDir, dir, source, importedAt, level}` ("가져옴" 꼬리표 카드용) |
| `skillRemove(name, where?)` | PC | boolean (가져온 것만 지움) |
| `skillBuiltinList()` | ○ | `{name:'make-docx'\|'make-xlsx'\|'make-pptx', description, installed}[]` |
| `skillBuiltinPrepare(name)` | PC | `PrepareResult` (같은 승인 화면 → `skillGrant` → `skillApprove`로 설치) |

오류 코드 `bad-source not-found network cannot-open too-large unsafe-archive no-skill unknown-import blocked needs-acknowledge bad-scope unknown-skill not-imported ticket-invalid pc-only`. 위험 코드 `script dangerous-command unsafe-name unsafe-link asks-secret unknown-source too-large` → 문구 `skillImport.risk.<code>`, 등급 문구도 같은 사전. `scope:'project'`는 등록된 작업 폴더만 허용.
시험으로 증명: 승인(approve) 전엔 skills 폴더에 아무것도 생기지 않는다(`scripts/skillImport.test.mts`).

## 3. 서비스 연결 (10곳)
카탈로그 `shared/serviceCatalog.ts` `SERVICE_CATALOG`: 지메일·구글 드라이브·구글 캘린더·노션·슬랙·깃허브·Linear·Canva·Figma·아틀라시안 (+ ms365는 `unsupported-yet`로 11번째). 항목 `{id, nameKey, url, transport, auth, difficulty, requires?:('google-cloud-setup'|'slack-app'|'admin-approval')[], status:'ready'|'needs-setup'|'needs-admin'|'unsupported-yet', capabilities, writes, readOnlyUrl?, keyHelpUrl?, easyKey, permKey, setupKey?}` (글자는 `service.*` 키). 현재 status: ready=노션·깃허브·Linear·Canva·아틀라시안, needs-setup=구글 3종, needs-admin=슬랙·Figma.

| 함수 | 폰 | 돌려줌 |
|---|---|---|
| `serviceList()` | ○ | `ServiceView[] = {def, state:'disconnected'\|'connected'\|'needs-login'\|'error', tokenSaved:boolean, scope:'all'\|string[], confirmBeforeWrite, readOnly, connectedAt, lastCheckedAt, lastFault, gptExcludedStaff:string[], manualToolBlocked:boolean}` (키 값은 절대 안 나감). **[R5]** `manualToolBlocked` = true면 같은 이름의 도구가 앱에 직접 추가돼 있거나 **[R6]** Claude·Codex 설정·프로젝트·플러그인에서 불러온 도구로 있고(서비스 연결 기록 없음) 그래서 막힌 상태 — 뜻이 넓어졌다. 이때 `state`는 'disconnected'일 수 있다(불러온 도구만 있는 경우). 화면 문구는 "직접 추가한" 대신 "같은 이름의 도구가 이미 있어요"가 안전하다. 직원에게는 지급되지 않음(기록 없음은 허용하지 않는다). 화면은 "직접 추가한 ○○ 도구가 있어요. 서비스 연결로 바꿔 주세요"를 보이고 `serviceConnect`로 연결하면 false가 된다(그때 직접 추가한 도구는 같은 항목을 서비스 연결이 이어받음). **[R4]** `gptExcludedStaff` = 범위 안인데 '항상 물어보기'(confirmBeforeWrite) 때문에 이 서비스를 못 받는 GPT(Codex) 직원 id. 화면은 이 직원들에게 '미지원 안내'를 보이고, 물어보기가 켜진 서비스에서는 직원 선택 목록의 GPT 직원을 막는다(저장 전 규칙: `confirmBeforeWrite===true && provider==='codex'` → 선택 불가) |
| `serviceConnect({id, token?, scope, confirmBeforeWrite, readOnly?})` | PC | `{ok:true,state,gptExcludedStaff}` \| `{ok:true,state:'needs-login',needsBrowserLogin:true,url,gptExcludedStaff}` \| `{ok:false,reason:'needs-setup'\|'needs-admin'\|'unsupported-yet',requires}`. 쓰기 서비스는 confirmBeforeWrite 기본 true. **[백엔드 리뷰 수정]** 새 키는 운영체제 보관함을 못 쓰면 저장하지 않고 `InvalidArgsError`(`service.err.vault` 쉬운 안내)로 멈춤. 고른 직원 범위 밖 직원에겐 이 연결 도구를 주지 않고, '보내기 전에 항상 물어보기'는 그 서비스 도구를 부를 때마다 결재함으로 감 |
| `serviceCheck(id)` | ○ | `{ok:true,checkedAt}` \| `{ok:false, fault:'login-expired'\|'permission'\|'server'\|'network'\|'bad-url'(404·3xx 주소 오류)\|'bad-method'(405·4xx 방식 오류)\|'rate-limit'(429 한도), checkedAt}`. **[백엔드 리뷰 수정]** 2xx만 성공. **[R3]** 2xx여도 본문(JSON 또는 이벤트 스트림)에서 initialize의 `result`가 없거나 JSON-RPC `error`가 있으면 실패(`server`, -32601은 `bad-method`) — 화면 변경 없음. 문구 키 `service.fault.badUrl`·`badMethod`·`rateLimit` 추가 |
| `serviceDisconnect(id)` | PC | 지운 뒤의 `ServiceView[]`. **[R4]** 끊은 서비스는 연결 기록이 없어도 '허용'이 아니라 거절. 끊거나 범위를 줄이면 그 직원들의 열린 세션 연결을 회수: 쉬는 중이면 바로 닫고(다음 지시 때 새 설정), Claude가 일하는 중이면 도구를 쓰는 순간마다 재검사해 막은 뒤 끝나면 닫고, GPT가 일하는 중이면 엔진을 즉시 닫고 같은 대화를 새 설정으로 다시 열어 `[시스템] 연결 범위가 바뀌어…` 안내로 하던 일을 이어 가게 함(업무는 중단·실패 처리 안 됨). GPT에는 '항상 물어보기'를 강제할 수 없어 물어보기가 켜진 서비스는 지급·실행 안 함 |

한계: 이 앱엔 OAuth 로그인 창이 없다 — 노션·Canva·아틀라시안은 주소만 등록하고 `needsBrowserLogin`+`url`을 돌려준다(직원 쪽 로그인 이어짐은 실제로 못 확인). 점검은 서버에 initialize 요청 한 번의 응답 코드와 본문(JSON-RPC 성공·오류)으로 판단. **[R3]** 직원 범위는 도구를 부르는 순간마다 다시 보고(범위 줄이면 열린 세션에서도 바로 거절, 안내 문구 `service.deny.scope`), '항상 물어보기'는 허용 규칙보다 앞선 실행 전 단계에서 강제. 서비스 키가 든 연결 목록은 어떤 저장(범위만 바꾸기·다른 연결 도구 저장·삭제)도 보관함을 못 쓰면 저장하지 않고 `service.err.vault`로 멈춘다(기존 직접 추가 MCP 키 동작은 서비스 키가 없는 목록에서 그대로).

## 4. 문서 받기 (docx·xlsx·pptx)
| 함수 | 폰 | 돌려줌 |
|---|---|---|
| `docPreview(id)` | ○ | `{ok:true, kind:'docx'\|'xlsx'\|'pptx', html, truncated, note?}` \| `{ok:false, reason:'encrypted'\|'too-large'\|'broken'\|'not-found'\|'unsupported'}`. `id` = 첨부 id(uuid) 또는 비서가 찾은 파일 id(ff_…). html은 정적 태그만 — 반드시 샌드박스 iframe에 그리기. 문구 `doc.fail.*`, `doc.notice`, `doc.truncated`, `doc.kind.*` |
| `docSave(id)` | PC | 저장 창 → 저장한 경로 `string\|null` |
| 폰 내려받기 | ○ | 기존 `/v2/files/{첨부 id}` (docx·xlsx·pptx도 그대로 받아짐) |
| 열기(PC) | PC | 기존 `openFoundFile(id,'open')` |

종류 판별은 화면에서 `shared/docKinds.ts`의 `docKindOf(파일 이름)`, 결과물 모으기는 `collectDocArtifacts(attachments)`(html·md 결과물 카드는 제외). 문서는 `ArtifactKind`에 넣지 않고 첨부 경로로 다룬다.
**직원 도구 `report_file(path, caption?)`** — docx·xlsx·pptx·pdf·csv만(매크로·옛 형식·그 밖의 확장자는 거절, 20MB 이하). `importFile`로 첨부 저장소에 복사한 `Attachment`(docx 등은 mime을 `DOC_MIME`으로)를 로그·대화방에 붙이고, 업무에서 나온 것이면 `Task.resultFiles?: Attachment[]`에 넣는다(같은 이름은 최신 것만). 화면은 `collectDocArtifacts([...task.attachments, ...task.resultFiles])`로 모으면 되고, `docPreview(첨부 id)`가 바로 찾는다. 카드 없이 올린 것은 대화방·로그에만 남는다. make-docx/xlsx/pptx SKILL.md '지킬 것'에 "다 만들면 report_file로 올린다" 포함.

**갤러리**: `GalleryEntry.docs?: Attachment[]` — 업무가 검토로 넘어갈 때 `Task.resultFiles` 중 docx·xlsx·pptx만(`collectDocArtifacts`) 복사해 넣는다. 없으면 필드 자체가 없다(예전 항목 포함). 꼬리표는 `docKindOf(name)`, 미리보기는 `docPreview(docs[i].id)`.

**report_file 점검(R8)**: ① 그 직원의 작업 폴더 안(realpath 기준)의 일반 파일만 — 밖 파일·밖을 가리키는 심볼릭 링크·폴더는 거절(`staff.tool.file.outside`·`notFile`). ② 복사 도중 20MB를 다시 재며 비동기 스트림 복사(`importFileAsync`). ③ 사본을 만든 뒤 속을 확인: docx·xlsx·pptx = 진짜 zip이고 `vbaProject.bin` 없음, pdf = `%PDF` 머리, csv = NUL 없는 글자 파일. 어긋나면 사본을 지우고 거절(`badFormat`·`macro`). ④ 카드 없이 올리면 완료 문구가 `staff.tool.file.doneLoose`(대화·기록에만 남음)로 나뉜다.
작업 폴더를 따로 정하지 않은 직원은 홈 폴더가 작업 폴더라서, **작업 폴더 미지정 직원은 홈 폴더 전체가 범위**다 (리더 결정, 대표 미확인).
**이전 첨부를 지우지 않는 까닭**: 같은 이름을 다시 올리면 카드의 `resultFiles`만 최신으로 바꾼다. 이전 사본은 옛 대화·로그·갤러리 `docs`가 첨부 id로 가리키고 있어 지우면 그곳의 미리보기·내려받기가 깨진다. 따로 정리가 필요하면(제안) 어디서도 가리키지 않는 첨부를 오래된 순으로 지우는 '첨부 청소'를 한 번 돌리는 방식이 안전하다 — 지금은 넣지 않았다.

한계: 직원이 만든 파일이 첨부로 등록돼 있어야 `docPreview`가 id로 찾는다. 허용 폴더(첨부·등록 작업 폴더) 밖은 거절.

## 5. 업무 예시 20개
정리드가 renderer(`features/examples/taskExamples.ts`)와 `shared/i18n/dict/taskExamples.ts`에 이미 만들었다 — 백엔드 통로 없음.
