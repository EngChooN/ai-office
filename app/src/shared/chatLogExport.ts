import { t } from './i18n/index.ts'
import type { Attachment } from './types'

// 대화 기록 파일 저장 (단체방·직원 1:1) — 글 파일(Markdown) 본문을 만드는 순수 함수. 저장 창·파일 쓰기는 main/officeHandlers

export interface LogLine {
  ts: number
  /** 보낸 사람 이름 (이미 바꿔 둔 것) */
  from: string
  text: string
  attachments?: Pick<Attachment, 'name'>[]
}

const pad = (n: number) => String(n).padStart(2, '0')
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** 날짜마다 제목, 줄마다 "**시:분 이름**" + 글 (+ 첨부 이름). 시각은 이 PC 시간대 */
export function chatLogMarkdown(title: string, lines: LogLine[], now = Date.now()): string {
  const out = [`# ${t('chatLog.title', { name: title })}`, '', `_${t('chatLog.meta', { time: `${day(new Date(now))} ${clock(new Date(now))}`, n: lines.length })}_`]
  let lastDay = ''
  for (const l of lines) {
    const d = new Date(l.ts)
    if (day(d) !== lastDay) {
      lastDay = day(d)
      out.push('', `## ${lastDay}`)
    }
    out.push('', `**${clock(d)} ${l.from}**`, l.text.trim() || ' ')
    if (l.attachments?.length) out.push(`_${t('chatLog.attach', { names: l.attachments.map((a) => a.name).join(', ') })}_`)
  }
  return `${out.join('\n')}\n`
}

/** 파일 이름으로 쓸 수 없는 글자를 바꾼다 */
export const safeFileName = (name: string, fallback = 'chat') => name.replace(/[\\/:*?"<>|\n\r\t]/g, '_').trim().slice(0, 80) || fallback
