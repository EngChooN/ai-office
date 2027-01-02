// 주간 신문의 자료와 창 열기, 놀이 기구 이용 수 모으기. 신문은 메인이 실제 기록으로 만든다
import { useEffect, useRef, type RefObject } from 'react'
import { create } from 'zustand'
import { showToast } from '@/lib/toast'
import { IS_POCKET, IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { EXTRAS_3D, extra3d, extraName } from '@shared/office3d'
import { unreadPapers, type Paper3d } from '@shared/office3dPaper'
import { SHOP_ITEMS } from '@shared/economy'
import { modelRefOf } from './catalog3d'
import { openDex } from './decor3d'
import type { Office3dScene } from './scene3d'

/** papers가 null이면 아직 못 읽었다 (옛 회사 PC에는 신문이 없다) */
export const usePapers = create<{ papers: Paper3d[] | null; openId: string | null }>(() => ({ papers: null, openId: null }))
export const loadPapers = () =>
  window.office.office3dPapers().then(
    // 펴 보고 있는 신문은 읽는 도중에 글이 바뀌지 않게 둔다
    (papers) => usePapers.setState(({ papers: old, openId }) => ({ papers: papers.map((p) => (p.ai && p.id === openId ? { ...(old?.find((x) => x.id === openId && !x.ai) ?? p), ...(p.image ? { image: p.image } : {}) } : p)) })),
    () => usePapers.setState({ papers: null }),
  )
export const closePaper = () => {
  usePapers.setState({ openId: null })
  void loadPapers()
}

/** 신문을 펼친다. id가 없으면 아직 안 본 것, 그것도 없으면 가장 최근 것 */
export async function openPaper(id?: string) {
  if (!usePapers.getState().papers?.some((p) => p.id === id)) await loadPapers()
  const { papers } = usePapers.getState()
  const want = id ?? unreadPapers(useOffice.getState().office3d?.news)[0]
  const paper = papers?.find((p) => p.id === want) ?? papers?.[0]
  if (paper) usePapers.setState({ openId: paper.id })
}

/** 펴 본 것으로 적는다. 종류를 다 모으면 신문 가판대가 온다 */
export async function markRead(id: string) {
  const news = useOffice.getState().office3d?.news
  if (!news) return
  const res = await window.office.editOffice3dNews({ read: id }).catch(() => null)
  const item = res?.ok && res.itemId ? extra3d(res.itemId) : undefined
  if (item) showToast({ kind: 'ok', title: res!.message, desc: t('d3.got.item', { name: extraName(item) }), actions: [{ label: t('d3.got.see'), onClick: openDex }] })
}

const canSave = !IS_REMOTE_SCREEN && !IS_POCKET
const PHOTO_WAIT_MS = 2500
/** 화보 호에는 실제 사무실 사진을 한 장 찍어 붙인다. 새로 지은 방이 보이는 층이면 그 방을 찍는다 */
export function usePaperPhoto(sceneRef: RefObject<Office3dScene | null>, roomId: string | null, isPaused: boolean) {
  const papers = usePapers((s) => s.papers)
  const tried = useRef(new Set<string>())
  const need = papers?.[0]?.kind === 'office' && !papers[0].image && !isPaused && canSave ? papers[0].id : null
  useEffect(() => {
    if (!need || tried.current.has(need)) return
    const timer = window.setTimeout(() => {
      tried.current.add(need)
      void sceneRef.current?.photo(roomId).then(async (image) => {
        const res = await window.office.editOffice3dNews({ photo: { id: need, image } }).catch(() => null)
        if (res?.ok) await loadPapers()
      })
    }, PHOTO_WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [need, roomId, sceneRef])
}

const FLUSH_MS = 5 * 60_000
/** 물건 모형 → 이름을 아는 물건 */
const itemOfModel = (model: string) => EXTRAS_3D.find((e) => e.model === model)?.id ?? SHOP_ITEMS.find((i) => modelRefOf(i.id)?.[0] === model)?.id
/** 직원들이 놀이 기구를 쓴 수를 모아 가끔 메인에 더한다 */
export function useSpotCounts(): (model: string) => void {
  const counts = useRef<Record<string, number>>({})
  const add = useRef((model: string) => {
    const id = itemOfModel(model)
    if (id) counts.current[id] = (counts.current[id] ?? 0) + 1
  })
  useEffect(() => {
    if (!canSave) return
    const flush = () => {
      const spots = counts.current
      if (!Object.keys(spots).length || !useOffice.getState().office3d?.news) return
      counts.current = {}
      void window.office.editOffice3dNews({ spots }).catch(() => {})
    }
    const timer = window.setInterval(flush, FLUSH_MS)
    return () => {
      window.clearInterval(timer)
      flush()
    }
  }, [])
  return add.current
}
