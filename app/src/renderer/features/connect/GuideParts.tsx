import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import qrcode from 'qrcode-generator'
import { CameraIcon, CheckIcon, ChevronDownIcon, CircleCheckIcon, ClockIcon, EyeIcon, Loader2Icon, MonitorIcon, PowerIcon, SmartphoneIcon, TriangleAlertIcon, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { getLang, t } from '@shared/i18n'
import { maskAccount } from '@shared/connectFlow'
import officeImage from './img/office.webp'
import phoneLight from './img/phone-today-light.webp'
import phoneDark from './img/phone-today-dark.webp'

// 연결 안내 창(ConnectGuideDialog)의 틀과 조각 — 시안 docs/design-refresh/connect-2026/connect-2026.html.
// 창 높이 = 머리 56 + 가운데(여기만 스크롤) + 바닥 64, 최대 화면 높이 − 32 (1024×680에서 648)

/** 문구 속 **굵게**를 굵은 글자로 그린다 */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <b key={i} className="font-semibold">{part}</b> : part))
}

/** 안내 글 한 문단. isSoft = 보조(회색) */
export const P = ({ text, isSoft }: { text: string; isSoft?: boolean }) => (
  <p className={cn('text-pretty', isSoft && 'text-(--text-2)')}>
    <Rich text={text} />
  </p>
)

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    showToast({ kind: 'ok', title: t('cg.copied') })
  } catch {
    showToast({ kind: 'err', title: t('cg.copyFail') })
  }
}

// ── 틀 ──

/** 창이 모든 장면에 똑같이 주는 것: 이름 · 진행 · 아래 왼쪽/이전 버튼 */
export interface GuideShell {
  name: string
  /** null = 시작 · 'done' = 완료 */
  progress: { n: number; total: number } | null | 'done'
  /** [그만두기](끝낸 단계가 있음) 또는 [닫기]. 완료 화면은 null */
  leave: { label: string; onClick: () => void } | null
  onPrev: (() => void) | null
}

export interface GuideScene {
  /** 바뀌면 제목으로 초점을 옮긴다 */
  sceneKey: string
  where?: 'phone' | 'thisPc' | 'otherPc'
  title: string
  sub?: ReactNode
  flash?: string
  text?: ReactNode
  status?: ReactNode
  pic?: ReactNode
  help?: ReactNode
  /** 두 칸 대신 한 칸으로 쓰는 내용 (기기·방향 고르기) */
  full?: ReactNode
  primary?: ReactNode
  /** 큰 QR이 들어가는 장면은 글 칸을 240으로 줄인다 */
  isWidePic?: boolean
}

