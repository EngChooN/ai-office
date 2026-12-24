# 최신 모델 표기 기획서 (이름·설명·순서·기본값)

2026-12-16 · 김기획 · 작업본 `feature/latest-models` · 대상: AI를 처음 쓰는 비개발자

## 0. 한 줄 요약
- 클로드는 이름 뒤에 버전을 붙인다: **Opus 5.5**.
- 코덱스는 부품 이름을 읽기 쉽게 바꾼다: `gpt-6.3-astra` → **GPT-6.3 Astra**. 별칭은 계열마다 다르게 준다.
- 코덱스 이전 세대는 **아래로 내리고 접어 둔다**.
- 코덱스 '기본'은 실제 모델 이름을 보여 주고, 사용량이 큰 모델이면 **한 줄 주의 문구**를 띄운다.
- 저장값(`opus`, `gpt-6.3-astra`)은 **그대로**다. 화면 글자만 바뀐다.

## 1. 모델을 고르거나 보여 주는 화면 (8곳)

| # | 화면 | 파일 | 지금 | 바꿀 것 |
|---|---|---|---|---|
| 1 | 고용 창 카드 (클로드) | `renderer/features/ModelCards.tsx` `ModelCards` | Fable·Opus (버전 없음) | 이름에 버전. NEW는 기한 규칙(§2.3) |
| 2 | 고용 창 카드 (코덱스) | 같은 파일 `CodexModelCards` | id 그대로, 별칭 전부 '정교함' | 읽기 쉬운 이름·계열 별칭·설명·사용량 점·NEW·이전 모델 접기·기본 주의 문구 |
| 3 | 직원 패널 모델 고르기 | `staffPanel/InfoCards.tsx` `ModelSelect`·`EngineModelCard` | 클로드 버전 없음, 코덱스 id | 새 이름. 코덱스는 '이전 모델' 묶음. 아래 설명 줄에 주의 문구 |
| 4 | 빠른 대화 | `QuickChat.tsx` (목록 + 아래 요약 줄 `note`) | 클로드 버전 없음, 코덱스 id | 새 이름. 코덱스 기본이면 도움말 자리에 주의 문구 |
| 5 | 비서 확인 카드 | `secretary/ConfirmCard.tsx` '모델' 칸 | **클로드도 `opus` 소문자 id 그대로** | 새 이름 (값은 id 유지) |
| 6 | 토큰 절약 | `TokenSaverTop3.tsx` 설명 문구 | 'Opus(으)로' | 'Opus 5.5(으)로' (이름 함수만 바뀌면 자동) |
| 7 | `/model` 명령 | `shared/slashCommands.ts`, `main/office.ts` `applySettingCommand` | 답 글에 `opus` 소문자. **GPT 직원도 클로드 이름만 받음** | 답 글에 새 이름. GPT 직원은 GPT 목록으로 (§5) |
| 8 | **(빠져 있던 곳)** 외부 직원 불러오기 | `staffPanel/ExternalActions.tsx` 104~108줄 | Fable·Opus 직접 적혀 있음 | 공용 목록에서 가져와 버전 표시. 칸 너비 `w-24` → `w-36` (`w-28`은 'Sonnet 5.5'가 잘림), 휴대폰은 한 줄에 한 칸씩 |

- 바꾸지 않는 곳: 비서에게 주는 안내 글(`engineModel.ts` `engineGuide`, `secretaryTools.ts`). AI가 읽는 글이라 id 그대로 둔다.
- 확인 못 함: 급여 명세서 등 기록 화면에 모델 id가 글자로 나오는지. 화면 쪽 `.tsx`에서는 위 8곳 말고 찾지 못했다.

## 2. 클로드 표기

