// 데모데이 진행 중 띠 (시안 fill-spec B8 '진행 중 띠', v1-diff 1641): 발표장을 닫아 둔 동안 본문 맨 위에
//   '🎤 데모데이 진행 중 · 2/5번째 발표 [발표장 가기]' — 순번이 없을 때(첫 발표 전·총평 중)는 그 부분을 뺀다.
// 발표장이 열려 있거나 진행 중인 데모데이가 없으면 아무것도 그리지 않는다. 폰 머리 줄 아래에 붙이고, PC는 아일랜드가 그린다 (islandBand.tsx)
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { BandMotion } from '@/components/band-motion'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { liveDemoOf } from './DemoStageHost'

export function DemoLiveBand({ className }: { className?: string }) {
  const live = useOffice((s) => liveDemoOf(s.meetings))
  const stageId = useOffice((s) => s.demoStageId)
  const setStageId = useOffice((s) => s.setDemoStageId)
  // 데모데이가 시작되면 펼쳐지고, 끝나거나 발표장을 열면 접힌다 (29절)
  return <BandMotion>{live?.demo && !stageId && <DemoLiveBandBody demo={live.demo} onGo={() => setStageId(live.id)} className={className} />}</BandMotion>
}

type LiveDemo = NonNullable<NonNullable<ReturnType<typeof liveDemoOf>>['demo']>

/** 'n/m번째 발표'. 발표하는 사람이 있고 순번이 맞을 때만 (총평은 순번이 아니다) */
export function demoTurnText({ index, total, phase, presenterId }: LiveDemo): string | undefined {
  return presenterId && phase !== 'remark' && index > 0 && total > 0 && index <= total ? t('v3demo.band.turn', { index, total }) : undefined
}

function DemoLiveBandBody({ demo, onGo, className }: { demo: LiveDemo; onGo: () => void; className?: string }) {
  const turn = demoTurnText(demo)
  return (
    <div
      role="status"
      className={cn(
        'phone:text-base mx-3 mb-2 flex min-w-0 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-(--r-card) bg-(--sel) px-4 py-2 text-sm leading-5 text-(--primary-press) dark:text-primary',
        className,
      )}
    >
      <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
        {t('v3demo.band.live')}
        {turn && ` · ${turn}`}
      </span>
      <Button size="sm" variant="secondary" onClick={onGo}>
        {t('v3demo.band.go')}
      </Button>
    </div>
  )
}
