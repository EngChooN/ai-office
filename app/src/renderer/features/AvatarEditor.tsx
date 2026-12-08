import { useState } from 'react'
import { CheckIcon, DicesIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { avatarUrl } from '@/map/sprites'
import { t, type TKey } from '@shared/i18n'
import { CLOTH_COLORS, encodeChoice, HAIR_COLORS, SKINS, type Choice } from '@shared/look'
import { choiceOf, fitChoice, GENDER_OF, PL_SLOTS, randomChoice, type Gender } from '@shared/pixelLabLook'

// 생김새 바꾸기 (시안 dlg-hire look · fill-spec B3③): 왼쪽 미리보기 + [아무거나 골라 보기], 오른쪽 성별 · 부품 탭(머리 모양·상의·하의·신발·모자)
// + 색 줄(고른 탭의 색 · 피부). 부품은 PixelLab 그림(@shared/pixelLabLook PL_SLOTS) 그대로 고른다 (2026-12-08 대표 — 예전 얼굴 소품은 없앰).
// 옷·신발·모자 색은 맨 앞 "원래 색"(그림 그대로) + CLOTH_COLORS — 주된 색만 바뀌고 넥타이·무늬는 그대로 (2026-12-08 대표).
// 색은 이름도 함께(색만으로 고르지 않게) — 폰은 원 아래 이름, 줄 제목 옆 "고른 색: ○○"(모든 폭).
// 직원에게 바로 저장하는 곳(직원 패널)은 "✓ 고르면 바로 저장돼요", 직원 추가 창 안(isDraft)은 저장 문구 없이

/** 그림 레이어 id → 이름 (성별마다 PL_SLOTS 순서) */
const PART_NAMES: Record<Gender, Record<string, TKey>> = {
  female: {
    'hair-1': 'avatar.pl.longWavy', 'hair-2': 'avatar.pl.highPony', 'hair-3': 'avatar.pl.layered', 'hair-4': 'avatar.pl.bun', 'hair-20': 'avatar.pl.bob',
    'top-5': 'avatar.pl.blazer', 'top-7': 'avatar.pl.hoodie', 'top-9': 'avatar.pl.cardigan', 'top-11': 'avatar.pl.aloha', 'top-13': 'avatar.pl.blouse',
    'bottoms-6': 'avatar.pl.pencilSkirt', 'bottoms-8': 'avatar.pl.blackPants', 'bottoms-10': 'avatar.pl.wideSlacks', 'bottoms-12': 'avatar.pl.shorts', 'bottoms-14': 'avatar.pl.pleatedSkirt',
    'shoes-15': 'avatar.pl.dressShoes', 'shoes-16': 'avatar.pl.loafers', 'shoes-17': 'avatar.pl.sneakers',
    'head-18': 'avatar.pl.cap', 'head-19': 'avatar.pl.beanie',
  },
  male: {
    'hair-1': 'avatar.pl.sideSwept', 'hair-2': 'avatar.pl.texturedBangs', 'hair-3': 'avatar.pl.middlePart', 'hair-4': 'avatar.pl.crop', 'hair-5': 'avatar.pl.slicked',
    'top-7': 'avatar.pl.suitTie', 'top-9': 'avatar.pl.hoodie', 'top-11': 'avatar.pl.sweaterShirt', 'top-13': 'avatar.pl.aloha',
    'bottoms-8': 'avatar.pl.suitPants', 'bottoms-10': 'avatar.pl.joggers', 'bottoms-12': 'avatar.pl.chinos', 'bottoms-14': 'avatar.pl.shorts',
    'shoes-6': 'avatar.pl.sneakers', 'shoes-17': 'avatar.pl.dressShoes', 'shoes-18': 'avatar.pl.loafers',
    'head-19': 'avatar.pl.cap', 'head-20': 'avatar.pl.beanie',
  },
}

type PartTab = 'hair' | 'top' | 'bottoms' | 'shoes' | 'head'
const PART_TABS: { value: PartTab; label: TKey }[] = [
  { value: 'hair', label: 'avatar.hairStyle' },
  { value: 'top', label: 'avatar.top' },
  { value: 'bottoms', label: 'avatar.bottoms' },
  { value: 'shoes', label: 'avatar.shoes' },
  { value: 'head', label: 'avatar.hat' },
]
/** 탭의 고르기 칸 이름들 (모자는 맨 앞에 "없음") */
const partKeys = (gender: Gender, tab: PartTab): TKey[] => {
  const keys = PL_SLOTS[gender][tab].map((id) => PART_NAMES[gender][id])
  return tab === 'head' ? ['avatar.none', ...keys] : keys
}

// 색 이름도 @shared/look 색 목록과 같은 순서
const HAIR_COLOR_KEYS = ['v3hire.color.brown', 'v3hire.color.black', 'v3hire.color.chestnut', 'v3hire.color.gold', 'v3hire.color.gray', 'v3hire.color.plum', 'v3hire.color.red', 'v3hire.color.white', 'v3hire.color.blue', 'v3hire.color.pink'] as const satisfies readonly TKey[]
const SKIN_KEYS = ['v3hire.skin.light', 'v3hire.skin.apricot', 'v3hire.skin.palest', 'v3hire.skin.tan', 'v3hire.skin.rosy', 'v3hire.skin.ivory', 'v3hire.skin.wheat', 'v3hire.color.brown', 'v3hire.color.darkBrown'] as const satisfies readonly TKey[]

const CLOTH_COLOR_KEYS = ['avatar.colorOriginal', 'v3hire.color.black', 'v3hire.color.white', 'v3hire.color.gray', 'v3hire.color.navy', 'v3hire.color.blue', 'v3hire.color.red', 'v3hire.color.green', 'v3hire.color.yellow', 'v3hire.color.brown'] as const satisfies readonly TKey[]

type ColorPart = 'hairColor' | 'skin' | 'topColor' | 'bottomsColor' | 'shoesColor' | 'headColor'
type ColorRowDef = { part: ColorPart; label: TKey; colors: readonly (string | null)[]; names: readonly TKey[] }
const clothRow = (part: ColorPart, label: TKey): ColorRowDef => ({ part, label, colors: [null, ...CLOTH_COLORS], names: CLOTH_COLOR_KEYS })
const SKIN_ROW: ColorRowDef = { part: 'skin', label: 'avatar.skin', colors: SKINS, names: SKIN_KEYS }
/** 탭마다 그 부위의 색 줄 (모자 "없음"이면 색 줄 없음) */
const TAB_COLOR: Record<PartTab, ColorRowDef> = {
  hair: { part: 'hairColor', label: 'avatar.hairColor', colors: HAIR_COLORS.map(([c]) => c), names: HAIR_COLOR_KEYS },
  top: clothRow('topColor', 'avatar.topColor'),
  bottoms: clothRow('bottomsColor', 'avatar.bottomsColor'),
  shoes: clothRow('shoesColor', 'avatar.shoesColor'),
  head: clothRow('headColor', 'avatar.hatColor'),
}

/** 색 한 줄: 줄 제목 + "고른 색: ○○" · 원(폰은 아래에 이름). 색이 null인 칸은 "원래 색"(되돌리기 표시) */
function ColorRow({ label, colors, names, value, onPick }: { label: string; colors: readonly (string | null)[]; names: readonly TKey[]; value: number; onPick: (i: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-(--line) py-2 first:border-t-0">
      <span className="w-full text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">
        {label}
        <span className="text-muted-foreground font-normal">
          {' · '}
          {t('v3hire.look.picked')} <b className="text-foreground font-bold">{t(names[value] ?? names[0])}</b>
        </span>
      </span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5 phone:grid phone:w-full phone:grid-cols-5 phone:gap-2">
        {colors.map((c, i) => {
          const isOn = value === i
          const name = t(names[i] ?? names[0])
          return (
            <button
              key={c ?? 'original'}
              type="button"
              role="radio"
              aria-checked={isOn}
              aria-label={`${label} ${name}`}
              title={name}
              onClick={() => onPick(i)}
              className={cn('focus-ring inline-flex flex-col items-center gap-0.5 rounded-(--r-in) phone:min-h-12 phone:min-w-12 phone:py-1', isOn && 'phone:bg-(--fill)')}
            >
              <i
                aria-hidden
                style={c ? { backgroundColor: c } : undefined}
                className={cn('inline-flex size-8 items-center justify-center rounded-full border border-(--line) text-[13px] font-extrabold text-white not-italic [text-shadow:0_0_2px_rgba(0,0,0,.6)] phone:size-10 phone:text-base', !c && 'bg-(--fill) text-muted-foreground [text-shadow:none]', isOn && 'outline-primary outline-2 outline-offset-2 outline-solid')}
              >
                {isOn ? <CheckIcon aria-hidden strokeWidth={3.5} className={cn('size-3.5 phone:size-4', c && 'drop-shadow-[0_0_2px_rgba(0,0,0,.6)]')} /> : !c && <Undo2Icon aria-hidden className="size-3.5 phone:size-4" />}
              </i>
              <span className={cn('hidden text-center text-base leading-5 [overflow-wrap:anywhere] phone:block', isOn ? 'text-(--primary-press) font-bold dark:text-primary' : 'text-muted-foreground')}>{name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** 생김새 고르기. 무작위는 옷·옷 색까지 전부 새로 뽑는다 (직무 기본 옷을 얹지 않는다). isDraft: 아직 저장하지 않는 곳(직원 추가 창) */
export function AvatarEditor({ value, onChange, isDraft = false, name }: { value: number; onChange: (avatar: number) => void; isDraft?: boolean; name?: string }) {
  const look = choiceOf(value)
  const gender = GENDER_OF[look.gender]
  // 성별을 바꾸면 그 성별에 없는 번호(남자 상의·하의 5번째)는 첫 번째로
  const set = (patch: Partial<Choice>) => onChange(encodeChoice(fitChoice({ ...look, ...patch })))
  const [tab, setTab] = useState<PartTab>('hair')
  const part = PART_TABS.find((x) => x.value === tab) ?? PART_TABS[0]
  return (
    // 넓이는 놓인 자리 기준(창·직원 패널): 520 이상이면 미리보기 200 | 고르기 두 칸
    <div className="@container min-w-0">
    <div className="grid min-w-0 grid-cols-1 gap-4 @min-[520px]:grid-cols-[200px_minmax(0,1fr)]">
      <div className="flex flex-col items-center gap-3 rounded-(--r-card) bg-(--surface-2) p-4">
        <img src={avatarUrl(value)} alt="" className="size-28 rounded-2xl object-contain [image-rendering:pixelated]" />
        {name && <b className="text-[15px] leading-[22px] [overflow-wrap:anywhere] phone:text-base">{name}</b>}
        <Button type="button" variant="secondary" onClick={() => onChange(encodeChoice(randomChoice()))}>
          <DicesIcon /> {t('v3hire.look.random')}
        </Button>
        {!isDraft && (
          <span role="status" className="text-muted-foreground text-center text-[13px] leading-5 phone:text-base">
            {t('v3hire.look.saved')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <Segmented variant="pills" value={String(look.gender)} onValueChange={(v) => set({ gender: Number(v) })} options={GENDER_OF.map((g, i) => ({ value: String(i), label: t(`avatar.gender.${g}`) }))} aria-label={t('avatar.gender')} />
        {/* 부품 탭: 넘치면 가로로 밀어 본다 */}
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Segmented role="tablist" variant="pills" value={tab} onValueChange={setTab} options={PART_TABS.map((p) => ({ value: p.value, label: t(p.label) }))} aria-label={t('v3hire.look.parts')} />
        </div>
        <div role="radiogroup" aria-label={t(part.label)} className="grid grid-cols-3 gap-2 phone:grid-cols-2">
          {partKeys(gender, tab).map((k, i) => {
            const isOn = look[tab] === i
            return (
              <button
                key={k + i}
                type="button"
                role="radio"
                aria-checked={isOn}
                onClick={() => set({ [tab]: i })}
                className={cn(
                  'focus-ring flex min-h-12 items-center justify-center gap-1 rounded-(--r-in) px-2 py-1 text-center text-[13px] leading-[18px] font-semibold phone:text-base phone:leading-[22px]',
                  isOn ? 'bg-(--surface) text-(--primary-press) shadow-[inset_0_0_0_2px_var(--primary)] dark:text-primary' : 'bg-(--fill)',
                )}
              >
                {isOn && <CheckIcon aria-hidden strokeWidth={3} className="mr-1 inline-block size-[1em] align-[-0.125em]" />}
                {t(k)}
              </button>
            )
          })}
        </div>
        <div>
          {[TAB_COLOR[tab], SKIN_ROW].filter((r) => r.part !== 'headColor' || look.head > 0).map((r) => (
            <ColorRow key={r.part} label={t(r.label)} colors={r.colors} names={r.names} value={look[r.part]} onPick={(i) => set({ [r.part]: i })} />
          ))}
        </div>
      </div>
    </div>
    </div>
  )
}

/** 생김새 바꾸기 창 (시안 dlg-hire look, 넓은 창): 고르면 바로 그 직원에게 저장된다. 업무 모드에서는 여는 버튼 자체를 숨긴다 */
export function AvatarLookDialog({ staff, open, onOpenChange }: { staff: { id: string; name: string; avatar: number }; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(760px,calc(100vw-32px))]">
        <DialogHeader className="pr-8">
          <DialogTitle>{t('v2staff.look.title', { name: staff.name })}</DialogTitle>
          <DialogDescription className="sr-only">{t('v3hire.look.saved')}</DialogDescription>
        </DialogHeader>
        <AvatarEditor name={staff.name} value={staff.avatar} onChange={(avatar) => void window.office.updateStaff(staff.id, { avatar })} />
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
