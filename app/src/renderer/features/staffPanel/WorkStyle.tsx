import { useState, type ReactNode } from 'react'
import { SquareTerminalIcon, UploadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { SwitchTrack } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { t, type TKey } from '@shared/i18n'
import type { EffortChoice, MemoryLength, Staff } from '@shared/types'
import { StaffExportDialog } from '../StaffExportDialog'
import { FailBox, MoreDetails, PANE } from './parts'

// 직원 패널 › 정보 › 도구 맨 위 (시안 staff-tools work-style): '일하는 방식' 카드 + '터미널에서 이어 하기'·설치 오류 상자 + 직원 설정 파일 내보내기.
// 예전엔 ＋ 메뉴 아래 줄(일하는 방식)과 ⋯ 메뉴(이어 하기·내보내기)에 흩어져 있던 것

/** Codex 프로그램 설치 안내 (OpenAI 공식 문서) */
const CODEX_INSTALL_URL = 'https://developers.openai.com/codex/cli'
const CLAUDE_INSTALL_URL = 'https://code.claude.com/docs/en/setup'

/** 긴 설명은 접어 둔다 (시안 R.more '자세히'): 누르면 펼쳐진다 */
function More({ children }: { children: ReactNode }) {
  return (
    <MoreDetails className="font-normal">
      <p className="text-muted-foreground m-0 text-xs leading-[18px] font-normal phone:text-base phone:leading-6">{children}</p>
    </MoreDetails>
  )
}

/** 한 줄: 이름·설명 왼쪽, 고르는 칸 오른쪽 (좁으면 아래로). more = 접어 둔 긴 설명(고르는 칸 아래 '자세히') */
function Row({ label, desc, more, children, className }: { label: ReactNode; desc?: ReactNode; more?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-14 min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-(--line) py-2', className)}>
      <div className="min-w-0 flex-[1_1_180px] text-sm leading-5 font-semibold phone:text-base phone:leading-6">
        {label}
        {desc && <span className="text-muted-foreground block text-xs leading-[18px] font-normal phone:text-base phone:leading-6">{desc}</span>}
      </div>
      {children}
      {more && (
        <div className="-mt-1 min-w-0 flex-[1_0_100%]">
          <More>{more}</More>
        </div>
      )}
    </div>
  )
}

/** 스위치 줄: 이름·설명까지 줄 전체가 스위치 (시안 .stafftools-swrow). more는 스위치 밖 '자세히'(누르면 펼침 — 스위치를 건드리지 않게) */
function SwitchRow({ label, desc, more, checked, onChange, disabled }: { label: string; desc?: string; more?: ReactNode; checked: boolean; onChange: (isOn: boolean) => void; disabled?: boolean }) {
  const toggle = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'focus-visible:outline-(--focus) flex min-h-14 w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60',
        !more && 'border-t border-(--line)',
      )}
    >
      <span className="min-w-0 flex-[1_1_180px] text-sm leading-5 font-semibold phone:text-base phone:leading-6">
        {label}
        {desc && <span className="text-muted-foreground block text-xs leading-[18px] font-normal phone:text-base phone:leading-6">{desc}</span>}
      </span>
      <span className="text-muted-foreground inline-flex min-h-10 items-center gap-2 text-[13px] phone:min-h-12 phone:text-base">
        <SwitchTrack checked={checked} />
        {t(checked ? 'v3tools.on' : 'v3tools.off')}
      </span>
    </button>
  )
  if (!more) return toggle
  return (
    <div className="min-w-0 border-t border-(--line) pb-1">
      {toggle}
      <div className="-mt-1">
        <More>{more}</More>
      </div>
    </div>
  )
}

/** 생각 깊이 기본 3칸: 보통(모델 기본)·깊게·아주 깊게 */
const EFFORT_MAIN: { value: EffortChoice; key: TKey }[] = [
  { value: 'default', key: 'v3tools.effort.normal' },
  { value: 'high', key: 'v3tools.effort.deep' },
  { value: 'max', key: 'v3tools.effort.deepest' },
]
const MEMORY: MemoryLength[] = ['short', 'normal', 'long', 'full']

