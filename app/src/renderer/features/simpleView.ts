import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { isNewCompany, isSimpleBy, type SimpleChoice } from '@shared/simpleView'

const KEY = 'office:simple'
const read = (): SimpleChoice => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch {
    return null
  }
}
const useChoice = create<{ choice: SimpleChoice }>(() => ({ choice: read() }))

export function setSimpleView(isOn: boolean) {
  const choice = isOn ? 'on' : 'off'
  useChoice.setState({ choice })
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // 저장이 막혀도 켜 둔 동안은 그대로
  }
}

const isNewNow = () => {
  const { tasks, company } = useOffice.getState()
  return isNewCompany(tasks, company.level)
}
export const isSimpleView = () => isSimpleBy(useChoice.getState().choice, isNewNow())
export function useSimpleView(): boolean {
  const choice = useChoice((s) => s.choice)
  const isNew = useOffice((s) => isNewCompany(s.tasks, s.company.level))
  return isSimpleBy(choice, isNew)
}

/** 보고 있는 동안 저절로 열리면 한 번 알린다 (설정에서 바꾼 것은 알리지 않는다) */
export function useSimpleOpened() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isNew = useOffice((s) => isNewCompany(s.tasks, s.company.level))
  const was = useRef<boolean | null>(null)
  useEffect(() => {
    if (!isLoaded) return
    if (was.current && !isNew && useChoice.getState().choice === null) showToast({ kind: 'ok', title: t('simple.opened'), desc: t('simple.openedDesc') })
    was.current = isNew
  }, [isLoaded, isNew])
}
