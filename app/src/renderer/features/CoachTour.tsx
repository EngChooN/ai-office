import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useOffice, useWorkMode, type View } from '@/store'
import { modKey, osText } from '@/lib/platform'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { menuTitle, navTourTarget } from './nav'
import { useIsOfficeOnly } from './officeOnly'
import { goToOffice } from './officeWindow'
import { IS_REMOTE_SCREEN } from '@/shell'
import { isVisibleBox, placeTip, TIP_MARGIN } from './coachTip'
import { isSimpleView } from './simpleView'
import { t } from '@shared/i18n'
import type { TKey } from '@shared/i18n'
import { IconText } from '@/components/duo-icon'
import { useBackLayer } from '@/mobile/backStack'

type Chapter = 'office' | 'work' | 'review' | 'results' | 'knowledge' | 'grow' | 'company'

interface TourStep {
  /** 가리킬 data-tour (빈 값이면 설명 상자만 가운데) */
  target: string
  icon: string
  /** 간단히 보기에서는 숨긴 기능이라 건너뛴다 */
  isGrown?: boolean
  /** 메뉴 화면을 설명하는 단계: 제목은 실제 메뉴 이름(묶음 › 탭) */
  menu?: View
  /** 메뉴가 아닌 단계의 제목 번역 키 (렌더할 때 t()로 읽는다) */
  title?: TKey
  body: TKey
  /** 업무 모드(사무실 숨김)일 때 대신 쓸 설명 */
  workBody?: TKey
  /** 이 단계를 보여 주기 전에 열어 둘 화면 */
  view?: View
  /** 묶이는 장 (사무실 / 일 시키기 / 결재 / 결과물 / 매뉴얼·지식 / 회사 운영) */
  chapter: Chapter
  /** 앱 창 밖(바탕화면)을 설명하는 단계 — 휴대폰 앱에서는 뺀다 */
  isDesktopOnly?: boolean
}

/** 둘러보기 6장 (시안 onboarding · tour '2/6장'): 결과물·지식을 따로 장으로.
 *  순서는 메뉴 순서 — 일 시키기 → 결재 → 결과물 → 사무실 → 매뉴얼·지식 → 회사 운영 (처음 안내 2.0, 기획 5절 2안 7번) */
const CHAPTERS: { id: Chapter; label: TKey }[] = [
  { id: 'work', label: 'coachTour.chapter.work' },
  { id: 'review', label: 'v3onb.tour.chapter.review' },
  { id: 'results', label: 'v3onb.tour.chapter.results' },
  { id: 'office', label: 'coachTour.chapter.office' },
  { id: 'knowledge', label: 'v3onb.tour.chapter.knowledge' },
  { id: 'company', label: 'coachTour.chapter.company' },
]

/** 메뉴 화면 단계: 그 화면을 열어 위쪽 탭을 가리킨다 (navTourTarget: 탭이 없으면 사이드바 묶음으로). isOpening=false면 화면은 그대로 두고 메뉴만 가리킨다 */
const menuStep = (chapter: Chapter, menu: View, icon: string, body: TKey, isOpening = true): TourStep => ({
  chapter,
  menu,
  target: navTourTarget(menu),
  view: isOpening ? menu : undefined,
  icon,
  body,
})

