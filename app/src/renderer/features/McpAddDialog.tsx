import { useEffect, useState } from 'react'
import { LinkIcon, PlusIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@shared/i18n'
import { useHeld } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { parseCustomMcp } from '@shared/customMcp'
import type { CustomMcp, CustomMcpInput } from '@shared/customMcp'
import { MCP_PRESETS, buildAuthHeaders, deriveMcpName, presetOfUrl } from '@shared/mcpPresets'
import type { EquipmentMcp } from '@shared/types'
import { WorkDialog } from './work/WorkDialog'
import { Banner, FailBox } from './today/parts'
import { CheckRow } from './knowhow/parts'
import { ErrorDetail } from './ErrorDetail'
import { friendlyError } from '@shared/ipcError'

// 연결 서비스 직접 연결·고치기 (PC 전용, 시안 dlg-knowhow.js#tool-add 고급·#tool-edit·#tool-error): 연결 주소 / 프로그램 실행 / 설정 글 붙여넣기
// 검사는 main(parseCustomMcp)이 하고, 거절 문구(mcp.err.*)를 실패 상자에 그대로 보여 준다. 추가해도 자동으로 켜지 않는다
// D2(12-09): 추천 카드(GitHub·Linear, shared/mcpPresets) → 주소 + 접속 키 한 칸 → '고급' 접이식(이름·프로그램 실행·설정 붙여넣기·헤더)
// 이름은 비워 두면 주소/카드에서 자동(deriveMcpName), 접속 키는 Authorization 헤더로 바꿔 같은 저장 호출에 넘긴다
// 로그인(OAuth) 전용 서비스는 앱에서 붙지 않아 카드에 없다 (docs/audit/ux-nondev-D2-mcp-list-kang.md)

export type McpAddTab = 'command' | 'url' | 'json'
type Pair = { key: string; value: string }

const toPairs = (map?: Record<string, string>): Pair[] => Object.entries(map ?? {}).map(([key, value]) => ({ key, value }))
const toMap = (pairs: Pair[]) => {
  const filled = pairs.filter((p) => p.key.trim())
  return filled.length ? Object.fromEntries(filled.map((p) => [p.key.trim(), p.value])) : undefined
}
/** 고칠 때 `Authorization: Bearer 키` 하나는 접속 키 칸으로 옮겨 보여 준다 */
const splitBearer = (pairs: Pair[]): { key: string; rest: Pair[] } => {
  const i = pairs.findIndex((p) => p.key.toLowerCase() === 'authorization' && /^bearer\s+\S/i.test(p.value))
  return i < 0 ? { key: '', rest: pairs } : { key: pairs[i].value.replace(/^bearer\s+/i, ''), rest: pairs.filter((_, j) => j !== i) }
}
const errorText = (e: unknown) => (e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '') : String(e))
/** JSON에 설정 하나만 붙였으면 이름을 따로 받아야 한다 */
const isSingleConfig = (json: string) => {
  try {
    const data = JSON.parse(json)
    return typeof data?.command === 'string' || typeof data?.url === 'string'
  } catch {
    return false
  }
}