### 2.1 이름
| 저장값 | 화면 이름 | 별칭 | 사용량 점 | 실제 연결 |
|---|---|---|---|---|
| `default` | (화면별 '기본' 문구, §2.2) | 없음 | 없음 | 요금제에 따라 다름 |
| `fable` | **Fable 5.2** | 최고 정교함 | 5 | `claude-fable-5-2` |
| `opus` | **Opus 5.5** | 정교함 | 4 | `opus` → Opus 5.5 |
| `sonnet` | **Sonnet 5.5** | 균형 | 3 | `sonnet` → Sonnet 5.5 |
| `haiku` | **Haiku 5.5** | 빠름 | 1 | `haiku` → Haiku 5.5 |

- 규칙: `이름 + 빈칸 + 버전`. 'Claude'는 붙이지 않는다. 4개 언어 모두 같다(번역 안 함).
- 순서·별칭·점·설명 문구는 **지금 그대로**.
- 버전 값은 한 곳에 표로 둔다: `CLAUDE_VERSION = { fable: '5.2', opus: '5.5', sonnet: '5.5', haiku: '5.5' }`.
- 클로드 도구(`@anthropic-ai/claude-agent-sdk`) 버전을 올릴 때 이 표도 같이 확인한다. 표 위 주석에 "0.3.348 기준, 2026-12-16 확인"이라고 적는다.
- 글자 길이: 가장 긴 줄은 직원 패널의 `Sonnet 5.5 · 균형 (프론트엔드 개발자에 추천)  ●●●○○`. 지금보다 4글자 길다.

- **실제 이름을 받았을 때(2단계 검토에서 더함):** 앱이 클로드에서 받은 이름(`claude.modelInfos`)은 `opus`·`sonnet`·`haiku`에만, 그것도 `이름 + 숫자` 모양일 때만 쓴다. 나머지는 위 표의 이름을 쓴다.
  - `default`는 받은 이름이 영어 `Default (recommended)`라서 쓰지 않는다(§2.2 문구 그대로).
  - `fable`은 앱이 `claude-fable-5-2`로 고정해 부르므로(`main/ai/claude.ts`) 항상 표의 `Fable 5.2`를 쓴다. 받은 이름을 쓰면 나중에 실제와 다른 버전이 보일 수 있다.
  - 이 규칙은 `shared/modelNames.ts`의 `claudeModelLabel` 한 곳에 넣고 자동 시험을 붙인다. 화면과 `/model` 답이 모두 이 함수를 쓴다.
  - 받은 이름은 앱을 켠 뒤 첫 확인에는 없을 수 있다. 없으면 표의 이름으로 보이면 되고, 기다리거나 다시 묻지 않는다.

### 2.2 '기본'
- **클로드 '기본'에는 실제 모델 이름을 보여 주지 않는다.** 요금제에 따라 연결되는 모델이 다르고, 앱이 미리 알 방법을 확인하지 못했다. 틀린 이름을 보여 주는 것보다 안 보여 주는 편이 낫다.
- 문구는 지금 그대로 둔다: 고용 창 '기본 / 알아서 골라요 (추천)', 직원 패널·비서 카드 '자동 (추천)', 빠른 대화 '기본 (추천)', 외부 직원 '기본'.

### 2.3 NEW 표시
- **붙이는 곳:** 고용 창 카드(1·2번 화면)만. 글자만 들어가는 목록(3·4·5·8번)에는 붙이지 않는다.
- **붙이는 대상:** 엔진마다 가장 최근에 더해진 모델 1개.
- **떼는 때:** 모델 표에 `newUntil: 'YYYY-MM-DD'`를 적고, 그 날이 지나면 저절로 사라진다. 기한은 "목록에 넣은 새 버전을 낸 날 + 약 60일".
- 이번 값: `fable` → `2027-01-31`, `gpt-6.3-astra` → `2027-02-28`. 다른 모델은 NEW 없음.
- 지금의 `isNew: true`는 `newUntil`로 바꾼다.

## 3. 코덱스 표기

