import { useEffect, useState } from 'react'
import { LinkIcon, PlusIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@shared/i18n'
import { useHeld } from '@/lib/motion'
import { parseCustomMcp } from '@shared/customMcp'
import type { CustomMcp, CustomMcpInput } from '@shared/customMcp'
import type { EquipmentMcp } from '@shared/types'
import { WorkDialog } from './work/WorkDialog'
import { Banner, FailBox } from './today/parts'
import { CheckRow } from './knowhow/parts'

// 연결 서비스 직접 연결·고치기 (PC 전용, 시안 dlg-knowhow.js#tool-add 고급·#tool-edit·#tool-error): 연결 주소 / 프로그램 실행 / 설정 글 붙여넣기
// 검사는 main(parseCustomMcp)이 하고, 거절 문구(mcp.err.*)를 실패 상자에 그대로 보여 준다. 추가해도 자동으로 켜지 않는다
// 시안의 '노션·슬랙…' 고르기 칸은 앱에 서비스 목록·로그인 연결 통로가 없어 빼고, 직접 연결(지금 앱 기능)만 둔다

export type McpAddTab = 'command' | 'url' | 'json'
type Pair = { key: string; value: string }

const toPairs = (map?: Record<string, string>): Pair[] => Object.entries(map ?? {}).map(([key, value]) => ({ key, value }))
const toMap = (pairs: Pair[]) => {
  const filled = pairs.filter((p) => p.key.trim())
  return filled.length ? Object.fromEntries(filled.map((p) => [p.key.trim(), p.value])) : undefined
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
    setHeaders(c && 'url' in c ? toPairs(c.headers) : [])
    setJson('')
    setIsSecretShown(false)
    setError('')
  }, [isOpen, editing, initialTab])

  const input: CustomMcpInput =
    tab === 'command'
      ? { kind: 'command', name, command, args: argsText.split('\n').filter((a) => a.trim()), env: toMap(env) }
      : tab === 'url'
        ? { kind: 'url', name, url, transport, headers: toMap(headers) }
        : { kind: 'json', json, ...(name ? { name } : {}) }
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
          {error} {t('v3know.tool.notSaved')}
        </FailBox>
      )}
      <Banner tone="info" title={t('v3know.tool.advTitle')} desc={t('mcpAdd.advanced')} />
      {!shownEditing && (
        <Segmented<McpAddTab>
          variant="pills"
          aria-label={t('v3know.tool.howLabel')}
          value={tab}
          onValueChange={(k) => (setTab(k), setError(''))}
          options={(['url', 'command', 'json'] as const).map((k) => ({ value: k, label: t(`v3know.tool.tab.${k}`) }))}
        />
      )}

      <div className="phone:text-base flex min-w-0 flex-col gap-3 text-sm">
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
              {t('mcpAdd.name')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
            </span>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="font-mono" />
            <span className="text-muted-foreground phone:text-base text-xs">{t('mcpAdd.name.hint')}</span>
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
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="font-semibold">
                {t('mcpAdd.url')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
              </span>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/mcp" className="font-mono" />
              <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.tool.urlHint')}</span>
            </label>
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
