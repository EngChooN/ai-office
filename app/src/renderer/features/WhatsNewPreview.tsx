// 새로워진 점 창의 화면 예시 (시안 report/a/dlg-system.js whats-new miniPC·miniPhone, D26: 회색 막대 대신 실제 첫 화면 모양)
// 그림 파일 대신 작은 화면을 직접 그린다 — 언어가 바뀌어도 글이 맞고, 앱 모양이 바뀌면 여기만 고친다
import { t } from '@shared/i18n'

/** 2.0 개편 버전(2.0.x)에만 첫 화면 예시를 붙인다 */
export const hasFirstScreenPreview = (version: string) => /^2\.0\./.test(version)

const ROWS = [
  { key: 'tool', tone: 'bg-(--wait-bg) text-(--wait)', dot: 'bg-[#C2577A]' },
  { key: 'review', tone: 'bg-(--sel) text-primary', dot: 'bg-[#2F7D4B]' },
  { key: 'ask', tone: 'bg-(--wait-bg) text-(--wait)', dot: 'bg-[#B7834E]' },
] as const

function MiniPc() {
  return (
    <div role="img" aria-label={t('v3lvl.news.pv.pcAria')} className="flex aspect-[16/10] min-w-0 flex-col overflow-hidden rounded-(--r-in) bg-(--page) text-[10px] leading-[14px] select-none">
      <div className="bg-card flex items-center justify-between px-2.5 py-1.5 font-bold">
        {t('v3lvl.news.pv.today')}
        <span className="bg-primary rounded-full px-2 py-px text-[9px] font-semibold text-white">{t('v3lvl.news.pv.newTask')}</span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[18%_1fr_1fr] gap-1.5 p-1.5">
        <div className="bg-card text-muted-foreground flex flex-col gap-1 rounded-md p-1.5">
          <b className="text-foreground">{t('v3lvl.news.pv.navToday')}</b>
          <span>{t('v3lvl.news.pv.navChat')}</span>
          <span>{t('v3lvl.news.pv.navBoard')}</span>
          <span>{t('v3lvl.news.pv.navInbox')}</span>
        </div>
        <div className="bg-card flex min-w-0 flex-col gap-1 rounded-md p-1.5">
          <b>{t('v3lvl.news.pv.pending', { n: ROWS.length })}</b>
          {ROWS.map((r) => (
            <div key={r.key} className="flex min-w-0 items-center gap-1">
              <i className={`size-2.5 shrink-0 rounded-full ${r.dot}`} />
              <span className="min-w-0 flex-1 truncate">{t(`v3lvl.news.pv.row.${r.key}`)}</span>
              <span className={`shrink-0 rounded-full px-1 text-[8px] ${r.tone}`}>{t(`v3lvl.news.pv.tag.${r.key}`)}</span>
            </div>
          ))}
        </div>
        <div className="bg-card flex min-w-0 flex-col gap-1 rounded-md p-1.5">
          <b className="truncate">{t('v3lvl.news.pv.row.tool')}</b>
          <span className="text-muted-foreground">{t('v3lvl.news.pv.waits')}</span>
          <span className="bg-(--surface-2) rounded px-1 text-[9px]">{t('v3lvl.news.pv.impact')}</span>
          <div className="mt-auto flex justify-end gap-1 text-[9px]">
            <span className="bg-(--surface-2) rounded-full px-1.5">{t('v3lvl.news.pv.reject')}</span>
            <span className="bg-primary rounded-full px-1.5 text-white">{t('v3lvl.news.pv.approve')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function MiniPhone() {
  return (
    <div role="img" aria-label={t('v3lvl.news.pv.phoneAria')} className="flex aspect-[16/10] min-w-0 justify-center overflow-hidden rounded-(--r-in) bg-(--page) pt-1.5 text-[10px] leading-[14px] select-none">
      <div className="bg-card flex w-[42%] flex-col gap-1 rounded-t-xl px-1.5 pt-1.5">
        <b>{t('v3lvl.news.pv.navToday')}</b>
        {ROWS.map((r) => (
          <div key={r.key} className="flex min-w-0 items-center gap-1 rounded bg-(--surface-2) px-1 py-0.5">
            <i className={`size-2.5 shrink-0 rounded-full ${r.dot}`} />
            <span className="min-w-0 truncate">{t(`v3lvl.news.pv.row.${r.key}`)}</span>
          </div>
        ))}
        <div className="text-muted-foreground mt-auto mb-1 flex justify-between rounded-full bg-(--surface-2) px-1.5 py-0.5 text-[8px]">
          <b className="text-primary">{t('v3lvl.news.pv.navToday')}</b>
          <span>{t('v3lvl.news.pv.navChat')}</span>
          <span>{t('v3lvl.news.pv.navInbox')}</span>
        </div>
      </div>
    </div>
  )
}

/** PC·폰 첫 화면 예시 두 장 + 아래 설명 (폰 창에선 위아래로) */
export function FirstScreenPreview() {
  return (
    <div className="grid grid-cols-2 gap-3 phone:grid-cols-1">
      {[
        { pic: <MiniPc />, cap: 'pc' as const },
        { pic: <MiniPhone />, cap: 'phone' as const },
      ].map(({ pic, cap }) => (
        <figure key={cap} className="m-0 flex min-w-0 flex-col gap-1.5">
          {pic}
          <figcaption className="text-xs leading-4 phone:text-sm phone:leading-5">
            <b className="block font-semibold">{t(`v3lvl.news.pv.cap.${cap}`)}</b>
            <span className="text-muted-foreground">{t(`v3lvl.news.pv.capDesc.${cap}`)}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