### 3.1 이름 규칙
- `gpt-<버전>-<계열>` → `GPT-<버전> <계열 첫 글자 대문자>`. 예: `gpt-6.3-astra` → **GPT-6.3 Astra**, `gpt-6-luna` → **GPT-6 Luna**.
- 이 모양이 아닌 id(예: 앞으로 나올 다른 이름)는 **받은 그대로** 보여 준다.
- 4개 언어 모두 같다. 저장값·부품에 보내는 값은 id 그대로.
- 부품이 주는 표시 이름(`GPT-6.3-Astra`)과 영어 설명은 화면에 쓰지 않는다. 이름은 `codexModelName`, 설명은 §6 문구를 쓴다.

### 3.2 계열별 별칭·설명·순서
| 계열 | 별칭 | 별칭 키 | 설명 키 | 목록 순서 |
|---|---|---|---|---|
| Astra | 최고 정교함 | `model.alias.top` (있음) | `model.codex.hint.astra` | 1 |
| Sol | 균형 | `model.alias.balanced` (있음) | `model.codex.hint.sol` | 2 |
| Terra | 알뜰함 | `model.alias.efficient` (**새로**) | `model.codex.hint.terra` | 3 |
| Luna | 빠름 | `model.alias.fast` (있음) | `model.codex.hint.luna` | 4 |
| 모르는 계열 | 없음 | — | 없음 | 5 (맨 뒤) |

- **이전 세대**는 계열과 상관없이 별칭 `이전 세대`(`model.alias.prev`, 새로), 설명 `model.codex.hint.prev`.
- 지금의 `codexAlias`(이름에 mini·nano·spark가 있으면 '빠름')는 모르는 계열용 예비 규칙으로만 남긴다.

### 3.3 지금 세대 / 이전 세대 나누기
- 규칙: **계열마다 버전 숫자가 가장 큰 모델 하나가 '지금 세대'**, 나머지는 '이전 세대'. 숫자 비교는 6.3 > 6.2 > 6.1 > 6 > 5.6.
- 모르는 계열은 '지금 세대'로 본다.
- 부품이 '기본'이라고 알려 준 모델은 항상 '지금 세대'에 둔다.

새 부품(0.178.0)의 9종에 적용한 결과:

| 구역 | 순서 | id | 화면 이름 | 별칭 | 점 | NEW |
|---|---|---|---|---|---|---|
| 지금 | 0 | `default` | 기본 | — | 기본 모델의 점 | |
| 지금 | 1 | `gpt-6.3-astra` | GPT-6.3 Astra | 최고 정교함 | 5 | NEW |
| 지금 | 2 | `gpt-6.2-sol` | GPT-6.2 Sol | 균형 | 3 | |
| 지금 | 3 | `gpt-6.1-terra` | GPT-6.1 Terra | 알뜰함 | 2 | |
| 지금 | 4 | `gpt-6-luna` | GPT-6 Luna | 빠름 | 1 | |
| 이전 | 5 | `gpt-6.2-astra` | GPT-6.2 Astra | 이전 세대 | 5 | |
| 이전 | 6 | `gpt-6-astra` | GPT-6 Astra | 이전 세대 | 5 | |
| 이전 | 7 | `gpt-6.1-sol` | GPT-6.1 Sol | 이전 세대 | 3 | |
| 이전 | 8 | `gpt-6-sol` | GPT-6 Sol | 이전 세대 | 3 | |
| 이전 | 9 | `gpt-5.6-luna` | GPT-5.6 Luna | 이전 세대 | 1 | |

- 이전 구역 안의 순서: 계열 순서(Astra→Sol→Terra→Luna), 같은 계열은 버전 큰 것부터.

### 3.4 이전 세대를 보여 주는 방법
- **고용 창 카드:** 지금 세대 카드 아래에 글자 버튼 `이전 모델 5개 보기`. 누르면 펼쳐지고 글자는 `이전 모델 접기`. 처음엔 접혀 있다. **고른 값이 이전 모델이면 처음부터 펼친다.** 이전 모델이 0개면 버튼을 안 보인다.
- **글자 목록(직원 패널·빠른 대화·비서 카드):** 지금 세대를 먼저, 그 아래 `이전 모델` 묶음(`<optgroup>`)으로.
- 목록에 없는 값이 저장돼 있으면(부품을 내렸을 때 등) 지금처럼 맨 끝에 그대로 보여 준다.

