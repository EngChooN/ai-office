// 새로워진 점 창 2.0판 (시안 renewal/whats-new-2.0 A안): 줄마다 실제 화면 그림 + 종류 + 제목 + 설명, 아래 '그 밖에' 한 줄과 경고 한 줄
// 그림은 2.0 미리보기 화면을 언어별로 찍은 것 (라이트 기준, 440×240) — whatsNewShots/{번호}-{이름}.{언어}.jpg
import { AlertTriangleIcon } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

/** 2.0 개편 버전(2.0.x)에만 그림 줄을 보여 준다 (다른 버전은 업데이트 소식 글 그대로) */
export const hasHighlights = (version: string) => /^2\.0\./.test(version)

// isLeft: 핵심이 그림 왼쪽에 있어 폰 창(가운데만 보이는 좁은 칸)에서도 왼쪽을 남긴다
const ROWS = [
  { key: 'design', kind: 'changed' },
  { key: 'home', kind: 'changed', isLeft: true },
  { key: 'alerts', kind: 'new' },
  { key: 'secretary', kind: 'changed' },
  { key: 'pixel', kind: 'changed' },
  { key: 'steps', kind: 'new', isLeft: true },
  { key: 'roomTasks', kind: 'new' },
  { key: 'examples', kind: 'new' },
] as const

const SHOTS = import.meta.glob<string>('./whatsNewShots/*.jpg', { eager: true, query: '?url', import: 'default' })
// 그 언어 그림이 없으면 한국어 그림
const shotUrl = (n: number, key: string, lang: string) => SHOTS[`./whatsNewShots/${n}-${key}.${lang}.jpg`] ?? SHOTS[`./whatsNewShots/${n}-${key}.ko.jpg`]

export function WhatsNewHighlights() {
  const lang = useLang()
  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-col gap-2.5">
        {ROWS.map((r, i) => (
          <li key={r.key} className="bg-card phone:grid-cols-[96px_1fr] phone:gap-3 phone:p-2 grid grid-cols-[220px_1fr] items-center gap-4 rounded-(--r-in) p-2.5">
            {/* 그림은 글을 돕는 장식 — 화면 읽기 프로그램은 옆 글만 읽는다 */}
            <img src={shotUrl(i + 1, r.key, lang)} alt="" aria-hidden width={440} height={240} loading="lazy" decoding="async" className={cn('phone:h-20 h-[120px] w-full rounded-xl bg-(--surface-2) object-cover shadow-[0_0_0_0.5px_rgba(0,0,0,0.1)]', 'isLeft' in r && 'object-left')} />
            <div className="min-w-0">
              <div className="text-primary text-xs leading-4 font-bold">{t(`wn20.kind.${r.kind}`)}</div>
              <h3 className="phone:text-base mt-0.5 text-[17px] leading-6 font-semibold [overflow-wrap:anywhere]">{t(`wn20.${r.key}.title`)}</h3>
              <p className="text-muted-foreground mt-0.5 text-sm leading-5 [overflow-wrap:anywhere]">{t(`wn20.${r.key}.desc`)}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground px-1 text-sm leading-5">
        <b className="text-foreground mr-1.5 font-semibold">{t('wn20.moreLabel')}</b>
        {t('wn20.more')}
      </p>
      <p className="flex items-start gap-2.5 rounded-(--r-in) bg-(--wait-bg) px-3.5 py-3 text-sm leading-5 font-semibold text-(--wait)">
        <AlertTriangleIcon aria-hidden className="mt-px size-4 shrink-0" />
        <span>{t('wn20.warn')}</span>
      </p>
    </div>
  )
}
