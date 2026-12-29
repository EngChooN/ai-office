import { useEffect } from 'react'
import { LinkNoticeHost } from '@/components/link-notice'
import { useOffice } from '@/store'
import { useLang } from '@/lib/i18n'
import { startLiquidGlass } from '@/lib/liquidGlass'
import { PetCharacter } from './PetCharacter'
import { PetPanel } from './PetPanel'

// 바탕화면 비서 창의 뿌리: 스냅샷만 받아 store에 넣는다 (앱 창의 connectOffice보다 좁게 — 기록·단체방은 받지 않는다)

export function PetRoot() {
  useLang()
  const view = window.officePet!.view
  useEffect(() => {
    const { setSnapshot } = useOffice.getState()
    void window.office.snapshot().then(setSnapshot)
    return window.office.onSnapshot(setSnapshot)
  }, [])
  useEffect(() => {
    // 캐릭터 창·펼침 창 모두 투명 창 — 앱 배경색을 지운다 (펼침 창 바탕·둥근 모서리는 PetPanel이 그린다)
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    // 펼침 창만 본창 대화방과 같은 굴절 유리(87절) — 캐릭터 창은 유리가 없다. 못 쓰는 환경은 data-refract='off'로 지금 흐림 유리
    if (view === 'panel') startLiquidGlass()
  }, [view])
  if (view === 'pet') return <PetCharacter />
  return (
    <>
      <PetPanel />
      <LinkNoticeHost />
    </>
  )
}