export function GuideFrame({ shell, scene }: { shell: GuideShell; scene: GuideScene }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
    titleRef.current?.focus({ preventScroll: true })
  }, [scene.sceneKey])
  const { progress } = shell
  const heading = (
    <>
      {scene.where && (
        <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-(--sel) px-3 py-1 text-[15px] leading-[1.5] font-semibold text-primary">
          {scene.where === 'phone' ? <SmartphoneIcon aria-hidden className="size-[18px]" /> : <MonitorIcon aria-hidden className="size-[18px]" />}
          {t(`cg.where.${scene.where}`)}
        </span>
      )}
      <h3 ref={titleRef} tabIndex={-1} className="text-2xl leading-[1.3] font-bold tracking-[-0.5px] text-balance outline-none">
        {scene.title}
      </h3>
      {scene.sub && <div className="mt-1 text-base font-medium text-(--text-2) [&_b]:font-bold [&_b]:text-foreground">{scene.sub}</div>}
      {scene.flash && <Status tone="ok" icon={CircleCheckIcon} text={scene.flash} />}
      {scene.text && <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)] gap-2.5">{scene.text}</div>}
      {scene.status}
    </>
  )
  return (
    <>
      <div className="flex min-h-14 flex-none items-center justify-between gap-3 px-6 py-2 text-base font-semibold text-(--text-2)">
        <DialogPrimitive.Title className="min-w-0 truncate">{shell.name}</DialogPrimitive.Title>
        {progress === null || progress === 'done' ? (
          <span className="shrink-0">{t(progress ? 'cg.finished' : 'cg.start')}</span>
        ) : (
          <span className="flex shrink-0 items-center gap-2.5">
            <span aria-hidden className="flex gap-[5px]">
              {Array.from({ length: progress.total }, (_, i) => (
                <i key={i} className={cn('block h-[5px] w-[22px] rounded-full', i < progress.n ? 'bg-primary' : 'bg-(--fill-hover)')} />
              ))}
            </span>
            <span className="tabular-nums">{t('cg.step', progress)}</span>
          </span>
        )}
      </div>
      <div ref={bodyRef} data-guide-body className="min-h-0 flex-[0_1_auto] overflow-y-auto overscroll-contain px-6 py-4 text-base leading-[1.55]">
        {scene.full ? (
          <div className="min-w-0">
            {heading}
            {scene.full}
          </div>
        ) : (
          <div className={cn('grid items-start gap-x-6 gap-y-4 max-[719px]:grid-cols-1', scene.isWidePic ? 'grid-cols-[240px_minmax(0,1fr)]' : 'grid-cols-[300px_minmax(0,1fr)]')}>
            <div className="min-w-0">{heading}</div>
            <div className="min-w-0">{scene.pic}</div>
            {scene.help && <div className="col-span-full grid min-w-0 gap-2">{scene.help}</div>}
          </div>
        )}
      </div>
      <div className="flex min-h-16 flex-none items-center justify-between gap-2.5 border-t border-(--line) px-6 py-[7px]">
        {shell.leave ? (
          <Button variant="ghost" size="lg" className="text-base" onClick={shell.leave.onClick}>
            {shell.leave.label}
          </Button>
        ) : (
          <span />
        )}
        {/* 보조 버튼 글자는 공용 창 규칙(index.css data-dlg-actions) — 유리 바탕 위에서 파란 글자는 밝은 화면 대비가 4.5에 못 미친다 */}
        <div data-dlg-actions className="flex gap-2.5">
          {shell.onPrev && (
            <Button variant="secondary" size="lg" className="px-6 text-base" onClick={shell.onPrev}>
              {t('cg.prev')}
            </Button>
          )}
          {scene.primary}
        </div>
      </div>
    </>
  )
}

/** 바닥 오른쪽 주 버튼 */
export const PrimaryButton = (props: React.ComponentProps<typeof Button>) => <Button size="lg" className="px-6 text-base" {...props} />

/** 상태 한 줄. isBusy면 아이콘이 돈다 */
export function Status({ tone, icon: Icon, text, isBusy }: { tone?: 'ok' | 'wait' | 'err'; icon?: LucideIcon; text: string; isBusy?: boolean }) {
  const color = tone ? { ok: 'bg-(--ok-bg) text-(--ok)', wait: 'bg-(--wait-bg) text-(--wait)', err: 'bg-(--err-bg) text-(--err)' }[tone] : 'bg-(--fill)'
  const Shown = isBusy ? Loader2Icon : (Icon ?? { ok: CircleCheckIcon, wait: ClockIcon, err: TriangleAlertIcon }[tone ?? 'ok'])
  return (
    <div role="status" className={cn('mt-3 flex items-start gap-2 rounded-2xl px-3.5 py-2.5 font-medium', color)}>
      <Shown aria-hidden className={cn('mt-[3px] size-[18px] shrink-0', isBusy && 'animate-spin motion-reduce:animate-none')} />
      <span className="min-w-0 text-pretty [overflow-wrap:anywhere]">{text}</span>
    </div>
  )
}
export const PowerStatus = ({ text }: { text: string }) => <Status tone="wait" icon={PowerIcon} text={text} />