### 3.5 사용량 점 (코덱스에도 붙인다)
- 단가표(`main/ai/codexPricing.ts`)의 `입력 + 출력` 단가 합으로 정한다. 표에 없는 모델은 **점 없음**.

| 입력+출력 합 (USD/100만 토큰) | 점 |
|---|---|
| 40 이상 | 5 |
| 20 이상 | 4 |
| 10 이상 | 3 |
| 3 이상 | 2 |
| 3 미만 | 1 |

- 지금 표 기준: 6.3 Astra 48 → 5, 6.2 Sol 12 → 3, 6.1 Terra 6 → 2, 5.6 Luna 1.4 → 1, 6 Luna 0.6 → 1.
- 점은 화면 쪽에서 써야 하므로, 앱 뒤쪽이 모델 목록을 줄 때 모델별 점 수를 같이 준다(`ProviderStatus`에 `modelDots: Record<string, number>` 추가). 단가 숫자는 화면에 내보내지 않는다.
- 고용 창 코덱스 카드 아래에도 클로드와 같은 설명 줄(`hire.model.usageLegend`)을 붙인다. 직원 패널의 점 설명(`staffPanel.profile.dots`)은 코덱스일 때도 보인다.
- **단가표에 채울 모델(강백엔):** `gpt-6.2-astra`, `gpt-6-astra`, `gpt-6.1-sol`, `gpt-6-sol`. 공식 모델 페이지 값으로만 채운다. 페이지가 없으면 표에 넣지 않고(점 없음·중간 단가 유지) 보고에 적는다.

## 4. 코덱스 '기본'과 주의 문구

- 새 부품에서 '기본'은 GPT-6.1 Terra → **GPT-6.3 Astra**가 된다. 단가표 기준 입력 1→8, 출력 5→40으로 **8배**다.
- '기본'을 고른 직원은 부품을 올리는 순간 자동으로 Astra를 쓴다. 대표의 GPT 직원 4명은 모두 직접 골라 두어 영향이 없다.
- 고용 창의 처음 선택은 지금처럼 '기본'으로 둔다(바꾸지 않음).

### 보여 주는 방법
1. **'기본' 줄에 실제 모델을 항상 적는다.**
   - 고용 창 카드: 이름 `기본`, 설명 `알아서 골라요 · 지금은 GPT-6.3 Astra`, 오른쪽에 그 모델의 사용량 점.
   - 글자 목록: `기본 (GPT-6.3 Astra)` — 이미 있는 `hire.model.codexDefault` 문구를 쓴다. 코덱스 '기본'에는 '(추천)'을 붙이지 않는다.
   - 부품이 기본 모델을 안 알려 주면 지금처럼 이름 없이 `알아서 골라요` / `기본`.
2. **주의 문구 한 줄** (`model.codex.defaultHeavy`)
   - 조건: 엔진이 GPT이고 **고른 값이 '기본'**이며 **기본 모델의 점이 4 이상**일 때만.
   - 문구: `기본은 가장 정교한 {model} 모델이에요. 한도가 빨리 찰 수 있어요. 가벼운 일에는 {lighter} 모델을 골라 보세요.`
   - `{lighter}`: 지금 세대 중 Sol 계열. 없으면 지금 세대에서 점이 가장 적은 모델. 그것도 없으면 둘째 문장까지만 쓰는 짧은 문구(`model.codex.defaultHeavyShort`).
   - 자리: 고용 창은 카드 목록 바로 아래(점 설명 줄 위), 직원 패널은 모델 칸의 설명 줄, 빠른 대화는 '잘 모르겠으면 기본으로 두세요' 자리를 대신한다.
   - 모양: 작은 회색 글씨 대신 **주의 색 글씨**(기존 주의 색 토큰). 팝업·확인 창은 띄우지 않는다.
3. 다른 모델을 고르면 주의 문구는 사라진다.

