// 업무 예시 전체 보기 (대표 결정 A안: 직무 탭 + 카드 격자, 시안 f1a_scene1). PC 가운데 큰 창(3열), 폰 아래 긴 시트(1~2열).
// 고용 직후(gallery.staff)는 '{이름}에게 첫 일을 시켜 보세요' + 그 직무 카드 3장 — '전체 보기'로 모든 카드
import { useEffect, useState } from 'react'
import { PencilIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { WorkDialog } from '../work/WorkDialog'
import { ExampleCard } from './ExampleCards'
import { closeExampleGallery, openExampleGallery, useExampleUi } from './exampleStore'
import { EX_ROLES, examplesForRole, roleName, searchExamples, TASK_EXAMPLES, type ExRole } from './taskExamples'

export function ExampleGallery() {
  const { held, isOpen } = useHeld(useExampleUi((s) => s.gallery))
  const [role, setRole] = useState<ExRole | 'all'>('all')
  const [query, setQuery] = useState('')
  // 열 때마다 처음 상태로
  useEffect(() => {
    setRole('all')
    setQuery('')
  }, [held?.nonce])
  if (!held) return null
  const staff = held.staff
  const list = staff ? examplesForRole(staff.role, 3) : searchExamples(role === 'all' ? TASK_EXAMPLES : TASK_EXAMPLES.filter((e) => e.role === role), query)
  const writeOwn = () => {
    closeExampleGallery()
    useOffice.getState().openNewTask(staff ? { assigneeId: staff.id } : {})
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && closeExampleGallery()}
      size={staff ? 'wide' : 'viewer'}
      title={staff ? t('taskEx.firstWork', { name: staff.name }) : t('taskEx.title')}
      desc={t('taskEx.lead')}
      head={
        !staff && (
          <div className="flex min-w-0 flex-col gap-3 pt-2">
            <div className="relative max-w-sm phone:max-w-none">
              <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('taskEx.search')} aria-label={t('taskEx.search')} className="h-10 pl-10 phone:h-12" />
            </div>
            <div role="tablist" aria-label={t('taskEx.title')} className="-mr-14 -ml-6 flex gap-2 overflow-x-auto pr-14 pb-1 pl-6 [scrollbar-width:none] phone:-ml-4 phone:pl-4">
              {(['all', ...EX_ROLES] as const).map((r) => (
                <Chip key={r} role="tab" aria-selected={role === r} selected={role === r} onClick={() => setRole(r)}>
                  {roleName(r)}
                </Chip>
              ))}
            </div>
          </div>
        )
      }
      left={<span className="text-muted-foreground text-[13px] leading-5 phone:hidden">{t('taskEx.footNote')}</span>}
      actions={
        <>
          {staff && (
            <Button variant="secondary" onClick={() => openExampleGallery()}>
              {t('taskEx.seeAll')}
            </Button>
          )}
          <Button variant="secondary" className="text-primary" onClick={writeOwn}>
            <PencilIcon />
            {t('taskEx.direct')}
          </Button>
        </>
      }
    >
      {list.length === 0 ? (
        <p className="text-muted-foreground m-0 py-10 text-center text-sm phone:text-base">{t('taskEx.empty')}</p>
      ) : (
        <div className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-2 phone:gap-2.5">
          {list.map((ex) => (
            <ExampleCard key={ex.id} ex={ex} staffId={staff?.id} />
          ))}
        </div>
      )}
    </WorkDialog>
  )
}
