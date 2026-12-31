// 프로젝트 건물의 자료와 창 열기 — 단계는 업무 기록에서 계산하고, 보여 준 단계(seen)만 저장한다
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { create } from 'zustand'
import { coinText } from '@/features/shop/coin'
import { showToast } from '@/lib/toast'
import { IS_POCKET, IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import type { Office3dDoc } from '@shared/office3d'
import { grownSites, shownSites, sitesOf, type Site3dInfo, type SiteKind } from '@shared/office3dSites'
import { START_DONE_COINS, START_STEP_COINS } from '@shared/office3dStarts'
import type { Staff } from '@shared/types'
import { saveSites } from './decor3d'
import { personLook } from './look3d'
import type { Project3d } from './projects3d'
import type { Office3dScene } from './scene3d'

export type SiteWindow = { kind: 'start' } | { kind: 'street' } | { kind: 'site'; id: string }
export const useSiteWindow = create<{ open: SiteWindow | null }>(() => ({ open: null }))
export const openSiteWindow = (open: SiteWindow | null) => useSiteWindow.setState({ open })

/** 단계 이름: 0은 터, 1~6은 그 단계에 새로 생기는 것 */
export const stageName = (kind: SiteKind, stage: number) => (stage ? t(`d3.site.${kind}.${stage}` as TKey) : t('d3.site.ready'))

export function useSites(doc: Office3dDoc) {
  const labs = useOffice((s) => s.labs)
  const ended = useOffice((s) => s.archivedLabs)
  const tasks = useOffice((s) => s.tasks)
  const { sites, starts } = doc
  return useMemo(() => {
    const lab = [...labs, ...(ended ?? [])]
    const all = sitesOf(lab, tasks, { sites, starts })
    // 일이 끝날 때마다 자리가 바뀌지 않게 늘 같은 차례로 세운다
    const shown = shownSites(all, { sites }).sort((a, b) => (a.id < b.id ? -1 : 1))
    return { all, shown }
  }, [labs, ended, tasks, sites, starts])
}

/** 거리에 세울 모습. 자라는 장면을 아직 보여 주지 않은 건물은 예전 단계로 */
export function projectOf(site: Site3dInfo, stage: number, staff: readonly Staff[], colorOf: (s: Staff) => string): Project3d {
  const top = staff.find((s) => s.id === site.staffIds[0])
  return {
    id: site.id,
    kind: site.kind,
    color: site.color,
    deco: site.deco,
    sign: site.hasSign ? site.name : null,
    stage,
    isRedo: site.isRedo,
    topColor: top ? colorOf(top) : null,
    worker: top ? { ...personLook(top.avatar), top: colorOf(top) } : null,
  }
}

const FIRST_KEY = 'ai-office:start3d'
const FIRST_DELAY_MS = 1500
/** 아직 프로젝트도 업무도 없는 새 회사에서 한 번, 다른 창이 없을 때 목표 고르기를 연다 */
export function useFirstStart() {
  const isFresh = useOffice((s) => s.settings.isOnboarded && !s.labs.length && !s.archivedLabs?.length && !s.tasks.some((x) => !x.isPractice) && !s.office3d?.starts)
  useEffect(() => {
    if (!isFresh || !canSave || localStorage.getItem(FIRST_KEY)) return
    const timer = window.setInterval(() => {
      if (document.querySelector('[role=dialog], [role=alertdialog]')) return
      window.clearInterval(timer)
      localStorage.setItem(FIRST_KEY, '1')
      openSiteWindow({ kind: 'start' })
    }, FIRST_DELAY_MS)
    return () => window.clearInterval(timer)
  }, [isFresh])
}

const canSave = !IS_REMOTE_SCREEN && !IS_POCKET
/** 새 단계를 하나씩 보여 준다. 거리가 안 보이면 알림 줄로 알리고, 거리를 볼 때 보여 준다 */
export function useSiteGrowth(sceneRef: RefObject<Office3dScene | null>, doc: Office3dDoc, sites: { all: readonly Site3dInfo[]; shown: readonly Site3dInfo[] }, viewOf: (site: Site3dInfo, stage: number) => Project3d, isStreet: boolean, isReady: boolean) {
  const isPlaying = useRef(false)
  const told = useRef(new Set<string>())
  const grown = useMemo(() => grownSites(sites.all, doc), [sites, doc])
  // 처음 켠 날의 모습은 이미 본 것으로 친다
  const isFirst = !doc.sites
  useEffect(() => {
    if (isFirst && isReady && canSave) void saveSites((s) => ({ ...s, seen: Object.fromEntries(sites.all.map((x) => [x.id, x.stage])) }))
  }, [isFirst, isReady])
  useEffect(() => {
    if (!isReady || isPlaying.current) return
    const next = grown[0]
    if (!next) return
    const markSeen = () => saveSites((s) => ({ ...s, seen: { ...s.seen, [next.id]: next.stage } }))
    const tell = () => showToast({ kind: 'ok', title: t('d3.site.grown', { name: next.name }), desc: t('d3.site.grownTo', { what: stageName(next.kind, next.stage) }), actions: isStreet ? undefined : [{ label: t('d3.site.street.open'), onClick: () => useOffice.getState().setInside(false) }] })
    if (!sites.shown.some((x) => x.id === next.id)) return void (canSave && markSeen())
    if (!isStreet) {
      const key = `${next.id}:${next.stage}`
      if (!told.current.has(key)) tell()
      told.current.add(key)
      return
    }
    if (!sceneRef.current || !canSave) return
    isPlaying.current = true
    sceneRef.current.growProject(viewOf(next, next.stage), () => {
      isPlaying.current = false
      void markSeen()
      tell()
    })
  }, [grown, isStreet, isReady])
}

/** 보고 있는 동안 목표 보상이 들어오면 알린다 (돈은 이미 들어와 있다) */
export function useGoalPay(doc: Office3dDoc) {
  const { starts } = doc
  const seen = useRef(starts)
  useEffect(() => {
    const old = seen.current
    seen.current = starts
    for (const [id, now] of Object.entries(starts ?? {})) {
      const was = old?.[id]
      if (!was) continue
      if (now.isDone && !was.isDone) showToast({ kind: 'ok', title: t('d3.start.paidAll', { coins: coinText(START_DONE_COINS) }) })
      else if (now.paid.length > was.paid.length) showToast({ kind: 'ok', title: t('d3.start.paid', { coins: coinText(START_STEP_COINS) }) })
    }
  }, [starts])
}