/**
 * '일하는 방식' 카드: 쓸 AI · 중간 확인 없이 끝까지 · 빠르게 하기 · 생각 깊이 · 대화 기억.
 * 중간 확인 없이(자율 진행)는 지시 한 번마다 붙는 값이라 패널이 들고 있다가 다음에 보내는 지시에 붙인다.
 * 나머지는 직원 설정이라 바로 저장된다(일하는 중이면 다음 단계부터)
 */
export function WorkStyleCard({ staff, modelSelect, isAutonomous, onAutonomous }: { staff: Staff; modelSelect: ReactNode; isAutonomous: boolean; onAutonomous: (isOn: boolean) => void }) {
  const effort: EffortChoice = staff.effort ?? 'default'
  // 예전에 고른 낮게·보통·매우 높게도 지우지 않고 넷째 칸으로 보여 준다
  const effortOptions = [...EFFORT_MAIN.map((o) => ({ value: o.value, label: t(o.key) })), ...(EFFORT_MAIN.some((o) => o.value === effort) ? [] : [{ value: effort, label: t(`tuning.effort.${effort}` as TKey) }])]
  const memory = staff.memory ?? 'normal'
  return (
    <section aria-label={t('v3tools.ws.title')} className={cn(PANE, 'gap-0')}>
      <h3 className="m-0 text-base leading-6 font-bold phone:text-lg phone:leading-[26px]">{t('v3tools.ws.title')}</h3>
      <p className="text-muted-foreground mt-1 mb-2 text-[13px] leading-5 phone:text-base phone:leading-6">{t('v3tools.ws.desc')}</p>
      {/* 긴 설명은 '자세히'로 접는다 (시안 work-style: 쓸 AI 종류 아래 '자세히'). 중간 확인 없이 끝까지는 위험과 관련돼 설명을 늘 보인다 */}
      <Row label={t('v3tools.ws.ai')} more={staff.provider === 'codex' ? undefined : t('staffPanel.profile.dots')}>
        {/* 폰은 시안처럼 카드 전체 폭 (.stafftools-sel flex:1 1 100%) — 상자 안 select도 칸을 꽉 채운다 */}
        <div className="min-w-[180px] flex-[0_1_240px] phone:flex-[1_1_100%] [&_select]:w-full">{modelSelect}</div>
      </Row>
      <SwitchRow label={t('v3tools.ws.auto')} desc={t('v3tools.ws.autoDesc')} checked={isAutonomous} onChange={onAutonomous} />
      <SwitchRow label={t('v3tools.ws.fast')} more={t('tuning.fast.hint')} checked={staff.fast === true} onChange={(fast) => void window.office.updateStaff(staff.id, { fast })} />
      <Row label={t('tuning.effort.label')} more={t('v3tools.ws.effortDesc')}>
        <Segmented
          aria-label={t('tuning.effort.label')}
          value={effort}
          onValueChange={(v) => void window.office.updateStaff(staff.id, { effort: v })}
          options={effortOptions}
          size="sm"
          className="phone:w-full"
          itemClassName="phone:flex-1 phone:px-1"
        />
      </Row>
      <Row label={t('memory.label')} more={t(`memory.${memory}.hint` as TKey)}>
        <Segmented
          aria-label={t('memory.label')}
          value={memory}
          onValueChange={(v) => void window.office.updateStaff(staff.id, { memory: v })}
          options={MEMORY.map((m) => ({ value: m, label: t(`memory.${m}` as TKey) }))}
          size="sm"
          className="phone:w-full"
          itemClassName="phone:flex-1 phone:px-1"
        />
      </Row>
    </section>
  )
}

/**
 * 고급 · 터미널에서 이어 하기 (시안 resumeSec): 터미널이 무엇인지 한 줄로 풀고, 못 열면 실패 상자(Codex가 없으면 설치 안내).
 * 이어서 '직원 설정 파일 내보내기'(예전 ⋯ 메뉴)
 */