/** 글자 링크 버튼 */
export const LinkButton = ({ className, ...props }: React.ComponentProps<'button'>) => (
  <Button
    type="button"
    variant="ghost"
    className={cn('h-auto min-h-12 justify-start rounded-lg px-0 text-left text-[length:inherit] whitespace-normal hover:bg-transparent hover:underline active:bg-transparent disabled:bg-transparent phone:px-0', className)}
    {...props}
  />
)

// ── 막혔을 때 ──

export function Help({ title, isOpen, onToggle, children }: { title: string; isOpen: boolean; onToggle: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const toggle = () => {
    onToggle()
    // 펼친 글이 작은 창에서 아래로 숨지 않게 제목을 위로 올린다
    if (!isOpen) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <div ref={ref} className="overflow-hidden rounded-[20px] border border-(--line)">
      <button type="button" aria-expanded={isOpen} onClick={toggle} className="flex min-h-12 w-full items-center justify-between gap-2.5 px-4 py-2.5 text-left leading-[1.35] font-semibold text-primary outline-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus) focus-visible:outline-solid">
        {title}
        <ChevronDownIcon aria-hidden className={cn('size-5 shrink-0 transition-transform duration-150 motion-reduce:transition-none', isOpen && 'rotate-180')} />
      </button>
      {isOpen && <div className="grid gap-2.5 px-4 pt-0.5 pb-4">{children}</div>}
    </div>
  )
}

export function Steps({ items }: { items: string[] }) {
  return (
    <ol className="grid gap-2">
      {items.map((text, i) => (
        <li key={i} className="grid grid-cols-[26px_minmax(0,1fr)] gap-2">
          <span aria-hidden className="grid size-6 place-items-center rounded-full bg-(--fill) text-sm font-bold">{i + 1}</span>
          <span className="text-pretty">{text}</span>
        </li>
      ))}
    </ol>
  )
}

/** PC에 로그인한 계정 한 줄 — 가운데를 가리고 [보기]로 연다 (화면을 찍거나 옆에서 볼 때 이메일이 드러나지 않게) */
export function AccountRow({ loginName, isShown, onToggle }: { loginName: string; isShown: boolean; onToggle: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl bg-(--fill) py-1.5 pr-2 pl-3.5">
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <Rich text={t('cg.acct', { account: isShown ? loginName : maskAccount(loginName) })} />
      </span>
      <Button variant="ghost" className="px-2" aria-pressed={isShown} onClick={onToggle}>
        <EyeIcon /> {t(isShown ? 'cg.acct.hide' : 'cg.acct.show')}
      </Button>
    </div>
  )
}

// ── 그림 (예시 화면) ──

export const Pic = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn('grid justify-items-center gap-3.5 rounded-[20px] bg-(--surface-2) p-4', className)}>{children}</div>
export const Note = ({ children }: { children: ReactNode }) => <p className="text-center text-sm leading-[1.5] text-balance text-(--text-2)">{children}</p>

/** 누를 곳: 주황 테두리 + 꼬리표 */
const MARK_RING = 'outline-[3.5px] outline-offset-[5px] outline-[#B8430A] outline-solid dark:outline-[#FFB454]'
const MarkTag = ({ text }: { text: string }) => (
  <span className="relative mt-3.5 inline-flex rounded-full bg-[#B8430A] px-3 py-[3px] text-sm font-bold text-white before:absolute before:-top-1.5 before:left-1/2 before:-ml-1.5 before:border-6 before:border-t-0 before:border-transparent before:border-b-[#B8430A] dark:bg-[#FFB454] dark:text-[#1C1204] dark:before:border-b-[#FFB454]">
    {text}
  </span>
)
const Line = ({ w }: { w: string }) => <span className="block h-[9px] rounded-full bg-(--fill-hover)" style={{ width: w }} />
const Fake = ({ className, children }: { className?: string; children: ReactNode }) => <span className={cn('flex min-h-[42px] w-full items-center justify-center rounded-[10px] border-[1.5px] border-(--input) px-2.5 py-1 text-center text-[15px] leading-tight font-semibold', className)}>{children}</span>
const Switch = () => (
  <span className={cn('relative h-[30px] w-[50px] flex-none rounded-full bg-(--text-3)', MARK_RING)}>
    <span className="absolute top-[3px] left-[3px] size-6 rounded-full bg-white" />
  </span>
)