export function McpAddDialog({
  isOpen,
  onOpenChange,
  initialTab,
  editing,
  others,
  onSaved,
}: {
  isOpen: boolean
  onOpenChange: (v: boolean) => void
  initialTab: McpAddTab
  /** 고칠 항목 (없으면 새로 추가) */
  editing: CustomMcp | null
  /** 이름 겹침 경고용 — 직접 추가가 아닌 출처의 목록 */
  others: EquipmentMcp[]
  onSaved: (list: CustomMcp[]) => void
}) {
  const [tab, setTab] = useState<McpAddTab>(initialTab)
  const [name, setName] = useState('')
  const [command, setCommand] = useState('')
  const [argsText, setArgsText] = useState('')
  const [env, setEnv] = useState<Pair[]>([])
  const [url, setUrl] = useState('')
  const [transport, setTransport] = useState<'http' | 'sse'>('http')
  const [headers, setHeaders] = useState<Pair[]>([])
  const [json, setJson] = useState('')
  /** 접속 키 한 칸 — 저장할 때 Authorization 헤더로 바뀐다 */
  const [accessKey, setAccessKey] = useState('')
  const [isAdvOpen, setIsAdvOpen] = useState(false)
  /** 자동 이름 겹침 피하기용 — 이미 직접 추가한 이름 + 다른 출처 이름 */
  const [takenNames, setTakenNames] = useState<string[]>([])
  const [isSecretShown, setIsSecretShown] = useState(false)
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  // 닫으면 부모가 editing을 비운다 — 닫힘 움직임 동안 제목·설명은 마지막 항목으로 (29절)
  const { held: lastEditing } = useHeld(editing)
  const shownEditing = isOpen ? editing : lastEditing

  // 열 때마다 비우고, 고치기면 저장된 값으로 채운다
  useEffect(() => {
    if (!isOpen) return
    const c = editing?.config
    const isUrl = Boolean(c && 'url' in c)
    setTab(editing ? (isUrl ? 'url' : 'command') : initialTab)
    setName(editing?.name ?? '')
    setCommand(c && 'command' in c ? c.command : '')
    setArgsText(c && 'command' in c ? (c.args ?? []).join('\n') : '')
    setEnv(c && 'command' in c ? toPairs(c.env) : [])
    setUrl(c && 'url' in c ? c.url : '')
    setTransport(c && 'url' in c && c.type === 'sse' ? 'sse' : 'http')
    const { key, rest } = splitBearer(c && 'url' in c ? toPairs(c.headers) : [])
    setHeaders(rest)
    setAccessKey(key)
    setJson('')
    setIsSecretShown(false)
    setError('')
    // 주소가 아닌 방식이나 직접 넣은 헤더가 있으면 고급을 펼쳐 둔다 (숨은 값이 없게)
    setIsAdvOpen(editing ? !isUrl || rest.length > 0 : initialTab !== 'url')
    setTakenNames(others.map((o) => o.name))
    let isLive = true
    window.office
      .customMcpList()
      .then((list) => isLive && setTakenNames([...others.map((o) => o.name), ...list.map((m) => m.name).filter((n) => n !== editing?.name)]))
      .catch(() => {})
    return () => {
      isLive = false
    }
    // others는 부모가 그릴 때마다 새 배열이라 열 때 한 번만 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editing, initialTab])

  const preset = presetOfUrl(url)
  const autoName = url.trim() ? deriveMcpName(preset?.name ?? url, takenNames) : ''
  const urlName = name.trim() || autoName
  const urlHeaders = { ...toMap(headers), ...buildAuthHeaders(accessKey, preset?.authStyle) }
  const input: CustomMcpInput =
    tab === 'command'
      ? { kind: 'command', name, command, args: argsText.split('\n').filter((a) => a.trim()), env: toMap(env) }
      : tab === 'url'
        ? { kind: 'url', name: urlName, url, transport, headers: Object.keys(urlHeaders).length ? urlHeaders : undefined }
        : { kind: 'json', json, ...(name ? { name } : {}) }
  const pickPreset = (p: (typeof MCP_PRESETS)[number]) => {
    setTab('url')
    setUrl(p.url)
    setTransport('http')
    setName('')
    setError('')
  }
  // 미리 읽기: 화면에서도 같은 검사를 돌려 개수·이름 겹침을 보여 준다 (저장 거절은 main 문구로 다시 보여 준다)
  let preview: CustomMcp[] = []
  let previewError = ''
  try {
    preview = parseCustomMcp(input, 0)
  } catch (e) {
    previewError = errorText(e)
  }
  const isNameShown = tab !== 'json' || isSingleConfig(json)
  const shadows = preview.flatMap((m) => others.filter((o) => o.name === m.name).map((o) => ({ name: m.name, source: o.source })))

  const handleSubmit = async () => {
    setIsBusy(true)
    try {
      onSaved(await window.office.saveCustomMcp(input, editing?.name))
      onOpenChange(false)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      size="confirm"
      isVertical
      title={shownEditing ? t('v3know.tool.editTitle', { name: shownEditing.name }) : t('v3know.tool.addTitle')}
      desc={shownEditing ? t('v3know.tool.editDesc') : t('v3know.tool.addDesc')}
      actions={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
          <Button disabled={isBusy} onClick={() => void handleSubmit()}>
            {!shownEditing && <LinkIcon />}
            {isBusy ? t('v3know.saving') : error ? t('v3know.retry') : shownEditing ? t('common.save') : t('v3know.tool.connect')}
          </Button>
        </>
      }
    >
      {error && (
        <FailBox title={t('v3know.tool.saveFail')}>
          {friendlyError(error, t('common.errorTryAgain')).text} {t('v3know.tool.notSaved')}
          <ErrorDetail raw={friendlyError(error, '').raw} />
        </FailBox>
      )}
      <div className="phone:text-base flex min-w-0 flex-col gap-3 text-sm">
        {/* 1. 추천 카드 — 누르면 주소만 채우고 이름은 자동 */}
        {!shownEditing && tab === 'url' && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="font-semibold">{t('uxd.mcp.cards.title')}</span>
            <div role="group" aria-label={t('uxd.mcp.cards.title')} className="grid min-w-0 grid-cols-2 gap-2 max-[420px]:grid-cols-1">
              {MCP_PRESETS.map((p) => {
                const isOn = preset?.id === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => pickPreset(p)}
                    className={cn(
                      'phone:min-h-12 flex min-h-10 min-w-0 flex-col items-start gap-0.5 rounded-(--r-in) border px-4 py-3 text-left transition-colors hover:bg-(--sel)',
                      isOn && 'border-primary bg-(--sel)',
                    )}
                  >
                    <b>{t(`uxd.mcp.card.${p.id}.title` as 'uxd.mcp.card.github.title')}</b>
                    <span className="text-muted-foreground phone:text-base text-xs">{t(`uxd.mcp.card.${p.id}.desc` as 'uxd.mcp.card.github.desc')}</span>
                  </button>
                )
              })}
            </div>
            <span className="text-muted-foreground phone:text-base text-xs">{t('uxd.mcp.cards.hint')}</span>
          </div>
        )}

        {/* 2. 주소 + 접속 키 한 칸 */}
        {tab === 'url' && (
          <>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="font-semibold">
                {t('mcpAdd.url')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
              </span>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/mcp" className="font-mono" />
              <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.tool.urlHint')}</span>
              {!name.trim() && autoName && <span className="text-muted-foreground phone:text-base font-mono text-xs">{t('uxd.mcp.nameAuto', { name: autoName })}</span>}
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="font-semibold">
                {t('uxd.mcp.keyLabel')} {!preset && <span className="text-muted-foreground font-normal">{t('uxd.mcp.keyOptional')}</span>}
              </span>
              <Input type={isSecretShown ? 'text' : 'password'} value={accessKey} onChange={(e) => setAccessKey(e.target.value)} autoComplete="off" className="font-mono" />
              <span className="text-muted-foreground phone:text-base text-xs">
                {t('uxd.mcp.keyHelp')} {t('uxd.mcp.keySafe')}
              </span>
            </label>
            {/* 키 발급 화면은 공식 문서로 주소를 확인한 카드만 링크 (mcpPresets keyUrl) */}
            {preset?.keyUrl && (
              <p className="phone:text-base m-0 text-xs">
                <a href={preset.keyUrl} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">
                  {t('uxd.mcp.keyGet', { name: t(`uxd.mcp.card.${preset.id}.title` as 'uxd.mcp.card.github.title') })}
                </a>
                {preset.id === 'github' && <span className="text-muted-foreground"> — {t('uxd.mcp.keyGetTip.github')}</span>}
              </p>
            )}
            {preset?.id === 'linear' && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('uxd.mcp.keyWhere.linear')}</p>}
          </>
        )}

        {/* 3. 고급 (개발자용) — 이름·프로그램 실행·설정 붙여넣기·헤더 */}
        <details open={isAdvOpen} onToggle={(e) => setIsAdvOpen(e.currentTarget.open)} className="flex min-w-0 flex-col">
          <summary className="phone:min-h-12 text-muted-foreground flex min-h-10 cursor-pointer items-center font-semibold">{t('uxd.mcp.advanced')}</summary>
          <div className="flex min-w-0 flex-col gap-3 pt-1">
            <Banner tone="info" title={t('uxd.mcp.advancedTitle')} desc={t('uxd.mcp.advancedNote')} />
            {!shownEditing && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('uxd.mcp.notion')}</p>}
            {!shownEditing && (
              <Segmented<McpAddTab>
                variant="pills"
                aria-label={t('v3know.tool.howLabel')}
                value={tab}
                onValueChange={(k) => (setTab(k), setError(''))}
                options={(['url', 'command', 'json'] as const).map((k) => ({ value: k, label: t(`v3know.tool.tab.${k}`) }))}
              />
            )}
            {tab === 'json' && (
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="font-semibold">{t('v3know.tool.tab.json')}</span>
                <Textarea value={json} onChange={(e) => setJson(e.target.value)} rows={7} className="font-mono text-xs" placeholder='{ "mcpServers": { "jira": { … } } }' />
                <span className="text-muted-foreground phone:text-base text-xs">{t('mcpAdd.json.hint')}</span>
                {json.trim() && preview.length > 0 && (
                  <span className="text-xs">
                    {preview.map((m) => `${m.name} (${'url' in m.config ? t('mcpAdd.kind.url') : t('mcpAdd.kind.command')})`).join(' · ')} — <b>{t('mcpAdd.json.preview', { n: preview.length })}</b>
                  </span>
                )}
              </label>
            )}

            {isNameShown && (
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="font-semibold">
                  {t('mcpAdd.name')} {tab !== 'url' && <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>}
                </span>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={tab === 'url' ? autoName : undefined} className="font-mono" />
                <span className="text-muted-foreground phone:text-base text-xs">
                  {t('mcpAdd.name.hint')} {tab === 'url' && t('uxd.mcp.nameAutoHint')}
                </span>
              </label>
            )}

            {tab === 'command' && (
              <>
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-semibold">{t('mcpAdd.command')}</span>
                  <Input value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npx" className="font-mono" />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-semibold">{t('mcpAdd.args')}</span>
                  <Textarea value={argsText} onChange={(e) => setArgsText(e.target.value)} rows={3} placeholder={'-y\n@org/mcp-server'} className="font-mono text-xs" />
                </label>
                <PairRows label={t('mcpAdd.env')} pairs={env} setPairs={setEnv} isSecretShown={isSecretShown} keyPlaceholder="API_KEY" />
              </>
            )}

            {tab === 'url' && (
              <>
                <div role="radiogroup" aria-label={t('mcpAdd.transport')} className="flex flex-wrap items-center gap-3 text-[13px]">
                  {t('mcpAdd.transport')}
                  {(['http', 'sse'] as const).map((k) => (
                    <label key={k} className="phone:min-h-12 flex min-h-10 items-center gap-1.5">
                      <input type="radio" checked={transport === k} onChange={() => setTransport(k)} /> {k}
                    </label>
                  ))}
                </div>
                <PairRows label={t('mcpAdd.headers')} pairs={headers} setPairs={setHeaders} isSecretShown={isSecretShown} keyPlaceholder="Authorization" />
              </>
            )}
          </div>
        </details>

        {tab !== 'json' && <CheckRow checked={isSecretShown} onChange={setIsSecretShown} label={t('mcpAdd.showSecrets')} />}

        {shadows.map((s) => (
          <p key={`${s.source}-${s.name}`} className="phone:text-base m-0 text-xs text-(--wait)">
            {t('mcpAdd.shadow', { source: s.source, name: s.name })}
          </p>
        ))}
        {/* JSON은 붙여 넣는 대로 읽은 결과를 칸 아래에 (저장 거절은 위 실패 상자) */}
        {!error && tab === 'json' && json.trim() && previewError && <p className="phone:text-base m-0 text-xs text-(--err)">{previewError}</p>}
      </div>
    </WorkDialog>
  )
}