/** 사무실·단체방 설명 — 첫 실행 업무 연습에서 직접 해 보므로 둘러보기에는 없고, ? 도움말 '지금 화면' 설명으로만 쓴다 (결재함은 둘러보기 '결재' 장에도 있다) */
const CORE_STEPS: TourStep[] = [
  menuStep('office', 'map', '🏢', 'coachTour.map.body'),
  menuStep('work', 'chat', '💬', 'coachTour.chat.body'),
  menuStep('review', 'inbox', '✅', 'coachTour.inbox.body', false),
]
/** 화면 둘러보기: 연습에서 다루지 않은 나머지 화면 (장 순서대로) — ? 도움말·첫 실행 끝 화면·설정 › 안내에서 고를 때만 */
const MORE_STEPS: TourStep[] = [
  { chapter: 'office', target: 'hud', view: 'map', icon: '📈', title: 'coachTour.hud.title', body: 'coachTour.hud.body' },
  menuStep('office', 'secretary', '✨', 'coachTour.secretary.body'),
  { chapter: 'office', target: '', icon: '🧑‍💻', title: 'coachTour.deskPet.title', body: 'coachTour.deskPet.body', isDesktopOnly: true },
  menuStep('office', 'dashboard', '🗂️', 'coachTour.dashboard.body'),
  menuStep('office', 'org', '🧭', 'coachTour.org.body'),
  menuStep('work', 'today', '🗓️', 'v3onb.tour.today.body'),
  menuStep('work', 'board', '📋', 'coachTour.board.body'),
  menuStep('work', 'memo', '📝', 'coachTour.memo.body'),
  menuStep('work', 'meeting', '🗣️', 'coachTour.meeting.body'),
  menuStep('work', 'schedule', '⏰', 'coachTour.schedule.body'),
  menuStep('review', 'inbox', '✅', 'coachTour.inbox.body'),
  menuStep('results', 'gallery', '🖼️', 'v3onb.tour.gallery.body'),
  menuStep('results', 'report', '📑', 'coachTour.report.body'),
  menuStep('knowledge', 'manuals', '📘', 'coachTour.manuals.body'),
  menuStep('knowledge', 'knowledge', '📚', 'v3onb.tour.knowledge.body'),
  menuStep('company', 'payroll', '💳', 'coachTour.payroll.body'),
  menuStep('company', 'shop', '🛍️', 'coachTour.shop.body', false),
  { ...menuStep('company', 'settings', '⚙️', 'coachTour.settings.body'), workBody: 'coachTour.settings.bodyWork' },
  menuStep('company', 'updates', '📣', 'coachTour.updates.body'),
]
/** 사무실 모드의 장 — 사무실에서 시작해 창으로 여는 기능, 회사 키우기 순서 */
const OFFICE_CHAPTERS: { id: Chapter; label: TKey }[] = [
  { id: 'office', label: 'coachTour.chapter.office' },
  { id: 'work', label: 'coachTour.chapter.work' },
  { id: 'review', label: 'coachTour.chapter.review' },
  { id: 'knowledge', label: 'v3onb.tour.chapter.knowledge' },
  { id: 'grow', label: 'og.chapter.grow' },
  { id: 'company', label: 'coachTour.chapter.company' },
]
/** 사무실에 있는 것을 가리키는 단계 — 열린 창을 닫고 사무실만 보인다 */
const officeStep = (chapter: Chapter, target: string, icon: string, title: TKey, body: TKey): TourStep => ({ chapter, target, view: 'map', icon, title, body })
/** 기능을 사무실 옆 창으로 열어 가리키는 단계 */
const windowStep = (chapter: Chapter, menu: View, icon: string, body: TKey): TourStep => ({ chapter, menu, target: 'office-window|nav-more', view: menu, icon, body })

