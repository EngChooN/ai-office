# D2 연결 도구 '추천 서비스 카드' 목록 확인 (강백엔, 2026-12-09)

코드는 고치지 않았습니다. 공식 문서는 2026-12-09에 직접 열어 확인했고, 확인하지 못한 곳은 "확인 필요"로 적었습니다.

## 1. 앱이 연결 도구(MCP)를 다루는 방식 (코드 확인)

- 두 방식 모두 됩니다. `src/shared/customMcp.ts`의 `McpConfig`:
  - **주소 방식**: `{ type: 'http' | 'sse', url, headers }` — 접속 키는 `headers`(예: `Authorization: Bearer 키`)에 넣습니다.
  - **명령 방식**: `{ command, args, env }` — 앱이 명령(예: `npx`)을 띄우고, 접속 키는 `env`(환경 변수)에 넣습니다.
- 입력 3종(`CustomMcpInput`): `command` · `url` · `json`(붙여넣기). 카드는 `url`/`command`로 값을 만들어 같은 저장 함수(`parseCustomMcp` → `upsertCustomMcp`)에 넘기면 됩니다. 새 저장 로직은 필요 없습니다.
- **이름 규칙**: 영문·숫자·`_`·`-` 1~64자만(`NAME_RE`). 한글 이름 불가 → 카드 이름은 `notion`, `github` 같은 영문 고정값을 쓰면 "이름 자동"이 됩니다. `office`·브라우저·컴퓨터 이름은 예약어입니다.
- **값 제한**: 한 줄 2000자 이하, 줄바꿈 금지, env·headers 각 50개 이하, 전체 연결 도구 50개 이하. 주소는 `http:`/`https:`만.
- **저장 위치**: 앱 DB(`setting` 표의 `customMcp` 키)에 JSON 글자 그대로(`db.ts` `saveCustomMcpRaw`). 대표의 `~/.claude.json`은 건드리지 않습니다. **접속 키가 암호화되지 않은 채 저장됩니다**(전용 암호화 `safeStorage`는 이 경로에서 쓰이지 않음, 코드 확인). 카드 화면에 "이 컴퓨터에만 저장돼요" 정도의 안내가 필요하고, 암호화 저장은 별도 개선 후보입니다.
- **로그인(OAuth) 불가**: 앱에서는 브라우저 로그인 창을 띄우지 못합니다. 로그인이 필요한 서버는 "로그인이 필요해요. 앱에서는 로그인할 수 없으니…" 상태가 됩니다(`equip.reason.needsAuth`). 따라서 **"접속 키를 직접 넣을 수 있는 서비스"만 실제로 붙습니다.** 로그인 전용 서비스(Slack, 공식 Notion 호스팅, Figma, Asana, Google Drive)는 카드에서 뺍니다.
- 실행 시: 직원 세션이 `strictMcpConfig`로 열려, 여기 저장된 설정만 직원에게 넘어갑니다(`mcpSources.ts`). 같은 이름이면 "직접 추가"가 가장 우선입니다.
- 주의(추정, 실행 확인 못 함): 명령 방식(`npx`)은 사용자 PC에 Node.js가 있어야 하고, 앱을 아이콘으로 열면 PATH에 `npx`가 없을 수 있습니다. 비개발자 카드는 **주소 방식을 우선**하는 것이 안전합니다.

## 2. 추천 서비스 (앱에서 실제로 붙는 것 3개 + 조건부 1개)

모두 "접속 키 직접 넣기"를 공식 문서가 허용하는 것만 골랐습니다.

### ① GitHub — 붙음 (주소 방식)
- 한 줄 설명: 코드 저장소의 이슈·검토 요청·파일을 직원이 읽고 정리해요.
- 연결 방식: 주소(http)
- 주소: `https://api.githubcopilot.com/mcp/`
- 접속 키: 필요. 헤더 `Authorization` = `Bearer <개인 접속 토큰(PAT)>`. 카드는 "접속 키" 한 칸만 받고 `Bearer `를 앱이 붙입니다.
- 키 받는 곳: https://github.com/settings/personal-access-tokens/new (가능한 권한만 골라 주기 — 읽기 전용 권장)
- 근거: https://github.com/github/github-mcp-server (README의 "Remote server"·PAT 안내), https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server
- 앱에서 붙나: **예** (헤더로 토큰 전달, 로그인 불필요)
- 참고: 회사용 GitHub Enterprise Cloud는 주소가 `https://copilot-api.<서브도메인>.ghe.com/mcp`로 다름 → 고급.

### ② Linear — 붙음 (주소 방식)
- 한 줄 설명: 할 일(이슈)과 프로젝트를 직원이 보고 만들고 갱신해요.
- 연결 방식: 주소(http)
- 주소: `https://mcp.linear.app/mcp` (읽기 전용: `https://mcp.linear.app/mcp/readonly`). 옛 `/sse` 주소는 폐기 예정이라 쓰지 않음.
- 접속 키: 필요. 헤더 `Authorization` = `Bearer <Linear API 키>`. "읽기 권한만 있는 키"를 만들면 읽기 전용으로 쓸 수 있음.
- 키 받는 곳: Linear 설정의 개인 API 키 화면 — **정확한 주소는 확인 필요**(공식 문서에는 "API 키를 Authorization 헤더에 직접 전달 가능"까지만 직접 확인).
- 근거: https://linear.app/docs/mcp (FAQ "Can I authenticate with my own API keys…")
- 앱에서 붙나: **예**

