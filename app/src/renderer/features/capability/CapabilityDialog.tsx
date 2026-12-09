// 직원 능력 추가 (대표 결정 A안, 시안 f2a): 한 창에 탭 2개 — ① 업무 방법 가져오기(링크·zip·폴더 → 살펴보기 → 승인 뒤 설치) ② 서비스 연결(10곳 카드).
// PC 가운데 창, 폰 아래 긴 시트. 탭 내용은 SkillImportTab·ServiceTab
import { useEffect, useState } from 'react'
import { Segmented } from '@/components/ui/segmented'
import { useHeld } from '@/lib/motion'
import { t } from '@shared/i18n'
import { WorkDialog } from '../work/WorkDialog'
import { closeCapability, useCapabilityUi, type CapabilityTab } from './capabilityStore'
import { ServiceTab } from './ServiceTab'
import { SkillImportTab } from './SkillImportTab'

export function CapabilityDialog() {
  const { held, isOpen } = useHeld(useCapabilityUi((s) => s.open))
  const [tab, setTab] = useState<CapabilityTab>('skill')
  useEffect(() => {
    if (held) setTab(held.tab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held?.nonce])
  if (!held) return null
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && closeCapability()}
      title={t('capa.title')}
      head={
        <Segmented
          role="tablist"
          value={tab}
          onValueChange={setTab}
          options={[
            { value: 'skill', label: t('capa.tab.skill') },
            { value: 'service', label: t('capa.tab.service') },
          ]}
          className="mt-1 self-start phone:self-stretch"
          block={false}
        />
      }
    >
      {tab === 'skill' ? <SkillImportTab key={`s${held.nonce}`} /> : <ServiceTab key={`v${held.nonce}`} focusId={held.serviceId} />}
    </WorkDialog>
  )
}