### 앱 속 작업(비서·회의 정리 등)의 기본 모델 (리더 검토에서 더함)
- `main/ai/aiSelect.ts` `codexTierModel`의 `standard`는 부품의 기본 모델을 쓴다. 부품만 올리면 비서·회의 정리 같은 속 작업까지 Terra → Astra로 바뀌어 단가가 8배가 된다(앱 속 AI로 GPT를 쓰는 사람에게만). 직원과 달리 화면에서 고를 수도, 주의 문구를 볼 수도 없다.
- 규칙: **기본 모델의 점이 4 이상이면 `standard`는 지금 세대 Terra를 쓴다.** Terra가 없으면 지금 세대 Sol, 그것도 없으면 부품의 기본 모델. 기본 모델의 점이 3 이하거나 단가를 모르면 지금처럼 기본 모델.
- 직원의 '기본'에는 이 규칙을 쓰지 않는다(§4 앞부분대로 부품의 기본을 따른다).

## 5. `/model` 명령
- 답 글에 들어가는 `{current}`·`{model}`은 새 화면 이름으로(`Opus 5.5`, `GPT-6.3 Astra`, 기본은 `default`). `{choices}`는 입력하는 값이라 id 그대로.
- **클로드 직원:** 지금 그대로 `default, fable, opus, sonnet, haiku`.
- **GPT 직원:** 고를 수 있는 값은 `default` + 부품이 준 모델 id. 입력은 대소문자 무관, 앞의 `gpt-`를 빼도 받는다(`6.3-astra`). 지금은 GPT 직원에게 `/model opus`를 치면 "바꿨다"고 답하지만 실제로는 기본이 되는 문제가 있어 같이 고친다.
- 문구 4종(`slash.model.*`)은 바꾸지 않는다.
- 명령 목록의 설명(`slash.desc.model`)에는 클로드 이름만 적혀 있어 GPT 직원에게 틀린 안내가 된다. 괄호 속 이름을 빼고 §6 문구로 바꾼다(2단계 검토에서 더함).

## 6. 문구 (ko · en · ja · zh)

### 새로 넣는 키
| 키 | ko | en | ja | zh |
|---|---|---|---|---|
| `model.alias.efficient` | 알뜰함 | Efficient | 省エネ | 省用量 |
| `model.alias.prev` | 이전 세대 | Previous | 旧世代 | 上一代 |
| `model.codex.hint.astra` | 가장 어려운 일 · 사용량이 가장 많아요 | Hardest tasks · uses the most | 最も難しい仕事向け · 使用量が最も多い | 最难的工作 · 用量最多 |
| `model.codex.hint.sol` | 코딩과 평소 일에 두루 좋아요 · 빨라요 | Great for coding and everyday work · fast | コーディングや普段の仕事に幅広く · 速い | 适合编程和日常工作 · 速度快 |
| `model.codex.hint.terra` | 화면을 보고 다루는 일에 좋아요 · 사용량이 적어요 | Good at reading and using screens · uses less | 画面を見て操作する仕事向き · 使用量が少なめ | 擅长看屏幕和操作电脑 · 用量较少 |
| `model.codex.hint.luna` | 가장 빠르고 가벼워요 · 간단한 일에 알맞아요 | Fastest and lightest · good for simple tasks | 最も速くて軽い · 簡単な仕事向き | 最快最轻 · 适合简单任务 |
| `model.codex.hint.prev` | 이전 세대 모델이에요 | Previous-generation model | 旧世代のモデルです | 上一代模型 |
| `model.codex.prevShow` | 이전 모델 {n}개 보기 | Show {n} previous models | 以前のモデル {n} 件を表示 | 显示 {n} 个旧模型 |
| `model.codex.prevHide` | 이전 모델 접기 | Hide previous models | 以前のモデルを閉じる | 收起旧模型 |
| `model.codex.prevGroup` | 이전 모델 | Previous models | 以前のモデル | 旧模型 |
| `model.codex.defaultHeavy` | 기본은 가장 정교한 {model} 모델이에요. 한도가 빨리 찰 수 있어요. 가벼운 일에는 {lighter} 모델을 골라 보세요. | Default is {model}, the most capable model. It can fill your limit quickly. For lighter work, try {lighter}. | デフォルトは最も高性能な {model} です。上限に早く達することがあります。軽い仕事には {lighter} をお試しください。 | 默认是能力最强的 {model}，额度可能很快用完。轻量工作可以选 {lighter}。 |
| `model.codex.defaultHeavyShort` | 기본은 가장 정교한 {model} 모델이에요. 한도가 빨리 찰 수 있어요. | Default is {model}, the most capable model. It can fill your limit quickly. | デフォルトは最も高性能な {model} です。上限に早く達することがあります。 | 默认是能力最强的 {model}，额度可能很快用完。 |

