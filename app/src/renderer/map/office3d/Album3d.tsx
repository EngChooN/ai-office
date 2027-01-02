// 회사 앨범 — 첫 승급 같은 순간을 3D 사무실 사진으로 남기고 보여 준다. 사진은 이 회사 자료에만 저장된다
import { useEffect, useRef, useState, type RefObject } from 'react'
import { CameraIcon, Trash2Icon } from 'lucide-react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { showToast } from '@/lib/toast'
import { fmtDate, t, type TKey } from '@shared/i18n'
import type { Office3dDoc, Photo3d } from '@shared/office3d'
import type { Event3d } from '@shared/office3dEvents'
import { seasonKey, type Season3d } from '@shared/office3dSeasons'
import { townName } from './Goals3d'
import { roomKey } from './build3d'
import { tierName } from './DecorDrawer3d'
import type { Plan3d } from './plan3d'
import type { Office3dScene } from './scene3d'

type SceneRef = RefObject<Office3dScene | null>
/** null = 아직 못 읽었다 (옛 회사 PC에는 앨범이 없다) */
const useAlbum = create<{ photos: Photo3d[] | null }>(() => ({ photos: null }))
const load = () =>
  window.office.office3dAlbum().then(
    (photos) => useAlbum.setState({ photos }),
    () => useAlbum.setState({ photos: null }),
  )

/** 끝난 이사: 새 건물의 단계와 예전 배치 */
export interface Move3d {
  era: number
  before: Plan3d
}

/** 새 모습이 자리 잡을 때까지 기다렸다 찍는다 */
const SETTLE_MS = 3000

async function save(key: string, image: string): Promise<boolean> {
  const res = await window.office.saveOffice3dPhoto(key, image).catch(() => ({ ok: false, message: '' }))
  if (res.ok) await load()
  return res.ok
}

