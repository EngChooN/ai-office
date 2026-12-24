// 하루 기록 상세 칸 (시안 report.js detail): 기록 전체 · 첨부 · [결과 보기][대화로 가기][원문 복사]. 진행 중 직원은 '지금까지 기록' 이력.
import { useState } from 'react'
import { CopyIcon, MessageSquareIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { copyText } from '@/lib/copyText'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { LogEntry, Staff } from '@shared/types'
import { fmtNumber, t, trOr } from '@shared/i18n'
import { oneLine } from '@shared/recordDay'
import { internalName } from '@shared/instructionHead'
import { currentTaskOf } from '@shared/todayQueue'
import { DetailFrame, DSec, hhmm, MoreLink, Quote, Timeline, type TimelineItem } from '../today/parts'
import { openTaskOnBoard } from '../results/ResultDetail'
import { KindBadge, lineKindOf, logLineText, runFor, runText } from './parts'

/** 이보다 길면 세 줄까지만 보이고 '더 보기' */
const LONG_CHARS = 240
const LONG_LINES = 3
const TITLE_MAX = 120

const lineCount = (text: string) => text.split('\n').filter((l) => l.trim()).length
const titleOf = (text: string) => {
  const one = oneLine(text) || text.trim()
  return one.length > TITLE_MAX ? `${one.slice(0, TITLE_MAX)}…` : one
}

export function ReportDetail({ log, who, crumbDate, isPhoneOpen, onBack }: { log: LogEntry; who?: Staff; crumbDate: string; isPhoneOpen: boolean; onBack: () => void }) {
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const [isOpen, setIsOpen] = useState(false)
  const text = trOr(log.textI18n, log.text)
  const kind = lineKindOf(log)
  const lines = lineCount(text)
  const isLong = text.length > LONG_CHARS || lines > LONG_LINES
  const files = log.attachments ?? []
  const hasResult = kind === 'done' || files.some((a) => a.artifact)
  const meta = [hhmm(log.ts), files.length > 0 && t('v3report.detail.attachN', { n: fmtNumber(files.length) })].filter(Boolean).join(' · ')

  const copyRaw = async () => {
    const isOk = await copyText(text).catch(() => false)
    showToast(isOk ? { kind: 'ok', title: t('v3report.detail.rawCopied') } : { kind: 'err', title: t('v3report.copy.failTitle'), desc: t('v3report.copy.failDesc') })
  }
  const goResults = () => setView('gallery')
  const goChat = () => select(log.staffId)

  return (
    <DetailFrame
      crumb={[t('v2results.tab.dailyLog'), crumbDate]}
      title={(log.type === 'instruction' && internalName(log.text)) || titleOf(text)}
      badge={<KindBadge kind={kind} type={log.type} />}
      staff={who ?? null}
      name={who?.name ?? t('common.formerStaff')}
      meta={meta}
      actions={
        <>
          {hasResult && <Button onClick={goResults}>{t('v3report.detail.results')}</Button>}
          <Button variant="secondary" onClick={goChat}>
            <MessageSquareIcon /> {t('recordDay.goChat')}
          </Button>
          {isLong && (
            <Button variant="ghost" onClick={() => void copyRaw()}>
              <CopyIcon /> {t('v3report.detail.copyRaw')}
            </Button>
          )}
        </>
      }
      phoneActions={
        <>
          <Button variant="secondary" size="lg" onClick={goChat}>
            {t('recordDay.goChat')}
          </Button>
          {hasResult && (
            <Button size="lg" onClick={goResults}>
              {t('v3report.detail.results')}
            </Button>
          )}
        </>
      }
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v2results.tab.dailyLog')}
      phoneTitle={t('v3report.detail.phoneTitle')}
    >
      <DSec title={t('v3report.detail.full')} side={isLong ? t('v3report.detail.lines', { n: fmtNumber(lines) }) : undefined}>
        <Quote className="whitespace-normal">
          <div className={cn(isLong && !isOpen && 'line-clamp-3')}>
            <Markdown doc className="selectable break-words">{text}</Markdown>
          </div>
          {isLong && (
            <MoreLink onClick={() => setIsOpen((v) => !v)} className="mt-1 block">
              {isOpen ? t('pending.less') : t('pending.moreLines', { n: Math.max(lines, LONG_LINES + 1) })}
            </MoreLink>
          )}
        </Quote>
      </DSec>
      {files.length > 0 && (
        <DSec title={t('v3report.detail.attach', { n: fmtNumber(files.length) })}>
          <AttachmentView attachments={files} size="sm" />
        </DSec>
      )}
    </DetailFrame>
  )
}

/** 진행 중 직원 상세 (시안 #progress): '▶ 진행 중' · n분째 · 최근 hh:mm → 지금까지 기록 → 안내 */
export function RunDetail({ staff, dayLogs, crumbDate, isPhoneOpen, onBack }: { staff: Staff; dayLogs: LogEntry[]; crumbDate: string; isPhoneOpen: boolean; onBack: () => void }) {
  const select = useOffice((s) => s.select)
  const tasks = useOffice((s) => s.tasks)
  const task = currentTaskOf(staff, tasks)
  // 일을 시작한 뒤 이 직원이 남긴 기록 (도구 사용은 빼고, 오래된 것부터 마지막 6개)
  const mine = dayLogs.filter((l) => l.staffId === staff.id && l.type !== 'tool' && l.ts >= staff.statusSince).sort((a, b) => a.ts - b.ts || a.id - b.id)
  const items: TimelineItem[] = [
    ...mine.slice(-6).map((l) => ({ at: l.ts, text: logLineText(l) })),
    { at: Math.max(Date.now(), staff.statusSince), text: `▶ ${runText(staff)}`, tone: 'cur' as const },
  ]
  const latest = mine.at(-1)?.ts
  const meta = [t('v3report.run.for', { dur: runFor(staff) }), latest && t('v3report.live.latest', { time: hhmm(latest) })].filter(Boolean).join(' · ')
  const goChat = () => select(staff.id)
  return (
    <DetailFrame
      crumb={[t('v2results.tab.dailyLog'), crumbDate]}
      title={task?.title ?? runText(staff)}
      badge={<KindBadge kind="run" />}
      staff={staff}
      name={staff.name}
      meta={meta}
      actions={
        <>
          <Button variant="secondary" onClick={goChat}>
            <MessageSquareIcon /> {t('recordDay.goChat')}
          </Button>
          {task && (
            <Button variant="ghost" onClick={() => openTaskOnBoard(task.id)}>
              {t('v3report.run.task')}
            </Button>
          )}
        </>
      }
      phoneActions={
        <>
          <Button variant="secondary" size="lg" onClick={goChat}>
            {t('recordDay.goChat')}
          </Button>
          {task && (
            <Button variant="secondary" size="lg" onClick={() => openTaskOnBoard(task.id)}>
              {t('v3report.run.task')}
            </Button>
          )}
        </>
      }
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v2results.tab.dailyLog')}
      phoneTitle={t('v3report.detail.phoneTitle')}
    >
      <DSec title={t('v3report.run.sofar')}>
        <Timeline items={items} />
      </DSec>
      <div className="text-muted-foreground phone:text-base rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5">{t('v3report.run.hint')}</div>
    </DetailFrame>
  )
}