/** 사무실 모드 둘러보기 — 사무실을 떠나지 않고 물건·단추·창을 차례로 가리킨다. 업무 모드 단계(MORE_STEPS)와 한 벌씩 따로 둔다 */
const OFFICE_STEPS: TourStep[] = [
  officeStep('office', '', '🏢', 'og.map.title', 'og.map.body'),
  officeStep('office', 'office-staff', '🙋', 'og.staff.title', 'og.staff.body'),
  officeStep('office', 'office-prop-today|office-prop-memo|office-prop-secretary', '📌', 'og.props.title', 'og.props.body'),
  officeStep('office', 'office-dock|nav-more', '🧰', 'og.dock.title', 'og.dock.body'),
  officeStep('office', 'office-floors', '🏬', 'og.floors.title', 'og.floors.body'),
  officeStep('office', 'office-heat', '🎨', 'og.heat.title', 'og.heat.body'),
  windowStep('work', 'today', '🗓️', 'og.today.body'),
  windowStep('work', 'chat', '💬', 'coachTour.chat.body'),
  windowStep('work', 'memo', '📝', 'coachTour.memo.body'),
  windowStep('work', 'meeting', '🗣️', 'og.meeting.body'),
  windowStep('work', 'secretary', '✨', 'og.secretary.body'),
  windowStep('review', 'inbox', '✅', 'og.inbox.body'),
  windowStep('review', 'gallery', '🖼️', 'og.gallery.body'),
  windowStep('knowledge', 'manuals', '📘', 'coachTour.manuals.body'),
  windowStep('knowledge', 'knowledge', '📚', 'v3onb.tour.knowledge.body'),
  officeStep('grow', 'office-level|office-biz', '📈', 'og.level.title', 'og.level.body'),
  officeStep('grow', 'office-level|office-biz', '🎯', 'og.street.title', 'og.street.body'),
  officeStep('grow', 'office-biz', '⭐', 'og.biz.title', 'og.biz.body'),
  officeStep('grow', 'office-biz', '🗞️', 'og.paper.title', 'og.paper.body'),
  { ...officeStep('office', '', '💡', 'og.advice.title', 'og.advice.body'), isGrown: true },
  officeStep('grow', 'office-decor', '🔨', 'og.decor.title', 'og.decor.body'),
  { ...officeStep('grow', 'office-decor', '📐', 'og.print.title', 'og.print.body'), isGrown: true },
  { ...officeStep('grow', 'office-staff', '🪴', 'og.taste.title', 'og.taste.body'), isGrown: true },
  windowStep('grow', 'shop', '🛍️', 'og.shop.body'),
  windowStep('company', 'dashboard', '🗂️', 'coachTour.dashboard.body'),
  windowStep('company', 'settings', '⚙️', 'coachTour.settings.body'),
  { chapter: 'company', target: '', view: 'map', icon: '🧑‍💻', title: 'coachTour.deskPet.title', body: 'coachTour.deskPet.body', isDesktopOnly: true },
  officeStep('company', 'office-settings|nav-more', '🚪', 'og.old.title', 'og.old.body'),
  { ...officeStep('company', 'office-mode', '🔁', 'og.mode.title', 'og.mode.body'), isDesktopOnly: true },
]

/** 안내를 볼 모드 — 사무실 모드(메뉴판 없는 3D 사무실)면 사무실용 한 벌, 아니면 업무 화면용 한 벌 */
export interface GuideMode {
  isWorkMode: boolean
  isOffice: boolean
}
const chaptersOf = (mode: GuideMode) => (mode.isOffice ? OFFICE_CHAPTERS : CHAPTERS)

/** 업무 모드에서 숨긴 화면을 설명하는 단계 */
const GAME_TARGETS = new Set(['nav-map', 'hud', 'nav-shop'])

/** 보여 줄 단계: 나머지 화면을 장 순서대로. 업무 모드·휴대폰에서 못 쓰는 단계는 뺀다 */
function tourSteps({ isWorkMode, isOffice }: GuideMode): TourStep[] {
  // 간단히 보기에서는 별·목표 단추가 없다
  if (isOffice) return OFFICE_STEPS.filter((s) => !(IS_REMOTE_SCREEN && s.isDesktopOnly) && !((s.target === 'office-biz' || s.isGrown) && isSimpleView()))
  const chapterOrder = (s: TourStep) => CHAPTERS.findIndex((c) => c.id === s.chapter)
  return [...MORE_STEPS]
    .sort((a, b) => chapterOrder(a) - chapterOrder(b))
    .filter((s) => !(isWorkMode && GAME_TARGETS.has(s.target)) && !(IS_REMOTE_SCREEN && s.isDesktopOnly))
    .map((s) => (isWorkMode && s.workBody ? { ...s, body: s.workBody } : s))
}

/** 화면 둘러보기 단계 수 ('나머지 화면 둘러보기 · n곳') — 업무 모드·휴대폰에서 빠지는 단계는 세지 않는다 */
export const moreTourCount = (mode: GuideMode) => tourSteps(mode).length

/** ? 도움말 '지금 화면' 설명 — 그 화면의 둘러보기 설명을 그대로 쓴다 (없으면 null) */
export function screenHelp(view: View, isOffice: boolean): string | null {
  const own = isOffice && OFFICE_STEPS.find((s) => (view === 'map' ? s.view === 'map' : s.menu === view))
  const step = own || [...CORE_STEPS, ...MORE_STEPS].find((s) => s.menu === view || s.view === view)
  return step ? t(step.body, { modKey: modKey(), trayPlace: osText(t('coachTour.trayPlace.mac'), t('coachTour.trayPlace.win')) }) : null
}
const PAD = 6
/** 오른쪽 창 옆 설명 상자는 사무실 쪽(왼쪽)에 */
const WINDOW_SIDES = ['left', 'below', 'above'] as const
/** 높이를 재기 전 첫 자리 계산에 쓰는 설명 상자 높이 */
const TIP_H_GUESS = 220

