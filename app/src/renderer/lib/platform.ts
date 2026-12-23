// 맥·윈도우에 따라 달라지는 화면 문구 (여백은 CSS의 win: 변형으로)
// 값이 아니라 함수로 둔다: 다른 PC 창·휴대폰은 window.office를 실행 중에 채우는데(remote·mobile/install.ts),
// 불러오는 순간 읽으면 채우기 전에 이 파일이 먼저 불려 창 전체가 빈 화면이 된다 (시험: scripts/remoteBoot.test.mts)
import { t } from '@shared/i18n'

export const isWindows = () => window.office.platform === 'win32'
/** 바탕화면 비서가 뜨는 OS — 맥·윈도우 (리눅스는 범위 밖, main의 isPetPlatform과 같은 기준) */
export const hasDeskPet = () => window.office.platform === 'darwin' || isWindows()

/** OS에 맞는 말 고르기 */
export const osText = (mac: string, win: string) => (isWindows() ? win : mac)

/** 확대 단축키에 쓰는 보조 키 표기 */
export const modKey = () => osText('⌘', 'Ctrl')

/** 창을 닫아도 남는 아이콘 자리: 맥 메뉴바 · 윈도우 작업 표시줄 알림 영역 */
export const trayPlace = () => osText(t('platform.trayPlace.mac'), t('platform.trayPlace.win'))