function FakeWindow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-[330px] overflow-hidden rounded-[14px] border-[1.5px] border-(--input) bg-(--surface)">
      <div className="flex h-[30px] items-center gap-1.5 bg-(--fill) px-3 text-[13px] text-(--text-2)">
        {[0, 1, 2].map((i) => (
          <i key={i} className="size-[9px] rounded-full bg-(--input)" />
        ))}
        {title}
      </div>
      <div className="grid justify-items-center gap-2 px-[18px] pt-[22px] pb-5 text-center">{children}</div>
    </div>
  )
}

const PHONE_EDGE = 'border-[#2B2D33] dark:border-[#6B707D]'
function FakePhone({ width, className, children }: { width: number; className?: string; children: ReactNode }) {
  return (
    <div style={{ width }} className={cn('relative max-w-full flex-none overflow-hidden rounded-[28px] border-6 bg-(--surface)', PHONE_EDGE)}>
      <i className="absolute top-2 left-1/2 -ml-1 size-2 rounded-full bg-[#2B2D33] dark:bg-[#6B707D]" />
      <div className={cn('grid min-h-[230px] content-start justify-items-center gap-2.5 px-3 pt-6 pb-4 text-center text-sm', className)}>{children}</div>
    </div>
  )
}

export const PicDownload = () => (
  <Pic>
    <FakeWindow title={t('cg.pic.page')}>
      <Line w="60%" />
      <Line w="80%" />
      <Fake className={cn('mt-2.5 w-auto border-(--foreground) bg-(--foreground) px-[26px] text-(--surface)', MARK_RING)}>Download</Fake>
      <MarkTag text={t('cg.pic.here')} />
    </FakeWindow>
    <Note>{t('cg.pic.exPc')}</Note>
  </Pic>
)

/** 로그인 예시. where = 어느 기기의 로그인 화면인지에 따라 꼬리표가 다르다 */
export const PicLogin = ({ title, mark }: { title: string; mark: string }) => (
  <Pic>
    <FakeWindow title={title}>
      <Line w="46%" />
      <Fake className={cn('mt-2', MARK_RING)}>{t('cg.pic.google')}</Fake>
      <MarkTag text={mark} />
      <Fake className="mt-1.5 text-(--text-2)">Microsoft</Fake>
      <Fake className="text-(--text-2)">Apple</Fake>
    </FakeWindow>
    <Note>{t('cg.pic.exPc')}</Note>
  </Pic>
)

export const PicConnect = () => (
  <Pic>
    <FakeWindow title={t('cg.pic.menu')}>
      <Line w="46%" />
      <Fake className={cn('mt-2', MARK_RING)}>Connect</Fake>
      <MarkTag text={t('cg.pic.here')} />
      <Line w="60%" />
    </FakeWindow>
    <Note>{t('cg.pic.exPc')}</Note>
  </Pic>
)

export const PicPhoneLogin = () => (
  <Pic>
    <FakePhone width={190}>
      <Line w="55%" />
      <Line w="75%" />
      <Fake className={cn('mt-2', MARK_RING)}>{t('cg.pic.googleShort')}</Fake>
      <MarkTag text={t('cg.pic.sameAsPc')} />
      <Fake className="text-(--text-2)">Microsoft</Fake>
    </FakePhone>
    <Note>{t('cg.pic.ex')}</Note>
  </Pic>
)