/** 좁은 칸에서 연 상세가 목록을 덮었는지 — 덮인 줄을 가리키면 상세 한가운데에 테두리가 남는다 */
function isUnderDetail(el: Element, box: DOMRect): boolean {
  if (el.closest('[data-split-detail]')) return false
  const front = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return Boolean(front?.closest('[data-split-detail]'))
}

/** 'a|b'처럼 이은 후보 중 화면에 보이는 첫 data-tour 대상 (가로 폰에서 숨은 PC 상단 바 같은 크기 0 요소는 건너뛴다) */
function findTourTarget(target: string): Element | null {
  for (const one of target.split('|')) {
    for (const el of document.querySelectorAll(`[data-tour="${one}"]`)) {
      // 사무실 이름표는 자리가 겹치면 visibility로 숨는다
      const box = el.getBoundingClientRect()
      if (isVisibleBox(box) && getComputedStyle(el).visibility !== 'hidden' && !isUnderDetail(el, box)) return el
    }
  }
  return null
}

/** data-tour 대상의 화면 위치를 따라간다 (화면 전환·창 크기 변경) — 튜토리얼 안내 줄도 같이 쓴다. 대상이 없으면 null(설명 상자만 가운데) */
export function useTourTarget(target: string | null) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    if (!target) return setRect(null)
    // 자리가 그대로면 상태를 바꾸지 않는다 (300ms마다 설명 상자를 통째로 다시 그리지 않게)
    const update = () => {
      const next = findTourTarget(target)?.getBoundingClientRect() ?? null
      setRect((prev) => (prev && next && prev.x === next.x && prev.y === next.y && prev.width === next.width && prev.height === next.height ? prev : next))
    }
    update()
    const timer = setInterval(update, 300)
    window.addEventListener('resize', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', update)
    }
  }, [target])
  return rect
}

/**
 * 화면 둘러보기 코치마크: 대상만 밝게 비추고 옆에 설명을 띄운다. 메뉴·비서·바탕화면 비서를 6개 장으로 묶고, 남은 장 이름을 아래에 보여 준다.
 * 첫 실행 뒤 저절로 열지 않는다 — ? 도움말·첫 실행 끝 화면·설정 › 안내에서 고를 때만
 */
