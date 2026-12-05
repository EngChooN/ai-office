import { useState } from 'react'
import { CheckIcon, DicesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { avatarUrl } from '@/map/sprites'
import { t, type TKey } from '@shared/i18n'
import { decodeLook, encodeLook, HAIR_COLORS, PANTS, randomLook, SKINS, TOP_COLORS, type Look } from '@shared/look'

// 생김새 바꾸기 (시안 dlg-hire look · fill-spec B3③): 왼쪽 미리보기 + [아무거나 골라 보기], 오른쪽 부품 탭(머리 모양·옷·얼굴 소품·머리 소품)
// + 색 줄(머리색·피부·옷 색·바지). 색은 이름도 함께(색만으로 고르지 않게) — 폰은 원 아래 이름, 줄 제목 옆 "고른 색: ○○"(모든 폭).
// 직원에게 바로 저장하는 곳(직원 패널)은 "✓ 고르면 바로 저장돼요", 직원 추가 창 안(isDraft)은 저장 문구 없이

// 부품 이름은 @shared/look 목록과 같은 순서로 번역한다
const HAIR_KEYS = ['avatar.hair.short', 'avatar.hair.long', 'avatar.hair.bob', 'avatar.hair.ponytail', 'avatar.hair.spiky', 'avatar.hair.fluffy', 'avatar.hair.sidePart', 'avatar.hair.buzz'] as const satisfies readonly TKey[]
const TOP_KEYS = ['avatar.top.tshirt', 'avatar.top.hoodie', 'avatar.top.shirtTie', 'avatar.top.cardigan', 'avatar.top.suit'] as const satisfies readonly TKey[]
const FACE_KEYS = ['avatar.none', 'avatar.face.glasses', 'avatar.face.sunglasses', 'avatar.face.beard', 'avatar.face.mustache'] as const satisfies readonly TKey[]
const HEAD_KEYS = ['avatar.none', 'avatar.head.headset', 'avatar.head.cap', 'avatar.head.beanie', 'avatar.head.hairpin', 'avatar.head.beret'] as const satisfies readonly TKey[]

// 색 이름도 @shared/look 색 목록과 같은 순서
const HAIR_COLOR_KEYS = ['v3hire.color.brown', 'v3hire.color.black', 'v3hire.color.chestnut', 'v3hire.color.gold', 'v3hire.color.gray', 'v3hire.color.plum', 'v3hire.color.red', 'v3hire.color.white', 'v3hire.color.blue', 'v3hire.color.pink'] as const satisfies readonly TKey[]
const SKIN_KEYS = ['v3hire.skin.light', 'v3hire.skin.apricot', 'v3hire.skin.palest', 'v3hire.skin.tan', 'v3hire.skin.rosy', 'v3hire.skin.ivory', 'v3hire.skin.wheat', 'v3hire.color.brown', 'v3hire.color.darkBrown'] as const satisfies readonly TKey[]
const TOP_COLOR_KEYS = ['v3hire.color.orange', 'v3hire.color.blue', 'v3hire.color.green', 'v3hire.color.purple', 'v3hire.color.yellow', 'v3hire.color.pink', 'v3hire.color.teal', 'v3hire.color.gray', 'v3hire.color.darkGray', 'v3hire.color.white', 'v3hire.color.brown', 'v3hire.color.navy'] as const satisfies readonly TKey[]
const PANTS_KEYS = ['v3hire.color.navy', 'v3hire.color.black', 'v3hire.color.darkBrown', 'v3hire.color.gray', 'v3hire.color.khaki', 'v3hire.color.denim'] as const satisfies readonly TKey[]

type PartTab = 'hairStyle' | 'top' | 'face' | 'head'
const PART_TABS: { value: PartTab; label: TKey; keys: readonly TKey[] }[] = [
  { value: 'hairStyle', label: 'avatar.hairStyle', keys: HAIR_KEYS },
  { value: 'top', label: 'avatar.top', keys: TOP_KEYS },
  { value: 'face', label: 'avatar.faceItem', keys: FACE_KEYS },
  { value: 'head', label: 'avatar.headItem', keys: HEAD_KEYS },
]

type ColorPart = 'hairColor' | 'skin' | 'topColor' | 'pants'
const COLOR_ROWS: { part: ColorPart; label: TKey; colors: readonly string[]; names: readonly TKey[] }[] = [
  { part: 'hairColor', label: 'avatar.hairColor', colors: HAIR_COLORS.map(([c]) => c), names: HAIR_COLOR_KEYS },
  { part: 'skin', label: 'avatar.skin', colors: SKINS, names: SKIN_KEYS },
  { part: 'topColor', label: 'avatar.topColor', colors: TOP_COLORS.map(([c]) => c), names: TOP_COLOR_KEYS },
  { part: 'pants', label: 'avatar.pants', colors: PANTS, names: PANTS_KEYS },
]

/** 색 한 줄: 줄 제목 + "고른 색: ○○" · 원(폰은 아래에 이름) */
function ColorRow({ label, colors, names, value, onPick }: { label: string; colors: readonly string[]; names: readonly TKey[]; value: number; onPick: (i: number) => void }) {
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
              key={c}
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
                style={{ backgroundColor: c }}
                className={cn('inline-flex size-8 items-center justify-center rounded-full border border-(--line) text-[13px] font-extrabold text-white not-italic [text-shadow:0_0_2px_rgba(0,0,0,.6)] phone:size-10 phone:text-base', isOn && 'outline-primary outline-2 outline-offset-2 outline-solid')}
              >
                {isOn && <CheckIcon aria-hidden strokeWidth={3.5} className="size-3.5 drop-shadow-[0_0_2px_rgba(0,0,0,.6)] phone:size-4" />}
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
  const look = decodeLook(value)
  const set = (patch: Partial<Look>) => onChange(encodeLook({ ...look, ...patch }))
  const [tab, setTab] = useState<PartTab>('hairStyle')
  const part = PART_TABS.find((x) => x.value === tab) ?? PART_TABS[0]
  return (
    // 넓이는 놓인 자리 기준(창·직원 패널): 520 이상이면 미리보기 200 | 고르기 두 칸
    <div className="@container min-w-0">
    <div className="grid min-w-0 grid-cols-1 gap-4 @min-[520px]:grid-cols-[200px_minmax(0,1fr)]">
      <div className="flex flex-col items-center gap-3 rounded-(--r-card) bg-(--surface-2) p-4">
        <img src={avatarUrl(value)} alt="" className="size-28 rounded-2xl object-contain [image-rendering:pixelated]" />
        {name && <b className="text-[15px] leading-[22px] [overflow-wrap:anywhere] phone:text-base">{name}</b>}
        <Button type="button" variant="secondary" onClick={() => onChange(encodeLook(randomLook()))}>
          <DicesIcon /> {t('v3hire.look.random')}
        </Button>
        {!isDraft && (
          <span role="status" className="text-muted-foreground text-center text-[13px] leading-5 phone:text-base">
            {t('v3hire.look.saved')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {/* 부품 탭: 넘치면 가로로 밀어 본다 */}
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Segmented role="tablist" variant="pills" value={tab} onValueChange={setTab} options={PART_TABS.map((p) => ({ value: p.value, label: t(p.label) }))} aria-label={t('v3hire.look.parts')} />
        </div>
        <div role="radiogroup" aria-label={t(part.label)} className="grid grid-cols-3 gap-2 phone:grid-cols-2">
          {part.keys.map((k, i) => {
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
          {COLOR_ROWS.map((r) => (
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
