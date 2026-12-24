import type { Rect } from '../shared/deskPet'

// 바탕화면 비서의 맥·윈도우 차이 (electron을 부르지 않는 순수 함수라 단위 테스트가 된다)

/** 비서를 띄울 수 있는 운영체제 — 맥·윈도우 (리눅스는 범위 밖) */
export const isPetPlatform = (platform: string) => platform === 'darwin' || platform === 'win32'

/** 항상 위 단계: 맥은 'floating', 윈도우는 작업표시줄 위까지 올리는 'screen-saver' */
export const petTopLevel = (platform: string) => (platform === 'win32' ? 'screen-saver' : 'floating')

/** 모든 데스크톱 위 표시는 맥에서만 한다 (윈도우는 지원하지 않는 호출) */
export const petAllWorkspaces = (platform: string) => platform === 'darwin'

/**
 * 펼침 창 종류: 맥은 'panel' — 눌러 열어도 앱 전체를 앞으로 부르지 않아,
 * 본 창이 있는 데스크톱으로 화면이 넘어가거나 본 창이 튀어나오지 않는다 (윈도우는 보통 창)
 */
export const petPanelType = (platform: string) => (platform === 'darwin' ? 'panel' : undefined)

/**
 * 펼침 창 유리 (117절, 12-11 대표 지시 6번 "비서창을 유리처럼 비치게"): 창 뒤 바탕화면이 흐리게 비치는 건 화면 안 CSS로는 안 돼
 * 운영체제 창 효과를 쓴다 — 맥 vibrancy(창이 앞에 없어도 늘 켜 둠), 윈도우 11 acrylic. 투명 창(transparent)이면 효과가 사각으로 깔려
 * 모서리가 각지므로 보통 창으로 두고 모서리·그림자는 운영체제가 그린다. 그 밖(윈도우 10 포함)은 null(예전처럼 투명 창 + 불투명 판)
 */
export const petPanelGlass = (platform: string, osRelease: string) =>
  platform === 'darwin'
    ? ({ vibrancy: 'popover', visualEffectState: 'active' } as const)
    : platform === 'win32' && Number(osRelease.split('.')[2]) >= WIN11_22H2_BUILD
      ? ({ backgroundMaterial: 'acrylic' } as const)
      : null

/** backgroundMaterial이 듣는 첫 윈도우 빌드 (11 22H2) — 그 전 윈도우는 효과 없이 검은 판이 된다 */
const WIN11_22H2_BUILD = 22621

const sameSize = (a: Rect, b: Rect) => a.width === b.width && a.height === b.height

/**
 * 배율이 다른 모니터 사이를 넘을 때 윈도우는 setBounds 뒤 창 크기가 바뀌는 일이 있다.
 * 바라던 크기와 다르면 true — 한 번 더 같은 값을 줘서 맞춘다 (맥은 그대로 한 번)
 */
export const needsBoundsRetry = (platform: string, want: Rect, got: Rect) => platform === 'win32' && !sameSize(want, got)