- `prevShow`의 영어는 n이 1이어도 'models'로 둔다(단·복수 처리 없음).

### 고치는 키
| 키 | ko | en | ja | zh |
|---|---|---|---|---|
| `model.codex.default` | 알아서 골라요 · 지금은 {model} | Picks for you · currently {model} | おまかせ · 現在は {model} | 自动选择 · 当前为 {model} |
| `slash.desc.model` | 이 직원의 성능 등급을 바꿔요. 값 없이 치면 지금 등급과 고를 수 있는 이름을 알려 줘요 | Change this employee’s performance level. Without a value it shows the current one and the available names | このスタッフの性能レベルを変えます。値なしで入力すると現在のレベルと選べる名前を表示します | 更改该员工的性能等级。不带值则显示当前等级和可选名称 |

### 그대로 쓰는 키
`model.alias.top/high/balanced/fast`, `guideHint.model.*`, `hire.model.default`, `hire.model.codexDefault`(지금 안 쓰이는 키 — 글자 목록의 코덱스 기본에 사용), `hire.model.usageLegend`, `staffPanel.model.default`, `staffPanel.profile.dots`, `talk.quick.modelDefault`, `talk.quick.modelHelp`, `model.codex.defaultNoName`, `slash.model.*`, `tokenSaver.hint.model`.

### 지우는 키
`model.codex.hint.high`, `model.codex.hint.fast` — 모르는 계열은 설명을 비우므로 쓰는 곳이 없어지면 지운다.

### 번역하지 않는 글자
모델 이름(`Opus 5.5`, `GPT-6.3 Astra`), `NEW`, 사용량 점(●○).

## 7. 화면별 최종 표기 예 (한국어)

| 화면 | 클로드 | 코덱스 |
|---|---|---|
| 고용 창 카드 | `Fable 5.2` `최고 정교함` `NEW` / 가장 어려운 일 · 가장 느림 / ●●●●● | `GPT-6.3 Astra` `최고 정교함` `NEW` / 가장 어려운 일 · 사용량이 가장 많아요 / ●●●●● |
| 고용 창 '기본' | `기본` / 알아서 골라요 (추천) | `기본` / 알아서 골라요 · 지금은 GPT-6.3 Astra / ●●●●● + 아래 주의 문구 |
| 직원 패널 목록 | `Opus 5.5 · 정교함 (팀장에 추천)  ●●●●○` | `GPT-6.2 Sol · 균형  ●●●○○`, 기본은 `기본 (GPT-6.3 Astra)`, 아래 `이전 모델` 묶음에 `GPT-6.2 Astra · 이전 세대` |
| 빠른 대화 목록 | `Opus 5.5` | `GPT-6.2 Sol`, 기본은 `기본 (GPT-6.3 Astra)` |
| 빠른 대화 요약 줄 | `Opus 5.5 · 폴더 · 매번 확인` | `GPT-6.2 Sol · 폴더 · 매번 확인` |
| 비서 확인 카드 | `Opus 5.5` | `GPT-6.2 Sol`, 기본은 `기본 (GPT-6.3 Astra)` |
| 토큰 절약 | 성능 등급을 Opus 5.5(으)로 한 단계 낮춰요… | (코덱스는 모델 낮추기 제안 없음 — 그대로) |
| `/model` 답 | 성능 등급을 Opus 5.5(으)로 바꿨어요… | 성능 등급을 GPT-6.2 Sol(으)로 바꿨어요… |
| 외부 직원 | `Opus 5.5` | (클로드만 — 그대로) |

