import { useEffect } from 'react'
import { useOffice } from '@/store'
import { useLang } from '@/lib/i18n'
import { PetCharacter } from './PetCharacter'

// 바탕화면 비서 캐릭터 창의 뿌리: 스냅샷만 받아 store에 넣는다 (누르면 뜨는 창은 앱 화면 그대로 — renderer/pocket)

export function PetRoot() {
  useLang()
  useEffect(() => {
    const { setSnapshot } = useOffice.getState()
    void window.office.snapshot().then(setSnapshot)
    // 투명 창 — 앱 배경색을 지운다
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return window.office.onSnapshot(setSnapshot)
  }, [])
  return <PetCharacter />
}
