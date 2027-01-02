// 레벨업 창 (시안 report/a/dlg-system.js levelup · levelup-multi, dev-plan §3 dlg-system ①)
// 한 단계: 레벨 원 + 받은 보상(코인)·상점에 새로 열림·사무실 칸 + 주 버튼 '하던 업무 계속'
// 여러 단계·레벨표 바뀜: 단계별로 새로 생긴 것 + 서랍 안내 + [사무실에서 보기] [하던 업무 계속]
// 창 모양은 ui/dialog(PC 560 가운데 창 / 폰 아래 시트)
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { isInSeason, LEVEL_REWARD_UNIT, SHOP_ITEMS } from '@shared/economy'
import { COMPANY_LEVELS } from '@shared/types'
import { legacyLevelOfXp, MAX_LEVEL } from '@shared/officeLevel'
import { useOffice, useWorkMode } from '@/store'
import { fmtNumber, t } from '@shared/i18n'
import { IconText } from '@/components/duo-icon'
import { coinText } from './shop/coin'
import { useHeld } from '@/lib/motion'
import { useIsWhatsNewOpen, useWhatsNewStore } from './whatsNewStore'
import { isNewPhoneSession } from '@/lib/phoneIntro'

const SEEN_KEY = 'office:lastSeenLevel'
/** 사무실 개편(레벨 20단계·칸 배치) 안내를 본 기록 */
const REVAMP_KEY = 'office:levelRevamp20Seen'
/** 개편 전 레벨 단계 수 — MAX_LEVEL이 이보다 크면 개편이 들어온 것 */
const OLD_LEVEL_COUNT = 10

function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY)
    return v ? Number(v) : null
  } catch {
    return null
  }
}

function readRevampSeen() {
  try {
    return localStorage.getItem(REVAMP_KEY) === '1'
  } catch {
    return true
  }
}

function writeRevampSeen() {
  try {
    localStorage.setItem(REVAMP_KEY, '1')
  } catch {
    // 못 남기면 다음에 한 번 더 안내할 뿐이다
  }
}

function writeSeen(level: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(level))
  } catch {
    // 못 남기면 다음에 한 번 더 축하할 뿐이다
  }
}

/**
 * 회사 레벨이 오르면 축하 — 새로 생긴 공간과 보상 코인을 보여 준다 (앱이 꺼져 있던 사이에 오른 레벨도 처음 켤 때).
 * isBusy: 코치마크·튜토리얼 선택이 떠 있으면 닫힌 뒤로 미룬다 (튜토리얼 진행 중인지는 여기서 본다). '새로워진 점' 창도 닫힌 뒤에 — 두 창이 포개지지 않게
 */
