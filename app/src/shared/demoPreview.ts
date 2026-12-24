import type { DemoDayPreview } from './types.ts'
import { demoEntries, demoLine, demoPhaseMs, groupByStaff, PERIOD_MS, type GalleryEntry } from './gallery.ts'

// 데모데이 열기 전 미리보기 — runDemoDay와 같은 대상(demoEntries)·순서(groupByStaff)로, 시작하지 않고 돌려준다

/** 미리보기에 직원마다 보여 줄 결과물 제목 수 */
export const DEMO_PREVIEW_TITLES = 3

export function demoDayPreview(gallery: GalleryEntry[], lastRunAt: number | null, now: number, isRunning: boolean): DemoDayPreview {
  const entries = demoEntries(gallery, lastRunAt, now)
  const groups = groupByStaff(entries)
  const presenters = groups.map((g) => ({ staffId: g.staffId, staffName: g.staffName, count: g.items.length, titles: g.items.slice(0, DEMO_PREVIEW_TITLES).map((e) => e.title) }))
  // 직원마다 걸어 나오기 + 발표(정해진 문장 길이로 어림) + 박수, 끝에 총평 한 번
  const perPresenter = groups.reduce((sum, g) => sum + demoPhaseMs('enter') + demoPhaseMs('present', demoLine(g.items)) + demoPhaseMs('clap'), 0)
  const estimatedMs = groups.length ? perPresenter + demoPhaseMs('remark') : 0
  return {
    state: isRunning ? 'running' : entries.length ? 'ready' : 'empty',
    entryCount: entries.length,
    since: lastRunAt ?? now - PERIOD_MS.week,
    presenters,
    estimatedMs,
  }
}