/** 휴대폰 스위치 켜기 예시 — 설치 허용('allow') · Tailscale 켜기('tailscale') */
export const PicPhoneSwitch = ({ kind }: { kind: 'allow' | 'tailscale' }) => (
  <Pic>
    <FakePhone width={212} className="justify-items-stretch text-left">
      {kind === 'allow' && (
        <>
          <b className="text-[15px] leading-snug">{t('cg.pic.unknownApp')}</b>
          <Line w="80%" />
        </>
      )}
      <span className="mt-3.5 flex items-center justify-between gap-3 text-[15px] leading-tight font-semibold">
        {kind === 'allow' ? t('cg.pic.allowSource') : 'Tailscale'}
        <Switch />
      </span>
      <span className="text-right">
        <MarkTag text={t('cg.pic.switch')} />
      </span>
    </FakePhone>
    <Note>{t('cg.pic.ex')}</Note>
  </Pic>
)

/** 설치 페이지로 가는 QR — 주소가 공개된 공식 페이지라 화면에서 바로 만든다 (연결 QR은 main이 만든다) */
function useLinkQr(url: string) {
  return useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(url, 'Byte')
    qr.make()
    return `data:image/svg+xml;base64,${btoa(qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true }))}`
  }, [url])
}
export function PicScan({ url, note }: { url: string; note: string }) {
  const src = useLinkQr(url)
  return (
    <Pic>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <img src={src} alt={note} data-guide-qr={url} className="block w-[190px] rounded-[14px] border border-(--line) bg-white p-3.5" />
        <div className="grid max-w-[130px] justify-items-center gap-2 text-center text-[15px] leading-snug font-semibold">
          <IconBox icon={CameraIcon} />
          {t('cg.pic.camera')}
        </div>
      </div>
      <Note>{note}</Note>
    </Pic>
  )
}

export const IconBox = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span aria-hidden className="grid size-16 place-items-center rounded-[20px] border-[1.5px] border-(--input) bg-(--surface)">
    <Icon className="size-[34px]" strokeWidth={1.7} />
  </span>
)

/** 다른 PC에서 열 주소 + [주소 복사] */
export const PicAddress = ({ shown, url, note }: { shown: string; url: string; note: string }) => (
  <Pic className="px-5 py-8">
    <Device icon={MonitorIcon} label={t('cg.pic.openOn')} />
    <span className="selectable text-center text-lg leading-snug font-bold [overflow-wrap:anywhere]">{shown}</span>
    <Button variant="secondary" size="lg" className="text-base" onClick={() => void copyText(url)}>
      {t('cg.copyAddress')}
    </Button>
    <Note>{note}</Note>
  </Pic>
)

export const Device = ({ icon: Icon, label, isSmall }: { icon: LucideIcon; label?: string; isSmall?: boolean }) => (
  <span className="grid justify-items-center gap-2 text-center text-[15px] leading-snug font-semibold">
    <Icon aria-hidden className={isSmall ? 'size-[52px]' : 'size-[88px]'} strokeWidth={1.1} />
    {label}
  </span>
)
export const Dash = ({ arrow }: { arrow?: 'right' | 'left' }) => (
  <span aria-hidden className="relative max-w-[90px] min-w-6 flex-1 border-t-3 border-dashed border-primary">
    {arrow && <i className={cn('absolute -top-[8.5px] border-7 border-transparent', arrow === 'right' ? '-right-[3px] border-r-0 border-l-11 border-l-primary' : '-left-[3px] border-l-0 border-r-11 border-r-primary')} />}
  </span>
)

/** 시작·완료 그림: 두 기기를 잇는 점선(또는 ✓) */
export const PicPair = ({ left, right, isPhone, isDone, note }: { left: string; right: string; isPhone?: boolean; isDone?: boolean; note?: string }) => (
  <Pic className="px-5 py-14">
    <div className="flex w-full items-center justify-center gap-2.5">
      <Device icon={MonitorIcon} label={left} />
      {isDone ? <CircleCheckIcon aria-hidden className="size-11 text-(--ok)" /> : <Dash />}
      <Device icon={isPhone ? SmartphoneIcon : MonitorIcon} label={right} />
    </div>
    {note && <p className="text-center text-balance text-(--text-2)">{note}</p>}
  </Pic>
)

