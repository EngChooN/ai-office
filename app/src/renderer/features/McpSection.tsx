import { useState } from 'react'
import { PlusIcon, RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { t } from '@shared/i18n'
import { BROWSER_EQUIPMENT } from '@shared/browserTools'
import { COMPUTER_EQUIPMENT } from '@shared/computerTools'
import type { CustomMcp } from '@shared/customMcp'
import type { AiProvider, Equipment, EquipmentCatalog, EquipmentMcp, McpSourceKind } from '@shared/types'
import { useOffice } from '@/store'
import { McpAddDialog, type McpAddTab } from './McpAddDialog'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { stripIconEmoji } from '@shared/iconText'
import { hhmm } from './today/parts'
import { ToolDeleteDialog, ToolDetails, ToolEmpty, ToolRow, toolState, useToolUsers } from './knowhow/ToolDialogs'

// 직원 도구 탭 › 연결한 서비스 (시안 dlg-knowhow.js#tool-list 줄 모양): 한 줄에 이름·하는 일·상태 배지·켜기 스위치.
// 줄을 펼치면 어디서 왔나요·이유·자세히(명령/주소)·[고치기][지우기]. 지우기는 앱 안 확인 창(ToolDeleteDialog)
// 휴대폰에서는 목록과 켜기만 (다시 확인·추가·고치기·지우기는 PC 전용 기능)

/** 목록 순서(출처별) — claude.ai 커넥터는 맨 아래에 접어 둔다 */
const GROUP_ORDER: McpSourceKind[] = ['builtin', 'user', 'local', 'project', 'plugin', 'custom', 'desktop', 'settings', 'codex', 'claudeai']
type RefreshState = 'idle' | 'busy' | 'done' | 'failed'

function groupTitle(kind: McpSourceKind, cwd: string) {
  if (kind === 'builtin') return t('equipment.mcp.group.builtin')
  if (kind === 'plugin') return t('equipment.mcp.group.plugin')
  if (kind === 'project') return t('equipment.mcp.group.project')
  // 왜 이 직원에게만 보이는지 덜 헷갈리게 작업 폴더 이름을 붙인다
  if (kind === 'local') return `${t('equipment.mcp.group.local')} · ${cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd}`
  return t(`equip.source.${kind}`)
}


export function McpSection({
  cwd,
  eq,
  setEq,
  catalog,
  setCatalog,
  provider = 'claude',
}: {
  cwd: string
  eq: Equipment
  setEq: React.Dispatch<React.SetStateAction<Equipment>>
  catalog: EquipmentCatalog | null
  setCatalog: (c: EquipmentCatalog) => void
  /** 직원의 공급자 — 연결할 수 없는 출처는 숨긴다 (Claude 직원: Codex 설정, Codex 직원: claude.ai 커넥터) */
  provider?: AiProvider
}) {
  const isSharedLogin = useOffice((s) => s.settings.sharedBrowserLogin === true)
  const usersOf = useToolUsers()
  const [refresh, setRefresh] = useState<RefreshState>('idle')
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [dialog, setDialog] = useState<{ tab: McpAddTab; editing: CustomMcp | null } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const servers = (catalog?.mcpServers ?? []).filter((m) => (provider === 'codex' ? m.sourceKind !== 'claudeai' : m.sourceKind !== 'codex'))
  const kindOf = (m: EquipmentMcp): McpSourceKind => (m.isBuiltin ? 'builtin' : (m.sourceKind ?? 'user'))

  const handleRefresh = async () => {
    setRefresh('busy')
    try {
      const next = await window.office.refreshEquipment(cwd, provider)
      setCatalog(next)
      setRefresh(next.isProbeFailed ? 'failed' : 'done')
    } catch {
      setRefresh('failed')
    }
    setCheckedAt(Date.now())
  }
  // 직접 추가 목록이 바뀌면 출처·상태가 붙은 카탈로그를 다시 받는다
  const reloadCatalog = () => void window.office.equipmentCatalog(cwd).then(setCatalog)
  const handleEdit = async (name: string) => {
    const editing = (await window.office.customMcpList()).find((c) => c.name === name)
    if (editing) setDialog({ tab: 'command', editing })
  }

  // 브라우저·컴퓨터 조작은 결재를 꼭 거치므로 "결재 없이 쓰기"에서 뺀다
  const userMcp = eq.mcpServers.filter((n) => n !== BROWSER_EQUIPMENT && n !== COMPUTER_EQUIPMENT)
  const isEmpty = servers.every((m) => m.isBuiltin)

  const toggle = (name: string) => setEq((e) => ({ ...e, mcpServers: e.mcpServers.includes(name) ? e.mcpServers.filter((x) => x !== name) : [...e.mcpServers, name] }))
  const rowOf = (m: EquipmentMcp) => {
    const kind = kindOf(m)
    const isOn = eq.mcpServers.includes(m.name)
    const state = toolState(m, isOn)
    // 불러올 수 없으면 켤 수 없다(켜져 있던 건 끌 수 있게)
    const isDisabled = (state === 'unsupported' || state === 'web') && !isOn
    const name = m.isBuiltin ? (m.name === COMPUTER_EQUIPMENT ? `🖱️ ${t('equip.computer.name')}` : `🌐 ${t('equip.browser.name')}`) : m.name
    const users = m.isBuiltin ? [] : usersOf(m.name)
    const desc = m.isBuiltin ? (m.unavailable ?? (m.name === COMPUTER_EQUIPMENT ? t('equip.computer.desc') : t('equip.browser.desc'))) : users.length > 0 ? t('v3know.tool.usersN', { n: users.length }) : groupTitle(kind, cwd)
    const canChange = kind === 'custom' && !IS_REMOTE_SCREEN
    return (
      <ToolRow
        key={`${kind}-${m.name}`}
        title={<IconText text={name} size={14} />}
        sub={desc}
        state={state}
        right={
          <span className="phone:min-h-12 inline-flex min-h-10 w-12 shrink-0 items-center justify-center">
            <Switch checked={isOn} disabled={isDisabled} onCheckedChange={() => toggle(m.name)} aria-label={t('v3know.tool.useLabel', { name: stripIconEmoji(name) })} />
          </span>
        }
      >
        <ToolDetails m={m} source={groupTitle(kind, cwd)} onEdit={canChange ? () => void handleEdit(m.name) : undefined} onDelete={canChange ? () => setDeleting(m.name) : undefined} />
      </ToolRow>
    )
  }
  // 출처 순서대로 한 목록에 — 출처는 줄을 펼치면 보인다. claude.ai 커넥터는 켤 수 없어 맨 아래에 접어 둔다
  const listed = GROUP_ORDER.filter((k) => k !== 'claudeai').flatMap((kind) => servers.filter((m) => kindOf(m) === kind))
  const claudeai = servers.filter((m) => kindOf(m) === 'claudeai')
  const addButton = !IS_REMOTE_SCREEN && (
    <Button variant="secondary" onClick={() => setDialog({ tab: 'url', editing: null })}>
      <PlusIcon /> {t('v3know.tool.add')}
    </Button>
  )

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {/* 제목은 장비 탭의 '연결된 서비스' 카드가 보여 준다 */}
        <span className="text-muted-foreground phone:text-base mr-auto text-xs">{t('equipment.mcp.count', { n: eq.mcpServers.length })}</span>
        {!IS_REMOTE_SCREEN && (
          <>
            {checkedAt && refresh !== 'busy' && <span className="text-muted-foreground phone:text-base text-xs">{t('v3know.tool.checkedAt', { time: hhmm(checkedAt) })}</span>}
            <Button variant="ghost" disabled={refresh === 'busy'} onClick={() => void handleRefresh()}>
              <RefreshCwIcon className={cn(refresh === 'busy' && 'animate-spin motion-reduce:animate-none')} /> {refresh === 'busy' ? t('equipment.mcp.refreshing') : t('v3know.tool.recheck')}
            </Button>
            {!isEmpty && addButton}
          </>
        )}
      </div>
      {refresh === 'failed' && <p className="phone:text-base m-0 text-xs text-(--wait)">{t('equipment.mcp.refreshFail')}</p>}
      {catalog && isEmpty && <ToolEmpty action={addButton} />}

      {catalog && listed.some((m) => m.name === BROWSER_EQUIPMENT) && (
        <div className="text-muted-foreground phone:text-base flex flex-col gap-1.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-xs">
          <span><DuoIcon name="remote" size={13} className="mr-1" />{t('equip.browser.sepWhy')}</span>
          <span>{t('equip.browser.loginKept')}</span>
          {!IS_REMOTE_SCREEN && (
            <label className="text-foreground phone:min-h-12 flex min-h-10 items-center gap-2 font-medium">
              <Switch checked={isSharedLogin} onCheckedChange={(v) => void window.office.updateSettings({ sharedBrowserLogin: v })} aria-label={t('equip.browser.shared.label')} />
              {t('equip.browser.shared.label')}
            </label>
          )}
          {!IS_REMOTE_SCREEN && <span>{t('equip.browser.shared.desc')}</span>}
        </div>
      )}
      {catalog && listed.length > 0 && <div className="min-w-0 overflow-hidden rounded-(--r-in) bg-(--surface-2)">{listed.map((m) => rowOf(m))}</div>}

      {catalog && claudeai.length > 0 && (
        <details className="text-muted-foreground phone:text-base text-xs">
          <summary className="phone:min-h-12 flex min-h-10 cursor-pointer items-center">
            {groupTitle('claudeai', cwd)} ({claudeai.length}) · {t('equipment.mcp.group.claudeaiNote')}
          </summary>
          <div className="mt-1 flex flex-col gap-1.5">
            <div className="min-w-0 overflow-hidden rounded-(--r-in) bg-(--surface-2)">{claudeai.map((m) => rowOf(m))}</div>
            <p className="m-0">
              {claudeai[0].reasonText}
              {!IS_REMOTE_SCREEN && (
                <button type="button" className="text-primary ml-1 hover:underline" onClick={() => setDialog({ tab: 'url', editing: null })}>
                  {t('equipment.mcp.toCustom')}
                </button>
              )}
            </p>
          </div>
        </details>
      )}

      {userMcp.length > 0 && (
        <label className="text-muted-foreground phone:min-h-12 phone:text-base flex min-h-10 items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={userMcp.every((n) => eq.allowedTools.includes(n))}
            onChange={(e) => setEq((x) => ({ ...x, allowedTools: e.target.checked ? [...new Set([...x.allowedTools, ...userMcp])] : x.allowedTools.filter((tool) => !userMcp.includes(tool)) }))}
          />
          {t('equipment.mcp.autoAllow')}
        </label>
      )}
      <details className="text-muted-foreground phone:text-base text-xs">
        <summary className="phone:min-h-12 flex min-h-10 cursor-pointer items-center">
          ⓘ {t('equipment.mcp.cost')} <span className="ml-1 underline">{t('equipment.mcp.costMoreLabel')}</span>
        </summary>
        {t('equipment.mcp.costMore')}
      </details>

      {!IS_REMOTE_SCREEN && (
        <McpAddDialog
          isOpen={Boolean(dialog)}
          onOpenChange={(open) => !open && setDialog(null)}
          initialTab={dialog?.tab ?? 'url'}
          editing={dialog?.editing ?? null}
          others={servers.filter((m) => !m.isBuiltin && m.sourceKind !== 'custom')}
          onSaved={reloadCatalog}
        />
      )}
      {deleting && <ToolDeleteDialog name={deleting} users={usersOf(deleting)} hint={t('v3know.tool.del.hintStaff')} onClose={() => setDeleting(null)} onDeleted={reloadCatalog} />}
    </div>
  )
}