### ③ Notion — 붙음 (명령 방식, 단 공식이 "더 이상 관리 안 함"이라 밝힘)
- 한 줄 설명: 노션 페이지·데이터베이스를 직원이 읽고 고쳐요.
- 연결 방식: 명령(stdio)
- 명령: `npx` / 인자 `-y`, `@notionhq/notion-mcp-server`
- 접속 키: 필요. 환경 변수 이름 `NOTION_TOKEN`, 값은 `ntn_…`로 시작하는 "내부 연동 비밀 값". 읽을 페이지마다 해당 연동을 **공유**해 줘야 보입니다(비개발자가 가장 막히는 지점 → 카드에 한 줄 안내 필요).
- 키 받는 곳: https://www.notion.so/profile/integrations (내부 연동 만들기)
- 근거: https://github.com/makenotion/notion-mcp-server (README 맨 위: 이 저장소는 더 이상 활발히 관리·지원되지 않으며 호스팅 "Remote Notion MCP"를 쓰라고 안내)
- 앱에서 붙나: **예(조건부)** — 로컬 서버는 키로 붙지만, 공식이 권하는 호스팅 서버(https://developers.notion.com/docs/mcp)는 로그인(OAuth) 방식이라 앱에서 못 붙습니다. 관리 중단된 도구를 "추천"에 둘지는 대표 판단 사항입니다. 또 `npx`/Node.js 필요.

### ④ Atlassian(Jira·Confluence) — 조건부
- 한 줄 설명: 지라 업무·컨플루언스 문서를 직원이 찾고 정리해요.
- 연결 방식: 주소(http)
- 주소: `https://mcp.atlassian.com/v2/mcp` (옛 `/v1/sse`는 2026-06-30 이후 지원 종료 안내)
- 접속 키: 필요. 두 가지 중 하나 — (a) 개인 API 토큰: 헤더 `Authorization: Basic <이메일:토큰을 base64한 값>` (이메일 칸 + 토큰 칸 2개를 받아 앱이 만들어야 함), (b) 서비스 계정 키: `Bearer <키>`. **조직 관리자가 "API 토큰 인증"을 먼저 켜 둬야 합니다**(안 켜져 있으면 실패).
- 키 받는 곳: 공식 가이드의 "Create a personal API token" 단계(토큰 권한 범위 선택 포함). 토큰 발급 화면 주소는 **확인 필요**.
- 근거: https://developer.atlassian.com/cloud/rovo-mcp/guides/configuring-authentication-via-api-token/
- 앱에서 붙나: **예(조건부)** — 관리자 설정 + 입력 칸 2개 + base64 변환이 필요해 1단계 카드로는 어렵습니다. 1차에서는 빼고 2차 후보로 권장.

## 3. 카드에서 뺀 것 (이유)

| 서비스 | 이유 (공식 문서 확인) |
|---|---|
| Slack | 공식 `https://mcp.slack.com/mcp`는 OAuth 전용(앱 client_id·secret 필요). 접속 키 직접 넣기 안내 없음. 앱에서 로그인 불가 → **못 붙음**. 비공식 토큰 방식은 Slack이 인정하지 않음. https://docs.slack.dev/ai/slack-mcp-server/ |
| Figma | 원격 서버는 OAuth 전용, 개인 토큰 미지원(Figma 직원 답변). 데스크톱 앱 로컬 서버(`127.0.0.1:3845`)는 Figma 앱이 켜져 있어야 함 → **카드 부적합**. |
| Google Drive | 공식 키 방식 확인 못 함 → **확인 필요**(빼기 권장) |
| Asana | 공식 `https://mcp.asana.com/v2/mcp`는 계정 로그인(OAuth)만 안내 → **못 붙음**. https://developers.asana.com/docs/using-asanas-mcp-server |
| Stripe | `https://mcp.stripe.com`은 OAuth 또는 "에이전트 전용 키"만 허용(2027-01-11부터 일반 시크릿 키 거부). 결제 정보라 비개발자 추천에는 위험이 큼 → 뺌. https://docs.stripe.com/mcp |

## 4. 카드 만들 때 정리드가 알아야 할 점

1. **접속 키 입력 → 앱이 만드는 값**
   - GitHub·Linear: 헤더 `Authorization` = `"Bearer " + 키`
   - Notion: env `NOTION_TOKEN` = 키
2. 이름은 영문 고정(`github`, `linear`, `notion`). 이미 같은 이름이 있으면 `mcp.err.exists` 오류가 나므로 "이미 연결됨" 표시가 필요합니다.
3. 안내 문구: "키는 이 컴퓨터에만 저장돼요(암호화는 안 돼요)". 저장 시 암호화는 현재 없음 — 필요하면 별도 업무로.
4. 키를 잘못 넣어도 저장은 됩니다(저장 때 접속 시험을 하지 않음, `customMcp.ts`는 형식만 검사). "연결하기" 뒤 상태 확인은 기존 새로 고침(`probeMcpStatus`) 결과를 보여 주는 방식으로 추정되며 이 부분은 실행으로 확인하지 못했습니다.
5. GPT(Codex) 직원: `engineUnsupportedMcp`는 claude.ai 커넥터만 막으므로 직접 추가한 도구는 두 AI 모두 대상입니다(코드 확인). Codex에서 실제로 호출이 되는지는 확인 못 함.

## 5. 확인 못 한 것

- 실제 접속 시험(키가 없어 호출해 보지 못함). 위 주소·헤더는 모두 공식 문서 글자 기준입니다.
- Linear·Atlassian의 키 발급 화면 정확한 주소.
- 앱을 아이콘으로 열었을 때 `npx` 실행 가능 여부(Notion 카드).
- Google Drive, Airtable, Zapier 등 다른 후보의 공식 키 방식.