export function ResumeCard({ staff, isHired }: { staff: Staff; isHired: boolean }) {
  const [error, setError] = useState('')
  const [isOpening, setIsOpening] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const isBusy = staff.status === 'working' || staff.status === 'waiting' || staff.status === 'netWait'
  const engine = staff.provider === 'codex' ? 'Codex' : 'Claude Code'
  const handleResume = async () => {
    setIsOpening(true)
    try {
      const r = await window.office.resumeInTerminal(staff.id)
      setError(r)
      if (!r) showToast({ kind: 'ok', title: t('v3tools.resume.opened'), desc: t('v3tools.resume.openedDesc') })
    } catch {
      setError(t('staffPanel.resume.error', { engine }))
    } finally {
      setIsOpening(false)
    }
  }
  // 설치 안내가 필요한 실패: Codex는 CLI 없음, Claude는 터미널을 못 연 경우(설치·업데이트 문제)
  const installUrl = error === t('staffPanel.resume.codexMissing') ? CODEX_INSTALL_URL : staff.provider !== 'codex' && error === t('staffPanel.resume.error', { engine }) ? CLAUDE_INSTALL_URL : null
  const note = !staff.sessionId ? t('v3tools.resume.noSession') : isBusy ? t('staffPanel.resume.busyTitle') : ''
  const canExport = isHired && Boolean(window.officePack)
  return (
    <section aria-label={t('staffPanel.resume.button')} className={PANE}>
      <h3 className="m-0 flex flex-wrap items-center gap-2 text-base leading-6 font-bold phone:text-lg phone:leading-[26px]">
        <span className="bg-(--fill) inline-flex h-[22px] items-center rounded-(--r-pill) px-2 text-xs font-semibold phone:h-auto phone:text-base">{t('v2staff.tab.adv')}</span>
        {t('staffPanel.resume.button')}
      </h3>
      <div className="flex flex-wrap items-center gap-3">
        <p className="m-0 min-w-[180px] flex-1 text-sm leading-[22px] phone:text-base phone:leading-6">{t('v3tools.resume.desc', { engine })}</p>
        <Button variant="secondary" disabled={!staff.sessionId || isBusy || isOpening} onClick={() => void handleResume()}>
          <SquareTerminalIcon />
          {t('staffPanel.resume.button')}
        </Button>
      </div>
      {note && <p className="text-muted-foreground m-0 text-xs leading-[18px] phone:text-base phone:leading-6">{note}</p>}
      {error && (
        <FailBox
          title={t('v3tools.resume.failTitle')}
          actions={
            installUrl ? (
              <Button size="sm" variant="secondary" onClick={() => window.open(installUrl)}>
                {t('v3tools.resume.install')}
              </Button>
            ) : undefined
          }
        >
          {error}
          {installUrl === CLAUDE_INSTALL_URL && <span className="block">{t('v3tools.resume.claudeNeed')}</span>}
        </FailBox>
      )}
      <p className="text-muted-foreground m-0 text-xs leading-[18px] phone:text-base phone:leading-6">{t('staffPanel.resume.title', { engine })}</p>
      {canExport && (
        <div className="flex flex-wrap items-center gap-3 border-t border-(--line) pt-3">
          <div className="min-w-[180px] flex-1 text-sm leading-5 font-semibold phone:text-base phone:leading-6">
            {t('v3tools.export.title')}
            <span className="text-muted-foreground block text-xs leading-[18px] font-normal phone:text-base phone:leading-6">{t('v3tools.export.desc')}</span>
          </div>
          <Button variant="secondary" onClick={() => setIsExporting(true)}>
            <UploadIcon />
            {t('pack.export.button')}
          </Button>
        </div>
      )}
      {isExporting && <StaffExportDialog open onOpenChange={(v) => !v && setIsExporting(false)} initialId={staff.id} />}
    </section>
  )
}