export function LevelUp({ isBusy }: { isBusy: boolean }) {
  const level = useOffice((s) => s.company.level)
  // 칭호는 PC가 보낸 값 — 표를 레벨 숫자로 바로 읽으면 표보다 큰 레벨(더 새 PC)에서 화면 전체가 멈춘다 (office-iso-tech.md 4-3절)
  const title = useOffice((s) => s.company.title)
  const xp = useOffice((s) => s.company.xp)
  const nextXp = useOffice((s) => s.company.nextXp)
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const setView = useOffice((s) => s.setView)
  const isTutorialOn = useOffice((s) => Boolean(s.tutorial?.scenario))
  const isWorkMode = useWorkMode()
  const isWhatsNewOpen = useIsWhatsNewOpen()
  /** 이번 실행에서 첫 실행 안내를 거쳤다 — 그 레벨은 새 사무실의 출발점이라 축하·개편 안내 없이 본 것으로 친다 */
  // 새로 연결한 폰은 첫 실행처럼 지금 레벨을 본 것으로 둔다 — 연결 직후 한 장 뒤에 지난 레벨 축하가 이어 뜨지 않게 (기획 11-4)
  const isFirstRunRef = useRef(isNewPhoneSession())
  const [liveFrom, setFrom] = useState<number | null>(null)
  // 닫힌 뒤에도 닫힘 움직임 동안 그려 둔다 (29절)
  const { held: from, isOpen } = useHeld(liveFrom)
  /** 개편 첫 실행 안내: 예전 10단계 기준 레벨 (null = 보통 축하) */
  const [revampFrom, setRevampFrom] = useState<number | null>(null)
  /** 소식 창을 본 때의 레벨 — 닫자마자 축하 창이 또 뜨지 않게, 그 레벨의 축하는 다음에 켤 때로 미룬다 (01-02) */
  const newsLevel = useRef<number | null>(null)

  useEffect(() => {
    if (!isLoaded) return
    if (!isOnboarded) {
      isFirstRunRef.current = true
      return
    }
    // 첫 실행 안내·코치마크·튜토리얼이 끝날 때까지 오른 레벨은 축하 없이 넘긴다 (끝난 순간 안내창이 겹치지 않게)
    if (isFirstRunRef.current) {
      writeSeen(level)
      writeRevampSeen()
      if (!isBusy && !isTutorialOn) isFirstRunRef.current = false
      return
    }
    // 소식 창은 바로 앞 형제(App WhatsNew)의 effect가 같은 차례에 연다 — 그린 때의 값은 아직 false라 지금 값을 읽는다
    if (useWhatsNewStore.getState().isOpen) newsLevel.current = level
    if (isBusy || isTutorialOn || useWhatsNewStore.getState().isOpen || newsLevel.current === level) return
    // 업무 모드에선 축하 창을 띄우지 않고, 본 것으로 쳐서 모드를 끈 뒤에 몰아서 뜨지 않게 한다
    const isRevampLive = MAX_LEVEL > OLD_LEVEL_COUNT
    if (isWorkMode) {
      writeSeen(level)
      if (isRevampLive) writeRevampSeen()
      setFrom(null)
      return
    }
    const seen = readSeen()
    // 개편 뒤 처음 켬: 개편 안내를 한 번 보여 준다. 새로 쓰는 기기는 안내 없이 본 것으로
    // 예전 레벨 = 이 기기가 본 레벨과 경험치로 센 예전 레벨 중 큰 것. 보상은 레벨마다 한 번이라(main/office.ts) 예전 레벨보다 높은 레벨만 새로 들어온다
    if (isRevampLive && !readRevampSeen()) {
      writeRevampSeen()
      if (seen !== null || level > 1) {
        const old = Math.max(Math.min(seen ?? 1, OLD_LEVEL_COUNT), legacyLevelOfXp(xp))
        setRevampFrom(old)
        // 올랐으면 새로 오른 레벨들을, 같거나 낮으면 지금 레벨 한 줄만 보여 준다
        setFrom(level > old ? old : level - 1)
        return
      }
    }
    // 처음 쓰는 기기면 지금 레벨부터 센다 — 단, 레벨 10단계 개편(0.4.0) 전부터 쓰던 사무실은 축하를 한 번 보여 준다
    if (seen === null) {
      if (level > 1) setFrom(1)
      else writeSeen(level)
      return
    }
    if (level > seen) setFrom(seen)
  }, [level, xp, isLoaded, isOnboarded, isWorkMode, isBusy, isTutorialOn, isWhatsNewOpen])

  if (from === null) return null
  const gained = COMPANY_LEVELS.map((l, i) => ({ ...l, level: i + 1 })).filter((l) => l.level > from && l.level <= level)
  const isRevamp = revampFrom !== null
  // 개편 안내에서 레벨이 같거나 낮으면 이미 받은 레벨이라 새 보상이 없다
  const reward = isRevamp && level <= revampFrom ? 0 : gained.reduce((sum, l) => sum + l.level * LEVEL_REWARD_UNIT, 0)
  const isMulti = isRevamp || gained.length > 1
  // 이번에 상점에 새로 열린 물건 (레벨 조건이 이번에 풀린 것, 지금 시즌에 파는 것만)
  const opened = SHOP_ITEMS.filter((i) => i.minLevel > from && i.minLevel <= level && isInSeason(i))
  const isMax = level >= MAX_LEVEL || nextXp <= xp
  const close = () => {
    writeSeen(level)
    setFrom(null)
    setRevampFrom(null)
  }
  const goTo = (view: 'shop' | 'map') => {
    close()
    setView(view)
  }
  const link = (label: string, view: 'shop' | 'map') => (
    <button type="button" onClick={() => goTo(view)} className="text-primary phone:min-h-10 phone:text-base mt-1 min-h-8 cursor-pointer self-start bg-transparent text-[13px] font-semibold hover:underline">
      {label}
    </button>
  )
  const stat = (label: string, value: ReactNode, more?: ReactNode) => (
    <div className="flex min-w-0 flex-col rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
      <span className="text-muted-foreground phone:text-base text-xs">{label}</span>
      <b className="phone:text-base text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere]">{value}</b>
      {more}
    </div>
  )
  const openedText = opened.length === 0 ? t('v3lvl.shopNone') : opened.length <= 2 ? opened.map((i) => i.name).join(' · ') : t('v3lvl.shopMore', { names: opened.slice(0, 2).map((i) => i.name).join(' · '), n: opened.length - 2 })

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      {/* 저절로 뜨는 창이라 첫 링크('상점에서 보기')에 초점을 주면 마우스 사용자에게도 포커스 테두리가 보인다 → 창에 초점, Tab부터 테두리 (WhatsNew와 같게) */}
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{t(josaIsI(level) ? 'v3lvl.title.i' : 'v3lvl.title.ga', { level })}</DialogTitle>
          <DialogDescription>{isMulti && !isRevamp ? t('v3lvl.descMulti', { from, level, n: gained.length }) : isRevamp ? t('levelUp.revamp.levels', { max: MAX_LEVEL }) : t('v3lvl.desc')}</DialogDescription>
        </DialogHeader>

        {isRevamp && (
          <div className="flex flex-col gap-1 rounded-(--r-in) bg-(--sel) px-4 py-3 text-sm phone:text-base">
            <b className="text-(--primary-press)"><IconText text={t('levelUp.revamp.title')} size={16} /></b>
            <span>
              {level < revampFrom ? (
                <>
                  {t('levelUp.revamp.lower', { from: revampFrom, level, title })} <b>{t('levelUp.revamp.lowerBold')}</b>
                </>
              ) : level > revampFrom ? (
                <>
                  {t('levelUp.revamp.higherBefore', { from: revampFrom })}
                  <b>{t('levelUp.revamp.higherBold', { level, title })}</b>
                  {t('levelUp.revamp.higherAfter')}
                </>
              ) : (
                <>{t('levelUp.revamp.same', { level, title })}</>
              )}{' '}
              {t('levelUp.revamp.drawer')}
            </span>
          </div>
        )}

        {!isMulti && (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            {/* 창이 열린 뒤 레벨 동그라미가 한 번 가볍게 커지며 축하 (29절 19번, index.css .mo-level) */}
            <div aria-label={t('v3lvl.circle', { level })} className="mo-level flex size-[88px] flex-col items-center justify-center rounded-full bg-(--sel) text-[28px] leading-8 font-extrabold text-(--primary-press)">
              <small className="text-xs leading-4 font-bold">LEVEL</small>
              {level}
            </div>
            <b className="phone:text-base text-[15px]">{t('v3lvl.from', { title, from, level })}</b>
            <span className="text-muted-foreground phone:text-base text-xs">{isMax ? t('v3lvl.max') : t('v3lvl.next', { n: fmtNumber(nextXp - xp) })}</span>
          </div>
        )}

        {isMulti && gained.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-muted-foreground phone:text-base m-0 text-[13px] font-bold">{t('v3lvl.steps')}</h3>
            <div className="rounded-(--r-in) bg-(--surface-2) px-4 py-1">
              {gained.map((l, i) => (
                <div key={l.level} className={cn('flex min-w-0 items-center gap-3 py-2.5', i > 0 && 'border-t border-(--line)')}>
                  <Badge variant="info" className="phone:h-7 phone:text-sm min-w-[52px] justify-center">Lv.{l.level}</Badge>
                  <span className="phone:text-base min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                    <b>{l.title}</b> — {l.unlock}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,150px),1fr))] gap-2">
          {reward === 0
            ? stat(t('v3lvl.reward'), <span className="font-normal">{t('levelUp.reward.kept')}</span>)
            : isRevamp
              ? stat(t('v3lvl.reward'), <span className="font-normal">{t('levelUp.reward.newLevels', { amount: coinText(reward) })}</span>)
              : stat(t('v3lvl.reward'), t('v3lvl.rewardValue', { n: fmtNumber(reward) }))}
          {stat(t('v3lvl.shop'), openedText, link(t('v3lvl.toShop'), 'shop'))}
          {!isMulti && gained[0] && stat(t('v3lvl.office'), gained[0].unlock, link(t('v3lvl.toOffice'), 'map'))}
        </div>
        <p className="text-muted-foreground phone:text-base m-0 text-xs">
          {isMulti ? <IconText text={t('levelUp.drawerNote')} size={14} /> : t('v3lvl.note')}
        </p>
        {/* 시안 dlg-system levelup-multi: [사무실에서 보기]는 왼쪽 끝, [하던 업무 계속]은 오른쪽 끝 (폰은 둘이 줄을 나눠 채운다) */}
        <DialogFooter className="items-center">
          {isMulti && (
            <>
              <Button variant="secondary" onClick={() => goTo('map')}>
                {t('v3lvl.toOfficeBtn')}
              </Button>
              <span aria-hidden className="phone:hidden flex-1" />
            </>
          )}
          <Button onClick={close}>{t('v3lvl.continue')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 한국어 조사: 숫자 끝 소리에 받침이 있으면 '이'(0 영·1 일·3 삼·6 육·7 칠·8 팔), 없으면 '가' */
const josaIsI = (n: number) => [0, 1, 3, 6, 7, 8].includes(n % 10)