/** 완료(휴대폰): 한국어는 실제 휴대폰 화면, 다른 언어는 글자가 없는 사무실 그림 */
export const PicPhoneDone = () => (
  <Pic>
    <div className={cn('h-[330px] w-[190px] overflow-hidden rounded-[28px] border-6 bg-(--surface)', PHONE_EDGE)}>
      {getLang() === 'ko' ? (
        <>
          <img src={phoneLight} alt="" className="block w-full dark:hidden" />
          <img src={phoneDark} alt="" className="hidden w-full dark:block" />
        </>
      ) : (
        <img src={officeImage} alt="" className="size-full object-cover" />
      )}
    </div>
  </Pic>
)

/** 방향 고르기 그림 속 PC 한 대: 사무실이 있는 PC / 보는 PC */
export const OfficeScreen = ({ label, hasOffice }: { label: string; hasOffice: boolean }) => (
  <span className="grid max-w-[140px] min-w-0 flex-1 justify-items-center gap-1.5 text-center">
    <span className={cn('grid aspect-[16/10] w-full place-items-center overflow-hidden rounded-[10px] border-5 bg-(--surface) text-(--text-2)', PHONE_EDGE)}>{hasOffice ? <img src={officeImage} alt="" className="size-full object-cover" /> : <EyeIcon aria-hidden className="size-[34px]" strokeWidth={1.6} />}</span>
    <b className="text-[15px] leading-[1.3]">{label}</b>
    <Tag tone={hasOffice ? 'primary' : 'plain'} className="justify-self-center px-2 text-[12.5px] tracking-[-0.4px] whitespace-nowrap">{t(hasOffice ? 'cg.pc0.has' : 'cg.pc0.views')}</Tag>
  </span>
)

export const Tag = ({ tone, className, children }: { tone: 'primary' | 'ok' | 'plain'; className?: string; children: ReactNode }) => (
  <span className={cn('inline-flex items-center gap-1 justify-self-start rounded-full px-2.5 py-0.5 text-[13px] leading-[1.55] font-semibold', { primary: 'bg-(--primary-fill) text-white', ok: 'bg-(--ok-bg) text-(--ok)', plain: 'bg-(--fill) text-(--text-2)' }[tone], className)}>
    {tone === 'ok' && <CheckIcon aria-hidden className="size-3.5" />}
    {children}
  </span>
)

/** 5단계 휴대폰 그림: 앱의 [QR 코드 찍기] 자리를 짚어 준다 */
export const PicPhoneScan = () => (
  <div className={cn('relative w-32 flex-none overflow-hidden rounded-[22px] border-5 bg-(--surface)', PHONE_EDGE)}>
    <i className="absolute top-2 left-1/2 -ml-1 size-2 rounded-full bg-[#2B2D33] dark:bg-[#6B707D]" />
    <div className="grid min-h-[214px] content-start justify-items-center gap-2.5 px-2 pt-[22px] pb-3.5 text-center text-[13px]">
      <span className="grid size-[34px] place-items-center rounded-[11px] bg-(--primary-fill) text-white">
        <MonitorIcon aria-hidden className="size-[18px]" />
      </span>
      <b>AI Office</b>
      <Fake className={cn('rounded-full border-transparent bg-(--primary-fill) px-0.5 py-[3px] text-[12.5px] tracking-[-0.5px] text-white', MARK_RING)}>{t('cg.qr.scanBtn')}</Fake>
      <MarkTag text={t('cg.pic.hereShort')} />
    </div>
  </div>
)

/** 물어보기·다시 하기 판: 아이콘 + 큰 글 + 버튼 */
export const PicAsk = ({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) => (
  <Pic className="min-h-[330px] content-center px-6 py-8 text-center">
    <IconBox icon={icon} />
    <h4 className="text-xl leading-snug font-bold text-balance [overflow-wrap:anywhere]">{title}</h4>
    {children}
  </Pic>
)