export function CoachTour({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  const isOffice = useIsOfficeOnly()
  const steps = useMemo(() => tourSteps({ isWorkMode, isOffice }), [isWorkMode, isOffice])
  const [index, setIndex] = useState(0)
  const step = steps[Math.min(index, steps.length - 1)]
  const rect = useTourTarget(isOpen ? step.target : null)
  // 설명 상자 실제 높이 (글이 길거나 폭이 좁으면 커진다) — 화면 밖으로 나가지 않게 자리를 잡을 때 쓴다
  const tipRef = useRef<HTMLDivElement>(null)
  const [tipH, setTipH] = useState(TIP_H_GUESS)
  const [view, setViewSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))

  useEffect(() => {
    if (!isOpen) return
    setIndex(0)
  }, [isOpen])

  useLayoutEffect(() => {
    const el = tipRef.current
    if (!isOpen || !el) return
    const measure = () => {
      setTipH(el.offsetHeight)
      setViewSize({ w: window.innerWidth, h: window.innerHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [isOpen])

  // Esc: 그만 보기 (화면 전체를 덮으므로 키보드로도 빠져나갈 수 있게)
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      // 둘러보기 위에 뜬 다른 창(⌘K 비서 빠른 창 등)의 Esc는 그 창만 닫는다
      const isInOtherDialog = document.activeElement?.closest('[role="dialog"]:not([data-coach-tour])')
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isInOtherDialog) return
      e.preventDefault()
      stop()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen || !step.view) return
    // 직원 패널은 창과 같은 자리를 쓰므로 비킨다. 사무실을 가리킬 때는 이름표와 층 단추가 있는 안쪽을 보인다
    if (isOffice) useOffice.setState({ selectedId: null, isInside: true, isDecorating: false })
    if (isOffice && step.view === 'map') goToOffice()
    else setView(step.view)
  }, [isOpen, step, setView, isOffice])

  useBackLayer(isOpen, stop)

  // 그만 보기: 다시 보는 곳을 알려 준다
  function stop() {
    onClose()
    showToast(t('guideHint.replayToast'))
  }

  if (!isOpen) return null
  const isLast = index >= steps.length - 1
  // 마치면 그 모드의 첫 화면으로: 업무 모드는 오늘의 업무, 사무실 모드는 사무실
  const finish = () => {
    onClose()
    if (isOffice) goToOffice()
    else setView('today')
  }
  const next = () => (isLast ? finish() : setIndex(index + 1))
  // 장 표시 (시안 '2/6장 · 처리 대기'): 업무 모드·폰에서 단계가 다 빠진 장은 세지 않는다
  const chapters = chaptersOf({ isWorkMode, isOffice }).filter((c) => steps.some((s) => s.chapter === c.id))
  const chapterIndex = chapters.findIndex((c) => c.id === step.chapter)
  const stepTitle = step.menu ? menuTitle(step.menu) : step.title ? t(step.title) : ''
  const nextChapters = chapters.slice(chapterIndex + 1).map((c) => t(c.label))

  // 설명 상자는 대상 오른쪽(공간이 없으면 왼쪽·아래·위)에 두고, 언제나 화면 안에 들어오게 한다 (폰은 아래 탭 위로)
  const tip = placeTip(rect, tipH, view.w, view.h, step.target.startsWith('office-window') ? WINDOW_SIDES : undefined)

  return (
    <div className="fixed inset-0 z-[90]">
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-(--r-in) transition-all duration-300 motion-reduce:transition-none"
          style={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2, boxShadow: '0 0 0 4px var(--primary), 0 0 0 9999px var(--overlay-bg)' }}
        />
      ) : (
        <div className="fixed inset-0 bg-overlay" />
      )}
      <div
        ref={tipRef}
        data-coach-tour
        role="dialog"
        aria-modal
        aria-label={t('v3onb.tour.label')}
        className="fixed flex flex-col gap-2.5 overflow-y-auto rounded-(--r-card) glass-panel p-4 shadow-(--shadow-win) transition-all duration-300 motion-reduce:transition-none"
        style={{ ...tip, maxHeight: view.h - TIP_MARGIN * 2 }}
      >
        {/* 장 표시: 지난 장·지금 장은 파랑, 남은 장은 회색 + 'n/6장 · 지금 화면' */}
        <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
          {chapters.map((c, i) => (
            <i key={c.id} aria-hidden title={t(c.label)} className={cn('inline-block h-1 w-5 rounded-full', i <= chapterIndex ? 'bg-primary' : 'bg-(--line)')} />
          ))}
          <span className="ml-1 tabular-nums">{t('v3onb.tour.pos', { n: chapterIndex + 1, total: chapters.length, name: t(chapters[chapterIndex].label) })}</span>
        </div>
        <b className="text-base leading-6">
          <IconText text={step.icon} size={18} /> {stepTitle}
        </b>
        <p className="phone:text-base text-[13px] leading-5">{t(step.body, { modKey: modKey(), trayPlace: osText(t('coachTour.trayPlace.mac'), t('coachTour.trayPlace.win')) })}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={stop}>
            {t('coachTour.stop')}
          </Button>
          <div className="ml-auto flex gap-2">
            {index > 0 && (
              <Button size="sm" variant="secondary" onClick={() => setIndex(index - 1)}>
                ‹ {t('coachTour.prev')}
              </Button>
            )}
            <Button size="sm" onClick={next}>
              {isLast ? t('coachTour.finish') : `${t('coachTour.next')} ›`}
            </Button>
          </div>
        </div>
        {nextChapters.length > 0 && <p className="text-muted-foreground phone:text-base text-xs">{t('v3onb.tour.nextChapters', { names: nextChapters.join(' · ') })}</p>}
      </div>
    </div>
  )
}