- 고용 창 카드의 이름 칸: 이름은 줄 중간에서 끊기지 않게 한다(`break-all` 빼고 이름은 한 덩어리). 좁으면 별칭·NEW가 아랫줄로 내려간다.

## 8. 누가 무엇을 만드나

**강백엔 (앱 뒤쪽)**
- 코덱스 부품 0.164.0 → 0.178.0 (`scripts/fetch-codex.mts`).
- 단가표에 4종 채우기(§3.5).
- 이름·버전·계열·세대 나누기 규칙을 화면과 뒤쪽이 같이 쓰는 한 파일로(`src/shared/modelNames.ts`): `CLAUDE_VERSION`, `claudeModelName(id)`, `codexModelName(id)`, `codexFamily(id)`, `splitCodexModels(models, defaultModel)` → `{ current, previous }`.
- 모델 목록과 함께 모델별 사용량 점 내려 주기(`modelDots`).
- 앱 속 작업의 `standard` 모델 규칙(§4 끝)과 자동 시험.
- `/model`이 GPT 직원에서 GPT 목록을 받게 하고, 답 글에 새 이름 쓰기(§5).

**정리드 (화면 쪽)**
- §1의 8곳을 §7대로. 이름은 모두 공용 함수로 뽑는다(화면에 직접 적지 않는다).
- 이전 모델 접기 버튼, `이전 모델` 묶음, 주의 문구, NEW 기한(`newUntil`).
- §6 문구 넣기·고치기·지우기.
- 미리보기용 가짜 데이터(`main/demoLive.ts`)의 코덱스 목록을 새 9종으로. 점(`modelDots`)도 같이 넣는다. 휴대폰 미리보기(`renderer/mobile/preview/fakeShell.ts`)는 코덱스가 로그아웃 상태라 GPT 화면을 찍으려면 여기도 바꿔야 한다.
- `renderer/features/modelOptions.ts`에 있는 같은 이름의 옛 `claudeModelName`은 지우고 공용 함수로 바꾼다.
- `claudeModelLabel` 규칙(§2.1)과 `/model` 답에 적용, `slash.desc.model` 문구(§5).

## 9. 완료 기준
1. 8곳 모두에서 클로드가 `Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5`로 보인다. 소문자 id(`opus`)가 화면에 남은 곳이 없다.
2. 코덱스 9종이 §3.3 표의 이름·별칭·순서로 보인다. 고용 창에서 이전 5종은 접혀 있고, 버튼으로 펼쳐진다. 이전 모델을 쓰는 직원을 열면 그 값이 고른 채로 보인다.
3. 코덱스 '기본'에 `GPT-6.3 Astra`가 적혀 있고, '기본'을 고른 동안만 주의 문구가 보인다. Sol을 고르면 사라진다.
4. 옛 부품(목록 6종, 기본 Terra)으로 돌려도 화면이 깨지지 않는다: 기본은 `GPT-6.1 Terra`, 주의 문구 없음, 이전 구역은 `GPT-6 Sol`·`GPT-5.6 Luna` 2종.
5. `gpt-` 모양이 아닌 가짜 id를 목록에 넣어도 그대로 보이고 오류가 없다.
6. NEW는 고용 창의 Fable 5.2·GPT-6.3 Astra 두 곳에만 보이고, 컴퓨터 날짜를 기한 뒤로 넘기면 사라진다.
7. ko·en·ja·zh 4개 언어, 창 너비 1024·1400과 휴대폰 너비에서 글자가 잘리거나 이름이 중간에서 끊기지 않는다.
8. 저장된 직원 정보의 모델 값은 하나도 바뀌지 않는다(화면 글자만 바뀜).
9. GPT 직원에게 `/model 6.2-sol`을 치면 실제로 바뀌고, `/model opus`를 치면 "모르는 이름" 답이 온다.
10. 새 부품 목록(기본 Astra)에서 앱 속 작업의 `standard`는 `gpt-6.1-terra`, 옛 목록(기본 Terra)에서도 `gpt-6.1-terra`다.
11. 코드 오류 검사와 자동 시험 통과. 이름 규칙·세대 나누기·점 규칙에 자동 시험을 붙인다.

