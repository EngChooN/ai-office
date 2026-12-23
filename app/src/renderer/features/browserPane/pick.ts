import { plainUrl, type BrowserElement } from '../../../shared/browserView.ts'
import { t } from '../../../shared/i18n/index.ts'

/** 고른 요소 → 대화 입력칸에 넣을 글. 끝을 줄바꿈으로 두어 바로 이어 쓴다 */
export function elementNote(el: BrowserElement, page: { title: string; url: string }): string {
  const title = page.title.replace(/\s+/g, ' ').trim().slice(0, 80)
  return [
    `[${t('browserView.pick.note')}]`,
    `- ${t('browserView.pick.page')}: ${[title, plainUrl(page.url)].filter(Boolean).join(' · ')}`,
    `- ${t('browserView.pick.element')}: ${el.name}${el.text ? ` "${el.text}"` : ''} (${el.size.width}×${el.size.height})`,
    `- ${t('browserView.pick.selector')}: ${el.selector}`,
    '',
  ].join('\n')
}
