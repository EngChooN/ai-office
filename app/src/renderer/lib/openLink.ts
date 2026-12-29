// 글 속 링크 가운데 화면 이동·웹 주소가 아닌 것(파일 경로·메일·localhost·못 여는 주소)을 누를 때.
// 열어도 되는지는 앱 뒤쪽(main/messageLinks)이 정하고, 여기는 못 연 이유를 알린다
import { t } from '@shared/i18n'
import type { LinkResult, MessageLink } from '@shared/messageLink'
import { showLinkNotice } from './linkNotice'

type AppLink = Extract<MessageLink, { kind: 'file' | 'mail' | 'local' | 'blocked' }>

const addressOf = (link: AppLink) => (link.kind === 'file' ? link.path : link.kind === 'local' ? link.url : link.address)

/** 통로가 없는 휴대폰: 파일·localhost는 그 PC 것, 메일은 앱에 넘길 길이 없다 */
const withoutBridge = (link: AppLink): LinkResult => (link.kind === 'mail' ? 'noMailApp' : link.kind === 'blocked' ? 'blocked' : 'otherPc')

export async function openLink(href: string, link: AppLink): Promise<void> {
  const result = link.kind === 'blocked' ? 'blocked' : window.officeLinks ? await window.officeLinks.open(href).catch((): LinkResult => 'failed') : withoutBridge(link)
  if (result === 'opened') return
  const why = result === 'otherPc' ? (link.kind === 'local' ? 'otherPcLocal' : 'otherPcFile') : result
  showLinkNotice(t(`link.fail.${why}`), addressOf(link))
}