/** 환경 변수·헤더 입력 줄 — 값은 비밀일 수 있어 기본으로 가린다 */
function PairRows({ label, pairs, setPairs, isSecretShown, keyPlaceholder }: { label: string; pairs: Pair[]; setPairs: (p: Pair[]) => void; isSecretShown: boolean; keyPlaceholder: string }) {
  const update = (i: number, patch: Partial<Pair>) => setPairs(pairs.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="font-semibold">{label}</span>
      {pairs.map((p, i) => (
        <div key={i} className="flex min-w-0 flex-wrap items-center gap-2">
          <Input value={p.key} onChange={(e) => update(i, { key: e.target.value })} placeholder={keyPlaceholder} aria-label={t('v3know.tool.pairKey', { n: i + 1 })} className="min-w-0 flex-[1_1_140px] font-mono" />
          <Input type={isSecretShown ? 'text' : 'password'} value={p.value} onChange={(e) => update(i, { value: e.target.value })} aria-label={t('v3know.tool.pairValue', { n: i + 1 })} className="min-w-0 flex-[2_1_180px] font-mono" />
          <Button size="icon" variant="ghost" aria-label={t('v3know.tool.pairRemove', { n: i + 1 })} onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
            <XIcon />
          </Button>
        </div>
      ))}
      <Button variant="ghost" className="w-fit" onClick={() => setPairs([...pairs, { key: '', value: '' }])}>
        <PlusIcon /> {t('v3know.tool.pairAdd')}
      </Button>
    </div>
  )
}