## 10. 가정과 확인 못 한 것
- **가정:** 고용 창의 코덱스 처음 선택은 '기본'으로 유지한다. 주의 문구로 알리는 것으로 충분하다고 봤다.
- **가정:** '알뜰함'(Terra) 별칭은 공식 설명 'Efficient'와 단가(Sol의 절반)를 근거로 정했다.
- **가정:** NEW 기한 60일, 날짜는 새 버전을 12월 말~1월 초에 낸다고 보고 잡았다. 출시일이 달라지면 두 날짜만 고친다.
- **확인 못 함:** 클로드 '기본'이 요금제별로 어떤 모델에 연결되는지. 그래서 이름을 안 보여 준다.
- **확인함(2단계 검토):** 이전 세대 4종의 공식 단가, 세 기종 부품의 확인값, 앱 코드로 새 부품과 대화·이어 가기·허락 요청.
- **확인 못 함:** 급여 명세서 등 기록 화면의 모델 글자.
- **확인 못 함:** 코덱스와 클로드의 사용량 점은 엔진 안에서만 비교한 값이다. 두 엔진 사이 점 개수가 같은 부담을 뜻하지는 않는다.

## 11. 3단계 결과 — 기획과 달라지거나 더한 것 (2026-12-17, 정리드)
- **비서 확인 카드 내용 줄**도 `성능 등급: "opus"`처럼 코드 이름이 나와 새 이름으로 바꿨다(`main/secretaryDescribe.ts`). 전에 만든 카드는 저장된 글 그대로다.
- **GPT 직원의 `/model`이 앞단(`slashAction`)에서 막혀** §5가 실제로는 동작하지 않았다. 막음을 풀고 명령 목록에도 넣었다. 실제 Office를 거치는 시험: `scripts/modelCommand.office.test.mts`.
- **설정 › 사용량 아끼기 모드 설명**의 'Haiku'도 버전을 붙였다.
- **직원 패널의 고른 줄**은 select 위에 겹쳐 그려 좁으면 두 줄로 내린다. 네이티브 select는 자르기만 해서 사용량 점이 덜 보였다.
- **고용 창 카드(휴대폰)**는 설명을 이름 아래로 내렸다. 이전 모델을 접어도 고른 이전 모델 카드는 남는다.
- 점 정보가 없는 예전 PC에 붙은 휴대폰에서는 GPT 점 설명을 빼고 보여 준다.
- 문장 속 모델 이름은 줄 끝에서 끊기지 않게 묶는다(`KeepModelNames`).
- 미리보기 옵션: `gpt=old|odd|out`, `smodel=<직원 id>:<모델>` (`fakeShell.ts`).

## 12. 3단계 리더 검토에서 더한 것 (2026-12-17)
- **목록에서 빠진 옛 GPT 모델을 골라 둔 직원**(`gpt-5.6-terra`·`gpt-5.6-sol`·`gpt-5.5` 등)은 부품의 기본으로 일한다. 옛 부품의 기본은 Terra였지만 새 부품은 Astra라, 말없이 단가 8배 모델로 넘어갔다(실제 `model/list`로 확인: 5.6 Terra·Sol은 숨김).
- 규칙(`main/ai/codexEvents.ts` `pickModel`): 같은 계열의 지금 세대 → 계열을 모르면 §4의 속 작업 규칙(Terra → Sol). '기본'을 고른 직원은 그대로 부품의 기본을 쓴다. 저장값과 화면 이름은 바꾸지 않는다.
- 남은 점: 이때 화면에는 저장된 옛 이름(`GPT-5.6 Terra`)이 보이고, 실제로는 다른 모델이 일한다는 안내는 없다.