/** 기념할 순간이 앨범에 없으면 한 장씩 찍어 넣는다 */
export function useAlbumShots(sceneRef: SceneRef, { plan, doc, tier, town, floor, events, day, isPaused, move }: { plan: Plan3d; doc: Office3dDoc; tier: number; town: number; floor: number | null; events: readonly Event3d[]; day: string; isPaused: boolean; move: Move3d | null }) {
  const photos = useAlbum((s) => s.photos)
  // 못 넣은 사진을 끝없이 다시 찍지 않는다
  const tried = useRef(new Set<string>())
  useEffect(() => void load(), [])
  const roomOf = (key: string | undefined) => plan.floors.find((f) => f.floor === floor)?.rooms.find((r) => floor !== null && roomKey(floor, r) === key)?.id ?? null
  const built = roomOf(doc.rooms[0]?.id)
  const graded = roomOf(Object.keys(doc.grades)[0])
  const shots: [key: string, focus: string | null][] = [
    // 이사는 밖을 볼 때 보여 주고, 다 본 뒤 사진을 남긴다
    ...(move && floor === null ? [[`move:${move.era}`, 'move'] as [string, string]] : []),
    [`level:${plan.level}`, null],
    ...(tier ? [[`tier:${tier}`, null] as [string, null]] : []),
    ...(town ? [[`town:${town}`, null] as [string, null]] : []),
    ...(doc.land && (floor === null || floor === 1) ? [[`land:${doc.land}`, 'land'] as [string, string]] : []),
    ...(built ? [['room', built] as [string, string]] : []),
    ...(graded ? [['grade', graded] as [string, string]] : []),
    ...events.filter((e) => e === 'party' || e === 'year').map((e): [string, null] => [`${e}:${day}`, null]),
    ...(seasonKey(day) && (floor === null || floor === 1) ? [[`season:${seasonKey(day)}`, 'season'] as [string, string]] : []),
  ]
  const next = photos && !isPaused ? shots.find(([key]) => !photos.some((p) => p.key === key) && !tried.current.has(key)) : undefined
  const key = next?.[0]
  const focus = next?.[1] ?? null
  const before = move?.before
  useEffect(() => {
    const scene = sceneRef.current
    if (!key || focus !== 'move' || !before || !scene) return
    void scene.unveil().then(() => {
      tried.current.add(key)
      return save(key, scene.movePhoto(before, { before: t('d3.album.before'), after: t('d3.album.after') }))
    })
  }, [key, focus, before, sceneRef])
  useEffect(() => {
    if (!key || focus === 'move') return
    const timer = window.setTimeout(() => {
      tried.current.add(key)
      void sceneRef.current?.photo(focus).then((image) => save(key, image))
    }, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [key, focus, sceneRef])
}

function nameOf(key: string): string {
  const [kind, value] = key.split(':')
  switch (kind) {
    case 'level':
      return t('d3.album.level', { n: Number(value) })
    case 'move':
      return t('d3.album.move', { name: t(`d3.era.${value}` as TKey) })
    case 'tier':
      return tierName(Number(value))
    case 'town':
      return townName(Number(value))
    case 'season':
      return t(`d3.season.${value.slice(5) as Season3d}`)
    case 'land':
      return t(`d3.land.${value as '1' | '2' | '3'}`)
    case 'room':
    case 'grade':
      return t(`d3.album.${kind}`)
    case 'party':
    case 'year':
      return t(`d3.event.${kind}`)
    default:
      return t('d3.album.shot')
  }
}

export function Album3d({ sceneRef }: { sceneRef: SceneRef }) {
  const photos = useAlbum((s) => s.photos)
  const [openKey, setOpenKey] = useState<string | null>(null)
  if (!photos) return null
  const opened = photos.find((p) => p.key === openKey)
  const shoot = async () => {
    const image = await sceneRef.current?.photo()
    const isOk = !!image && (await save(`shot:${Date.now()}`, image))
    showToast({ kind: isOk ? 'ok' : 'err', title: t(isOk ? 'd3.album.saved' : 'd3.album.fail') })
  }
  const remove = async (key: string) => {
    const res = await window.office.saveOffice3dPhoto(key, null).catch(() => ({ ok: false, message: '' }))
    if (!res.ok) return showToast({ kind: 'err', title: res.message || t('d3.save.fail') })
    setOpenKey(null)
    void load()
  }
  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-muted-foreground text-xs">{t('d3.album')}</h3>
        <Button variant="ghost" size="sm" className="-mr-2" onClick={() => void shoot()}>
          <CameraIcon /> {t('d3.album.shoot')}
        </Button>
      </div>
      {photos.length === 0 && <p className="text-muted-foreground mt-1 text-xs">{t('d3.album.empty')}</p>}
      <ul className="mt-1.5 grid grid-cols-2 gap-2">
        {[...photos].reverse().map((p) => (
          <li key={p.key}>
            <Button variant="ghost" className="h-auto w-full flex-col items-start gap-1 rounded-(--r-in) p-1 text-xs font-normal" onClick={() => setOpenKey(p.key)}>
              <img src={p.image} alt="" className="aspect-[8/5] w-full rounded-(--r-in) object-cover" />
              <span className="max-w-full truncate px-1">{nameOf(p.key)}</span>
            </Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!opened} onOpenChange={(isOpen) => !isOpen && setOpenKey(null)} win={{ w: 720 }}>
        {opened && (
          <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
            <DialogTitle>{nameOf(opened.key)}</DialogTitle>
            <img src={opened.image} alt={nameOf(opened.key)} className="w-full rounded-(--r-in)" />
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-sm">{fmtDate(opened.ts, { dateStyle: 'long' })}</p>
              {/* 기념사진은 지우면 다시 찍히므로 직접 찍은 것만 지운다 */}
              {opened.key.startsWith('shot:') && (
                <Button variant="ghost" size="sm" onClick={() => void remove(opened.key)}>
                  <Trash2Icon /> {t('d3.album.remove')}
                </Button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
